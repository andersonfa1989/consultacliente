from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'super-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="Localize - Sistema de Consulta de Pessoas")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# ==================== MODELS ====================

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    created_at: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class SearchRequest(BaseModel):
    search_type: str  # "cpf" or "nome"
    query: str
    uf: Optional[str] = None
    cidade: Optional[str] = None

class PhoneInfo(BaseModel):
    numero: str
    tipo: str  # "fixo" or "movel"
    relacao: str
    has_whatsapp: bool
    has_whatsapp_business: bool = False
    hotphone: bool = False

class AddressInfo(BaseModel):
    tipo_logradouro: str
    logradouro: str
    numero: str
    complemento: Optional[str] = None
    bairro: str
    cidade: str
    uf: str
    cep: str

class WorkHistory(BaseModel):
    cnpj: str
    razao_social: str
    cargo: Optional[str] = None
    setor: Optional[str] = None
    data_registro: Optional[str] = None
    faixa_salarial: Optional[str] = None

class PersonResult(BaseModel):
    cpf: str
    nome: str
    sexo: str
    data_nascimento: str
    idade: int
    nome_mae: Optional[str] = None
    naturalidade: Optional[str] = None
    situacao_cadastral: str
    telefones: List[PhoneInfo]
    enderecos: List[AddressInfo]
    historico_profissional: List[WorkHistory]
    emails: List[str] = []

class SearchHistoryItem(BaseModel):
    id: str
    user_id: str
    search_type: str
    query: str
    results_count: int
    timestamp: str

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token inválido")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

# ==================== MOCK DATA GENERATOR ====================

FIRST_NAMES_M = ["João", "Pedro", "Carlos", "José", "Antônio", "Lucas", "Rafael", "Marcos", "Paulo", "André", "Ricardo", "Fernando", "Bruno", "Diego", "Gustavo"]
FIRST_NAMES_F = ["Maria", "Ana", "Julia", "Fernanda", "Camila", "Beatriz", "Larissa", "Patricia", "Sandra", "Lucia", "Carla", "Vanessa", "Adriana", "Claudia", "Mariana"]
LAST_NAMES = ["Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes", "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes", "Soares", "Fernandes", "Vieira", "Barbosa"]

CITIES = {
    "SP": ["São Paulo", "Campinas", "Santos", "Ribeirão Preto", "Sorocaba", "São José dos Campos", "Guarulhos"],
    "RJ": ["Rio de Janeiro", "Niterói", "Petrópolis", "Cabo Frio", "Nova Iguaçu"],
    "MG": ["Belo Horizonte", "Uberlândia", "Juiz de Fora", "Contagem", "Betim"],
    "RS": ["Porto Alegre", "Caxias do Sul", "Pelotas", "Canoas", "Santa Maria"],
    "PR": ["Curitiba", "Londrina", "Maringá", "Ponta Grossa", "Cascavel"],
    "BA": ["Salvador", "Feira de Santana", "Vitória da Conquista", "Camaçari"],
    "SC": ["Florianópolis", "Joinville", "Blumenau", "São José", "Chapecó"],
}

STREETS = ["Rua das Flores", "Av. Brasil", "Rua São Paulo", "Av. Paulista", "Rua do Comércio", "Av. Central", "Rua XV de Novembro", "Rua 7 de Setembro", "Av. Independência", "Rua Dom Pedro", "Rua Santos Dumont", "Av. Getúlio Vargas"]

COMPANIES = [
    ("ABC Comércio Ltda", "Comércio varejista"),
    ("Tech Solutions SA", "Tecnologia da informação"),
    ("Construtora Progresso", "Construção civil"),
    ("Farmácia Saúde", "Comércio de medicamentos"),
    ("Auto Peças Central", "Comércio de autopeças"),
    ("Escritório Contábil Eficiente", "Serviços contábeis"),
    ("Restaurante Sabor Caseiro", "Alimentação"),
    ("Clínica Médica Vida", "Serviços de saúde"),
    ("Escola Futuro", "Educação"),
    ("Supermercado Economia", "Comércio varejista"),
]

def generate_cpf():
    """Generate a valid-format CPF"""
    numbers = [random.randint(0, 9) for _ in range(9)]
    
    # Calculate first verification digit
    sum1 = sum(n * (10 - i) for i, n in enumerate(numbers))
    d1 = (sum1 * 10 % 11) % 10
    numbers.append(d1)
    
    # Calculate second verification digit
    sum2 = sum(n * (11 - i) for i, n in enumerate(numbers))
    d2 = (sum2 * 10 % 11) % 10
    numbers.append(d2)
    
    return f"{numbers[0]}{numbers[1]}{numbers[2]}.{numbers[3]}{numbers[4]}{numbers[5]}.{numbers[6]}{numbers[7]}{numbers[8]}-{numbers[9]}{numbers[10]}"

