import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { 
    Search, 
    User, 
    CreditCard, 
    History, 
    LogOut, 
    Loader2,
    Phone,
    MapPin,
    ChevronRight,
    BarChart3,
    Coins,
    AlertTriangle,
    Settings
} from 'lucide-react';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Dashboard = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [searchType, setSearchType] = useState('cpf');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [recentSearches, setRecentSearches] = useState([]);
    const [stats, setStats] = useState(null);
    const [loadingHistory, setLoadingHistory] = useState(true);

    useEffect(() => {
        fetchRecentSearches();
        fetchStats();
    }, []);

    const fetchRecentSearches = async () => {
        try {
            const response = await axios.get(`${API_URL}/search/history?limit=5`);
            setRecentSearches(response.data);
        } catch (error) {
            console.error('Error fetching history:', error);
        } finally {
            setLoadingHistory(false);
        }
    };

    const fetchStats = async () => {
        try {
            const response = await axios.get(`${API_URL}/search/stats`);
            setStats(response.data);
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const formatCPF = (value) => {
        const numbers = value.replace(/\D/g, '');
        if (numbers.length <= 3) return numbers;
        if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
        if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
        return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
    };

    const handleQueryChange = (e) => {
        const value = e.target.value;
        if (searchType === 'cpf') {
            setSearchQuery(formatCPF(value));
        } else {
            setSearchQuery(value);
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        
        if (!searchQuery.trim()) {
            toast.error('Digite o CPF ou nome para buscar');
            return;
        }

        if (searchType === 'cpf') {
            const cpfNumbers = searchQuery.replace(/\D/g, '');
            if (cpfNumbers.length !== 11) {
                toast.error('CPF deve ter 11 dígitos');
                return;
            }
        }

        setLoading(true);

        try {
            const response = await axios.post(`${API_URL}/search`, {
                search_type: searchType,
                query: searchQuery
            });

            // Store results in sessionStorage for the results page
            sessionStorage.setItem('searchResults', JSON.stringify(response.data));
            sessionStorage.setItem('searchQuery', searchQuery);
            sessionStorage.setItem('searchType', searchType);

            navigate('/results');
        } catch (error) {
            const message = error.response?.data?.detail || 'Erro ao realizar consulta';
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
        toast.success('Logout realizado com sucesso');
    };

    // Check if user has low credits
    const isLowCredits = stats?.credits !== undefined && stats?.credits < 10 && user?.role !== 'admin';
    const hasNoCredits = stats?.credits !== undefined && stats?.credits <= 0 && user?.role !== 'admin';

    return (
        <div className="min-h-screen bg-[hsl(222,47%,11%)]">
            {/* Header */}
            <header className="glass sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-600 rounded-lg">
                                <Search className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold text-white tracking-tight">LOCALIZE</span>
                            {user?.role === 'admin' && (
                                <Badge className="bg-amber-500/20 text-amber-400 border-0">ADMIN</Badge>
                            )}
                        </div>

                        <div className="flex items-center gap-4">
                            {user?.role === 'admin' && (
                                <Button
                                    variant="ghost"
                                    onClick={() => navigate('/admin')}
                                    className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
                                    data-testid="admin-nav-btn"
                                >
                                    <Settings className="w-4 h-4 mr-2" />
                                    Admin
                                </Button>
                            )}
                            <Button
                                variant="ghost"
                                onClick={() => navigate('/history')}
                                className="text-slate-400 hover:text-white hover:bg-slate-800"
                                data-testid="history-nav-btn"
                            >
                                <History className="w-4 h-4 mr-2" />
                                Histórico
                            </Button>
                            
                            <div className="flex items-center gap-3 pl-4 border-l border-slate-800">
                                {user?.role !== 'admin' && (
                                    <div className={`px-3 py-1 rounded-full text-sm font-mono font-bold ${
                                        hasNoCredits ? 'bg-red-500/20 text-red-400' :
                                        isLowCredits ? 'bg-amber-500/20 text-amber-400' :
                                        'bg-emerald-500/20 text-emerald-400'
                                    }`}>
                                        <Coins className="w-3 h-3 inline mr-1" />
                                        {stats?.credits ?? 0}
                                    </div>
                                )}
                                <div className="text-right hidden sm:block">
                                    <p className="text-sm font-medium text-white">{user?.name}</p>
                                    <p className="text-xs text-slate-500">{user?.email}</p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleLogout}
                                    className="text-slate-400 hover:text-red-400 hover:bg-slate-800"
                                    data-testid="logout-btn"
                                >
                                    <LogOut className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Credits Warning */}
                {hasNoCredits && (
                    <Card className="bg-red-500/10 border-red-500/20 mb-6">
                        <CardContent className="p-4 flex items-center gap-3">
                            <AlertTriangle className="w-5 h-5 text-red-400" />
                            <div>
                                <p className="text-red-400 font-medium">Sem créditos disponíveis</p>
                                <p className="text-red-400/70 text-sm">Entre em contato com o administrador para adicionar créditos.</p>
                            </div>
                        </CardContent>
                    </Card>
                )}
                {isLowCredits && !hasNoCredits && (
                    <Card className="bg-amber-500/10 border-amber-500/20 mb-6">
                        <CardContent className="p-4 flex items-center gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-400" />
                            <div>
                                <p className="text-amber-400 font-medium">Créditos baixos: {stats?.credits} restantes</p>
                                <p className="text-amber-400/70 text-sm">Considere solicitar mais créditos ao administrador.</p>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Search Hero */}
                <div className="relative mb-8">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-cyan-500/10 rounded-2xl blur-xl" />
                    <Card className="relative bg-slate-900/80 border-slate-800 overflow-hidden">
                        <CardContent className="p-8">
                            <h2 className="text-2xl font-bold text-white mb-2">
                                Consultar Pessoa
                            </h2>
                            <p className="text-slate-400 mb-6">
                                Busque por CPF ou Nome Completo para encontrar informações de contato
                            </p>

                            <form onSubmit={handleSearch} className="space-y-4">
                                {/* Search Type Tabs */}
                                <div className="flex gap-2 p-1 bg-slate-950/50 rounded-lg w-fit">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchType('cpf');
                                            setSearchQuery('');
                                        }}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                            searchType === 'cpf'
                                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                        data-testid="search-type-cpf"
                                    >
                                        <CreditCard className="w-4 h-4" />
                                        CPF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchType('nome');
                                            setSearchQuery('');
                                        }}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                            searchType === 'nome'
                                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                        data-testid="search-type-nome"
                                    >
                                        <User className="w-4 h-4" />
                                        Nome
                                    </button>
                                </div>

                                {/* Search Input */}
                                <div className="flex gap-3">
                                    <div className="flex-1 relative">
                                        <Input
                                            type="text"
                                            placeholder={searchType === 'cpf' ? '000.000.000-00' : 'Nome completo da pessoa'}
                                            value={searchQuery}
                                            onChange={handleQueryChange}
                                            maxLength={searchType === 'cpf' ? 14 : 100}
                                            className="search-hero font-mono"
                                            data-testid="search-input"
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={loading}
                                        className="px-8 bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-lg shadow-blue-500/20 h-auto"
                                        data-testid="search-submit-btn"
                                    >
                                        {loading ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            <>
                                                <Search className="w-5 h-5 mr-2" />
                                                Buscar
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                {/* Stats and Recent Searches Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Stats Cards */}
                    <div className="lg:col-span-1 space-y-4">
                        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                            <BarChart3 className="w-5 h-5 text-blue-400" />
                            Estatísticas
                        </h3>
                        
                        <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
                            <Card className="bg-slate-900 border-slate-800">
                                <CardContent className="p-4">
                                    <p className="data-label mb-1">Total de Consultas</p>
                                    <p className="text-3xl font-bold text-white font-mono">
                                        {stats?.total_searches || 0}
                                    </p>
                                </CardContent>
                            </Card>
                            
                            <Card className="bg-slate-900 border-slate-800">
                                <CardContent className="p-4">
                                    <p className="data-label mb-1">Resultados Encontrados</p>
                                    <p className="text-3xl font-bold text-emerald-400 font-mono">
                                        {stats?.total_results || 0}
                                    </p>
                                </CardContent>
                            </Card>

                            <Card className="bg-slate-900 border-slate-800">
                                <CardContent className="p-4">
                                    <p className="data-label mb-1">Consultas por CPF</p>
                                    <p className="text-2xl font-bold text-blue-400 font-mono">
                                        {stats?.cpf_searches || 0}
                                    </p>
                                </CardContent>
                            </Card>

                            <Card className="bg-slate-900 border-slate-800">
                                <CardContent className="p-4">
                                    <p className="data-label mb-1">Consultas por Nome</p>
                                    <p className="text-2xl font-bold text-cyan-400 font-mono">
                                        {stats?.name_searches || 0}
                                    </p>
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    {/* Recent Searches */}
                    <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <History className="w-5 h-5 text-blue-400" />
                                Consultas Recentes
                            </h3>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate('/history')}
                                className="text-slate-400 hover:text-white"
                            >
                                Ver todas
                                <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>

                        <Card className="bg-slate-900 border-slate-800">
                            <CardContent className="p-0">
                                {loadingHistory ? (
                                    <div className="p-8 space-y-4">
                                        {[1, 2, 3].map((i) => (
                                            <div key={i} className="flex items-center gap-4">
                                                <div className="skeleton w-10 h-10 rounded-lg" />
                                                <div className="flex-1 space-y-2">
                                                    <div className="skeleton h-4 w-1/3" />
                                                    <div className="skeleton h-3 w-1/4" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : recentSearches.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <Search className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                                        <p className="text-slate-500">Nenhuma consulta realizada</p>
                                        <p className="text-slate-600 text-sm">
                                            Faça sua primeira busca acima
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-800">
                                        {recentSearches.map((search) => (
                                            <div
                                                key={search.id}
                                                className="flex items-center gap-4 p-4 hover:bg-slate-800/50 transition-colors cursor-pointer"
                                                onClick={() => {
                                                    setSearchType(search.search_type);
                                                    setSearchQuery(search.query);
                                                }}
                                                data-testid={`recent-search-${search.id}`}
                                            >
                                                <div className={`p-2.5 rounded-lg ${
                                                    search.search_type === 'cpf' 
                                                        ? 'bg-blue-500/10 text-blue-400' 
                                                        : 'bg-cyan-500/10 text-cyan-400'
                                                }`}>
                                                    {search.search_type === 'cpf' ? (
                                                        <CreditCard className="w-5 h-5" />
                                                    ) : (
                                                        <User className="w-5 h-5" />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-mono text-white truncate">
                                                        {search.query}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {search.results_count} resultado(s) • {new Date(search.timestamp).toLocaleDateString('pt-BR')}
                                                    </p>
                                                </div>
                                                <ChevronRight className="w-4 h-4 text-slate-600" />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Dashboard;
