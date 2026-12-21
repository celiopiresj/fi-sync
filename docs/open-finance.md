# Open Finance pessoal — Meu Pluggy

Integração exclusiva do dono do projeto. O acesso é validado pelo id
autenticado no servidor em todas as operações; outros usuários não veem
o acesso no menu e recebem 404 ao tentar abrir a rota ou chamar as ações.

## Ativação

1. Crie sua conta em [Meu Pluggy](https://meu.pluggy.ai/) e autorize cada
   banco pelo aplicativo dele. O escopo desejado é conta e cartão Nubank,
   conta e cartão Itaú e cartões C6, next e Bradesco. A disponibilidade
   efetiva dos produtos depende do consentimento e dos dados do banco.
2. No [Dashboard da Pluggy](https://dashboard.pluggy.ai/), habilite o
   conector **MeuPluggy (200)** em Dados Financeiros → Customização →
   Conectores → Pessoal → Conectores Diretos. Obtenha as credenciais da
   aplicação. Não é necessário copiar ids de bancos nem usar a Demo.
3. Configure no servidor (localmente, em `.env`, que não é versionado):
   - `OPEN_FINANCE_USER_ID`: id exato do seu usuário do Neon Auth.
   - `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`: credenciais da aplicação
     no Dashboard. Nunca use o prefixo `NEXT_PUBLIC_` nem envie as chaves
     pelo chat. A janela de conexão recebe somente um Connect Token
     temporário; as credenciais permanecem no servidor.
   Para resolver seu id pelo e-mail cadastrado e configurar o acesso
   exclusivamente no `.env` local, use
   `pnpm exec tsx scripts/configure-open-finance-owner.ts seu-email@example.com`.
   Esse comando lê a identidade no Neon Auth e não altera seu cadastro.
4. Aplique a migração `20261028120000_personal_open_finance` com
   `pnpm prisma migrate deploy` e gere o client com `pnpm prisma generate`.
   A CLI deve usar `DIRECT_URL` com a conexão **direta** do Neon, sem
   `-pooler` no hostname. Confira se há outras migrações pendentes antes
   de aplicar, para não misturar alterações de outras tarefas.
5. Reinicie o servidor e abra `/pt-BR/open-finance` ou `/en/open-finance`.
   O acesso também aparece no menu lateral e no final da tela Mais,
   exclusivamente para o usuário configurado.
6. Abra **Gerenciar bancos**, clique em **Conectar Meu Pluggy** e entre com a conta em que seus
   bancos foram autorizados. A janela usa exclusivamente o conector 200,
   sem Sandbox. O fi-sync recebe e cadastra as conexões automaticamente,
   pelo retorno do widget e pelas notificações da Pluggy. A lista é
   atualizada durante um minuto após o retorno, para incluir conexões
   que terminarem de ser preparadas em segundo plano.
7. Selecione uma origem em **Importar de**, escolha a conta de destino no fi-sync,
   escolha o cartão físico quando aplicável e informe a data inicial
   que deseja importar. Os destinos devem estar cadastrados e ativos.

A tela tem uma coluna só. As etapas de configuração aparecem apenas até a
primeira origem ficar pronta para revisão. A origem é escolhida no seletor
**Importar de**: a lista abre abaixo dele, com a busca fixa no topo e só a
lista rolando, e separa **Contas bancárias** (`BANK`) e **Cartões de
crédito** (`CREDIT`); nomes e rótulos não definem o tipo. Cada item mostra a
conta do fi-sync de destino. A tela abre na última origem usada (guardada
apenas no navegador) ou, na falta dela, na primeira pronta para revisão. Ao
lado do seletor ficam a conta do fi-sync e, quando aplicável, o cartão e a
data inicial.

Os lançamentos são separados por mês. As abas vão do mês da data inicial até
o mês atual; cartões incluem também o mês seguinte, onde ficam as parcelas
futuras. O mês atual abre por padrão. Cada mês consulta a Pluggy apenas
naquele intervalo (`dateFrom`/`dateTo`, nunca antes da data inicial), e o
servidor recusa meses fora desse intervalo. A contagem "a importar" de cada
aba vem do cache dos meses já abertos, sem consultas extras ao provedor.
Cada mês mostra entradas, saídas e quantidade a importar, e a lista é
agrupada por dia com o total do dia. Em telas menores a tabela vira uma
lista. A barra de seleção só aparece quando há itens marcados. **Alterar destino ou período** abre a configuração;
a prévia fica recolhida enquanto o destino é editado, inclusive após um
erro. Só volta ao salvar com sucesso ou cancelar a alteração.
Alterações ainda não salvas não são usadas para importar.

**Gerenciar bancos** abre um painel lateral que reúne a conexão de novos
bancos, o destino de cada origem, a desativação de conexões, o cadastro por
`itemId` e o guia do Meu Pluggy. Conexões desativadas ficam recolhidas e não aparecem na seleção.
Destinos de importação são preferências editáveis, não vínculos bancários
exclusivos: uma mesma conta do fi-sync pode receber lançamentos de múltiplos
bancos ou cartões, e o usuário pode alterar o destino a qualquer momento,
mesmo após realizar importações. Alterações afetam apenas importações
futuras: transações já salvas nunca são movidas e os comprovantes de
importação são preservados para prevenir duplicatas. **Limpar destino**
desassocia o destino da origem sem remover a conexão bancária.

Lançamentos cadastrados antes, sem o Open Finance, são reconhecidos na lista:
quando o destino já tem um lançamento com a mesma data e valor que ainda não
está vinculado a nenhuma importação, a linha mostra **Já lançado** com a
descrição dele. Cada lançamento existente é sugerido para uma linha do banco
só. O botão **Já lançado** da linha vincula o recibo de importação a esse
lançamento, sem criar nada. Na seleção, **Marcar como já lançados** faz o
mesmo em lote, após confirmação: as linhas com lançamento igual ficam
vinculadas e as demais recebem só o recibo, como lançadas por outros meios.
Nos dois casos a linha deixa de aparecer, e os dados do banco são conferidos
de novo antes de gravar.

Durante a revisão de lançamentos, o fi-sync valida se o destino conferido no
início da revisão continua o mesmo ao salvar. Caso o destino ou o período
tenham sido alterados enquanto a revisão estava aberta, o salvamento é
bloqueado para evitar redirecionamento silencioso de lançamentos.

A prévia tem busca por descrição e filtros de entradas/saídas no mês (ou na
página, se o mês tiver mais de uma). Alterar um filtro ou o mês limpa a seleção; somente itens visíveis selecionados
entram na revisão. O total selecionado usa Dinero.js e os dados do banco
continuam sendo conferidos novamente antes de salvar cada lançamento.

Sem `OPEN_FINANCE_USER_ID`, ninguém tem acesso. Sem as credenciais da
Pluggy, somente o dono vê as instruções de configuração.

O cadastro por `itemId` continua recolhido em **Já tenho um itemId**, para
recuperar conexões antigas criadas fora do app. O plano pessoal não
permite listar itens por `GET /v2/items`; por isso, autorize pelo widget
do fi-sync para capturar os ids automaticamente.

O Connect Token do MeuPluggy usa `avoidDuplicates: false`: a opção `true`
rejeita uma autorização já criada com `ITEM_USER_ALREADY_EXISTS`, em vez
de recuperar a conexão. Isso pode bloquear a janela antes da autorização.
Uma conexão feita no Dashboard não é assumida automaticamente pelo app:
o usuário autoriza o acesso pelo widget, e o servidor continua exigindo
`clientUserId` igual ao dono e conector 200 antes de salvar o novo item.
Conexões locais repetidas com o mesmo item continuam sendo atualizadas
sem duplicação. Um novo item exige revisar os vínculos e lançamentos.
Depois de atualizar o app, feche qualquer janela antiga de conexão e
abra **Conectar Meu Pluggy** novamente para receber um token novo.

Na Vercel, o app identifica a URL pública por
`VERCEL_PROJECT_PRODUCTION_URL`/`VERCEL_URL`, registra os webhooks
`item/created` e `item/updated` e configura o retorno OAuth. Fora da
Vercel, defina `OPEN_FINANCE_APP_URL` com uma URL HTTPS pública para
habilitar esses retornos. Sem URL pública (por exemplo, em localhost),
o retorno direto do widget funciona, mas os webhooks e o retorno OAuth
para dispositivos móveis não são configurados.

Se a conexão falhar dentro da janela, ela permanece aberta para mostrar
o erro e permitir nova tentativa. Ao fechá-la, a tela do fi-sync mantém
uma explicação traduzida e o código de erro informado pelo provedor,
quando disponível. Falhas de carregamento inicial têm um tratamento
separado. Mensagens livres do SDK, URLs e credenciais não são exibidas
nem registradas nos diagnósticos do app.

O cadastro dos webhooks é feito em regime de melhor esforço. A Pluggy
deixou de permitir a leitura de webhooks pela API key (`403
WEBHOOKS_READ_NOT_ALLOWED`); quando ela recusa, o erro vai para o log e o
Meu Pluggy abre normalmente, porque o retorno do widget já cadastra a
conexão. Os webhooks existentes podem ser conferidos no Dashboard
(Applications → Configure → Webhooks).

Os webhooks usam um segredo derivado da chave privada da Pluggy e do id
do proprietário, enviado em um header, sem uma variável adicional. A
identidade e o conector de cada item são consultados novamente na API
antes do cadastro. Notificações repetidas preservam os vínculos locais
e não reativam conexões desativadas. Rotacionar a chave privada exige
abrir o widget novamente para atualizar o segredo dos webhooks.

## Busca e revisão

Ao abrir uma origem vinculada, a tela busca os dados já coletados pelo
Meu Pluggy. **Buscar lançamentos** relê esses dados. O Meu Pluggy atualiza
as conexões a cada 24 horas; este botão não força uma nova atualização no
banco. Não há tarefa em segundo plano nem importação automática no livro
de transações nesta versão: o usuário revisa cada lançamento antes de
confirmá-lo.

- A lista é paginada pelo endpoint atual `/v2/transactions`. A busca inclui
  somente a conta externa selecionada e a data inicial configurada.
- A busca abre uma prévia com caixas de seleção. **Revisar selecionados**
  abre somente os registros escolhidos, um por vez, sem salvá-los em lote.
  Os não selecionados permanecem disponíveis para outra revisão.
- **Revisar e editar** mostra os dados originais do banco e permite preencher
  e alterar descrição, data, valor, tipo (receita/despesa ou estorno),
  categoria, método de pagamento (para contas bancárias), pessoa responsável
  (com criação rápida de pessoa) e divisão entre pessoas para o fi-sync.
  O destino é a conta/cartão configurado para a origem. As alterações não são
  enviadas ao banco; só a confirmação salva o lançamento no fi-sync.
- **Salvar este lançamento** (ou **Salvar e revisar próximo**) cria um
  lançamento confirmado com os campos revisados no fi-sync.
  Não altera o saldo inicial nem cria as parcelas futuras de uma compra.
  Os dados da parcela recebida do banco são preservados.
- Fechar a revisão descarta as edições ainda não salvas. Um erro mantém
  o formulário aberto; vincular ou ignorar não depende de preencher os
  campos usados exclusivamente para criar um lançamento novo.
- **Vincular ao existente** registra que o lançamento do banco já está
  cadastrado no fi-sync. A lista mostra primeiro os lançamentos de mesma
  conta, data e valor; depois, para escolher à mão, os lançamentos da conta
  de destino ainda não vinculados a nenhuma importação, até 45 dias antes ou
  depois da data do banco (mesmo valor primeiro, depois as datas mais
  próximas), cada um com sua data e valor. O lançamento escolhido fica como
  está: descrição, data, valor, categoria e divisões por pessoa são
  preservados, e só o recibo de importação é gravado. O servidor recusa um
  lançamento já vinculado, fora desse período, de outra conta ou de saldo
  inicial.
- **Ignorar lançamento** registra sua decisão sem criar uma transação.
- Registros processados deixam de aparecer. Os comprovantes da importação
  permanecem mesmo que a transação local seja apagada depois.
- Uma possível duplicata por conta, data e valor exige vincular ou ignorar;
  não é criada automaticamente uma segunda transação.
  Essa verificação considera os dados originais e os editados. O comprovante
  usa a identidade do banco, mesmo quando o valor ou a data foram alterados.
- Para cartão, a fatura de destino é definida automaticamente pela data
  do lançamento (editada, se for o caso) e pelo ciclo do cartão, como na
  tela de transações. A revisão apenas informa o fechamento e o
  vencimento; não é possível editá-los. Uma fatura já existente é reusada
  sem ter as datas alteradas.
- Um pagamento recebido no cartão é bloqueado para criação como estorno.
  Registre o pagamento na tela de faturas e vincule-o se houver um
  lançamento equivalente, ou ignore a informação do cartão. A saída na
  conta bancária deve ser vinculada ao pagamento já cadastrado, evitando
  contar a despesa duas vezes.
- Transferências entre suas próprias contas devem ser registradas como
  transferências no fi-sync e cada lado vinculado ao registro do banco.
  A integração não tenta adivinhar pares a partir das descrições.
- Pendentes podem ser importados e são salvos com status pendente (compras
  no cartão passam a concluídas quando a data chega). Só é considerado
  pagamento de fatura um crédito no cartão (`PAGAMENTO`/`PAGAMENTO_FATURA`
  com valor negativo na Pluggy); compras com esse tipo de operação são
  importadas normalmente. A importação normaliza o sinal de cartão (débito positivo na
  Pluggy → despesa negativa no fi-sync) usando Dinero.js.
- Esta versão suporta destinos em BRL. Uma compra em moeda estrangeira
  só é importável se o provedor fornecer `amountInAccountCurrency` em
  reais; não há conversão cambial estimada.
- Alterações posteriores do provedor não sobrescrevem lançamentos já
  processados nem apagam dados locais. Revisões são feitas no fi-sync.

### Pelo MCP

O dono também pode fazer a revisão por um cliente MCP (`/api/mcp`, ver
`docs/mcp.md`); os outros usuários não veem essas ferramentas.
`get_open_finance_overview` lista as conexões, as origens com o destino
e os meses disponíveis; `list_open_finance_transactions` é a tabela de um
mês (só o que ainda não foi processado, com a sugestão de vínculo);
`get_open_finance_review` traz as transações para vincular e os dados
originais; `process_open_finance_transaction` vincula (`match`), importa
(`create`) ou ignora (`ignore`) um lançamento. As ferramentas chamam as
mesmas Server Actions da tela, então valem as mesmas regras: confirmação
explícita do usuário para cada lançamento, valores esperados da revisão
conferidos de novo ao salvar (lançamento ou destino alterado é recusado),
duplicatas bloqueadas e vínculo manual limitado a 45 dias. Conectar um
banco e escolher destinos continuam só na tela.

Desativar uma conexão bloqueia buscas e importações, preservando os
lançamentos e seus comprovantes. Para reativar, conecte explicitamente
pelo widget ou cadastre novamente o mesmo `itemId` na opção manual;
a autorização é validada novamente. Isso não revoga o
consentimento no banco: revogue-o pelo Meu Pluggy ou pelo banco quando
desejar encerrar o compartilhamento.

O plano pessoal admite até cinco conexões e não se destina a atender os
dados de outros usuários. A autorização do aplicativo no Meu Pluggy tem
validade própria e precisa ser renovada; os consentimentos de cada banco
também devem continuar válidos. Se uma renovação gerar outros ids,
revise e vincule os registros existentes para evitar duplicatas.

Quando uma chamada à Pluggy falha, a mensagem traz um detalhe técnico com
a etapa e a resposta do provedor, por exemplo `auth · 401
CLIENT_KEYS_UNAUTHORIZED`, `connect_token · 403` ou `item ·
login-or-consent`. O mesmo detalhe vai para o log do servidor
(`[open-finance] Pluggy request failed`). Ele nunca inclui tokens, ids ou
URLs. `internal` indica um erro do próprio fi-sync, não do provedor.

## Verificação

```bash
pnpm exec tsx scripts/check-open-finance.ts
pnpm exec tsx scripts/check-open-finance-ui.tsx
pnpm exec tsx scripts/check-open-finance-database.ts
pnpm lint
pnpm build
```

O teste de interface renderiza os componentes reais com dados fictícios,
confere a seleção, os campos traduzidos e os valores iniciais editáveis,
sem iniciar importações ou consultar o provedor.
Os testes focados usam respostas fictícias: não acessam dados financeiros
nem gravam no banco. O teste de banco usa apenas registros sintéticos
isolados, em uma transação que sempre é revertida, e verifica datas,
valores, duplicatas e preservação dos comprovantes. O teste de ponta a
ponta com dados reais depende das credenciais e autorizações pessoais.

Referência: [guia oficial de uso pessoal](https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use).
