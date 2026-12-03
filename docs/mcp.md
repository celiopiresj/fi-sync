# Servidor MCP (Gemini, Claude e outros clientes)

O fi-sync expõe a tela de transações como um servidor MCP remoto em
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
  RFC 9728 ficam em `/.well-known/oauth-protected-resource/...`.
- **Ferramentas:** `src/lib/mcp/transactions/tools.ts` chama as **mesmas
  Server Actions** da tela (`transactions/actions.ts`), executadas como o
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

## Ferramentas

| Ferramenta | Action da tela |
|---|---|
| `get_transaction_options` | `getTransactionFormOptions` |
| `list_transactions` | `listTransactions` |
| `get_transaction` | `getTransactionById` |
| `get_category_breakdown` | `getCategoryExpenseBreakdown` |
| `get_monthly_balances` | `getMonthlyBalances` |
| `get_account_balance` | `getAccountBalanceBreakdown` |
| `preview_card_invoice` | `previewInvoiceCycle` + `previewInstallmentCycles` |
| `create_transaction` | `createDebitTransaction` |
| `create_card_purchase` | `createCreditTransaction` |
| `create_transfer` | `createTransfer` |
| `create_transactions_batch` | `createTransactionsBatch` |
| `create_card_purchases_batch` | `createCreditTransactionsBatch` |
| `update_transaction` | `updateDebitTransaction` / `updateCreditTransaction` |
| `update_transactions_bulk` | `updateTransactionsBulk` |
| `delete_transaction` | `deleteTransaction` |
| `delete_transactions_bulk` | `deleteTransactionsBulk` |

Fora do MCP: importação de extrato por arquivo (o cliente MCP não envia
arquivo). Lançamentos especiais (transferência, pagamento de fatura,
parcela de empréstimo, saldo inicial, movimento de investimento) não são
editados pelo MCP, igual à tela.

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
