# Servidor MCP (Gemini, Claude e outros clientes)

O fi-sync expõe as telas do app como um servidor MCP remoto em
`/api/mcp`, para usar pelo Gemini (apps personalizados), Claude ou outro
cliente MCP. Qualquer usuário cadastrado pode conectar; cada um só vê e
altera os próprios dados.

## Como funciona

- **Autorização:** o Neon Auth funciona como servidor OAuth 2.1 (plugin
  "OAuth provider"). O cliente MCP faz login com a conta do fi-sync,
  passa pela tela de consentimento (`/[locale]/oauth/consent`) e recebe um
  access token cujo `sub` é o id do usuário no fi-sync.
- **Verificação:** `/api/mcp` valida o token com `@neon/oauth`
  (`src/lib/mcp/auth.ts`), exigindo `aud = MCP_RESOURCE_URL`. Os metadados
  RFC 9728 ficam em `/.well-known/oauth-protected-resource/...` e anunciam
  `scopes_supported: ["openid", "offline_access"]`. É daí que o cliente MCP
  tira os escopos que pede; sem `offline_access` o Neon Auth não emite
  refresh token e o conector "desconecta" a cada vencimento do access
  token. Conexões feitas antes dessa configuração precisam ser refeitas
  uma vez para receber o refresh token.
- **Ferramentas:** cada `src/lib/mcp/<tela>/tools.ts` chama as **mesmas
  Server Actions** da tela (`<tela>/actions.ts`), executadas como o
  usuário do token via `runAsUser` (`src/lib/auth/acting-user.ts`). Não há
  uma segunda cópia das regras de fatura, parcelas, divisão entre pessoas,
  recorrência ou transferência.

- **Login e consentimento:** o provedor manda o usuário para
  `/[locale]/auth/sign-in` com a requisição assinada na query (`client_id`,
  `sig`...). Com sessão — já logado, ou logo após entrar com e-mail —, a
  página chama `authClient.oauth2.continue` (`_hooks/use-oauth-authorization.ts`)
  em vez de abrir o app. O login com Google passa por `/auth/callback?next=...`
  (`src/lib/auth/oauth-visit.ts`, que só aceita voltar para a própria página
  de login) e retoma a autorização na volta. A tela
  `/[locale]/oauth/consent` responde com `authClient.oauth2.consent`. As duas
  páginas saem com `Content-Security-Policy: frame-ancestors 'none'`
  (`next.config.ts`).
- **Nome e ícone:** o `initialize` devolve `title`, `websiteUrl` e
  `icons` (SEP-973): o PNG de 48×48 embutido como `data:` URI
  (`src/lib/mcp/icon.ts`, gerado uma vez por instância), para clientes que
  não buscam URLs, e PNGs de 96, 192 e 512 px em URLs absolutas da origem
  de `MCP_RESOURCE_URL`. Cada cliente decide se mostra o ícone; Claude e
  outros podem mostrar um ícone genérico para servidores próprios. Clientes que usam o favicon do domínio encontram
  `/favicon.ico` (`src/app/favicon.ico/route.ts`, ICO de verdade com o PNG
  de 48 px dentro, `image/x-icon`) e `/apple-touch-icon.png` (180 px). Os
  caminhos com extensão ficam fora do `proxy.ts`, então não exigem login.
  O Gemini pode usar o serviço de favicons do Google, que só conhece
  domínios já rastreados pelo Google; nesse caso o ícone demora a aparecer
  e o conector precisa ser removido e adicionado de novo.

## Ferramentas

O servidor monta-se em `src/lib/mcp/server.ts`; cada tela registra as
suas em `src/lib/mcp/<tela>/tools.ts`, sempre chamando o `actions.ts`
daquela tela. São 84 ferramentas:

