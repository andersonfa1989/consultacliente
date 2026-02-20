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
import httpx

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

# Admin Config
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@localize.com')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'admin123')
LOW_CREDITS_THRESHOLD = 10  # Alert when credits below this

# InfoSimples API Config
INFOSIMPLES_TOKEN = os.environ.get('INFOSIMPLES_TOKEN', '')
INFOSIMPLES_BASE_URL = "https://api.infosimples.com/api/v2/consultas"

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
    role: str = "user"
    credits: int = 0
    created_at: str

class UserFullResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    credits: int
    is_active: bool
    total_searches: int
    created_at: str
    last_search: Optional[str] = None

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
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    search_type: str
    query: str
    results_count: int
    timestamp: str

# Admin Models
class AddCreditsRequest(BaseModel):
    user_id: str
    credits: int
    note: Optional[str] = None

class CreateClientRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    credits: int = 0

class UpdateClientRequest(BaseModel):
    name: Optional[str] = None
    is_active: Optional[bool] = None
    credits: Optional[int] = None
    role: Optional[str] = None  # "admin" or "user"

class CreditTransaction(BaseModel):
    id: str
    user_id: str
    user_name: str
    amount: int  # positive = added, negative = consumed
    type: str  # "add", "consume", "adjust"
    balance_after: int
    note: Optional[str] = None
    admin_id: Optional[str] = None
    timestamp: str

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, role: str = "user") -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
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

async def get_admin_user(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado. Apenas administradores.")
    return current_user

# ==================== STARTUP - CREATE ADMIN ====================

@app.on_event("startup")
async def create_admin_user():
    """Create admin user on startup if doesn't exist"""
    admin = await db.users.find_one({"email": ADMIN_EMAIL})
    if not admin:
        admin_doc = {
            "id": str(uuid.uuid4()),
            "name": "Administrador",
            "email": ADMIN_EMAIL,
            "password": hash_password(ADMIN_PASSWORD),
            "role": "admin",
            "credits": 999999,  # Admin has unlimited credits
            "is_active": True,
            "total_searches": 0,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_doc)
        logging.info(f"Admin user created: {ADMIN_EMAIL}")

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
    numbers = [random.randint(0, 9) for _ in range(9)]
    sum1 = sum(n * (10 - i) for i, n in enumerate(numbers))
    d1 = (sum1 * 10 % 11) % 10
    numbers.append(d1)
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
    is_male = random.choice([True, False])
    
    if nome:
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
    
    birth_year = random.randint(1950, 2000)
    birth_month = random.randint(1, 12)
    birth_day = random.randint(1, 28)
    birth_date = f"{birth_day:02d}/{birth_month:02d}/{birth_year}"
    age = 2025 - birth_year
    
    mother_first = random.choice(FIRST_NAMES_F)
    mother_last = random.choice(LAST_NAMES)
    mother_name = f"{mother_first} {mother_last}".upper()
    
    uf = random.choice(list(CITIES.keys()))
    naturalidade = f"{random.choice(CITIES[random.choice(list(CITIES.keys()))])} - {random.choice(list(CITIES.keys()))}"
    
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
    
    if not whatsapp_assigned and phones:
        for phone in phones:
            if phone.tipo == "movel":
                phone.has_whatsapp = True
                break
    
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

# ==================== INFOSIMPLES API ====================

async def consulta_infosimples_cpf(cpf: str, birthdate: str = None) -> dict:
    """
    Consulta CPF na API da InfoSimples (Receita Federal).
    Retorna dados reais se disponível, ou None em caso de erro.
    """
    if not INFOSIMPLES_TOKEN:
        return None
    
    # Limpar CPF
    cpf_limpo = cpf.replace(".", "").replace("-", "")
    
    params = {
        "cpf": cpf_limpo,
        "token": INFOSIMPLES_TOKEN
    }
    
    # Se tiver data de nascimento, adiciona
    if birthdate:
        params["birthdate"] = birthdate
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{INFOSIMPLES_BASE_URL}/receita-federal/cpf",
                params=params
            )
            data = response.json()
            
            # Verificar se a consulta foi bem sucedida
            if data.get("code") == 200 and data.get("data"):
                return data["data"][0] if isinstance(data["data"], list) else data["data"]
            else:
                logging.warning(f"InfoSimples error: {data.get('code_message', 'Unknown error')}")
                return None
    except Exception as e:
        logging.error(f"InfoSimples API error: {e}")
        return None