def generate_phone(is_mobile=True):
    ddd = random.choice(["11", "21", "31", "41", "51", "19", "61", "71", "81", "85"])
    if is_mobile:
        number = f"9{random.randint(1000, 9999)}-{random.randint(1000, 9999)}"
    else:
        number = f"{random.randint(2000, 5999)}-{random.randint(1000, 9999)}"
    return f"({ddd}) {number}"

def generate_cnpj():
    """Generate a valid-format CNPJ"""
    numbers = [random.randint(0, 9) for _ in range(8)] + [0, 0, 0, 1]
    
    weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    sum1 = sum(n * w for n, w in zip(numbers, weights1))
    d1 = 11 - (sum1 % 11)
    d1 = 0 if d1 >= 10 else d1
    numbers.append(d1)
    
    weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    sum2 = sum(n * w for n, w in zip(numbers, weights2))
    d2 = 11 - (sum2 % 11)
    d2 = 0 if d2 >= 10 else d2
    numbers.append(d2)
    
    return f"{numbers[0]}{numbers[1]}.{numbers[2]}{numbers[3]}{numbers[4]}.{numbers[5]}{numbers[6]}{numbers[7]}/{numbers[8]}{numbers[9]}{numbers[10]}{numbers[11]}-{numbers[12]}{numbers[13]}"

def generate_mock_person(cpf: str = None, nome: str = None) -> PersonResult:
    """Generate a mock person based on search criteria"""
    is_male = random.choice([True, False])
    
    if nome:
        # Use parts of the provided name
        name_parts = nome.upper().split()
        first_name = name_parts[0] if name_parts else random.choice(FIRST_NAMES_M if is_male else FIRST_NAMES_F)
        if len(name_parts) > 1:
            last_name = " ".join(name_parts[1:])
        else:
            last_name = random.choice(LAST_NAMES).upper()
        full_name = f"{first_name} {last_name}".upper()
    else:
        first_name = random.choice(FIRST_NAMES_M if is_male else FIRST_NAMES_F)
        last_name = f"{random.choice(LAST_NAMES)} {random.choice(LAST_NAMES)}"
        full_name = f"{first_name} {last_name}".upper()
    
    # Generate birth date
    birth_year = random.randint(1950, 2000)
    birth_month = random.randint(1, 12)
    birth_day = random.randint(1, 28)
    birth_date = f"{birth_day:02d}/{birth_month:02d}/{birth_year}"
    age = 2025 - birth_year
    
    # Generate mother's name
    mother_first = random.choice(FIRST_NAMES_F)
    mother_last = random.choice(LAST_NAMES)
    mother_name = f"{mother_first} {mother_last}".upper()
    
    # Select random state and city
    uf = random.choice(list(CITIES.keys()))
    cidade = random.choice(CITIES[uf])
    naturalidade = f"{random.choice(CITIES[random.choice(list(CITIES.keys()))])} - {random.choice(list(CITIES.keys()))}"
    
    # Generate phones (1-3 phones, at least one with WhatsApp)
    num_phones = random.randint(1, 3)
    phones = []
    whatsapp_assigned = False
    
    for i in range(num_phones):
        is_mobile = i == 0 or random.choice([True, False])
        has_whatsapp = is_mobile and (not whatsapp_assigned or random.random() > 0.5)
        if has_whatsapp:
            whatsapp_assigned = True
        
        phones.append(PhoneInfo(
            numero=generate_phone(is_mobile),
            tipo="movel" if is_mobile else "fixo",
            relacao=random.choice(["Direto", "Indireto", "Referência"]),
            has_whatsapp=has_whatsapp,
            has_whatsapp_business=not has_whatsapp and is_mobile and random.random() > 0.7,
            hotphone=is_mobile and random.random() > 0.6
        ))
    
    # Ensure at least one WhatsApp
    if not whatsapp_assigned and phones:
        for phone in phones:
            if phone.tipo == "movel":
                phone.has_whatsapp = True
                break
    
    # Generate addresses (1-2 addresses)
    num_addresses = random.randint(1, 2)
    addresses = []
    for _ in range(num_addresses):
        addr_uf = random.choice(list(CITIES.keys()))
        addresses.append(AddressInfo(
            tipo_logradouro=random.choice(["R", "AV", "AL", "TV"]),
            logradouro=random.choice(STREETS).upper(),
            numero=str(random.randint(1, 2000)),
            complemento=random.choice([None, "APTO 101", "SALA 02", "BL A", "CASA 2", "FUNDOS"]),
            bairro=random.choice(["CENTRO", "JARDIM AMÉRICA", "VILA NOVA", "SANTA CRUZ", "BOA VISTA", "LIBERDADE"]),
            cidade=random.choice(CITIES[addr_uf]),
            uf=addr_uf,
            cep=f"{random.randint(10000, 99999)}-{random.randint(100, 999)}"
        ))
    
    # Generate work history (0-2 entries)
    num_jobs = random.randint(0, 2)
    work_history = []
    for _ in range(num_jobs):
        company = random.choice(COMPANIES)
        work_history.append(WorkHistory(
            cnpj=generate_cnpj(),
            razao_social=company[0].upper(),
            cargo=random.choice(["Auxiliar Administrativo", "Vendedor", "Analista", "Assistente", "Gerente", "Coordenador"]),
            setor=company[1],
            data_registro=f"{random.randint(1, 28):02d}/{random.randint(1, 12):02d}/{random.randint(2010, 2023)}",
            faixa_salarial=random.choice(["De 1 a 2 salários mínimos", "De 2 a 3 salários mínimos", "De 3 a 5 salários mínimos", "De 5 a 10 salários mínimos"])
        ))
    
    # Generate emails
    emails = []
    if random.random() > 0.3:
        email_name = full_name.lower().replace(" ", ".").replace("ã", "a").replace("é", "e").replace("í", "i").replace("ó", "o").replace("ú", "u").replace("ç", "c")[:20]
        emails.append(f"{email_name}@{random.choice(['gmail.com', 'hotmail.com', 'yahoo.com.br', 'outlook.com'])}")
    
    return PersonResult(
        cpf=cpf or generate_cpf(),
        nome=full_name,
        sexo="Masculino" if is_male else "Feminino",
        data_nascimento=birth_date,
        idade=age,
        nome_mae=mother_name,
        naturalidade=naturalidade,
        situacao_cadastral="REGULAR",
        telefones=phones,
        enderecos=addresses,
        historico_profissional=work_history,
        emails=emails
    )

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    # Create user
    user_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    
    user_doc = {
        "id": user_id,
        "name": user_data.name,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "created_at": created_at
    }
    
    await db.users.insert_one(user_doc)
    
    # Generate token
    token = create_token(user_id, user_data.email)
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            name=user_data.name,
            email=user_data.email,
            created_at=created_at
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    token = create_token(user["id"], user["email"])
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            name=user["name"],
            email=user["email"],
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        name=current_user["name"],
        email=current_user["email"],
        created_at=current_user["created_at"]
    )

