import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { 
    Search, 
    ArrowLeft, 
    User, 
    CreditCard, 
    History, 
    LogOut, 
    Calendar,
    Clock,
    ChevronRight,
    Loader2
} from 'lucide-react';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const SearchHistory = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [reSearching, setReSearching] = useState(null);

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            const response = await axios.get(`${API_URL}/search/history?limit=50`);
            setHistory(response.data);
        } catch (error) {
            toast.error('Erro ao carregar histórico');
        } finally {
            setLoading(false);
        }
    };

    const handleReSearch = async (item) => {
        setReSearching(item.id);
        
        try {
            const response = await axios.post(`${API_URL}/search`, {
                search_type: item.search_type,
                query: item.query
            });

            sessionStorage.setItem('searchResults', JSON.stringify(response.data));
            sessionStorage.setItem('searchQuery', item.query);
            sessionStorage.setItem('searchType', item.search_type);

            navigate('/results');
        } catch (error) {
            toast.error('Erro ao realizar consulta');
        } finally {
            setReSearching(null);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
        toast.success('Logout realizado com sucesso');
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    // Group history by date
    const groupedHistory = history.reduce((groups, item) => {
        const date = formatDate(item.timestamp);
        if (!groups[date]) {
            groups[date] = [];
        }
        groups[date].push(item);
        return groups;
    }, {});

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

                        <div className="flex items-center gap-3 pl-4 border-l border-slate-800">
                            <div className="text-right hidden sm:block">
                                <p className="text-sm font-medium text-white">{user?.name}</p>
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
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                            <History className="w-7 h-7 text-blue-400" />
                            Histórico de Consultas
                        </h1>
                        <p className="text-slate-500 mt-1">
                            Suas últimas 50 consultas realizadas
                        </p>
                    </div>
                    <Button
                        onClick={() => navigate('/dashboard')}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        data-testid="new-search-btn"
                    >
                        <Search className="w-4 h-4 mr-2" />
                        Nova Consulta
                    </Button>
                </div>

                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                                <div className="flex items-center gap-4">
                                    <div className="skeleton w-10 h-10 rounded-lg" />
                                    <div className="flex-1 space-y-2">
                                        <div className="skeleton h-4 w-1/3" />
                                        <div className="skeleton h-3 w-1/4" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : history.length === 0 ? (
                    <Card className="bg-slate-900 border-slate-800">
                        <CardContent className="p-12 text-center">
                            <History className="w-16 h-16 text-slate-700 mx-auto mb-4" />
                            <h3 className="text-lg font-medium text-white mb-2">
                                Nenhuma consulta realizada
                            </h3>
                            <p className="text-slate-500 mb-6">
                                Suas consultas aparecerão aqui
                            </p>
                            <Button
                                onClick={() => navigate('/dashboard')}
                                className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                                <Search className="w-4 h-4 mr-2" />
                                Fazer primeira consulta
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-6">
                        {Object.entries(groupedHistory).map(([date, items]) => (
                            <div key={date}>
                                <div className="flex items-center gap-2 mb-3">
                                    <Calendar className="w-4 h-4 text-slate-500" />
                                    <h3 className="text-sm font-medium text-slate-400">
                                        {date}
                                    </h3>
                                    <Badge className="bg-slate-800 text-slate-400 border-0 text-xs">
                                        {items.length} consulta(s)
                                    </Badge>
                                </div>
                                
                                <Card className="bg-slate-900 border-slate-800">
                                    <CardContent className="p-0 divide-y divide-slate-800">
                                        {items.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center gap-4 p-4 hover:bg-slate-800/50 transition-colors group"
                                                data-testid={`history-item-${item.id}`}
                                            >
                                                <div className={`p-2.5 rounded-lg ${
                                                    item.search_type === 'cpf' 
                                                        ? 'bg-blue-500/10 text-blue-400' 
                                                        : 'bg-cyan-500/10 text-cyan-400'
                                                }`}>
                                                    {item.search_type === 'cpf' ? (
                                                        <CreditCard className="w-5 h-5" />
                                                    ) : (
                                                        <User className="w-5 h-5" />
                                                    )}
                                                </div>
                                                
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-mono text-white truncate">
                                                        {item.query}
                                                    </p>
                                                    <div className="flex items-center gap-3 mt-1">
                                                        <span className="text-xs text-slate-500 flex items-center gap-1">
                                                            <Clock className="w-3 h-3" />
                                                            {formatTime(item.timestamp)}
                                                        </span>
                                                        <Badge className={`text-xs py-0 ${
                                                            item.results_count > 0
                                                                ? 'bg-emerald-500/10 text-emerald-400 border-0'
                                                                : 'bg-slate-800 text-slate-500 border-0'
                                                        }`}>
                                                            {item.results_count} resultado(s)
                                                        </Badge>
                                                    </div>
                                                </div>
                                                
                                                <Button
                                                    variant="ghost"
                                                    onClick={() => handleReSearch(item)}
                                                    disabled={reSearching === item.id}
                                                    className="text-slate-400 hover:text-white hover:bg-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    data-testid={`research-btn-${item.id}`}
                                                >
                                                    {reSearching === item.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <>
                                                            Consultar novamente
                                                            <ChevronRight className="w-4 h-4 ml-1" />
                                                        </>
                                                    )}
                                                </Button>
                                            </div>
                                        ))}
                                    </CardContent>
                                </Card>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
};

export default SearchHistory;