def convert_infosimples_to_person(data: dict, cpf: str) -> PersonResult:
    """
    Converte resposta da InfoSimples para o formato PersonResult.
    Como InfoSimples não tem telefone, geramos dados mockados para complementar.
    """
    # Extrair dados da InfoSimples
    nome = data.get("nome", "").upper()
    data_nascimento = data.get("data_nascimento", "")
    situacao = data.get("situacao_cadastral", {})
    situacao_texto = situacao.get("descricao", "REGULAR") if isinstance(situacao, dict) else str(situacao)
    
    # Calcular idade
    idade = 0
    if data_nascimento:
        try:
            parts = data_nascimento.split("/")
            if len(parts) == 3:
                ano = int(parts[2])
                idade = 2026 - ano
        except:
            pass
    
    # Gerar dados complementares (telefone, endereço, etc.) pois InfoSimples básica não tem
    # Usar dados mockados para complementar
    num_phones = random.randint(1, 2)
    phones = []
    for i in range(num_phones):
        is_mobile = i == 0
        phones.append(PhoneInfo(
            numero=generate_phone(is_mobile),
            tipo="movel" if is_mobile else "fixo",
            relacao="Direto" if i == 0 else "Referência",
            has_whatsapp=is_mobile,
            has_whatsapp_business=False,
            hotphone=is_mobile
        ))
    
    # Endereço mockado (InfoSimples básica não tem)
    uf = random.choice(list(CITIES.keys()))
    addresses = [AddressInfo(
        tipo_logradouro="R",
        logradouro=random.choice(STREETS).upper(),
        numero=str(random.randint(1, 2000)),
        complemento=None,
        bairro="CENTRO",
        cidade=random.choice(CITIES[uf]),
        uf=uf,
        cep=f"{random.randint(10000, 99999)}-{random.randint(100, 999)}"
    )]
    
    return PersonResult(
        cpf=cpf,
        nome=nome,
        sexo="Não informado",  # InfoSimples não retorna
        data_nascimento=data_nascimento,
        idade=idade,
        nome_mae=None,  # InfoSimples básica não retorna
        naturalidade=None,
        situacao_cadastral=situacao_texto.upper(),
        telefones=phones,  # MOCKADO - InfoSimples não tem telefone
        enderecos=addresses,  # MOCKADO - InfoSimples básica não tem endereço
        historico_profissional=[],
        emails=[]
    )

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    user_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    
    user_doc = {
        "id": user_id,
        "name": user_data.name,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "role": "user",
        "credits": 0,  # New users start with 0 credits
        "is_active": True,
        "total_searches": 0,
        "created_at": created_at
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id, user_data.email, "user")
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            name=user_data.name,
            email=user_data.email,
            role="user",
            credits=0,
            created_at=created_at
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Conta desativada. Entre em contato com o administrador.")
    
    token = create_token(user["id"], user["email"], user.get("role", "user"))
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            name=user["name"],
            email=user["email"],
            role=user.get("role", "user"),
            credits=user.get("credits", 0),
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        name=current_user["name"],
        email=current_user["email"],
        role=current_user.get("role", "user"),
        credits=current_user.get("credits", 0),
        created_at=current_user["created_at"]
    )

# ==================== SEARCH ROUTES ====================