| Tela | Ferramentas |
|---|---|
| Visão geral | `get_home_overview`, `get_wallet_overview`, `get_more_overview`, `get_projections`, `get_projection_month` |
| Transações | `get_transaction_options`, `list_transactions`, `get_transaction`, `get_category_breakdown`, `get_monthly_balances`, `get_account_balance`, `preview_card_invoice`, `create_transaction`, `create_card_purchase`, `create_transfer`, `create_transactions_batch`, `create_card_purchases_batch`, `update_transaction`, `update_transactions_bulk`, `delete_transaction`, `delete_transactions_bulk` |
| Contas | `list_accounts`, `get_account`, `create_account`, `update_account`, `delete_account`, `toggle_account_status`, `toggle_default_account` |
| Cartões | `list_credit_cards`, `create_credit_card`, `update_credit_card`, `delete_credit_card`, `toggle_credit_card_status`, `toggle_physical_card_status`, `get_card_payoff_options`, `get_card_payoff` |
| Faturas | `list_invoices`, `get_invoice`, `get_invoice_people_owed`, `get_payable_accounts`, `pay_invoice`, `update_invoice_payment_date` |
| Categorias | `list_categories`, `create_category`, `update_category`, `delete_category` |
| Open Finance (só o dono) | `get_open_finance_overview`, `list_open_finance_transactions`, `get_open_finance_review`, `preview_open_finance_invoice`, `process_open_finance_transaction` |
| Pessoas | `list_people`, `get_person_statement`, `get_person_statement_message`, `create_person`, `update_person`, `delete_person` |
| Recorrências | `list_recurrences`, `create_recurrence`, `update_recurrence`, `delete_recurrence`, `extend_recurrence`, `advance_recurrence` |
| Orçamentos | `get_budget`, `get_budget_options`, `suggest_budget_limits`, `create_budget`, `update_budget`, `copy_budget_from_previous_month`, `list_budget_groups`, `create_budget_group`, `rename_budget_group`, `delete_budget_group` |
| Empréstimos | `get_loan_options`, `list_loans`, `get_loan`, `create_loan`, `update_loan`, `delete_loan`, `pay_loan_installment`, `settle_loan`, `undo_loan_payment` |
| Investimentos | `list_investment_accounts`, `get_investment_account`, `get_investment_movement_options`, `create_investment_account`, `update_investment_account`, `delete_investment_account`, `toggle_investment_account_status`, `create_investment_movement` |

As ferramentas de edição (`update_*`) mudam só os campos enviados: o
registro atual vira os mesmos valores que o formulário de edição da tela
preencheria, e só o que veio na chamada é sobrescrito. Os resultados
saem compactos (`src/lib/mcp/shared.ts`): datas `YYYY-MM-DD`, sem cores e
ícones.

O Open Finance só aparece para o dono (`OPEN_FINANCE_USER_ID`): as
ferramentas são registradas apenas quando o `sub` do token é o dono, e
cada ação confere de novo (`requireOpenFinanceOwner` aceita o usuário do
token só se for o dono). Pelo MCP o dono navega na tabela do banco e
vincula, importa ou ignora cada lançamento, com as mesmas regras da tela
(ver `docs/open-finance.md`). Conectar banco e escolher destinos
continuam só na tela, porque o widget do Meu Pluggy precisa do navegador.

Fora do MCP, de propósito: vincular Telegram, importar extrato por
arquivo (o cliente MCP não envia arquivo) e login/senha. Lançamentos
especiais (transferência, pagamento de fatura, parcela de empréstimo,
saldo inicial, movimento de investimento) não são editados por
`update_transaction`, igual à tela — cada um tem a sua ferramenta.

## Configuração no Console do Neon

Projeto → **Settings** → **Better Auth** → **OAuth provider** → Enable:

| Campo | Valor (produção) |
|---|---|
| Login page URL | `https://fi-sync.vercel.app/pt-BR/auth/sign-in` |
| Consent page URL | `https://fi-sync.vercel.app/pt-BR/oauth/consent` |
| MCP server → Server URL | `https://fi-sync.vercel.app/api/mcp` |
| Client ID Metadata Documents | marcado |
| Dynamic client registration (legacy) | marcado — o Gemini registra o cliente por DCR |
| Resource URLs | vazio |

Na Vercel: `MCP_RESOURCE_URL=https://fi-sync.vercel.app/api/mcp` (igual ao
Server URL acima, byte a byte).

## Conectar no Gemini

1. Em gemini.google.com (navegador, também no celular): Configurações →
   **Connected Apps** → **Custom apps** → **Add a custom app**.
2. URL do servidor: `https://fi-sync.vercel.app/api/mcp`.
3. Faça login com a conta do fi-sync e permita o acesso.
4. No app do Gemini, chame com `@` no prompt. Gravações pedem confirmação
   manual do Gemini.

Restrições do Google para apps personalizados: conta pessoal, histórico
ativado, e por enquanto só em inglês e nos EUA.