# ==================== SEARCH ROUTES ====================

@api_router.post("/search", response_model=List[PersonResult])
async def search_person(request: SearchRequest, current_user: dict = Depends(get_current_user)):
    """
    Search for a person by CPF or Name.
    Returns MOCKED data simulating the Assertiva API structure.
    """
    # Validate query
    if not request.query or not request.query.strip():
        raise HTTPException(status_code=400, detail="O campo de busca não pode estar vazio")
    
    if request.search_type not in ["cpf", "nome"]:
        raise HTTPException(status_code=400, detail="Tipo de busca inválido. Use 'cpf' ou 'nome'")
    
    results = []
    
    if request.search_type == "cpf":
        # CPF search - returns exactly 1 result
        # Format CPF if needed
        cpf = request.query.replace(".", "").replace("-", "")
        if len(cpf) == 11:
            formatted_cpf = f"{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:11]}"
        else:
            formatted_cpf = request.query
        
        results.append(generate_mock_person(cpf=formatted_cpf))
    
    elif request.search_type == "nome":
        # Name search - returns 1-5 similar results
        num_results = random.randint(1, 5)
        for i in range(num_results):
            if i == 0:
                # First result matches the searched name exactly
                results.append(generate_mock_person(nome=request.query))
            else:
                # Other results have similar names
                name_parts = request.query.split()
                if len(name_parts) > 1:
                    # Keep first name, change last names
                    modified_name = f"{name_parts[0]} {random.choice(LAST_NAMES)}"
                else:
                    modified_name = f"{name_parts[0]} {random.choice(LAST_NAMES)} {random.choice(LAST_NAMES)}"
                results.append(generate_mock_person(nome=modified_name))
    
    # Save search to history
    search_history = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "search_type": request.search_type,
        "query": request.query,
        "results_count": len(results),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.search_history.insert_one(search_history)
    
    return results

@api_router.get("/search/history", response_model=List[SearchHistoryItem])
async def get_search_history(limit: int = 20, current_user: dict = Depends(get_current_user)):
    """Get search history for the current user"""
    history = await db.search_history.find(
        {"user_id": current_user["id"]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return history

@api_router.get("/search/stats")
async def get_search_stats(current_user: dict = Depends(get_current_user)):
    """Get search statistics for the current user"""
    pipeline = [
        {"$match": {"user_id": current_user["id"]}},
        {"$group": {
            "_id": None,
            "total_searches": {"$sum": 1},
            "total_results": {"$sum": "$results_count"},
            "cpf_searches": {"$sum": {"$cond": [{"$eq": ["$search_type", "cpf"]}, 1, 0]}},
            "name_searches": {"$sum": {"$cond": [{"$eq": ["$search_type", "nome"]}, 1, 0]}}
        }}
    ]
    
    result = await db.search_history.aggregate(pipeline).to_list(1)
    
    if result:
        stats = result[0]
        del stats["_id"]
        return stats
    
    return {
        "total_searches": 0,
        "total_results": 0,
        "cpf_searches": 0,
        "name_searches": 0
    }

# ==================== STATUS ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Localize API - Sistema de Consulta de Pessoas", "status": "online"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
