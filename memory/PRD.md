# PRD - Sistema Localize

## Problema Original
Criar um site de consulta de pessoas pelo nome completo ou CPF para encontrar número de telefone WhatsApp. O sistema deve mostrar:
- Telefones com indicação se tem WhatsApp
- Endereço atual e onde nasceu
- Data de nascimento
- Onde trabalha/histórico profissional

Sistema baseado na estrutura da API Assertiva.

## Arquitetura

### Backend (FastAPI)
- **Autenticação**: JWT com bcrypt para hash de senhas
- **Banco de Dados**: MongoDB (users, search_history)
- **Endpoints**:
  - POST /api/auth/register - Cadastro de usuários
  - POST /api/auth/login - Login
  - GET /api/auth/me - Dados do usuário logado
  - POST /api/search - Busca por CPF ou Nome
  - GET /api/search/history - Histórico de consultas
  - GET /api/search/stats - Estatísticas do usuário

### Frontend (React + Tailwind)
- **Design**: "Tactical OSINT" - tema escuro profissional
- **Fontes**: Inter (UI) + JetBrains Mono (dados)
- **Páginas**:
  - Login/Register
  - Dashboard (busca + estatísticas)
  - Results (detalhes da pessoa)
  - History (histórico de consultas)

## User Personas
1. **Profissional de Cobrança**: Precisa localizar devedores rapidamente
2. **Equipe de Vendas**: Busca contatos de clientes potenciais
3. **Investigador**: Verifica dados cadastrais para confirmação de identidade

## O que foi Implementado (20/02/2026)
- ✅ Sistema completo de autenticação (registro/login/logout)
- ✅ Dashboard com busca por CPF e Nome
- ✅ Formatação automática de CPF
- ✅ Página de resultados com dados completos
- ✅ Indicadores visuais de WhatsApp (badges verdes)
- ✅ Botão "Abrir" para iniciar conversa no WhatsApp
- ✅ Botão de copiar número de telefone
- ✅ Histórico de consultas com agrupamento por data
- ✅ Estatísticas de uso no dashboard
- ✅ Design "Tactical OSINT" com tema escuro
- ✅ Responsivo para mobile e desktop

## NOTA IMPORTANTE: DADOS MOCKADOS
Os dados de pessoas são **MOCKADOS/SIMULADOS**. O sistema gera dados aleatórios seguindo a estrutura da API Assertiva. Para usar dados reais, é necessário:
1. Obter credenciais da API Assertiva (Client ID + Client Secret)
2. Substituir a função `generate_mock_person()` por chamadas reais à API

## Backlog Priorizado

### P0 (Crítico)
- Nenhum item pendente

### P1 (Alta Prioridade)
- [ ] Integração com API Assertiva real (quando credenciais disponíveis)
- [ ] Validação de CPF (algoritmo de verificação)
- [ ] Exportar resultados em PDF

### P2 (Média Prioridade)
- [ ] Filtros avançados na busca por nome (UF, cidade)
- [ ] Cache de consultas para evitar custos duplicados
- [ ] Sistema de créditos/cobrança por consulta

### P3 (Baixa Prioridade)
- [ ] Relatórios de uso mensal
- [ ] Integração com sistemas de CRM
- [ ] API para integração com outros sistemas

## Próximos Passos
1. Obter credenciais da API Assertiva
2. Implementar integração real com a API
3. Adicionar sistema de créditos/cobrança
