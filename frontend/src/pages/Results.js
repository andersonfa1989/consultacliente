import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Separator } from '../components/ui/separator';
import { toast } from 'sonner';
import { 
    Search, 
    ArrowLeft, 
    User, 
    Phone, 
    MapPin, 
    Briefcase,
    Mail,
    Calendar,
    CreditCard,
    MessageCircle,
    Building2,
    Copy,
    Check,
    LogOut,
    History
} from 'lucide-react';

const Results = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [results, setResults] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchType, setSearchType] = useState('');
    const [selectedPerson, setSelectedPerson] = useState(null);
    const [copiedPhone, setCopiedPhone] = useState(null);

    useEffect(() => {
        const storedResults = sessionStorage.getItem('searchResults');
        const storedQuery = sessionStorage.getItem('searchQuery');
        const storedType = sessionStorage.getItem('searchType');

        if (storedResults) {
            const parsed = JSON.parse(storedResults);
            setResults(parsed);
            setSelectedPerson(parsed[0] || null);
        } else {
            navigate('/dashboard');
        }

        if (storedQuery) setSearchQuery(storedQuery);
        if (storedType) setSearchType(storedType);
    }, [navigate]);

    const handleLogout = () => {
        logout();
        navigate('/login');
        toast.success('Logout realizado com sucesso');
    };

    const copyToClipboard = async (text, phoneId) => {
        try {
            await navigator.clipboard.writeText(text.replace(/\D/g, ''));
            setCopiedPhone(phoneId);
            toast.success('Número copiado!');
            setTimeout(() => setCopiedPhone(null), 2000);
        } catch (err) {
            toast.error('Erro ao copiar');
        }
    };

    const openWhatsApp = (phone) => {
        const number = phone.replace(/\D/g, '');
        const fullNumber = number.startsWith('55') ? number : `55${number}`;
        window.open(`https://wa.me/${fullNumber}`, '_blank');
    };

    if (!selectedPerson) {
        return (
            <div className="min-h-screen bg-[hsl(222,47%,11%)] flex items-center justify-center">
                <div className="animate-pulse text-slate-500">Carregando...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[hsl(222,47%,11%)]">
            {/* Header */}
            <header className="glass sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-4">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate('/dashboard')}
                                className="text-slate-400 hover:text-white hover:bg-slate-800"
                                data-testid="back-btn"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-600 rounded-lg">
                                    <Search className="w-5 h-5 text-white" />
                                </div>
                                <span className="text-xl font-bold text-white tracking-tight">LOCALIZE</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <Button
                                variant="ghost"
                                onClick={() => navigate('/history')}
                                className="text-slate-400 hover:text-white hover:bg-slate-800"
                            >
                                <History className="w-4 h-4 mr-2" />
                                Histórico
                            </Button>
                            
                            <div className="flex items-center gap-3 pl-4 border-l border-slate-800">
                                <div className="text-right hidden sm:block">
                                    <p className="text-sm font-medium text-white">{user?.name}</p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleLogout}
                                    className="text-slate-400 hover:text-red-400 hover:bg-slate-800"
                                >
                                    <LogOut className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Search Info */}
                <div className="mb-6">
                    <p className="text-slate-500 text-sm">
                        Resultado da busca por {searchType === 'cpf' ? 'CPF' : 'Nome'}:
                    </p>
                    <p className="text-white font-mono text-lg">{searchQuery}</p>
                    <p className="text-slate-600 text-sm mt-1">
                        {results.length} resultado(s) encontrado(s)
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Results List (if multiple) */}
                    {results.length > 1 && (
                        <div className="lg:col-span-1">
                            <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">
                                Resultados
                            </h3>
                            <div className="space-y-2">
                                {results.map((person, index) => (
                                    <button
                                        key={index}
                                        onClick={() => setSelectedPerson(person)}
                                        className={`w-full text-left p-3 rounded-lg transition-all ${
                                            selectedPerson?.cpf === person.cpf
                                                ? 'bg-blue-600/20 border border-blue-500/30'
                                                : 'bg-slate-900 border border-slate-800 hover:border-slate-700'
                                        }`}
                                        data-testid={`result-item-${index}`}
                                    >
                                        <p className="text-white font-medium text-sm truncate">
                                            {person.nome}
                                        </p>
                                        <p className="text-slate-500 font-mono text-xs mt-1">
                                            {person.cpf}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Main Result Details */}
                    <div className={results.length > 1 ? 'lg:col-span-3' : 'lg:col-span-4'}>
                        <div className="space-y-6 animate-fade-in">
                            {/* Personal Info Card */}
                            <Card className="bg-slate-900 border-slate-800 overflow-hidden">
                                <div className="bg-gradient-to-r from-blue-600/20 to-cyan-600/20 p-6 border-b border-slate-800">
                                    <div className="flex items-start gap-4">
                                        <div className="p-3 bg-blue-600 rounded-xl">
                                            <User className="w-8 h-8 text-white" />
                                        </div>
                                        <div className="flex-1">
                                            <h2 className="text-2xl font-bold text-white" data-testid="person-name">
                                                {selectedPerson.nome}
                                            </h2>
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                <Badge variant="outline" className="bg-slate-800/50 text-slate-300 border-slate-700">
                                                    <CreditCard className="w-3 h-3 mr-1" />
                                                    <span className="font-mono">{selectedPerson.cpf}</span>
                                                </Badge>
                                                <Badge variant="outline" className={`border-0 ${
                                                    selectedPerson.situacao_cadastral === 'REGULAR' 
                                                        ? 'bg-emerald-500/10 text-emerald-400' 
                                                        : 'bg-red-500/10 text-red-400'
                                                }`}>
                                                    {selectedPerson.situacao_cadastral}
                                                </Badge>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <CardContent className="p-6">
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                        <div>
                                            <p className="data-label">Sexo</p>
                                            <p className="text-white mt-1">{selectedPerson.sexo}</p>
                                        </div>
                                        <div>
                                            <p className="data-label">Data de Nascimento</p>
                                            <p className="text-white font-mono mt-1">{selectedPerson.data_nascimento}</p>
                                        </div>
                                        <div>
                                            <p className="data-label">Idade</p>
                                            <p className="text-white font-mono mt-1">{selectedPerson.idade} anos</p>
                                        </div>
                                        <div>
                                            <p className="data-label">Naturalidade</p>
                                            <p className="text-white mt-1">{selectedPerson.naturalidade || '-'}</p>
                                        </div>
                                        {selectedPerson.nome_mae && (
                                            <div className="col-span-2">
                                                <p className="data-label">Nome da Mãe</p>
                                                <p className="text-white mt-1">{selectedPerson.nome_mae}</p>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Phones Card */}
                            <Card className="bg-slate-900 border-slate-800">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                                        <Phone className="w-5 h-5 text-blue-400" />
                                        Telefones
                                        <Badge className="ml-2 bg-blue-500/10 text-blue-400 border-0">
                                            {selectedPerson.telefones.length}
                                        </Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-0">
                                    <div className="space-y-3">
                                        {selectedPerson.telefones.map((phone, index) => (
                                            <div
                                                key={index}
                                                className={`flex items-center justify-between p-4 rounded-lg ${
                                                    phone.has_whatsapp 
                                                        ? 'bg-emerald-500/5 border border-emerald-500/20' 
                                                        : 'bg-slate-800/50 border border-slate-700/50'
                                                }`}
                                                data-testid={`phone-${index}`}
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className={`p-2 rounded-lg ${
                                                        phone.has_whatsapp 
                                                            ? 'bg-emerald-500/10 text-emerald-400' 
                                                            : 'bg-slate-700 text-slate-400'
                                                    }`}>
                                                        {phone.has_whatsapp ? (
                                                            <MessageCircle className="w-5 h-5" />
                                                        ) : (
                                                            <Phone className="w-5 h-5" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="text-white font-mono text-lg" data-testid={`phone-number-${index}`}>
                                                            {phone.numero}
                                                        </p>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className="text-xs text-slate-500 uppercase">
                                                                {phone.tipo === 'movel' ? 'Celular' : 'Fixo'}
                                                            </span>
                                                            <span className="text-slate-700">•</span>
                                                            <span className="text-xs text-slate-500">
                                                                {phone.relacao}
                                                            </span>
                                                            {phone.hotphone && (
                                                                <>
                                                                    <span className="text-slate-700">•</span>
                                                                    <Badge className="bg-amber-500/10 text-amber-400 border-0 text-xs py-0">
                                                                        Hotphone
                                                                    </Badge>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {phone.has_whatsapp && (
                                                        <Badge className="badge-whatsapp" data-testid={`whatsapp-badge-${index}`}>
                                                            <MessageCircle className="w-3 h-3" />
                                                            WhatsApp
                                                        </Badge>
                                                    )}
                                                    {phone.has_whatsapp_business && (
                                                        <Badge className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                                            Business
                                                        </Badge>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => copyToClipboard(phone.numero, index)}
                                                        className="text-slate-400 hover:text-white hover:bg-slate-700"
                                                        data-testid={`copy-phone-${index}`}
                                                    >
                                                        {copiedPhone === index ? (
                                                            <Check className="w-4 h-4 text-emerald-400" />
                                                        ) : (
                                                            <Copy className="w-4 h-4" />
                                                        )}
                                                    </Button>
                                                    {phone.has_whatsapp && (
                                                        <Button
                                                            onClick={() => openWhatsApp(phone.numero)}
                                                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                                            data-testid={`open-whatsapp-${index}`}
                                                        >
                                                            <MessageCircle className="w-4 h-4 mr-2" />
                                                            Abrir
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Addresses Card */}
                            <Card className="bg-slate-900 border-slate-800">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                                        <MapPin className="w-5 h-5 text-blue-400" />
                                        Endereços
                                        <Badge className="ml-2 bg-blue-500/10 text-blue-400 border-0">
                                            {selectedPerson.enderecos.length}
                                        </Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-0">
                                    <div className="space-y-3">
                                        {selectedPerson.enderecos.map((address, index) => (
                                            <div
                                                key={index}
                                                className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50"
                                                data-testid={`address-${index}`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2 bg-slate-700 rounded-lg text-slate-400">
                                                        <MapPin className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-white">
                                                            {address.tipo_logradouro}. {address.logradouro}, {address.numero}
                                                            {address.complemento && ` - ${address.complemento}`}
                                                        </p>
                                                        <p className="text-slate-400 text-sm mt-1">
                                                            {address.bairro} - {address.cidade}/{address.uf}
                                                        </p>
                                                        <p className="text-slate-500 font-mono text-sm mt-1">
                                                            CEP: {address.cep}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Work History Card */}
                            {selectedPerson.historico_profissional.length > 0 && (
                                <Card className="bg-slate-900 border-slate-800">
                                    <CardHeader className="pb-3">
                                        <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                                            <Briefcase className="w-5 h-5 text-blue-400" />
                                            Histórico Profissional
                                            <Badge className="ml-2 bg-blue-500/10 text-blue-400 border-0">
                                                {selectedPerson.historico_profissional.length}
                                            </Badge>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        <div className="space-y-3">
                                            {selectedPerson.historico_profissional.map((work, index) => (
                                                <div
                                                    key={index}
                                                    className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50"
                                                    data-testid={`work-${index}`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className="p-2 bg-slate-700 rounded-lg text-slate-400">
                                                            <Building2 className="w-4 h-4" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="text-white font-medium">
                                                                {work.razao_social}
                                                            </p>
                                                            <p className="text-slate-500 font-mono text-xs mt-0.5">
                                                                CNPJ: {work.cnpj}
                                                            </p>
                                                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
                                                                {work.cargo && (
                                                                    <span className="text-slate-400">
                                                                        <span className="text-slate-600">Cargo:</span> {work.cargo}
                                                                    </span>
                                                                )}
                                                                {work.setor && (
                                                                    <span className="text-slate-400">
                                                                        <span className="text-slate-600">Setor:</span> {work.setor}
                                                                    </span>
                                                                )}
                                                                {work.faixa_salarial && (
                                                                    <span className="text-slate-400">
                                                                        <span className="text-slate-600">Faixa:</span> {work.faixa_salarial}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {work.data_registro && (
                                                            <div className="text-right">
                                                                <p className="data-label">Registro</p>
                                                                <p className="text-slate-400 font-mono text-sm">
                                                                    {work.data_registro}
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Emails Card */}
                            {selectedPerson.emails.length > 0 && (
                                <Card className="bg-slate-900 border-slate-800">
                                    <CardHeader className="pb-3">
                                        <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                                            <Mail className="w-5 h-5 text-blue-400" />
                                            E-mails
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        <div className="space-y-2">
                                            {selectedPerson.emails.map((email, index) => (
                                                <div
                                                    key={index}
                                                    className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg"
                                                    data-testid={`email-${index}`}
                                                >
                                                    <Mail className="w-4 h-4 text-slate-500" />
                                                    <span className="text-white font-mono">{email}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Actions */}
                            <div className="flex justify-center pt-4">
                                <Button
                                    onClick={() => navigate('/dashboard')}
                                    className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20"
                                    data-testid="new-search-btn"
                                >
                                    <Search className="w-4 h-4 mr-2" />
                                    Nova Consulta
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Results;