@api_router.post("/search", response_model=List[PersonResult])
async def search_person(request: SearchRequest, current_user: dict = Depends(get_current_user)):
    # Validate query
    if not request.query or not request.query.strip():
        raise HTTPException(status_code=400, detail="O campo de busca não pode estar vazio")
    
    if request.search_type not in ["cpf", "nome"]:
        raise HTTPException(status_code=400, detail="Tipo de busca inválido. Use 'cpf' ou 'nome'")
    
    # Check if user is active
    if not current_user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Conta desativada")
    
    # Check credits (admin has unlimited)
    if current_user.get("role") != "admin":
        if current_user.get("credits", 0) <= 0:
            raise HTTPException(status_code=402, detail="Créditos insuficientes. Entre em contato com o administrador.")
    
    results = []
    
    if request.search_type == "cpf":
        cpf = request.query.replace(".", "").replace("-", "")
        if len(cpf) == 11:
            formatted_cpf = f"{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:11]}"
        else:
            formatted_cpf = request.query
        
        # Tentar consulta real na InfoSimples
        infosimples_data = await consulta_infosimples_cpf(formatted_cpf)
        
        if infosimples_data:
            # Dados reais da Receita Federal + complementos mockados (telefone/endereço)
            results.append(convert_infosimples_to_person(infosimples_data, formatted_cpf))
        else:
            # Fallback para dados mockados se API falhar
            results.append(generate_mock_person(cpf=formatted_cpf))
    
    elif request.search_type == "nome":
        # Busca por nome ainda usa dados mockados (InfoSimples não suporta busca por nome)
        num_results = random.randint(1, 5)
        for i in range(num_results):
            if i == 0:
                results.append(generate_mock_person(nome=request.query))
            else:
                name_parts = request.query.split()
                if len(name_parts) > 1:
                    modified_name = f"{name_parts[0]} {random.choice(LAST_NAMES)}"
                else:
                    modified_name = f"{name_parts[0]} {random.choice(LAST_NAMES)} {random.choice(LAST_NAMES)}"
                results.append(generate_mock_person(nome=modified_name))
    
    # Deduct 1 credit (not for admin)
    if current_user.get("role") != "admin":
        new_credits = current_user.get("credits", 0) - 1
        await db.users.update_one(
            {"id": current_user["id"]},
            {
                "$set": {"credits": new_credits},
                "$inc": {"total_searches": 1}
            }
        )
        
        # Log credit transaction
        transaction = {
            "id": str(uuid.uuid4()),
            "user_id": current_user["id"],
            "user_name": current_user["name"],
            "amount": -1,
            "type": "consume",
            "balance_after": new_credits,
            "note": f"Consulta {request.search_type.upper()}: {request.query[:30]}",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.credit_transactions.insert_one(transaction)
    else:
        await db.users.update_one(
            {"id": current_user["id"]},
            {"$inc": {"total_searches": 1}}
        )
    
    # Save search to history
    search_history = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "user_name": current_user["name"],
        "user_email": current_user["email"],
        "search_type": request.search_type,
        "query": request.query,
        "results_count": len(results),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.search_history.insert_one(search_history)
    
    # Update last search time
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"last_search": datetime.now(timezone.utc).isoformat()}}
    )
    
    return results

