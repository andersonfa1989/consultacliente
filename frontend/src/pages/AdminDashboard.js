import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
    DialogTrigger,
    DialogFooter,
    DialogClose
} from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { 
    Search, 
    Users, 
    CreditCard, 
    BarChart3, 
    LogOut, 
    Plus,
    AlertTriangle,
    Activity,
    UserPlus,
    Coins,
    Eye,
    ToggleLeft,
    ToggleRight,
    Loader2,
    RefreshCw,
    Clock,
    TrendingUp,
    Shield,
    ShieldOff,
    Home
} from 'lucide-react';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AdminDashboard = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [dashboard, setDashboard] = useState(null);
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateClient, setShowCreateClient] = useState(false);
    const [showAddCredits, setShowAddCredits] = useState(false);
    const [showAllUsers, setShowAllUsers] = useState(false);
    const [selectedClient, setSelectedClient] = useState(null);
    const [formLoading, setFormLoading] = useState(false);

    // Form states
    const [newClient, setNewClient] = useState({ name: '', email: '', password: '', credits: 0 });
    const [creditsToAdd, setCreditsToAdd] = useState({ amount: 0, note: '' });

    useEffect(() => {
        if (user?.role !== 'admin') {
            navigate('/dashboard');
            return;
        }
        fetchData();
    }, [user, navigate]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [dashboardRes, clientsRes] = await Promise.all([
                axios.get(`${API_URL}/admin/dashboard`),
                axios.get(`${API_URL}/admin/clients?include_admins=${showAllUsers}`)
            ]);
            setDashboard(dashboardRes.data);
            setClients(clientsRes.data);
        } catch (error) {
            toast.error('Erro ao carregar dados');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [showAllUsers]);

    const handleCreateClient = async (e) => {
        e.preventDefault();
        setFormLoading(true);
        try {
            await axios.post(`${API_URL}/admin/clients`, newClient);
            toast.success('Cliente criado com sucesso!');
            setShowCreateClient(false);
            setNewClient({ name: '', email: '', password: '', credits: 0 });
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Erro ao criar cliente');
        } finally {
            setFormLoading(false);
        }
    };

    const handleAddCredits = async (e) => {
        e.preventDefault();
        if (!selectedClient) return;
        setFormLoading(true);
        try {
            await axios.post(`${API_URL}/admin/credits/add`, {
                user_id: selectedClient.id,
                credits: parseInt(creditsToAdd.amount),
                note: creditsToAdd.note
            });
            toast.success(`${creditsToAdd.amount} créditos adicionados!`);
            setShowAddCredits(false);
            setCreditsToAdd({ amount: 0, note: '' });
            setSelectedClient(null);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Erro ao adicionar créditos');
        } finally {
            setFormLoading(false);
        }
    };

    const handleToggleActive = async (client) => {
        try {
            await axios.patch(`${API_URL}/admin/clients/${client.id}`, {
                is_active: !client.is_active
            });
            toast.success(`Cliente ${!client.is_active ? 'ativado' : 'desativado'}`);
            fetchData();
        } catch (error) {
            toast.error('Erro ao atualizar cliente');
        }
    };

    const handleToggleAdmin = async (client) => {
        const newRole = client.role === 'admin' ? 'user' : 'admin';
        try {
            await axios.patch(`${API_URL}/admin/clients/${client.id}`, {
                role: newRole
            });
            toast.success(`${client.name} agora é ${newRole === 'admin' ? 'Administrador' : 'Cliente'}`);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Erro ao atualizar permissões');
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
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
                            <div>
                                <span className="text-xl font-bold text-white tracking-tight">LOCALIZE</span>
                                <Badge className="ml-2 bg-amber-500/20 text-amber-400 border-0">ADMIN</Badge>
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <Button
                                variant="ghost"
                                onClick={() => navigate('/dashboard')}
                                className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                data-testid="back-dashboard-btn"
                            >
                                <Home className="w-4 h-4 mr-2" />
                                Consultas
                            </Button>
                            <Button
                                variant="ghost"
                                onClick={fetchData}
                                className="text-slate-400 hover:text-white"
                                data-testid="refresh-btn"
                            >
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Atualizar
                            </Button>
                            <Button
                                variant="ghost"
                                onClick={handleLogout}
                                className="text-slate-400 hover:text-red-400"
                                data-testid="logout-btn"
                            >
                                <LogOut className="w-4 h-4 mr-2" />
                                Sair
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <Card className="bg-slate-900 border-slate-800">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 rounded-lg">
                                    <Users className="w-5 h-5 text-blue-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Clientes</p>
                                    <p className="text-2xl font-bold text-white font-mono">
                                        {dashboard?.clients?.total || 0}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-slate-900 border-slate-800">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500/10 rounded-lg">
                                    <Activity className="w-5 h-5 text-emerald-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Consultas Hoje</p>
                                    <p className="text-2xl font-bold text-emerald-400 font-mono">
                                        {dashboard?.searches?.today || 0}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-slate-900 border-slate-800">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-cyan-500/10 rounded-lg">
                                    <Coins className="w-5 h-5 text-cyan-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Créditos Ativos</p>
                                    <p className="text-2xl font-bold text-cyan-400 font-mono">
                                        {dashboard?.credits?.total_in_circulation || 0}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-slate-900 border-slate-800">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-500/10 rounded-lg">
                                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 uppercase">Créditos Baixos</p>
                                    <p className="text-2xl font-bold text-amber-400 font-mono">
                                        {dashboard?.clients?.low_credits || 0}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Alerts */}
                {dashboard?.alerts?.low_credits_clients?.length > 0 && (
                    <Card className="bg-amber-500/5 border-amber-500/20 mb-8">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-amber-400 flex items-center gap-2 text-base">
                                <AlertTriangle className="w-5 h-5" />
                                Clientes com Créditos Baixos
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-wrap gap-2">
                                {dashboard.alerts.low_credits_clients.map((client) => (
                                    <Badge 
                                        key={client.id}
                                        className="bg-amber-500/10 text-amber-400 border-amber-500/20 cursor-pointer hover:bg-amber-500/20"
                                        onClick={() => {
                                            setSelectedClient(client);
                                            setShowAddCredits(true);
                                        }}
                                    >
                                        {client.name} ({client.credits} créditos)
                                    </Badge>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Clients List */}
                    <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-4">
                                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                                    <Users className="w-5 h-5 text-blue-400" />
                                    {showAllUsers ? 'Todos os Usuários' : 'Clientes'}
                                </h2>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setShowAllUsers(!showAllUsers)}
                                    className={showAllUsers 
                                        ? "text-amber-400 hover:text-amber-300" 
                                        : "text-slate-400 hover:text-white"
                                    }
                                    data-testid="toggle-show-admins"
                                >
                                    <Shield className="w-4 h-4 mr-1" />
                                    {showAllUsers ? 'Ocultar Admins' : 'Mostrar Admins'}
                                </Button>
                            </div>
                            <Dialog open={showCreateClient} onOpenChange={setShowCreateClient}>
                                <DialogTrigger asChild>
                                    <Button className="bg-blue-600 hover:bg-blue-700" data-testid="create-client-btn">
                                        <UserPlus className="w-4 h-4 mr-2" />
                                        Novo Cliente
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="bg-slate-900 border-slate-800">
                                    <DialogHeader>
                                        <DialogTitle className="text-white">Criar Novo Cliente</DialogTitle>
                                        <DialogDescription className="text-slate-400">
                                            Preencha os dados do novo cliente
                                        </DialogDescription>
                                    </DialogHeader>
                                    <form onSubmit={handleCreateClient} className="space-y-4">
                                        <div>
                                            <Label className="text-slate-300">Nome</Label>
                                            <Input
                                                value={newClient.name}
                                                onChange={(e) => setNewClient({...newClient, name: e.target.value})}
                                                required
                                                className="bg-slate-950 border-slate-800 text-white"
                                                data-testid="new-client-name"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-slate-300">Email</Label>
                                            <Input
                                                type="email"
                                                value={newClient.email}
                                                onChange={(e) => setNewClient({...newClient, email: e.target.value})}
                                                required
                                                className="bg-slate-950 border-slate-800 text-white"
                                                data-testid="new-client-email"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-slate-300">Senha</Label>
                                            <Input
                                                type="password"
                                                value={newClient.password}
                                                onChange={(e) => setNewClient({...newClient, password: e.target.value})}
                                                required
                                                minLength={6}
                                                className="bg-slate-950 border-slate-800 text-white"
                                                data-testid="new-client-password"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-slate-300">Créditos Iniciais</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                value={newClient.credits}
                                                onChange={(e) => setNewClient({...newClient, credits: parseInt(e.target.value) || 0})}
                                                className="bg-slate-950 border-slate-800 text-white"
                                                data-testid="new-client-credits"
                                            />
                                        </div>
                                        <DialogFooter>
                                            <DialogClose asChild>
                                                <Button type="button" variant="ghost" className="text-slate-400">
                                                    Cancelar
                                                </Button>
                                            </DialogClose>
                                            <Button type="submit" disabled={formLoading} className="bg-blue-600" data-testid="submit-new-client">
                                                {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Criar Cliente'}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <Card className="bg-slate-900 border-slate-800">
                            <CardContent className="p-0">
                                {clients.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <Users className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                                        <p className="text-slate-500">Nenhum cliente cadastrado</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-800">
                                        {clients.map((client) => (
                                            <div
                                                key={client.id}
                                                className="flex items-center justify-between p-4 hover:bg-slate-800/50 transition-colors"
                                                data-testid={`client-${client.id}`}
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-2 h-2 rounded-full ${client.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-white font-medium">{client.name}</p>
                                                            {client.role === 'admin' && (
                                                                <Badge className="bg-amber-500/20 text-amber-400 border-0 text-xs py-0">
                                                                    ADMIN
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="text-slate-500 text-sm">{client.email}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <div className="text-right">
                                                        <p className={`font-mono font-bold ${
                                                            client.role === 'admin' ? 'text-amber-400' :
                                                            client.credits <= 0 ? 'text-red-400' :
                                                            client.credits < 10 ? 'text-amber-400' : 'text-emerald-400'
                                                        }`}>
                                                            {client.role === 'admin' ? '∞' : client.credits} créditos
                                                        </p>
                                                        <p className="text-slate-600 text-xs">
                                                            {client.total_searches} consultas
                                                        </p>
                                                    </div>
                                                    <div className="flex gap-1">
                                                        {client.role !== 'admin' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => {
                                                                    setSelectedClient(client);
                                                                    setShowAddCredits(true);
                                                                }}
                                                                className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10"
                                                                title="Adicionar créditos"
                                                                data-testid={`add-credits-${client.id}`}
                                                            >
                                                                <Plus className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => navigate(`/admin/clients/${client.id}`)}
                                                            className="text-slate-400 hover:text-white hover:bg-slate-700"
                                                            title="Ver detalhes"
                                                            data-testid={`view-client-${client.id}`}
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleToggleAdmin(client)}
                                                            className={client.role === 'admin'
                                                                ? "text-amber-400 hover:text-slate-400 hover:bg-slate-700"
                                                                : "text-slate-400 hover:text-amber-400 hover:bg-amber-500/10"
                                                            }
                                                            title={client.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                                                            data-testid={`toggle-admin-${client.id}`}
                                                        >
                                                            {client.role === 'admin' ? <ShieldOff className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleToggleActive(client)}
                                                            className={client.is_active 
                                                                ? "text-emerald-400 hover:text-red-400 hover:bg-red-500/10"
                                                                : "text-red-400 hover:text-emerald-400 hover:bg-emerald-500/10"
                                                            }
                                                            title={client.is_active ? 'Desativar' : 'Ativar'}
                                                            data-testid={`toggle-client-${client.id}`}
                                                        >
                                                            {client.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Recent Activity */}
                    <div>
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
                            <Clock className="w-5 h-5 text-blue-400" />
                            Atividade Recente
                        </h2>
                        <Card className="bg-slate-900 border-slate-800">
                            <CardContent className="p-0">
                                {dashboard?.recent_activity?.length === 0 ? (
                                    <div className="p-6 text-center">
                                        <Activity className="w-10 h-10 text-slate-700 mx-auto mb-2" />
                                        <p className="text-slate-500 text-sm">Nenhuma atividade</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-800 max-h-96 overflow-y-auto">
                                        {dashboard?.recent_activity?.map((activity) => (
                                            <div key={activity.id} className="p-3">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-white text-sm font-medium truncate">
                                                        {activity.user_name}
                                                    </p>
                                                    <Badge className={`text-xs ${
                                                        activity.search_type === 'cpf' 
                                                            ? 'bg-blue-500/10 text-blue-400 border-0' 
                                                            : 'bg-cyan-500/10 text-cyan-400 border-0'
                                                    }`}>
                                                        {activity.search_type.toUpperCase()}
                                                    </Badge>
                                                </div>
                                                <p className="text-slate-500 text-xs font-mono truncate mt-1">
                                                    {activity.query}
                                                </p>
                                                <p className="text-slate-600 text-xs mt-1">
                                                    {formatDate(activity.timestamp)}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </main>

            {/* Add Credits Dialog */}
            <Dialog open={showAddCredits} onOpenChange={setShowAddCredits}>
                <DialogContent className="bg-slate-900 border-slate-800">
                    <DialogHeader>
                        <DialogTitle className="text-white">Adicionar Créditos</DialogTitle>
                        <DialogDescription className="text-slate-400">
                            Adicionar créditos para {selectedClient?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddCredits} className="space-y-4">
                        <div className="p-4 bg-slate-800/50 rounded-lg">
                            <p className="text-slate-400 text-sm">Saldo atual</p>
                            <p className="text-2xl font-bold text-white font-mono">
                                {selectedClient?.credits || 0} créditos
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
                                data-testid="credits-amount"
                            />
                        </div>
                        <div>
                            <Label className="text-slate-300">Observação (opcional)</Label>
                            <Input
                                value={creditsToAdd.note}
                                onChange={(e) => setCreditsToAdd({...creditsToAdd, note: e.target.value})}
                                placeholder="Ex: Pagamento PIX"
                                className="bg-slate-950 border-slate-800 text-white"
                                data-testid="credits-note"
                            />
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="ghost" className="text-slate-400">
                                    Cancelar
                                </Button>
                            </DialogClose>
                            <Button type="submit" disabled={formLoading} className="bg-emerald-600 hover:bg-emerald-700" data-testid="submit-add-credits">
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

export default AdminDashboard;
