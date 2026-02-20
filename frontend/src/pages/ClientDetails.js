import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { 
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose
} from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { 
    ArrowLeft,
    User,
    CreditCard,
    History,
    Plus,
    Minus,
    Mail,
    Calendar,
    Search,
    Loader2,
    ToggleLeft,
    ToggleRight,
    LogOut,
    Coins,
    Clock,
    TrendingDown,
    TrendingUp
} from 'lucide-react';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ClientDetails = () => {
    const { clientId } = useParams();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [client, setClient] = useState(null);
    const [searches, setSearches] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddCredits, setShowAddCredits] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [creditsToAdd, setCreditsToAdd] = useState({ amount: 0, note: '' });
    const [activeTab, setActiveTab] = useState('searches');

    useEffect(() => {
        if (user?.role !== 'admin') {
            navigate('/dashboard');
            return;
        }
        fetchData();
    }, [user, navigate, clientId]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [clientRes, searchesRes, transactionsRes] = await Promise.all([
                axios.get(`${API_URL}/admin/clients/${clientId}`),
                axios.get(`${API_URL}/admin/searches/all?user_id=${clientId}&limit=50`),
                axios.get(`${API_URL}/admin/credits/transactions?user_id=${clientId}&limit=50`)
            ]);
            setClient(clientRes.data);
            setSearches(searchesRes.data);
            setTransactions(transactionsRes.data);
        } catch (error) {
            toast.error('Erro ao carregar dados do cliente');
            navigate('/admin');
        } finally {
            setLoading(false);
        }
    };

    const handleAddCredits = async (e) => {
        e.preventDefault();
        setFormLoading(true);
        try {
            await axios.post(`${API_URL}/admin/credits/add`, {
                user_id: clientId,
                credits: parseInt(creditsToAdd.amount),
                note: creditsToAdd.note
            });
            toast.success(`${creditsToAdd.amount} créditos adicionados!`);
            setShowAddCredits(false);
            setCreditsToAdd({ amount: 0, note: '' });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Erro ao adicionar créditos');
        } finally {
            setFormLoading(false);
        }
    };

    const handleToggleActive = async () => {
        try {
            await axios.patch(`${API_URL}/admin/clients/${clientId}`, {
                is_active: !client.is_active
            });
            toast.success(`Cliente ${!client.is_active ? 'ativado' : 'desativado'}`);
            fetchData();
        } catch (error) {
            toast.error('Erro ao atualizar cliente');
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[hsl(222,47%,11%)] flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
            </div>
        );
    }

    if (!client) {
        return null;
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
                                onClick={() => navigate('/admin')}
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
                                <Badge className="bg-amber-500/20 text-amber-400 border-0">ADMIN</Badge>
                            </div>
                        </div>

                        <Button
                            variant="ghost"
                            onClick={() => { logout(); navigate('/login'); }}
                            className="text-slate-400 hover:text-red-400"
                        >
                            <LogOut className="w-4 h-4 mr-2" />
                            Sair
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Client Header */}
                <Card className="bg-slate-900 border-slate-800 mb-6">
                    <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-4">
                                <div className="p-4 bg-blue-600/20 rounded-xl">
                                    <User className="w-8 h-8 text-blue-400" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h1 className="text-2xl font-bold text-white">{client.name}</h1>
                                        <Badge className={client.is_active 
                                            ? "bg-emerald-500/10 text-emerald-400 border-0"
                                            : "bg-red-500/10 text-red-400 border-0"
                                        }>
                                            {client.is_active ? 'Ativo' : 'Inativo'}
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-4 mt-2 text-slate-400">
                                        <span className="flex items-center gap-1">
                                            <Mail className="w-4 h-4" />
                                            {client.email}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-4 h-4" />
                                            Desde {formatDate(client.created_at).split(' ')[0]}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    onClick={handleToggleActive}
                                    variant="outline"
                                    className={client.is_active
                                        ? "border-red-500/30 text-red-400 hover:bg-red-500/10"
                                        : "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                                    }
                                    data-testid="toggle-active-btn"
                                >
                                    {client.is_active ? (
                                        <>
                                            <ToggleRight className="w-4 h-4 mr-2" />
                                            Desativar
                                        </>
                                    ) : (
                                        <>
                                            <ToggleLeft className="w-4 h-4 mr-2" />
                                            Ativar
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800">
                            <div className="text-center p-4 bg-slate-800/50 rounded-lg">
                                <p className="text-slate-500 text-xs uppercase mb-1">Créditos</p>
                                <p className={`text-3xl font-bold font-mono ${
                                    client.credits <= 0 ? 'text-red-400' :
                                    client.credits < 10 ? 'text-amber-400' : 'text-emerald-400'
                                }`}>
                                    {client.credits}
                                </p>
                            </div>
                            <div className="text-center p-4 bg-slate-800/50 rounded-lg">
                                <p className="text-slate-500 text-xs uppercase mb-1">Total Consultas</p>
                                <p className="text-3xl font-bold font-mono text-blue-400">
                                    {client.total_searches}
                                </p>
                            </div>
                            <div className="text-center p-4 bg-slate-800/50 rounded-lg">
                                <p className="text-slate-500 text-xs uppercase mb-1">Última Consulta</p>
                                <p className="text-sm text-slate-300">
                                    {client.last_search ? formatDate(client.last_search) : 'Nunca'}
                                </p>
                            </div>
                            <div className="text-center p-4 bg-slate-800/50 rounded-lg">
                                <Button
                                    onClick={() => setShowAddCredits(true)}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                                    data-testid="add-credits-btn"
                                >
                                    <Plus className="w-4 h-4 mr-2" />
                                    Adicionar Créditos
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Tabs */}
                <div className="flex gap-2 mb-4">
                    <Button
                        onClick={() => setActiveTab('searches')}
                        variant={activeTab === 'searches' ? 'default' : 'ghost'}
                        className={activeTab === 'searches' 
                            ? 'bg-blue-600' 
                            : 'text-slate-400 hover:text-white'
                        }
                        data-testid="tab-searches"
                    >
                        <History className="w-4 h-4 mr-2" />
                        Consultas ({searches.length})
                    </Button>
                    <Button
                        onClick={() => setActiveTab('transactions')}
                        variant={activeTab === 'transactions' ? 'default' : 'ghost'}
                        className={activeTab === 'transactions' 
                            ? 'bg-blue-600' 
                            : 'text-slate-400 hover:text-white'
                        }
                        data-testid="tab-transactions"
                    >
                        <Coins className="w-4 h-4 mr-2" />
                        Transações ({transactions.length})
                    </Button>
                </div>

                {/* Content */}
                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-0">
                        {activeTab === 'searches' ? (
                            searches.length === 0 ? (
                                <div className="p-8 text-center">
                                    <Search className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                                    <p className="text-slate-500">Nenhuma consulta realizada</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-800">
                                    {searches.map((search) => (
                                        <div key={search.id} className="p-4 hover:bg-slate-800/50">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <Badge className={`${
                                                        search.search_type === 'cpf' 
                                                            ? 'bg-blue-500/10 text-blue-400 border-0' 
                                                            : 'bg-cyan-500/10 text-cyan-400 border-0'
                                                    }`}>
                                                        {search.search_type.toUpperCase()}
                                                    </Badge>
                                                    <p className="text-white font-mono">{search.query}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-slate-500 text-sm">
                                                        {search.results_count} resultado(s)
                                                    </p>
                                                    <p className="text-slate-600 text-xs">
                                                        {formatDate(search.timestamp)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        ) : (
                            transactions.length === 0 ? (
                                <div className="p-8 text-center">
                                    <Coins className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                                    <p className="text-slate-500">Nenhuma transação</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-800">
                                    {transactions.map((tx) => (
                                        <div key={tx.id} className="p-4 hover:bg-slate-800/50">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2 rounded-lg ${
                                                        tx.amount > 0 
                                                            ? 'bg-emerald-500/10 text-emerald-400' 
                                                            : 'bg-red-500/10 text-red-400'
                                                    }`}>
                                                        {tx.amount > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                                    </div>
                                                    <div>
                                                        <p className={`font-mono font-bold ${
                                                            tx.amount > 0 ? 'text-emerald-400' : 'text-red-400'
                                                        }`}>
                                                            {tx.amount > 0 ? '+' : ''}{tx.amount} créditos
                                                        </p>
                                                        <p className="text-slate-500 text-sm">{tx.note || tx.type}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-slate-400 text-sm font-mono">
                                                        Saldo: {tx.balance_after}
                                                    </p>
                                                    <p className="text-slate-600 text-xs">
                                                        {formatDate(tx.timestamp)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        )}
                    </CardContent>
                </Card>
            </main>

            {/* Add Credits Dialog */}
            <Dialog open={showAddCredits} onOpenChange={setShowAddCredits}>
                <DialogContent className="bg-slate-900 border-slate-800">
                    <DialogHeader>
                        <DialogTitle className="text-white">Adicionar Créditos</DialogTitle>
                        <DialogDescription className="text-slate-400">
                            Adicionar créditos para {client.name}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddCredits} className="space-y-4">
                        <div className="p-4 bg-slate-800/50 rounded-lg">
                            <p className="text-slate-400 text-sm">Saldo atual</p>
                            <p className="text-2xl font-bold text-white font-mono">
                                {client.credits} créditos
                            </p>
                        </div>
                        <div>
                            <Label className="text-slate-300">Quantidade de Créditos</Label>
                            <Input
                                type="number"
                                min="1"
                                value={creditsToAdd.amount}
                                onChange={(e) => setCreditsToAdd({...creditsToAdd, amount: e.target.value})}
                                required
                                className="bg-slate-950 border-slate-800 text-white"
                                data-testid="credits-amount-input"
                            />
                        </div>
                        <div>
                            <Label className="text-slate-300">Observação (opcional)</Label>
                            <Input
                                value={creditsToAdd.note}
                                onChange={(e) => setCreditsToAdd({...creditsToAdd, note: e.target.value})}
                                placeholder="Ex: Pagamento PIX"
                                className="bg-slate-950 border-slate-800 text-white"
                                data-testid="credits-note-input"
                            />
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="ghost" className="text-slate-400">
                                    Cancelar
                                </Button>
                            </DialogClose>
                            <Button type="submit" disabled={formLoading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="submit-credits-btn">
                                {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                                    <>
                                        <Plus className="w-4 h-4 mr-2" />
                                        Adicionar
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ClientDetails;