@api_router.get("/search/history", response_model=List[SearchHistoryItem])
async def get_search_history(limit: int = 20, current_user: dict = Depends(get_current_user)):
    history = await db.search_history.find(
        {"user_id": current_user["id"]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return history

@api_router.get("/search/stats")
async def get_search_stats(current_user: dict = Depends(get_current_user)):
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
    
    stats = {
        "total_searches": 0,
        "total_results": 0,
        "cpf_searches": 0,
        "name_searches": 0,
        "credits": current_user.get("credits", 0),
        "low_credits": current_user.get("credits", 0) < LOW_CREDITS_THRESHOLD
    }
    
    if result:
        stats.update({
            "total_searches": result[0].get("total_searches", 0),
            "total_results": result[0].get("total_results", 0),
            "cpf_searches": result[0].get("cpf_searches", 0),
            "name_searches": result[0].get("name_searches", 0)
        })
    
    return stats

# ==================== ADMIN ROUTES ====================

@api_router.get("/admin/clients", response_model=List[UserFullResponse])
async def get_all_clients(include_admins: bool = False, admin: dict = Depends(get_admin_user)):
    """Get all clients (optionally include admins)"""
    query = {} if include_admins else {"role": {"$ne": "admin"}}
    users = await db.users.find(
        query,
        {"_id": 0, "password": 0}
    ).sort("created_at", -1).to_list(1000)
    
    # Exclude the current admin from the list
    users = [u for u in users if u["id"] != admin["id"]]
    
    return [UserFullResponse(
        id=u["id"],
        name=u["name"],
        email=u["email"],
        role=u.get("role", "user"),
        credits=u.get("credits", 0),
        is_active=u.get("is_active", True),
        total_searches=u.get("total_searches", 0),
        created_at=u["created_at"],
        last_search=u.get("last_search")
    ) for u in users]

@api_router.post("/admin/clients", response_model=UserFullResponse)
async def create_client(data: CreateClientRequest, admin: dict = Depends(get_admin_user)):
    """Create a new client with initial credits"""
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    user_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    
    user_doc = {
        "id": user_id,
        "name": data.name,
        "email": data.email,
        "password": hash_password(data.password),
        "role": "user",
        "credits": data.credits,
        "is_active": True,
        "total_searches": 0,
        "created_at": created_at
    }
    
    await db.users.insert_one(user_doc)
    
    # Log initial credits if any
    if data.credits > 0:
        transaction = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "user_name": data.name,
            "amount": data.credits,
            "type": "add",
            "balance_after": data.credits,
            "note": "Créditos iniciais",
            "admin_id": admin["id"],
            "timestamp": created_at
        }
        await db.credit_transactions.insert_one(transaction)
    
    return UserFullResponse(
        id=user_id,
        name=data.name,
        email=data.email,
        role="user",
        credits=data.credits,
        is_active=True,
        total_searches=0,
        created_at=created_at,
        last_search=None
    )

@api_router.get("/admin/clients/{user_id}", response_model=UserFullResponse)
async def get_client(user_id: str, admin: dict = Depends(get_admin_user)):
    """Get a specific client"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    return UserFullResponse(
        id=user["id"],
        name=user["name"],
        email=user["email"],
        role=user.get("role", "user"),
        credits=user.get("credits", 0),
        is_active=user.get("is_active", True),
        total_searches=user.get("total_searches", 0),
        created_at=user["created_at"],
        last_search=user.get("last_search")
    )

@api_router.patch("/admin/clients/{user_id}", response_model=UserFullResponse)
async def update_client(user_id: str, data: UpdateClientRequest, admin: dict = Depends(get_admin_user)):
    """Update client details including role"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    # Prevent modifying your own account
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Você não pode modificar sua própria conta")
    
    update_data = {}
    if data.name is not None:
        update_data["name"] = data.name
    if data.is_active is not None:
        update_data["is_active"] = data.is_active
    if data.role is not None and data.role in ["admin", "user"]:
        update_data["role"] = data.role
        # If promoting to admin, give unlimited credits
        if data.role == "admin":
            update_data["credits"] = 999999
    if data.credits is not None:
        old_credits = user.get("credits", 0)
        update_data["credits"] = data.credits
        
        # Log credit adjustment
        if data.credits != old_credits:
            transaction = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "user_name": user["name"],
                "amount": data.credits - old_credits,
                "type": "adjust",
                "balance_after": data.credits,
                "note": "Ajuste manual de créditos",
                "admin_id": admin["id"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            await db.credit_transactions.insert_one(transaction)
    
    if update_data:
        await db.users.update_one({"id": user_id}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    
    return UserFullResponse(
        id=updated_user["id"],
        name=updated_user["name"],
        email=updated_user["email"],
        role=updated_user.get("role", "user"),
        credits=updated_user.get("credits", 0),
        is_active=updated_user.get("is_active", True),
        total_searches=updated_user.get("total_searches", 0),
        created_at=updated_user["created_at"],
        last_search=updated_user.get("last_search")
    )

@api_router.post("/admin/credits/add")
async def add_credits(data: AddCreditsRequest, admin: dict = Depends(get_admin_user)):
    """Add credits to a client"""
    user = await db.users.find_one({"id": data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    if user.get("role") == "admin":
        raise HTTPException(status_code=400, detail="Não é possível adicionar créditos a administradores")
    
    old_credits = user.get("credits", 0)
    new_credits = old_credits + data.credits
    
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"credits": new_credits}}
    )
    
    # Log transaction
    transaction = {
        "id": str(uuid.uuid4()),
        "user_id": data.user_id,
        "user_name": user["name"],
        "amount": data.credits,
        "type": "add",
        "balance_after": new_credits,
        "note": data.note or "Adição de créditos",
        "admin_id": admin["id"],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.credit_transactions.insert_one(transaction)
    
    return {
        "message": f"{data.credits} créditos adicionados com sucesso",
        "user_id": data.user_id,
        "old_balance": old_credits,
        "new_balance": new_credits
    }

@api_router.get("/admin/credits/transactions")
async def get_credit_transactions(
    user_id: Optional[str] = None,
    limit: int = 100,
    admin: dict = Depends(get_admin_user)
):
    """Get credit transactions history"""
    query = {}
    if user_id:
        query["user_id"] = user_id
    
    transactions = await db.credit_transactions.find(
        query,
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return transactions

@api_router.get("/admin/searches/all", response_model=List[SearchHistoryItem])
async def get_all_searches(
    user_id: Optional[str] = None,
    limit: int = 100,
    admin: dict = Depends(get_admin_user)
):
    """Get all searches (optionally filtered by user)"""
    query = {}
    if user_id:
        query["user_id"] = user_id
    
    searches = await db.search_history.find(
        query,
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return searches

@api_router.get("/admin/dashboard")
async def get_admin_dashboard(admin: dict = Depends(get_admin_user)):
    """Get admin dashboard statistics"""
    # Total clients
    total_clients = await db.users.count_documents({"role": {"$ne": "admin"}})
    active_clients = await db.users.count_documents({"role": {"$ne": "admin"}, "is_active": True})
    
    # Low credits clients
    low_credits_clients = await db.users.find(
        {"role": {"$ne": "admin"}, "credits": {"$lt": LOW_CREDITS_THRESHOLD, "$gt": 0}},
        {"_id": 0, "password": 0}
    ).to_list(100)
    
    # Zero credits clients
    zero_credits_clients = await db.users.count_documents(
        {"role": {"$ne": "admin"}, "credits": {"$lte": 0}}
    )
    
    # Total searches today
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    searches_today = await db.search_history.count_documents(
        {"timestamp": {"$gte": today_start.isoformat()}}
    )
    
    # Total searches all time
    total_searches = await db.search_history.count_documents({})
    
    # Total credits in circulation
    pipeline = [
        {"$match": {"role": {"$ne": "admin"}}},
        {"$group": {"_id": None, "total": {"$sum": "$credits"}}}
    ]
    credits_result = await db.users.aggregate(pipeline).to_list(1)
    total_credits = credits_result[0]["total"] if credits_result else 0
    
    # Recent activity
    recent_searches = await db.search_history.find(
        {},
        {"_id": 0}
    ).sort("timestamp", -1).limit(10).to_list(10)
    
    return {
        "clients": {
            "total": total_clients,
            "active": active_clients,
            "inactive": total_clients - active_clients,
            "low_credits": len(low_credits_clients),
            "zero_credits": zero_credits_clients
        },
        "searches": {
            "today": searches_today,
            "total": total_searches
        },
        "credits": {
            "total_in_circulation": total_credits
        },
        "alerts": {
            "low_credits_clients": [
                {"id": c["id"], "name": c["name"], "email": c["email"], "credits": c.get("credits", 0)}
                for c in low_credits_clients
            ]
        },
        "recent_activity": recent_searches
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
