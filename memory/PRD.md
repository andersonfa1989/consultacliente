# PRD - Sistema Localize

## Problema Original
Criar um site de consulta de pessoas pelo nome completo ou CPF para encontrar número de telefone WhatsApp, com sistema de administração e controle de créditos por consulta.

## Arquitetura

### Backend (FastAPI)
- **Autenticação**: JWT com bcrypt para hash de senhas
- **Banco de Dados**: MongoDB (users, search_history, credit_transactions)
- **Roles**: admin e user
- **Sistema de Créditos**: 1 consulta = 1 crédito

### Frontend (React + Tailwind)
- **Design**: "Tactical OSINT" - tema escuro profissional
- **Fontes**: Inter (UI) + JetBrains Mono (dados)

## User Personas
1. **Administrador**: Gerencia clientes, adiciona créditos, monitora uso
2. **Cliente/Usuário**: Faz consultas usando créditos disponíveis

## O que foi Implementado (20/02/2026)

### Sistema de Autenticação
- ✅ Login/Registro com JWT
- ✅ Roles: admin e user
- ✅ Admin criado automaticamente no startup

### Painel Administrativo
- ✅ Dashboard com estatísticas (clientes, consultas, créditos)
- ✅ Lista de clientes com status
- ✅ Criar novo cliente com créditos iniciais
- ✅ Adicionar créditos a clientes
- ✅ Ver detalhes do cliente (consultas e transações)
- ✅ Ativar/desativar clientes
- ✅ Alertas de clientes com créditos baixos
- ✅ Atividade recente

### Sistema de Créditos
- ✅ 1 consulta = 1 crédito consumido
- ✅ Histórico de transações de créditos
- ✅ Alerta quando créditos < 10
- ✅ Bloqueio de consulta quando créditos = 0 (erro 402)
- ✅ Admin tem créditos ilimitados

### Consultas
- ✅ Busca por CPF ou Nome
- ✅ Resultados com telefones (WhatsApp destacado)
- ✅ Endereços e histórico profissional
- ✅ Botão para abrir WhatsApp
- ✅ Histórico de consultas

## NOTA IMPORTANTE: DADOS MOCKADOS
Os dados de pessoas são **MOCKADOS/SIMULADOS**. Para usar dados reais:
1. Contratar API da Assertiva, BigData Corp ou Serasa
2. Integrar no endpoint /api/search

## Credenciais Padrão
- **Admin**: admin@localize.com / admin123

## Backlog Priorizado

### P0 (Crítico)
- Nenhum item pendente

### P1 (Alta Prioridade)
- [ ] Integração com API Assertiva real
- [ ] Sistema de cobrança automática (Stripe/PIX)
- [ ] Exportar resultados em PDF

### P2 (Média Prioridade)
- [ ] Pacotes de créditos pré-definidos
- [ ] Dashboard com gráficos de uso
- [ ] Notificações por email

### P3 (Baixa Prioridade)
- [ ] API para integração com outros sistemas
- [ ] Multi-tenancy (múltiplas empresas)

## Próximos Passos
1. Contratar API de dados (Assertiva recomendada)
2. Implementar cobrança automática
3. Configurar notificações por email
