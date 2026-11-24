# Backlog Mestre

Data de consolidacao:

- 2026-05-15

Ultima atualizacao:

- 2026-11-24

Objetivo:

- manter um unico backlog oficial do Boteco12
- separar claramente produto, frontend, backend, operacao e seguranca
- usar os outros documentos como insumo de analise, nao como backlogs paralelos

Documentos de origem:

- [`docs/roadmap.md`](/Users/roberson/dev/personal/boteco12-api/docs/roadmap.md)
- [`docs/user-profiles-alignment.md`](/Users/roberson/dev/personal/boteco12-api/docs/user-profiles-alignment.md)
- [`docs/ui-patterns-backlog.md`](/Users/roberson/dev/personal/boteco12-api/docs/ui-patterns-backlog.md)
- [`docs/security-review.md`](/Users/roberson/dev/personal/boteco12-api/docs/security-review.md)
- [`docs/updates-2026-05-18-review.md`](/Users/roberson/dev/personal/boteco12-api/docs/updates-2026-05-18-review.md)
- [`docs/updates-2026-05-22-review.md`](/Users/roberson/dev/personal/boteco12-api/docs/updates-2026-05-22-review.md)

## Como ler este backlog

## Fechamento das regras oficiais — fase sem premiação patrocinada

Status da fase atualizado em 2026-10-08:

- [x] Palpite exige exatamente 12 jogos e aceita somente `1`, `X` ou `2`
- [x] Pontuação simples `+1/0`, Dupla `+2/-2`, Super Dupla `+4/-4` e jogo cancelado com zero
- [x] FREE recebe 2 Duplas; PRO recebe 4 Duplas e 2 Super Duplas por rodada
- [x] Consumo usa primeiro o saldo grátis da rodada e depois o inventário comprado
- [x] Saldos totais, grátis e comprados são expostos para a interface
- [x] Calendário oficial da rodada derivado dos 12 horários no fuso `America/Sao_Paulo`
- [x] Rodada pode começar em qualquer dia e abre às 00:00 do dia anterior ao primeiro jogo
- [x] Fechamento dos palpites ocorre uma hora antes do primeiro jogo
- [x] Abertura manual imediata continua como override operacional separado da agenda persistida
- [x] Rankings mensais Geral e PRO usam os limites civis do mês em São Paulo
- [x] Coorte mensal fecha junto com a primeira rodada válida do mês
- [x] Fechamento atrasado usa o último acumulado histórico até o fim da competição
- [x] Pontuação negativa é preservada
- [x] Mesa com recompensa exige regras/observações e distribuição válida de 100%
- [x] Mesa nasce como `DRAFT` e pode ser publicada agora ou agendada para a abertura
- [x] Cliente criador entra automaticamente ao publicar; a entrada e o débito de Tampinhas são atômicos
- [x] Admin criador não entra automaticamente e pode participar depois nas mesmas condições dos demais clientes
- [x] Mesa com Tampinhas fecha inscrições ao atingir a capacidade máxima e termina após a quantidade configurada de rodadas
- [x] Mesa com Tampinhas não exige nem exibe data final de inscrições
- [x] Criação de Mesa é desacoplada de rodada; clientes podem criar Mesas conforme elegibilidade e Mesa Patrocinada permanece exclusiva do admin

### Premiação adiada — fora da fase atual
- [x] Caixa, taxa, prêmio líquido e pagamentos aos vencedores são auditáveis
- [x] Política de taxa: `floor(10%)`; como fichas são indivisíveis, todo resto fica no prêmio dos jogadores
- [x] Liquidação de Mesa possui preflight e bloqueia configuração financeira legada inconsistente
- [x] Diagnóstico somente leitura disponível em `npm run mesa:integrity:diagnose`
- [x] Fluxo administrativo legado que ignorava as regras financeiras foi desativado
- [x] Jobs BullMQ cobrem abertura/fechamento de rodadas, fechamento de competições e coortes mensais

Exceção técnica documentada:

- `RankingParticipant.score` é congelado no encerramento para preservar resultado histórico imutável; durante a competição, a fonte canônica continua sendo `User.scoreTotal - scoreInitial`

### Premiação adiada — fora da fase atual

Os itens abaixo ficam deliberadamente parados. Eles não bloqueiam o fechamento das demais regras:

- [ ] Configuração de campanhas de premiação mensal PRO
- [ ] Publicação antecipada do prêmio antes do início da competição
- [ ] Origem contábil do prêmio da plataforma ou patrocinador
- [ ] Prêmio patrocinado de Mesa
- [ ] Regra para prêmio do patrocinador substituir ou complementar fichas
- [ ] Catálogo oficial de produtos
- [ ] Estoque e preço em fichas dos produtos
- [ ] Solicitação, aprovação, separação, entrega e cancelamento de resgate
- [ ] Reembolso de fichas em resgate cancelado
- [ ] Histórico de resgates do usuário e operação administrativa
- [ ] Textos legais e de interface: ficha não é dinheiro, não é sacável e não é transferível
- [ ] Explicação da referência de catálogo `1 ficha = R$ 0,50`

Partes financeiras de Mesa já entregues, mesmo com a premiação patrocinada adiada:

- [x] Formação do prêmio com entradas dos participantes
- [x] Retenção da taxa da plataforma
- [x] Distribuição percentual entre posições, inclusive empates e maiores restos
- [x] Crédito automático e idempotente das fichas aos vencedores
- [x] Regras/observações da premiação obrigatórias
- [x] Exibição de arrecadação, taxa e prêmio líquido

### Prioridades

- `P0`: bloqueia operacao, deploy confiavel ou regra central do produto
- `P1`: muito importante para uso real e maturidade da plataforma
- `P2`: importante para evolucao de UX, produto e operacao
- `P3`: desejavel, mas pode esperar

### Status sugeridos

- `Nao iniciado`
- `Em andamento`
- `Parcial`
- `Concluido`

## P0. Plataforma e producao

### 1. Fechar DNS publico final

Tipo:

- Operacao

Status sugerido:

- `Concluido`

Tarefas:

- apontar `www.boteco12.com` para `72.60.51.161`
- apontar `api.boteco12.com` para `72.60.51.161`
- remover conflitos antigos de DNS e IPv6 nao utilizado
- validar `https://www.boteco12.com/login`
- validar `https://api.boteco12.com/health`

Nota 2026-05-22:

- dominio publico e healthcheck de producao validados
- frontend publico servindo bundle novo

### 2. Corrigir CORS para homologacao e dominio final

Tipo:

- Backend / Operacao

Status sugerido:

- `Concluido`

Tarefas:

- manter `https://www.boteco12.com` como origem oficial
- liberar temporariamente `https://f12-prd-frontend.x18arx.easypanel.host` enquanto o DNS estabiliza
- revalidar login, sessao e cookies cross-origin

### 3. Canonizar bootstrap de banco novo

Tipo:

- Backend / Banco

Status sugerido:

- `Concluido`

Tarefas:

- formalizar estrategia para ambiente novo
- decidir fluxo oficial entre `db push`, migrations e seed
- documentar bootstrap minimo de producao e desenvolvimento
- remover ambiguidade da trilha atual de migrations

Nota 2026-06-06:

- fluxo oficial de banco vazio consolidado em `npm run prisma:bootstrap:fresh`
- bootstrap bloqueia banco nao vazio por padrao
- bootstrap aplica `prisma db push`, marca migrations historicas como aplicadas e executa seeds minimas
- `npm run prisma:migration:policy:check` passa a validar que essa politica continua preservada

### 4. Corrigir estrategia de migrations

Tipo:

- Backend / Banco

Status sugerido:

- `Concluido`

Tarefas:

- manter baseline fresh canônica versionada
- auditar a trilha histórica e documentar pontos de quebra
- preparar plano de corte para baseline Prisma definitiva
- impedir que migrations historicas quebrem ambiente novo
- definir processo seguro de evolucao de schema

Nota 2026-06-06:

- baseline fresh canonica permanece versionada em `prisma/baselines/current-fresh-schema.sql`
- cadeia historica fica congelada como legado auditado
- ambientes fresh deixam de executar a cadeia quebrada e passam a registra-la como aplicada depois do `db push`
- releases de schema passam por `npm run prisma:schema:release:check`, incluindo auditoria, baseline, politica de migrations e build

## P0/P1. Programa de seguranca — MVP V1 e evolucao V2

Objetivo:

- proteger integridade financeira, contas, operacoes administrativas e pagamentos
- transformar achados da revisao de seguranca em trabalho sequenciado e verificavel
- impedir release quando um controle critico regredir

Regra de execucao:

- itens `Release blocker` precisam estar concluidos antes do proximo deploy de producao
- cada item deve incluir teste de regressao no mesmo PR
- correcoes de saldo, inventario, pagamento e sessao exigem revisao de seguranca
- este trecho e a fila oficial; `docs/security-review.md` permanece como evidencia e contexto

### Decisao de escopo — 2026-07-25

- `MVP V1` significa o minimo seguro para abrir o produto a usuarios reais com conta, pagamento, carteira, rodada, Mesa e operacao administrativa
- `V2` concentra automacao avancada, governanca continua e recursos que aumentam maturidade sem corrigir uma exploracao critica imediata
- controles de dinheiro, autenticacao, autorizacao, identidade e runtime suportado nao podem ser adiados para V2
- se convites de Mesa permanecerem habilitados no MVP, o recorte V1 de `SEC-008` e obrigatorio; caso contrario, as rotas de convite devem ficar desabilitadas ate a V2
- qualquer achado alto ou critico descoberto durante o recorte V1 volta a ser `Release blocker`, mesmo quando relacionado a um item planejado para V2

### Mapa de entrega V1 x V2

| Item | MVP V1 | Evolucao V2 |
| --- | --- | --- |
| `SEC-001` a `SEC-005` | Concluidos; manter gates e QA de regressao | Observacao continua e ajustes operacionais |
| `SEC-006` | Validacao estrita nas rotas mutaveis, financeiras, administrativas e de competicao | Cobertura uniforme de leituras/filtros legados, geracao de contrato e fuzzing |
| `SEC-007` | Matriz de permissao e um middleware oficial para toda operacao sensivel | Editor de papeis, papeis customizados e recertificacao periodica |
| `SEC-008` | Obrigatorio se convites estiverem ativos: uso atomico, limite e idempotencia | Revogacao em massa, campanhas, analytics e politicas avancadas |
| `SEC-009` | Identidade canonica, senha compartilhada entre fluxos e lockout atomico | MFA, risco adaptativo por IP/dispositivo e verificacao de senha vazada |
| `SEC-010` | Redacao de PII, minimizacao de payload e matriz LGPD minima | Expurgo automatizado, solicitacoes do titular e governanca avancada |
| `SEC-011` | Consolidar no CI os gates criticos que ja existem e cobrir autorizacao/rotas | SAST/DAST, secret scanning, relatorios agendados e tendencias |
| `SEC-012` | Node LTS suportado, usuario nao-root, dependencias de producao e scan da imagem | Digest, SBOM, assinatura/proveniencia e hardening avancado do runtime |

### Ordem restante para liberar o MVP V1

1. MVP V1 de seguranca concluido; manter gates em cada release
2. Evolucoes V2 apos a liberacao do MVP

Estado SEC-012 em 2026-07-25:

- recorte do MVP V1 concluido e implantado pelo run [30170999313](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30170999313)
- build e runtime migrados para Node 22 LTS em Alpine e imagem multi-stage
- API e worker executam como usuario `node`; dependencias dev removidas
- Prisma CLI preservado como dependencia operacional; npm/npx globais removidos
- Trivy executado com zero achado alto ou critico e gate bloqueante ativo
- CI e deploy confirmaram UID nao-root, Node 22, API, worker, Prisma e healthcheck
- API e banco saudaveis na versao `541df568439886916f2dd166e974c72977d13908c69b6ef43802c0d9bfc5ea77`
- API e Redis confirmados em `1/1`

Estado SEC-011 em 2026-07-25:

- recorte do MVP V1 concluido e implantado pelo run [30168328268](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30168328268)
- `ci:check` consolida oito gates e gera relatorio JSON reproduzivel
- workflow publicou o relatorio com sucesso e bloqueia imagem/deploy quando qualquer gate falha
- 32 rotas administrativas/internas protegidas por matriz canônica e teste AST
- headers, rate limit, CSRF, sessao, RBAC, privacidade e concorrencia cobertos
- 43 achados legacy de migrations congelados por fingerprint; mudanca nova falha
- API e banco saudaveis na versao `b61352319f9ab430c6217db150145f49103a0aae6519dca324fd8e6b39e1ba1e`
- API e Redis confirmados em `1/1`

Estado SEC-010 em 2026-07-25:

- recorte do MVP V1 concluido e implantado pelo run [30167621379](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30167621379)
- logs redigem credenciais, CPF, telefone, cookies e assinaturas e mascaram e-mail
- payloads novos e legados do Mercado Pago sao reduzidos a uma allowlist
- PII completa exige `USER_PII_READ`, fora do papel `ADMIN` padrao, com auditoria
- matriz LGPD minima e runbook/script manual de solicitacao do titular versionados
- migration de minimizacao aplicada; API e banco saudaveis na versao `ec231af5cc50c325dc7915f000735f479530368ce057805bf894463b32fa263f`
- API e Redis confirmados em `1/1`

Estado SEC-008 em 2026-07-25:

- recorte do MVP V1 concluido e implantado pelo run [30166808482](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30166808482)
- migration de integridade dos convites aplicada e schema de producao sem pendencias
- API e banco saudaveis na versao `bf72bc30ec31152a15b23c3dacc0861939498a45b7b39a9dd49df7760fff865b`
- API e Redis confirmados em `1/1`

Estado SEC-007, SEC-009 e SEC-006 em 2026-07-25:

- recortes do MVP V1 concluidos e implantados pelo run [30166055241](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30166055241)
- migration de identidade aplicada e schema de producao sem pendencias
- API e banco saudaveis na versao `82b1431363aea566ef0ad634ce8490e35516a5eced9c36e6c64dc9ce5f91ddec`
- QA produtiva confirmou `1/1` para API e Redis e rejeicao de campo desconhecido no login

Estado P0 em 2026-07-25:

- `SEC-001`, `SEC-002`, `SEC-003` e `SEC-004` concluidos e implantados
- deploy de fechamento aprovado no run [30142014797](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30142014797)
- QA produtiva consolidada aprovada no run [30142110626](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30142110626), com dados sinteticos removidos ao final

### SEC-001 — Tornar debitos e consumos atomicamente seguros

Prioridade:

- `P0`
- `Release blocker`

Tipo:

- Backend / Banco / Integridade financeira

Status:

- `Concluido, implantado e QA de producao aprovado em 2026-07-25`

Nota de conclusao 2026-07-25:

- migration `20260722220000_enforce_non_negative_balances` confirmada como aplicada e nao revertida no PostgreSQL de producao
- as cinco constraints de carteira, ledger, beneficios gratuitos e inventario foram encontradas e confirmadas como validadas
- disputas reais de debito de carteira, debito administrativo e consumo de inventario produziram exatamente um sucesso e uma rejeicao
- carteira e inventario terminaram em zero, com um unico ledger e uma unica auditoria administrativa; tentativas SQL diretas de gravar valores negativos foram bloqueadas pelo banco
- evidencia reproduzivel no run [30142110626](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30142110626)

Nota 2026-07-22:

- debitos de carteira e inventario agora usam updates condicionais
- constraints nao negativas foram adicionadas para migration e bootstrap fresh
- testes unitarios cobrem disputa perdida e impedem ledger sem debito

Problema:

- debitos de carteira fazem leitura, validacao e decremento em operacoes separadas
- requisicoes concorrentes podem aprovar o mesmo saldo e deixar a carteira negativa
- estoques de beneficios usam padrao semelhante e nao possuem restricao final no banco

Escopo:

- trocar debitos por `UPDATE ... WHERE balance >= amount` e exigir uma linha alterada
- aplicar o mesmo padrao a inventarios e beneficios consumiveis
- adicionar constraints para impedir saldo, quantidade e beneficios negativos
- revisar debito administrativo com a mesma regra

Criterios de aceite:

- duas compras concorrentes nunca gastam o mesmo saldo
- saldo e inventario nunca ficam negativos, inclusive por SQL direto acidental
- ledger e saldo permanecem atomicamente consistentes
- testes concorrentes executam contra PostgreSQL real e cobrem sucesso mais rejeicao

Dependencias:

- nenhuma

### SEC-002 — Proteger mutacoes autenticadas contra CSRF

Prioridade:

- `P0`
- `Release blocker`

Tipo:

- Backend / Frontend / Autenticacao

Status:

- `Concluido, implantado e QA de producao aprovado em 2026-07-25`

Nota de conclusao 2026-07-25:

- preflight do frontend oficial confirmou origem permitida e credenciais CORS
- mutacoes autenticadas de usuario normal e administrador aceitaram a origem oficial e o fallback por `Referer`
- origem ausente ou externa recebeu `403` e corpo autenticado sem `application/json` recebeu `415`
- login, mutacao e logout operaram com a sessao oficial; a conta e as sessoes sinteticas foram removidas ao final
- evidencia reproduzivel no run [30142110626](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30142110626)

Nota 2026-07-22:

- mutacoes com sessao exigem `Origin` ou `Referer` oficial
- corpos autenticados precisam usar `application/json`
- rotas internas e mutacoes publicas preservam seus controles proprios
- suite cobre origem valida, ausente, invalida e content type inseguro

Problema:

- autenticacao usa cookie de sessao
- producao pode operar com `SameSite=None`
- rotas mutaveis nao validam token CSRF nem origem da requisicao

Escopo:

- escolher e documentar token CSRF ou validacao estrita de `Origin`/`Referer`
- aplicar o controle a todo `POST`, `PUT`, `PATCH` e `DELETE` autenticado
- exigir `application/json` nas mutacoes da API
- manter excecoes explicitas somente para webhooks e jobs com autenticacao propria
- usar `SameSite=Lax` ou `Strict` quando a topologia permitir

Criterios de aceite:

- requisicao cross-site sem prova CSRF recebe `403`
- frontend oficial continua operando com credenciais
- webhooks e jobs continuam funcionais e nao passam pelo controle de sessao
- testes cobrem usuario normal, administrador, origem ausente, origem invalida e preflight

Dependencias:

- alinhamento com o frontend e dominios oficiais

### SEC-003 — Eliminar vulnerabilidades conhecidas de dependencias

Prioridade:

- `P0`
- `Release blocker`

Tipo:

- Backend / Supply chain

Status:

- `Concluido`

Nota 2026-07-22:

- dependencias diretas e transitivas vulneraveis foram atualizadas
- `npm audit --omit=dev` passou de 8 vulnerabilidades para zero
- audit de producao agora faz parte de `npm run ci:check`

Baseline 2026-07-22:

- `npm audit --omit=dev`: 8 vulnerabilidades
- 3 altas e 5 moderadas
- pacotes diretos afetados incluem `axios`, `nodemailer`, `express` e `express-rate-limit`

Escopo:

- atualizar `axios` para versao sem os advisories reportados
- atualizar `nodemailer` e validar compatibilidade SMTP
- atualizar Express, rate limiter e dependencias transitivas vulneraveis
- revisar o lockfile completo depois das atualizacoes

Criterios de aceite:

- `npm audit --omit=dev` nao reporta vulnerabilidade alta ou critica
- vulnerabilidade moderada remanescente possui excecao documentada, dono e prazo
- checkout, consulta de pagamento, email e rate limiting possuem testes verdes
- lockfile atualizado e reproduzivel com `npm ci`

Dependencias:

- nenhuma

### SEC-004 — Endurecer autenticidade e logs do webhook Mercado Pago

Prioridade:

- `P0`
- `Release blocker`

Tipo:

- Backend / Pagamentos / Observabilidade

Status:

- `Concluido, implantado e QA de producao aprovado em 2026-07-25`

Nota de conclusao 2026-07-25:

- ambiente produtivo confirmou token e segredo de webhook configurados, sem permitir webhook de teste sem assinatura
- assinatura moderna valida foi aceita; assinatura ausente, invalida e expirada foi rejeitada, assim como entrada acima dos limites
- verificacao dos logs da janela de QA nao encontrou HMAC, assinatura recebida, manifest ou header de assinatura
- observacao do container ativo encontrou zero `webhook.error` nas 24 horas anteriores ao fechamento
- evidencia reproduzivel no run [30142110626](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30142110626)

Nota 2026-07-22:

- HMAC, assinatura recebida e manifest foram removidos dos logs de falha
- assinatura moderna ganhou janela de validade e limites de entrada
- IPN legacy ganhou rate limit separado e mais restritivo
- testes cobrem replay, vazamento em log e entrada acima dos limites

Problema:

- falhas de assinatura registram HMAC esperado e recebido
- timestamp assinado nao possui janela de validade
- IPN legacy numerica ignora HMAC e pode amplificar chamadas ao provedor

Escopo:

- remover assinaturas, HMAC e manifest completo dos logs
- validar formato e janela de tempo do timestamp
- limitar tamanho de headers, IDs e payloads do webhook
- isolar IPN legacy com limite mais restritivo e politica de desativacao
- preservar consulta ao provedor, validacao de valor/moeda/referencia e idempotencia

Criterios de aceite:

- nenhum log contem segredo ou material de assinatura reutilizavel
- evento moderno expirado e rejeitado
- evento moderno valido continua aceito com as duas chaves configuradas
- IPN legacy nao consegue criar credito sem confirmacao autentica no Mercado Pago
- testes cobrem replay, timestamp futuro, assinatura malformada e rotacao de chave

Dependencias:

- `SEC-003` recomendado antes da validacao final do cliente Axios

### SEC-005 — Consolidar ciclo de vida de sessao

Prioridade:

- `P1`

Tipo:

- Backend / Autenticacao / Infraestrutura

Status:

- `Concluido, implantado e QA de producao aprovado em 2026-07-24`

Nota de conclusao 2026-07-24:

- deploy oficial do SEC-005 aprovado no run [30053877020](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30053877020), com a migration `20260723150000_add_user_session_version` aplicada e os quatro invariantes financeiros preservados em zero
- Redis privado e autenticado opera com AOF, `appendfsync=everysec` e `maxmemory-policy=noeviction`; a API usa timeout ocioso de 30 minutos e expiracao absoluta de 24 horas
- QA de producao aprovado no run [30059297261](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30059297261): duas sessoes independentes, persistencia apos reinicio de Redis e API, leitura compartilhada em duas replicas, revogacao por troca de senha e exclusao correta do cookie no logout
- o QA removeu a conta sintetica e suas sessoes, restaurou API e Redis para `1/1` e a saude final permaneceu `api=ok`, `db=ok`, versao `a27ae52d7f71edf4796f78810c7d69b121fd0e699d6c9a3b3861cb7dd0d3b098`
- workflow reutilizavel de QA ficou versionado em `.github/workflows/session-security-qa.yml`; o deploy final de verificacao foi aprovado no run [30059170481](https://github.com/paganinin8n-cpu/fantasy12-api/actions/runs/30059170481)

Nota 2026-07-23:

- sessoes migradas do `MemoryStore` para Redis compartilhado
- login regenera o ID antes de persistir a identidade autenticada
- timeout ocioso e expiracao absoluta ficaram configuraveis
- reset/troca de senha e bloqueio administrativo incrementam `sessionVersion` e removem sessoes Redis
- cookies de logout/revogacao reutilizam os atributos de criacao
- JWT sem consumidor foi removido do login e das dependencias
- suite de seguranca cobre rotacao, expiracao, revogacao e paridade do cookie

Escopo:

- substituir `MemoryStore` por store compartilhado de producao
- regenerar ID da sessao depois do login
- definir timeout ocioso e expiracao absoluta
- revogar outras sessoes apos reset/troca de senha e bloqueio administrativo
- remover geracao JWT nao utilizada ou formalizar seu caso de uso

Criterios de aceite:

- sessoes sobrevivem reinicio controlado e funcionam com mais de uma replica
- login troca o identificador anonimo por um novo identificador autenticado
- reset de senha invalida sessoes anteriores
- cookies sao apagados com os mesmos atributos usados na criacao
- testes cobrem expiracao, rotacao, logout e revogacao

Dependencias:

- Redis ou store compartilhado definido pela infraestrutura
- `SEC-002` deve usar o mesmo modelo oficial de sessao

### SEC-006 — Padronizar validacao de entrada em todas as rotas

Prioridade:

- `P1`

Tipo:

- Backend / API

Status:

- `MVP V1 concluido e implantado em producao em 2026-07-25`

Evidencias do MVP V1:

- schemas estritos em `src/validators` para monetizacao administrativa, usuarios, assinaturas, rodadas, times, pagamentos, tickets, beneficios e Mesa
- `body`, `params` e `query` sensiveis ligados a `validateRequest`, com UUID, data ISO, enum, inteiro seguro e paginacao limitada
- testes negativos em `tests/security-identity-validation.test.js`

Escopo obrigatorio do MVP V1:

- exigir schema de `body`, `params` e `query` em toda rota mutavel ou sensivel de monetizacao, usuarios, rodadas, times, pagamentos, assinatura, ticket, beneficios e Mesa
- rejeitar campos desconhecidos nas operacoes financeiras e administrativas
- validar UUIDs, datas, enums, paginacao e inteiros financeiros com limites explicitos
- adicionar testes negativos para tipo incorreto, overflow, enum invalido e payload extra nas rotas cobertas

Fica para V2:

- padronizar tambem filtros e leituras publicas legadas de baixo risco
- gerar documentacao/contrato de API a partir dos schemas
- adicionar fuzzing e testes baseados em propriedades para parsers complexos

Escopo inicial:

- monetizacao administrativa
- criacao, atualizacao e resultado de rodada
- CRUD administrativo de times
- criacao, revisao, fechamento e convites de Mesa
- filtros, paginacao, UUIDs, datas, enums e inteiros financeiros

Criterios de aceite:

- toda entrada de body, params e query possui schema explicito
- schemas rejeitam campos desconhecidos em operacoes sensiveis
- valores financeiros aceitam apenas inteiros positivos dentro de limite documentado
- paginacao possui limites maximos
- nenhum controller sensivel depende de `Number(req.body...)` ou cast sem validacao
- testes negativos cobrem tipo incorreto, overflow, enum invalido e payload extra

Dependencias:

- nenhuma; pode ser dividido por dominio

### SEC-007 — Unificar autorizacao no RBAC granular

Prioridade:

- `P1`

Tipo:

- Backend / Autorizacao / Admin

Status:

- `MVP V1 concluido e implantado em producao em 2026-07-25`

Evidencias do MVP V1:

- catalogo tipado em `src/domain/permissions.ts` e autorizacao oficial em `src/middleware/authorize.middleware.ts`
- matriz rota x permissao versionada em `docs/security/authorization-matrix-v1.md`
- bypass legado por `User.role = ADMIN` removido do fechamento/liquidacao de Mesa
- cenários de usuário comum, `User.role` legado e vínculo `ADMIN` cobertos em `tests/security-rbac.test.js`
- concessao/negacao financeira e liquidacao forcada auditadas

Escopo obrigatorio do MVP V1:

- manter uma unica matriz rota x permissao para todas as rotas administrativas e operacoes sensiveis de competicao, usuarios, auditoria e financas
- usar um middleware oficial de autorizacao e remover bypass baseado somente em `User.role = ADMIN`
- exigir permissao especifica para debito/credito, bloqueio de usuario, operacao de rodada e fechamento/liquidacao de Mesa
- testar usuário comum, `User.role` sem vínculo e administrador autorizado
- auditar sucesso e falha das operacoes financeiras e de liquidacao forcada

Fica para V2:

- editor visual de papeis e permissoes
- papeis customizados por equipe operacional
- aprovacao em duas etapas para operacoes de alto valor
- recertificacao periodica de acessos administrativos

Escopo:

- remover bypass de operacoes sensiveis baseado apenas em `User.role = ADMIN`
- exigir permissao especifica para fechamento e liquidacao forcada de Mesa
- revisar todas as rotas admin e servicos chamados fora de roteadores admin
- definir politica de separacao entre permissao financeira e de competicao
- registrar resultado da operacao, nao somente permissao concedida

Criterios de aceite:

- administrador sem permissao especifica recebe `403`
- o modelo foi consolidado em um único papel `ADMIN` com capacidades completas
- operacao financeira ou de liquidacao gera auditoria de sucesso e falha
- matriz rota x permissao fica versionada e coberta por testes

Dependencias:

- catalogo oficial de permissoes administrativas

### SEC-008 — Corrigir concorrencia e semantica de convites de Mesa

Prioridade:

- `P1`

Tipo:

- Backend / Dominio / Integridade

Status:

- `MVP V1 concluido e implantado em producao em 2026-07-25`

Evidencias do MVP V1:

- politica hibrida versionada em `docs/security/mesa-invite-policy-v1.md`
- reserva condicional em `bolao-invite-reservation.ts` e entrada executadas na mesma transacao
- repeticao por participante aprovado e idempotente e nao consome novo uso
- codigo do convite removido dos metadados de auditoria
- constraints de contador e limite na migration `20260725170000_bolao_invite_atomicity`
- 12 reservas paralelas e rollback de falha validados em PostgreSQL 16 real por `test:invite:postgres`

Escopo obrigatorio do MVP V1 quando convites estiverem ativos:

- decidir e documentar se a Mesa e publica, privada ou hibrida
- executar entrada, reserva do uso e incremento do convite na mesma transacao
- usar incremento condicional para nunca ultrapassar `maxUses`
- garantir que falha na entrada nao consuma o convite e que repeticao do mesmo usuario seja idempotente ou rejeitada
- validar codigo, `maxUses` e `expiresAt` e executar teste concorrente no PostgreSQL real

Alternativa valida para o MVP V1:

- desabilitar criacao e uso de convites e manter entrada direta na Mesa; nesse caso, o restante deste item passa integralmente para V2

Fica para V2:

- revogacao em massa e rotacao de convites
- campanhas, analytics de conversao e limites por periodo
- politicas avancadas de compartilhamento e administracao

Escopo:

- executar reserva do convite, entrada e incremento em uma unica transacao
- usar incremento condicional para respeitar `maxUses`
- validar `maxUses`, `expiresAt` e codigo com schemas
- documentar se convite e requisito de acesso ou apenas atalho para Mesa publica

Criterios de aceite:

- concorrencia nunca ultrapassa `maxUses`
- falha na entrada nao consome uso do convite
- uso repetido pelo mesmo usuario e idempotente ou explicitamente rejeitado
- testes concorrentes executam contra PostgreSQL real

Dependencias:

- decisao de produto sobre Mesa publica versus privada
- reutilizar padrao atomico de `SEC-001`

### SEC-009 — Endurecer identidade, senhas e lockout

Prioridade:

- `P1`

Tipo:

- Backend / Identidade

Status:

- `MVP V1 concluido e implantado em producao em 2026-07-25`

Evidencias do MVP V1:

- email canonico compartilhado por cadastro, login e reset; CPF e telefone normalizados
- migration `20260725120000_canonical_user_identity` com preflight de colisao, backfill, indice unico funcional e constraint
- politica central de senha com pre-hash SHA-256 antes do bcrypt para preservar senhas longas e compatibilidade com hashes legados
- lockout usa incremento atomico no PostgreSQL
- bootstrap e constraints verificados em PostgreSQL 16 efemero

Escopo obrigatorio do MVP V1:

- aplicar a mesma normalizacao de email em cadastro, login e reset e garantir unicidade case-insensitive no banco
- fazer backfill seguro dos emails existentes antes da constraint
- centralizar politica de senha nos tres fluxos, aceitar senhas longas e exigir minimo compativel com o MVP
- tornar incremento de falhas e lockout atomicos e cobrir tentativas paralelas
- normalizar CPF e telefone no cadastro para impedir duplicidade por formatacao

Fica para V2:

- MFA para administradores e usuarios
- deteccao adaptativa por IP, dispositivo e reputacao
- verificacao de senhas conhecidas em vazamentos
- reautenticacao para operacoes especialmente sensiveis

Escopo:

- normalizar email antes de consultar e persistir
- garantir unicidade case-insensitive no banco
- validar e normalizar CPF e telefone
- elevar politica de senha e permitir senhas longas
- tornar incremento de falhas e lockout atomicos
- avaliar protecao por conta mais IP/dispositivo sem facilitar DoS de lockout

Criterios de aceite:

- variantes de caixa do mesmo email nao criam contas diferentes
- cadastro, login e reset usam a mesma identidade canonica
- tentativas paralelas nao burlam o lockout
- politica de senha fica centralizada e compartilhada pelos tres fluxos
- testes cobrem Unicode, caixa, concorrencia e senha longa

Dependencias:

- plano de migracao para emails existentes antes da constraint

### SEC-010 — Minimizar e governar PII e dados de pagamento

Prioridade:

- `P1`

Tipo:

- Backend / Privacidade / Operacao

Status:

- `MVP V1 concluido e implantado em producao`

Escopo obrigatorio do MVP V1:

- confirmar por teste que logs normais nao contem CPF, token, cookie, assinatura ou email completo
- armazenar somente os campos dos payloads do Mercado Pago necessarios ao processamento, conciliacao e auditoria
- restringir acesso operacional a PII e registrar quem pode consultar cada categoria
- versionar uma matriz LGPD minima com dado, finalidade, base de uso, acesso, retencao e responsavel
- definir procedimento manual auditavel de correcao e exclusao para o lancamento

Fica para V2:

- expurgo automatizado por categoria e politica
- portal/processo automatizado para solicitacoes do titular
- criptografia de campos selecionados em repouso e gestao dedicada de chaves
- governanca de backups, anonimização e relatorios periodicos de acesso

Escopo:

- remover email de logs de recuperacao e entrega ou aplicar mascaramento
- inventariar CPF, telefone, email e payload completo do Mercado Pago
- definir retencao e expurgo para tokens, webhooks, auditoria e logs
- limitar acesso operacional a dados sensiveis
- documentar criptografia em transito, repouso e backups

Criterios de aceite:

- logs normais nao contem CPF, token, cookie, assinatura ou email completo
- payload de pagamento persiste somente campos necessarios ou possui retencao definida
- processo de expurgo e testavel e auditavel
- matriz de dados documenta finalidade, retencao e acesso

Dependencias:

- politica legal/LGPD e requisitos operacionais de auditoria

### SEC-011 — Criar suite e gates de seguranca

Prioridade:

- `P1`

Tipo:

- QA / CI / Seguranca

Status:

- `MVP V1 concluido e implantado em producao`

Escopo obrigatorio do MVP V1:

- manter audit de dependencias, baseline fresh, politica de migrations, build e suites criticas como gates de release
- adicionar matriz/testes que falhem quando rota administrativa ou sensivel perder autenticacao ou permissao
- cobrir headers, rate limit e os cenarios concorrentes habilitados no MVP
- bloquear vulnerabilidade alta ou critica e regressao nova de migration
- manter QA produtiva reproduzivel para controles financeiros, CSRF, webhook e sessao

Fica para V2:

- SAST, DAST e secret scanning dedicados
- execucao agendada de suites ofensivas e de carga
- relatorios historicos, tendencias e SLA de correcao
- cobertura automatizada de todos os cenarios V2 de identidade e privacidade

Escopo:

- adicionar testes de autenticacao, autorizacao, CSRF, rate limit e headers
- adicionar testes concorrentes para carteira, inventario e convite
- tornar audit de dependencias um gate de release
- transformar os 39 achados conhecidos da cadeia legacy de migrations em baseline controlada
- falhar CI quando surgir regressao nova na cadeia, baseline fresh ou politica de bootstrap

Criterios de aceite:

- PR nao pode reduzir controles de rota sem teste falhar
- vulnerabilidade alta ou critica bloqueia release
- regressao nova de migration bloqueia CI sem exigir que a cadeia legacy seja reescrita
- suite publica relatorio reproduzivel e mantem tempo de execucao aceitavel

Dependencias:

- cenarios produzidos por `SEC-001` a `SEC-009`

### SEC-012 — Endurecer container e runtime de producao

Prioridade:

- `P1`

Tipo:

- Infraestrutura / Supply chain

Status:

- `MVP V1 concluido e implantado em producao`

Escopo obrigatorio do MVP V1:

- migrar API e worker para uma versao Node LTS ainda suportada
- executar os processos como usuario nao-root
- remover dependencias de desenvolvimento da imagem final
- executar scanner da imagem e bloquear vulnerabilidade alta ou critica sem excecao documentada
- preservar healthcheck, migrations, Prisma, API, worker e scripts operacionais

Fica para V2:

- fixar imagem base por digest e automatizar sua renovacao
- gerar SBOM, assinatura e proveniencia verificavel do artefato
- adotar filesystem somente leitura, capabilities minimas e politica de seccomp quando compativel
- automatizar politicas de supply chain e atestacao no CI

Escopo:

- migrar para runtime Node LTS suportado
- executar processo como usuario nao-root
- instalar/copiar apenas dependencias de producao no runtime
- fixar imagem por digest e automatizar atualizacoes
- revisar pacotes de sistema e superficie dos scripts copiados
- gerar SBOM e registrar procedencia da imagem

Criterios de aceite:

- container nao executa a aplicacao como root
- runtime nao contem dependencias de desenvolvimento
- scanner de imagem nao reporta vulnerabilidade alta/critica sem excecao aprovada
- healthcheck, API, worker, Prisma e scripts operacionais continuam funcionais

Dependencias:

- `SEC-003` para baseline limpa de dependencias Node

## P1. Regras centrais do produto

### 5. Desacoplar `PRO` de `User.role`

Tipo:

- Backend / Dominio

Status sugerido:

- `Concluido`

Tarefas:

- tratar `ADMIN` como role estrutural
- tratar `PRO` como estado de assinatura
- mover elegibilidade PRO para `Subscription.status`, `Subscription.plan` e vigencia
- revisar servicos que ainda dependem de `user.role = PRO`

Nota 2026-06-04:

- elegibilidade PRO em runtime passa a depender da assinatura ativa, nao de `User.role`
- concessao de beneficios por rodada usa apenas `Subscription`
- ajuste/cancelamento administrativo de assinatura nao altera mais o papel estrutural do usuario
- enum legado `UserRole.PRO` ainda existe no schema e nos contratos para limpeza futura com migracao planejada

Nota 2026-06-06:

- dependencias funcionais restantes de `user.role = PRO` foram removidas dos fluxos de beneficios e scripts operacionais
- `npm run product:rules:check` passa a impedir uso de `User.role` como fonte de elegibilidade PRO fora da camada estrutural/compatibilidade
- `UserRole.PRO` permanece apenas como legado de schema/contrato para migracao futura, nao como regra de negocio ativa

Nota 2026-06-20:

- limpeza estrutural executada: `UserRole.PRO` removido do Prisma schema, baseline fresh e contratos de frontend
- migracao `20260620_remove_userrole_pro` converte usuarios legados com `role = PRO` para `NORMAL`
- assinatura ativa continua sendo a fonte unica de elegibilidade PRO
- `npm run product:rules:check`, baseline fresh e build da API validam a regra

### 6. Canonizar beneficios por plano

Tipo:

- Backend / Produto

Status sugerido:

- `Concluido`

Tarefas:

- definir regra oficial FREE
- definir regra oficial PRO mensal
- definir regra oficial PRO anual
- refletir isso no job de abertura de rodada e no consumo de beneficios

Nota 2026-05-22:

- usuario normal recebe 2 duplas gratuitas por rodada
- usuario PRO recebe 4 duplas e 2 super duplas gratuitas por rodada
- beneficios gratuitos continuam nao acumulativos entre rodadas
- consumo de ticket usa primeiro beneficios gratuitos e depois saldo comprado

Nota 2026-05-31:

- regra da planilha incorporada ao backlog: rankings de bolao usam a janela propria do ranking, somando `scoreRound` das rodadas dentro de `startDate` e `endDate`
- `scoreInitial` permanece como marco auditavel do acumulado global antes do inicio, mas a pontuacao exibida do bolao vem do desempenho dentro da janela

Nota 2026-06-06:

- regra oficial de beneficios por rodada centralizada em `ROUND_BENEFIT_GRANTS`
- FREE recebe 2 duplas e 0 super duplas
- PRO mensal recebe 4 duplas e 2 super duplas
- PRO anual recebe 4 duplas e 2 super duplas
- concessao e reprocessamento de beneficios usam assinatura ativa como fonte unica de elegibilidade PRO

Nota 2026-06-08:

- consumo de ticket passou a auditar a origem de cada multiplicador usado
- auditoria registra quantos beneficios vieram do saldo gratis da rodada e quantos vieram do inventario comprado

### 7. Fechar ranking FREE, PRO e boloes premium

Tipo:

- Backend / Produto

Status sugerido:

- `Concluido`

Tarefas:

- revisar separacao real entre ranking global, PRO e bolao
- garantir restricao de bolao premium para `PRO ANNUAL`, se essa for a regra oficial
- garantir inscricao automatica no ranking PRO mensal, se essa regra for mantida

Nota 2026-06-06:

- dashboard mensal filtra ranking PRO por assinatura ativa
- Mesas premium continuam restritas a assinatura PRO anual ativa para criacao
- ranking de Mesa usa janela propria em `RankingWindowScoreService`
- a pontuacao da Mesa segue a regra da planilha: `scoreTotalCurrent - scoreInitial`
- `scoreInitial` fica preservado como marco auditavel do acumulado antes da ativacao da Mesa
- a regra protege contra valor negativo quando o baseline supera o total corrente

Nota 2026-06-08:

- implementado teste automatizado para a regra `scoreTotalCurrent - scoreInitial`
- recalculo e fechamento de ranking registram auditoria quando score ou posicao mudam
- criacao manual de ranking e adicao manual de participante agora registram baseline e auditoria

### 8. Revisar payload de perfil e permissao do usuario

Tipo:

- Backend / Frontend

Status sugerido:

- `Concluido`

Tarefas:

- enriquecer `/api/me` com estado funcional do usuario
- preferir `isPro`, `subscriptionPlan` e `adminRoles`
- reduzir dependencia do frontend em `role = PRO`

Nota 2026-05-22:

- `/api/me` agora retorna `nickname`, `phone`, `bio`, `profileImage` e `adminRoles`
- perfil editavel disponivel no frontend ativo

### 9. Decidir sobre login Google

Tipo:

- Produto / Backend / Frontend

Status sugerido:

- `Concluido e implantado`

Tarefas:

- decidir se Google login entra agora ou fica para roadmap
- se entrar, modelar OAuth e UX
- se nao entrar, remover mencao como se fosse funcionalidade atual

## P1. Frontend ativo e experiencia principal

### 10. Consolidar fluxo principal de palpites

Tipo:

- Frontend / UX

Status sugerido:

- `Concluido`

Referencia:

- `responsive_match_analysis_picks`

Tarefas:

- refazer a tela de ticket como experiencia mobile-first
- destacar palpite gratis ativo
- destacar duplas e super duplas gratis e pagas
- explicitar progresso da selecao
- melhorar CTA final

Nota 2026-06-06:

- fluxo de ticket consolidado com progresso 12/12, saldo tatico e separacao entre multiplicadores gratis e comprados
- resumo lateral passa a destacar duplas, super duplas, fichas e proximo passo
- CTA final conduz para conferencia antes do envio definitivo

### 11. Implementar resumo de palpite antes do envio

Tipo:

- Frontend / UX

Status sugerido:

- `Concluido`

Referencia:

- `responsive_prediction_summary_modal`

Tarefas:

- criar etapa de revisao antes do submit
- destacar selecoes `2x` e `4x`
- confirmar envio com clareza

Nota 2026-06-06:

- modal `TicketPreviewModal` virou etapa de conferencia final antes do envio
- revisao mostra os 12 jogos, selecao marcada, uso de `2x` e `4x`, e consumo gratis/comprado
- botao de envio fica bloqueado para tickets ja enviados e comunica que a confirmacao e definitiva

### 12. Revisar UX da BarPage

Tipo:

- Frontend / Monetizacao

Status sugerido:

- `Concluido`

Referencia:

- `responsive_bar_store_details`

Tarefas:

- preservar pacotes alinhados com a regra comercial de `fichas`
- manter `1 ficha = R$ 0,50` como referencia fixa de valor
- evitar comunicar desconto sobre `fichas`
- continuar melhorando hierarquia dos pacotes
- manter `duplas` e `super duplas` como extras, nao como formacao de preco
- preservar a regra fixa de `4 duplas` e `2 super duplas` por rodada
- continuar melhorando a conexao entre fichas, duplas e super duplas
- continuar aumentando clareza comercial da loja

Nota 2026-05-22:

- `BarPage` recebeu `Menu Tatico` para compra de duplas e super duplas por fichas
- compra de extras independe do usuario ser normal ou PRO
- extras comprados entram no inventario persistente do usuario

Nota 2026-06-06:

- BarPage reorganizada em saldo, Menu Tatico e compra de fichas
- compra de fichas comunica referencia fixa de `1 ficha = R$ 0,50` sem linguagem de desconto
- extras ficam claramente separados da compra de fichas e preservam inventario persistente

### 13. Evoluir tela de perfil

Tipo:

- Frontend / UX

Status sugerido:

- `Concluido`

Referencia:

- `responsive_profile_settings`

Tarefas:

- tornar status PRO mais visivel
- melhorar formulario de perfil
- deixar a gestao de conta mais clara
- permitir troca de senha pelo proprio usuario logado
- validar senha atual, nova senha e confirmacao no frontend
- exibir feedback claro sem encerrar sessao automaticamente

Nota 2026-05-22:

- formulario de perfil editavel entregue
- ainda resta refinamento visual fino do estado PRO e gestao de conta

Nota 2026-05-31:

- backend ja dispoe de `POST /api/me/password`
- perfil ativo do frontend ja expoe troca de senha com validacao de senha atual, nova senha e confirmacao

Nota 2026-06-06:

- perfil recebeu bloco dedicado de status PRO, vigencia e beneficios de conta
- gestao de assinatura, carteira, palpites, mesas, senha e saida ficou mais explicita

### 14. Criar fluxo visual de bolao

Tipo:

- Frontend / Produto

Status sugerido:

- `Concluido`

Referencia:

- `responsive_create_league_modal`

Tarefas:

- criar entrada e criacao de bolao no frontend ativo
- expor regras de premium e assinatura
- organizar datas, custo e observacoes

Nota 2026-05-22:

- `POST /api/boloes` entregue
- criacao visual de bolao para PRO anual entregue no frontend ativo
- backend restringe criacao a assinatura PRO anual ativa

### 15. Simplificar a dashboard do jogador

Tipo:

- Frontend / Produto

Status sugerido:

- `Concluido`

Tarefas:

- eliminar redundancia entre hero superior, `Sua rodada` e `Meu envio atual`
- consolidar `rodada + status + envio` no primeiro bloco
- reduzir cards secundarios para resumo e CTA
- revisar necessidade de botao de retorno ao topo conforme layout final

Nota 2026-06-06:

- hero passou a concentrar rodada, status, envio e CTAs principais
- bloco redundante de rodada ativa foi removido da sequencia do dashboard
- resumos secundarios ficaram focados em palpites, ranking, Bar e Mesas

## P1. Admin operacional

### 16. Consolidar admin de rodadas

Tipo:

- Frontend / Backend

Status sugerido:

- `Concluido`

Referencias:

- `admin_rodadas_management`
- `admin_create_round_form`

Tarefas:

- criar rodada com exatamente 12 jogos cadastrados
- editar datas e jogos enquanto a rodada esta em `DRAFT`
- refletir estados `DRAFT`, `OPEN`, `CLOSED`, `SCORED`
- lancar resultado por jogo com selecao `Casa`, `Empate` e `Fora`
- fechar e apurar rodada usando o motor automatico de pontuacao existente

### 17. Consolidar admin de usuarios

Tipo:

- Frontend / Backend

Status sugerido:

- `Concluido`

Referencia:

- `admin_user_management`

Tarefas:

- expor tela ativa para gestao de usuarios
- listar por padrao os usuarios mais recentes cadastrados
- permitir pesquisa por nome, email e apelido para operacao em bases grandes
- paginar resultados de usuarios no backend e frontend
- permitir ajuste operacional de coins e beneficios
- alinhar com o modelo final de assinatura e roles
- permitir bloqueio administrativo de usuario com motivo
- permitir liberacao administrativa de usuario bloqueado
- permitir ajuste manual de plano pago com vigencia
- permitir cancelamento manual de plano com auditoria
- exibir historico administrativo relevante por usuario
- tornar permissoes admin granulares para acoes sensiveis

Nota 2026-05-22:

- `GET /api/admin/users` entregue e protegido por permissao admin
- tela `Admin > Usuarios` entregue no frontend ativo
- ajuste operacional de coins e beneficios continua pendente

Nota 2026-05-31:

- prioridade nova: transformar admin em gestor operacional do sistema
- acoes sensiveis devem gerar `AdminAuditLog` com admin, alvo, payload, IP e motivo
- bloqueio administrativo deve ser separado do bloqueio temporario de login por brute force

Nota 2026-06-06:

- tela `Admin > Usuarios` exibe historico auditavel por usuario
- ajuste de beneficios taticos foi separado de credito de carteira
- beneficios pagos entram em `UserBenefitInventory`; beneficios gratis exigem rodada
- bloqueio, liberacao e plano usam permissoes mais granulares (`USER_BLOCK`, `USER_UNBLOCK`, `USER_PLAN_WRITE`)

Nota 2026-06-11:

- referencia visual nova: grade operacional com usuario, papel/plano, fichas, duplas e super duplas em linhas editaveis
- backend de `GET /api/admin/users` ja suporta `page`, `limit`, `q/query` e ordenacao por `createdAt desc`
- pendente no frontend: expor controles de paginacao, preservar busca entre paginas e trocar a experiencia de lista/detalhe por uma grade operacional ou modo hibrido
- pesquisa deve ser requisito de primeira linha, pois a gestao com milhares de usuarios fica impraticavel sem filtro server-side
- paginacao deve ser server-side, com limite padrao conservador e opcao de navegar pagina anterior/proxima
- ajustes rapidos de fichas, duplas e super duplas devem continuar auditaveis e exigir motivo quando alterarem saldo de forma administrativa

Nota 2026-06-20:

- tela `Admin > Usuarios` consolidada com busca server-side, paginacao, ordenacao por cadastro recente e grade operacional
- plano exibido passa a depender de assinatura ativa, sem fallback por `User.role = PRO`
- detalhe progressivo por abas (`Resumo`, `Acesso`, `Plano`, `Saldos`, `Historico`) substitui a exibicao simultanea de muitos cards
- aba `Resumo` passou a mostrar estado operacional da conta, plano, fichas, duplas e super duplas
- ajustes rapidos de fichas, duplas e super duplas continuam exigindo motivo e gerando auditoria

### 18. Consolidar logs operacionais no admin

Tipo:

- Frontend / Backend / Operacao

Status sugerido:

- `Concluido`

Referencia:

- `admin_system_logs`

Tarefas:

- definir fonte de logs visiveis
- criar filtros uteis para operacao
- expor trilha auditavel de eventos relevantes

Nota 2026-05-22:

- `GET /api/admin/logs` entregue e protegido por permissao admin
- tela `Admin > Logs` entregue no frontend ativo
- filtros e rotina operacional de uso dos logs ainda podem amadurecer

Nota 2026-05-25:

- painel `Admin > Operação` entregue para sinais agregados de pagamentos, webhooks, assinaturas e configuração crítica
- `GET /api/admin/operational/status` entregue e protegido por permissão de auditoria

Nota 2026-06-06:

- `GET /api/admin/logs` recebeu filtros de fonte, entidade, entityId, acao, ator e limite
- tela `Admin > Logs` recebeu filtros operacionais, contadores e horario da ultima carga
- historico de usuario reaproveita a mesma trilha de auditoria para investigacao por alvo

## P2. Qualidade, seguranca e operacao

### 19. Endurecer jobs internos, webhooks e auditoria

Tipo:

- Backend / Seguranca

Status sugerido:

- `Concluido`

Tarefas:

- revisar protecao de jobs internos
- amadurecer trilha auditavel
- revisar idempotencia e rastreabilidade de webhooks

Nota 2026-06-06:

- jobs internos usam middleware `internalJobAuth` de forma consistente
- execucoes internas passam por `InternalJobRunnerService` com `RUNNING`, `SUCCESS`, `FAILED` e hit idempotente
- jobs de rodada, abertura, rankings expirados, revalidacao de assinaturas e alertas ganharam rastreabilidade
- webhook Mercado Pago manteve criacao race-safe por evento unico e rastreamento em `payment_webhook_events`

Nota 2026-06-08:

- pagamentos, webhooks, compras de beneficios, convites de Mesa, entrada em Mesa, ativacao de Mesa, captura de baseline, envio de ticket e recalculo de ranking receberam auditoria de dominio persistida
- rotas de pagamento passaram a declarar `authMiddleware` explicitamente
- cadastro, compra de beneficios, checkout/cancelamento de assinatura, webhooks e jobs internos receberam rate limit por categoria
- variaveis `RATE_LIMIT_WEBHOOK_MAX` e `RATE_LIMIT_INTERNAL_JOB_MAX` foram documentadas em `.env.example`

### 20. Fechar observabilidade minima

Tipo:

- Infra / Operacao

Status sugerido:

- `Concluido`

Tarefas:

- logs estruturados
- healthchecks uteis
- checklist de incidente
- visibilidade minima para pagamentos e jobs

Nota 2026-05-25:

- `/health` agora valida conexão com banco antes de retornar `db: ok`
- `GET /api/admin/operational/status` consolida sinais mínimos de operação
- frontend recebeu `Admin > Operação` com status geral, configuração Mercado Pago, pagamentos, webhooks, assinaturas e rodada aberta
- ainda falta rotina externa de alerta/notificação e runbook de incidente testado

Nota 2026-06-06:

- anomalias podem ser enviadas para webhook externo via `OPERATIONS_ALERT_WEBHOOK_URL`
- `GET /api/admin/operational/status` inclui jobs, alerta externo configurado e runbook rapido
- `POST /internal/jobs/alerts/run` executa rotina de alertas com protecao e rastreabilidade
- `docs/operational-runbook.md` documenta teste de incidente e checklist de verificacao

### 21. Definir rotina de backup e restore

Tipo:

- Banco / Operacao

Status sugerido:

- `Concluido`

Tarefas:

- definir backup do Postgres
- definir restore testado
- documentar operacao

Nota 2026-06-07:

- `npm run db:backup` cria dump Postgres custom com checksum SHA-256 e manifest
- `npm run db:backup:verify` valida arquivo, manifest e leitura via `pg_restore --list`
- `npm run db:restore` restaura em URL alvo explicita, com dry-run e protecao contra uso acidental da `DATABASE_URL`
- `.env.example` documenta `BACKUP_DIR`, `BACKUP_RETENTION`, `BACKUP_UPLOAD_COMMAND` e `RESTORE_DATABASE_URL`
- `docs/database-backup-restore.md` define politica inicial, agendamento, restore testado e checklists

## P2. Arquitetura de frontend

### 22. Criar mini design system do Boteco12

Tipo:

- Frontend / UX

Status sugerido:

- `Concluido`

Tarefas:

- tokens de cor
- padroes de card
- padroes de status e badge
- padroes de CTA
- padroes de modal
- padroes de footer fixo mobile

Nota 2026-06-07:

- frontend recebeu mini design system em `src/components/ds`
- tokens de pagina, superficie, texto e controles foram centralizados
- componentes base criados: `PageShell`, `PageHero`, `Card`, `Panel`, `MetricCard`, `StatusBadge`, `Notice`, `Button`, `TextInput`, `SelectInput`, `EmptyState`, `LoadingState`
- telas migradas parcialmente: Dashboard, Profile, AdminUsers, AdminLogs e AdminOperations
- documentacao criada em `docs/mini-design-system.md` no repositorio frontend

### 23. Remover ou arquivar definitivamente telas legadas

Tipo:

- Frontend

Status sugerido:

- `Concluido`

Tarefas:

- revisar telas antigas fora do fluxo ativo
- remover `fetch` hardcoded restante
- evitar duplicidade de UX e contrato

Nota 2026-05-22:

- pagina orfa `src/pages/Ranking.tsx` removida do frontend
- `AdminPage.tsx` legado ja nao existe no frontend atual
- nao ha `fetch` hardcoded restante em `src`
- rota `/betting` permanece apenas como redirecionamento compatível para `/ticket`

## P3. Assinaturas e expansao controlada

### 24. Revisar planos e precificacao de assinatura

Tipo:

- Produto / Backend / Frontend / Pagamentos

Status sugerido:

- `Parcial`

Tarefas:

- validar regra comercial de PRO mensal por R$ 24,90
- validar regra comercial de PRO anual em 12x de R$ 9,90
- validar PIX anual por R$ 99,00 com comunicacao "paga 10 meses e ganha 12"
- alinhar pacotes e gateway antes de expor como fluxo financeiro final

Nota 2026-05-24:

- catalogo canonico de planos exposto em `GET /api/subscription/plans`
- frontend de assinatura mostra PRO mensal, PRO anual no cartao e PRO anual no PIX
- contrato de `GET /api/subscription` alinhado no frontend para usar `isPro`, `isAnnualPro` e `subscription`
- `POST /api/subscription/checkout` cria checkout Mercado Pago para os planos PRO
- frontend redireciona para o checkout e volta com status `success`, `pending` ou `failure`
- webhook de pagamento aprovado renova/ativa assinatura via `metadata.plan`
- ainda falta teste real de pagamento de assinatura em producao antes de considerar o fluxo financeiro fechado

### 25. Refinar experiencia premium

Tipo:

- Produto / Frontend / Backend

Status sugerido:

- `Concluido e implantado`

Tarefas:

- destacar valor do PRO
- diferenciar mensal e anual
- preparar eventos exclusivos e beneficios premium

### 26. Automatizar CI/CD completo

Tipo:

- Infra / Operacao

Status sugerido:

- `Concluido`

Tarefas:

- pipeline de build
- pipeline de deploy
- padrao de release

Nota 2026-07-04:

- workflow .github/workflows/deploy.yml consolidado como CI/CD oficial da API
- pull requests para main passam por npm ci, Prisma Client, npm run ci:check e build Docker
- push para main empacota o codigo-fonte, sincroniza o diretorio do serviço api no EasyPanel, aciona deploy via RPC e valida /health
- baseline fresh Prisma foi realinhada ao schema atual para que o check de release seja confiavel
- deploy continua sem aplicar migrations automaticamente; migrations seguem como etapa explicita de release controlada

## P1. UX responsiva e separacao visual sem regressao funcional

Principio desta frente:

- as melhorias abaixo sao de organizacao visual, responsividade e clareza de fluxo
- nao alterar regra de negocio, contratos de API, calculos, auditoria ou permissoes sem item tecnico separado
- preservar rotas existentes e comportamento funcional ja validado
- cada entrega deve ser validada em desktop e mobile antes de deploy
- quando houver risco de mudanca funcional, abrir tarefa separada de backend/produto antes de implementar

### 27. Reorganizar Admin > Rodadas por tarefa

Tipo:

- Frontend / UX Admin

Status sugerido:

- `Concluido e implantado`

Objetivo:

- reduzir poluicao da tela de rodadas separando criacao, operacao da rodada ativa e historico

Tarefas:

- separar visualmente `Rodada ativa` de `Criar nova rodada`
- mover rodadas encerradas, apuradas, canceladas ou em rascunho para area de `Historico de rodadas`
- manter os fluxos existentes de criar, editar jogos, abrir, fechar, lancar resultado e apurar
- preservar a exigencia de 12 jogos por rodada
- manter estados internos atuais (`DRAFT`, `OPEN`, `CLOSED`, `SCORED`, `CANCELLED`), mas exibir labels em portugues
- no mobile, transformar criacao/edicao em fluxo vertical com secoes curtas
- evitar cards competindo entre si; usar blocos e divisorias por tarefa

Critérios de aceite:

- admin entende rapidamente qual rodada esta ativa
- criacao de rodada nao disputa espaco com historico
- nenhuma regra de apuracao ou criacao e alterada
- resultado e apuracao seguem funcionando como antes

### 28. Reorganizar Admin > Usuarios com detalhe progressivo

Tipo:

- Frontend / UX Admin

Status sugerido:

- `Concluido e implantado`

Objetivo:

- preservar a grade operacional de usuarios, mas reduzir excesso visual no detalhe inferior

Tarefas:

- manter busca, paginacao e ordenacao por usuarios recentes
- manter colunas operacionais de plano, fichas, duplas, super duplas e status
- substituir o conjunto de muitos cards inferiores por detalhe progressivo
- no desktop, abrir detalhe em painel lateral ou area dedicada com abas
- no mobile, abrir detalhe em tela/drawer full-screen
- organizar detalhes em abas: `Resumo`, `Acesso`, `Plano`, `Fichas e beneficios`, `Historico`
- manter ajustes rapidos auditaveis e com motivo
- manter bloqueio, liberacao, plano manual, debito/credito e historico funcionando
- traduzir qualquer status tecnico visivel para portugues

Critérios de aceite:

- tabela continua eficiente para muitos usuarios
- detalhe nao aparece todo de uma vez
- admin consegue executar as mesmas acoes atuais
- historico e auditoria seguem visiveis quando solicitados

### 29. Revisar Dashboard do jogador como tela de decisao rapida

Tipo:

- Frontend / UX Jogador

Status sugerido:

- `Concluido e implantado`

Objetivo:

- fazer a primeira tela responder rapidamente o que o jogador deve fazer agora

Tarefas:

- destacar o estado principal: rodada aberta, palpite enviado, rodada fechada ou sem rodada ativa
- exibir CTA principal conforme estado: `Fazer palpites`, `Ver meus palpites`, `Acompanhar ranking` ou `Ir ao Bar`
- reduzir resumos redundantes
- deixar fichas, duplas e super duplas como indicadores secundarios, nao como excesso de cards
- melhorar hierarquia mobile-first
- preservar links e rotas atuais

Critérios de aceite:

- usuario identifica o proximo passo em ate poucos segundos
- nenhuma chamada de API ou regra de rodada muda
- dashboard continua levando para palpites, historico, Bar e Mesas

### 30. Polir fluxo de palpites sem alterar motor de jogo

Tipo:

- Frontend / UX Jogador

Status sugerido:

- `Concluido e implantado`

Objetivo:

- reduzir ruído visual na tela mais importante do jogador preservando regras atuais

Tarefas:

- manter 12 jogos e progresso claro
- preservar regras de dupla e super dupla, incluindo consumo gratis/comprado
- manter modal de revisao antes do envio
- simplificar visual dos jogos no mobile
- deixar CTA final fixo ou facilmente acessivel quando todos os palpites estiverem prontos
- reforcar pontuacao esperada e multiplicadores sem virar texto explicativo longo

Critérios de aceite:

- envio de ticket continua igual tecnicamente
- consumo de duplas/super duplas segue auditavel e correto
- mobile nao exige rolagem confusa para concluir a rodada

### 31. Reorganizar Meus palpites e historico do jogador

Tipo:

- Frontend / UX Jogador

Status sugerido:

- `Concluido e implantado`

Objetivo:

- deixar historico mais limpo e legivel, principalmente no celular

Tarefas:

- exibir por rodada: pontuacao, acertos, duplas acertadas, super duplas acertadas e status em portugues
- esconder detalhes dos 12 jogos em acordeao/expandir
- separar palpite enviado, resultado oficial e criterios de desempate
- remover termos internos como `SCORED`, `OPEN`, `CLOSED` da interface final
- preservar dados e calculos existentes

Critérios de aceite:

- jogador entende por que pontuou
- desempate por duplas/super duplas fica claro
- tela nao vira uma lista extensa de informacoes sempre abertas

Nota 2026-07-05:

- historico de palpites nao deve sumir quando houver rodada aberta ou palpite atual
- tela Meus palpites deve priorizar o palpite atual em aberto, mas manter o historico visivel logo abaixo
- dashboard e menu do usuario devem manter atalho claro para Meus palpites
- copy do fluxo de envio deve falar em conferir/confirmar palpites, nao em finalizar analise
- Dupla e Super so podem ser marcadas depois que o usuario escolher Casa, Empate ou Fora no jogo
- envio definitivo continua exigindo palpite marcado nos 12 jogos da rodada

### 32. Revisar Bar/Balcao como hub do jogador

Tipo:

- Frontend / UX Jogador / Monetizacao

Status sugerido:

- `Concluido e implantado`

Objetivo:

- fazer o Bar parecer uma area viva do produto, nao apenas uma loja

Tarefas:

- separar saldo, compra de fichas, compra de duplas/super e atalhos de jogo
- manter regra comercial atual de fichas e extras
- reduzir excesso de cards e repeticao
- reforcar linguagem de Bar/Balcao quando fizer sentido para o negocio
- garantir que usuario normal e PRO vejam opcoes permitidas sem confusao

Critérios de aceite:

- compra continua funcionando como hoje
- usuario entende diferenca entre fichas, duplas e super duplas
- layout mobile fica claro e escaneavel

### 33. Revisar Mesas como experiencia social/gamificada

Tipo:

- Frontend / UX Jogador / Produto

Status sugerido:

- `Concluido, implantado e coberto por regressao mobile`

Objetivo:

- simplificar descoberta, entrada e acompanhamento de Mesas para clientes

Tarefas:

- organizar lista de Mesas com estado, participantes, custo e ciclo por rodadas
- destacar convite/link/codigo quando aplicavel
- manter o detalhe compacto, com `Placar` e `Regras`

Nota de conclusao 2026-10-08:

- Mesa não depende mais de rodada vinculada para criação/inscrição
- cliente cria Mesa pelo fluxo proprio e entra automaticamente quando a publica
- admin cria Mesa pelo fluxo administrativo, não entra automaticamente e pode participar depois como qualquer cliente
- descoberta separa Mesas do cliente das oportunidades abertas e mantém encerradas fora da visão principal
- pesquisa, filtros, ordenação, paginação e estados de elegibilidade são calculados no servidor

Critérios de aceite:

- usuario entende como entrar em uma Mesa (convite/lista)
- cliente elegivel consegue criar, publicar e entrar automaticamente na propria Mesa
- admin não é inscrito automaticamente na Mesa que cria
- detalhe da Mesa nao concentra informacao demais em uma unica dobra

### 33b. Reativar criacao de Mesa para usuario PRO com regras proprias

Tipo:

- Produto / Backend / Frontend

Status sugerido:

- `Concluido e implantado`

Objetivo:

- permitir que cliente elegivel crie Mesas pelas regras oficiais, preservando o fluxo administrativo separado

Tarefas:

- aplicar elegibilidade de assinatura na criação de Mesa com Tampinhas
- manter Mesa Patrocinada exclusiva do admin
- publicar Mesa do cliente com entrada automática e débito atômico quando houver custo
- publicar Mesa administrativa sem inscrever nem debitar o operador

Critérios de aceite:

- cliente cria Mesa apenas sob as regras oficiais documentadas
- admin continua podendo criar Mesas operacionais
- regressao de entrada/convite/ranking coberta por testes

### 34. Revisar Perfil, assinatura e conta

Tipo:

- Frontend / UX Jogador

Status sugerido:

- `Concluido e implantado`

Objetivo:

- reduzir poluicao visual no perfil e deixar conta/seguranca/assinatura mais previsiveis

Tarefas:

- separar visualmente `Dados pessoais`, `Seguranca`, `Assinatura`, `Pagamentos` e `Sair da conta`
- reduzir cards em excesso; usar abas ou secoes simples
- manter troca de senha exigindo senha atual
- manter fluxo de assinatura e pagamento como ja existe
- destacar status PRO sem competir com formulario de perfil

Critérios de aceite:

- perfil nao tem labels sobrepostos ou campos desalinhados
- troca de senha segue segura
- assinatura e dados de conta continuam acessiveis

### 35. Criar checklist de regressao visual e funcional mobile-first

Tipo:

- Frontend / QA

Status sugerido:

- `Concluido e incorporado ao fluxo de QA`

Objetivo:

- garantir que melhorias visuais nao quebrem fluxos ja entregues

Tarefas:

- criar checklist por tela: Dashboard, Palpites, Historico, Bar, Mesas, Perfil, Admin Rodadas e Admin Usuarios
- validar breakpoints mobile, tablet e desktop
- validar que botoes principais continuam visiveis e acionaveis
- validar que status aparecem em portugues
- validar que formularios nao quebram labels/campos
- validar fluxos criticos: login, palpite, envio, compra, perfil, admin rodada, admin usuario
- registrar screenshots de antes/depois para decisoes de produto

Critérios de aceite:

- cada refatoracao visual vem acompanhada de verificacao minima
- nenhum fluxo funcional validado anteriormente e removido sem decisao explicita
- bugs visuais de sobreposicao/quebra viram correcoes antes de deploy

### 36. Evoluir Dashboard mobile com selo de plano e slot de campanha

Tipo:

- Frontend / UX Jogador / Monetizacao

Status sugerido:

- `Concluido e implantado`

Objetivo:

- aproximar o Dashboard de uma experiencia mobile app-like sem mudar regras de negocio

Tarefas:

- exibir o plano do usuario ao lado da saudacao
- remover o plano dos resumos numericos quando nao for informacao operacional
- deixar um slot de campanha/patrocinio que aparece somente quando houver campanha ativa
- manter CTA principal de palpite como primeira acao da tela
- preservar ranking, Bar, Mesas e historico como areas secundarias

Critérios de aceite:

- usuario identifica rapidamente se esta Free, PRO, PRO anual ou Admin
- campanha inativa nao ocupa espaco na tela
- campanha ativa nao compete com o CTA de palpite
- layout mobile continua sem sobreposicao ou rolagem horizontal

### 37. Redefinir logica de Mesas com entrada imediata e ranking por periodo

Tipo:

- Backend / Frontend / Produto / Ranking

Status sugerido:

- `Concluido na forma das regras oficiais vigentes e implantado`

Objetivo:

- manter entrada imediata e atômica, ranking auditável e ciclo de vida definido pela categoria da Mesa.

Nota de conclusao 2026-10-08:

- Mesa com Tampinhas exige capacidade máxima, fecha inscrições por lotação e termina depois da quantidade configurada de rodadas
- Mesa com Tampinhas não usa data final de inscrições nem data final da Mesa
- Mesa Free exige quantidade de rodadas e data limite; termina no primeiro limite atingido
- Mesa Patrocinada é criada somente pelo admin e pode encerrar por rodadas ou por data
- cliente criador entra automaticamente quando publica; admin criador permanece fora até solicitar participação
- débito, inclusão do participante, atualização financeira e snapshot de entrada ocorrem atomicamente
- ranking da Mesa preserva a janela oficial e não altera o ranking global acumulado
- decisões completas por categoria permanecem em `docs/mesa-official-rules-v2-decisions.md`

Controles de ranking entregues:

- o ranking global/acumulado do usuario continua historico e cumulativo enquanto ele estiver no sistema
- o ranking da Mesa nao substitui nem reseta o ranking global
- ao confirmar a entrada de um usuario em uma Mesa, gravar snapshot da pontuacao global imediatamente anterior/atual ao momento de entrada oficial
- ao finalizar a Mesa, gravar snapshot da pontuacao global do participante no momento de fechamento da Mesa
- pontuacao do participante na Mesa deve ser calculada como:
  - `pontuacaoFinalNaMesa = rankingGlobalNoFechamento - rankingGlobalNaEntrada`
- guardar log/snapshot para auditoria da Mesa, nao depender apenas de recalculo ad hoc em tela
- se o usuario entrar depois do inicio da Mesa, a pontuacao inicial dele deve ser a pontuacao global no momento da entrada, nao a pontuacao do inicio da Mesa
- se a Mesa fechar em uma data futura, a pontuacao final precisa refletir o ranking global consolidado ate o fechamento, respeitando a mesma fonte de verdade do ranking global
- Mesa finalizada preserva o resultado liquidado; qualquer correção posterior exige fluxo auditável

Perguntas historicas encerradas pela implementacao:

- Tampinhas são debitadas imediatamente e atomicamente na entrada
- cliente criador entra automaticamente ao publicar; admin criador não entra automaticamente
- Mesa com Tampinhas exige limite máximo e fecha inscrições ao atingir a capacidade
- início e publicação obedecem ao modo configurado; não há início manual antecipado pelo criador
- encerramento segue a categoria e a quantidade de rodadas ou data limite aplicável
- ranking considera as rodadas oficiais da janela da Mesa e mantém trilha auditável
- Mesa finalizada preserva o resultado liquidado; correções exigem fluxo auditável

Criterios de aceite:

- usuario normal consegue entrar em Mesa aberta quando possui as fichas exigidas
- cliente elegivel consegue criar e publicar Mesa pelas regras da categoria
- qualquer usuario autenticado com saldo suficiente entra sem aprovação do criador
- participante tem snapshot de pontuacao global gravado no momento da entrada
- ao fechar Mesa, cada participante tem snapshot final e `tableScore` persistidos
- ranking da Mesa ordena por pontuacao feita dentro da Mesa, nao por pontuacao global total
- ranking global continua acumulado e historico, sem reset por Mesa
- cards exibem ciclo, custo, capacidade e elegibilidade sem inventar datas não aplicáveis
- logs/auditoria permitem explicar de onde veio a pontuacao inicial e final de cada participante

## Ordem recomendada agora

1. configurar `OPERATIONS_ALERT_WEBHOOK_URL` na API e no worker e repetir a auditoria operacional
2. validar pagamento real de assinatura em producao e o webhook de confirmacao
3. manter CI, smoke autenticado, observabilidade, backup e deploy como base operacional

## Observacao final

Os documentos abaixo continuam valiosos, mas agora devem ser lidos como analise de suporte:

- [`docs/user-profiles-alignment.md`](/Users/roberson/dev/personal/boteco12-api/docs/user-profiles-alignment.md)
- [`docs/ui-patterns-backlog.md`](/Users/roberson/dev/personal/boteco12-api/docs/ui-patterns-backlog.md)
- [`docs/updates-2026-05-21-review.md`](/Users/roberson/dev/personal/boteco12-api/docs/updates-2026-05-21-review.md)

A fonte oficial de prioridades passa a ser este arquivo.
### 38. Redesenhar navegacao mobile-first, dashboard de entrada e vitrine de premios

Status: Concluido, implantado e validado em viewport mobile
Prioridade: Alta
Frente: Frontend mobile-first / conversao / usabilidade

Nota de conclusao 2026-10-08:

- navegacao principal mobile consolidada em `Inicio`, `Bar`, `Mesas`, `Ranking` e `Recompensas`
- rota autenticada de Recompensas implantada com conteúdo publicado pelo admin e estado vazio
- dashboard usa card compacto, plano e saldo discreto e CTA contextual para fazer ou acompanhar escolhas
- fluxo possui regressao Playwright em viewport mobile

Objetivo:
Simplificar o acesso mobile dos usuarios e deixar mais visiveis as areas que vendem a proposta do Boteco12: Bar, Mesas, Ranking e Premios. A tela inicial deve ser mais leve, direta e orientada para a proxima acao do usuario.

Escopo funcional:

1. Navegacao inferior mobile
- Substituir as opcoes atuais por apenas:
  - Inicio
  - Bar
  - Mesas
  - Ranking
  - Premios
- Remover Palpites da barra inferior.
- Manter o fluxo de Palpites acessivel pelo CTA principal do Inicio quando houver rodada aberta.
- A navegacao deve ser pensada primeiro para mobile, com toque confortavel, estados claros e sem excesso de texto.

2. Visual da barra inferior
- Usar a mesma cor escura da barra superior/header.
- Item selecionado deve ficar laranja, seguindo a cor principal da aplicacao.
- Itens nao selecionados devem ter contraste suficiente sobre fundo escuro.
- Evitar que a barra inferior pareca um componente separado do app; ela deve parecer parte da casca principal.

3. Nova area Premios
- Criar rota/pagina "Premios".
- Primeira versao pode ser uma landing page simples.
- Objetivo da pagina:
  - listar premios possiveis;
  - explicar que os premios serao entregues conforme regras das rodadas/mesas/campanhas;
  - aumentar curiosidade e desejo de participar.
- Conteudo inicial sugerido:
  - titulo direto: "Premios Boteco12";
  - lista/cards simples de premios previstos;
  - aviso de que disponibilidade, periodo e criterios podem variar por campanha.
- A pagina precisa funcionar bem no mobile antes de qualquer refinamento desktop.

4. Card principal do Inicio/dashboard
- Reduzir o tamanho vertical do card superior mostrado ao usuario.
- Manter:
  - saudacao: "Ola, {nome}";
  - informacao do plano atual;
  - uma frase divertida/leve no espaco central.
- Remover do card principal:
  - pontos;
  - rodada;
  - metricas secundarias que ocupam espaco sem orientar a proxima acao.
- Manter fichas somente se for essencial para conversao/decisao; se mantiver, deve ficar discreto.

5. Regra do CTA principal laranja no Inicio
- Se existir rodada aberta e o usuario ainda nao fez palpite:
  - botao deve levar para montar o palpite;
  - texto sugerido: "Montar meu palpite".
- Se existir rodada aberta e o usuario ja fez palpite:
  - botao deve mudar para visualizar/acompanhamento;
  - texto sugerido: "Ver meu palpite" ou "Acompanhar palpite".
- Apos o usuario enviar um palpite e voltar para o Inicio:
  - exibir uma confirmacao clara de sucesso;
  - pode ser no proprio botao, em destaque proximo ao botao ou em uma mensagem curta no card;
  - texto precisa ser simples e atrativo, por exemplo:
    - "Palpite confirmado. Acompanhe por aqui."
    - "Palpite enviado. Agora e torcer."
    - "Tudo certo com seu palpite. Veja o acompanhamento."
- Se nao houver rodada aberta:
  - manter mensagem curta de indisponibilidade;
  - botao pode direcionar para Bar ou Ranking, mas nao deve prometer acao de palpite indisponivel.

6. Regras de usabilidade mobile
- Primeiro viewport deve mostrar:
  - header compacto;
  - card principal reduzido;
  - CTA principal visivel sem exigir muita rolagem.
- Evitar componentes muito altos, cards aninhados e informacoes repetidas.
- Botoes principais devem ter area de toque confortavel.
- Textos precisam caber em telas pequenas sem quebra visual estranha.
- Validar em tela mobile real ou em Playwright/mobile viewport.

Criterios de aceite:
- Barra inferior contem somente Inicio, Bar, Mesas, Ranking e Premios.
- Barra inferior usa fundo escuro e estado ativo laranja.
- Rota/pagina Premios existe e e acessivel pela barra inferior.
- Card superior do Inicio fica visivelmente menor no mobile.
- Card superior nao mostra mais pontos e rodada como metricas principais.
- CTA principal muda corretamente entre montar palpite, visualizar/acompanhamento e estado sem rodada aberta.
- Apos envio de palpite, usuario recebe feedback claro ao retornar para Inicio.
- Fluxo continua funcional para usuario normal, PRO mensal e PRO anual.
- Build frontend passa sem erros.
- Validacao visual mobile feita antes de deploy.

Notas da implementacao entregue:
- alteracoes ficaram concentradas no frontend e reutilizaram os contratos existentes de rodada, escolha e saldo
- Recompensas foi integrada às artes publicadas pelo admin e possui estado vazio quando não há conteúdo
- nenhuma regra nova de pontuação ou rodada foi criada para sustentar a interface

### 39. Redesenhar busca e selecao mobile de clubes e equipes

Status: Concluido, implantado e saneado em producao
Prioridade: Alta
Frente: Backend / Frontend mobile-first / Dados / UX administrativa

Nota de conclusao 2026-10-08:

- contrato agrupado por clube, busca progressiva mobile e cards administrativos compactos foram implantados
- dry-run de producao identificou 2.057 variantes artificiais ativas
- saneamento protegido desativou as 2.057 variantes e a verificacao posterior encontrou zero restante
- evidencias: runs `36081940070` (dry-run) e `36082014577` (aplicacao e verificacao)

Origem:

- revisao de 2026-09-24 do commit `cb8f50e4c45b2ff523061310542e3b1c972e7b5e`
- o seed passou a criar automaticamente 18 variantes para cada clube (`3 generos x 6 faixas etarias`)
- a lista administrativa e a pesquisa de times ficaram visualmente poluidas, especialmente em telas mobile

Decisao de produto:

- uma variante deve representar uma equipe que realmente existe, e nao apenas uma combinacao teoricamente possivel
- nao criar o produto cartesiano de generos e faixas etarias para todos os clubes
- manter `Masculino / Principal` como variante padrao quando nenhuma equipe especifica tiver sido cadastrada
- cadastrar e ativar outras variantes somente quando forem reais e necessarias
- preservar o ID da variante como valor usado nas partidas e rodadas

Fluxo mobile proposto:

1. Ao tocar em `Mandante` ou `Visitante`, abrir uma busca em tela cheia ou bottom sheet.
2. A busca deve retornar uma linha por clube, com escudo, nome, pais e quantidade discreta de equipes disponiveis.
3. Ao selecionar um clube com uma unica variante ativa, selecionar essa equipe imediatamente.
4. Ao selecionar um clube com varias variantes ativas, abrir uma segunda etapa mostrando apenas as equipes reais daquele clube.
5. Exibir cada opcao com hierarquia simples, por exemplo `Feminino - Principal` ou `Masculino - Sub-17`.
6. Depois da selecao, manter o campo compacto, com o clube na primeira linha e a categoria na segunda.
7. Permitir que times recentes funcionem como atalhos diretos para uma variante ja escolhida.
8. Quando viavel, interpretar buscas como `Palmeiras feminino` para filtrar diretamente a variante correspondente.

Mudancas de backend e contrato:

- remover o cross join automatico de variantes do seed de clubes
- revisar `GET /api/teams` para agrupar resultados por clube e incluir as variantes ativas dentro de cada resultado
- aplicar o limite da pesquisa no nivel de clubes, evitando que um clube ocupe ate 18 das 20 vagas atuais
- manter busca por nome popular, nome oficial, sigla e apelidos
- criar saneamento protegido e auditavel para as variantes artificiais ja criadas em producao
- o saneamento deve operar primeiro em modo de diagnostico/dry-run, identificar clubes com a matriz completa e evitar perda de referencias historicas de partidas

Mudancas de frontend:

- substituir o dropdown denso do autocomplete por busca mobile progressiva
- nao repetir o mesmo clube uma vez para cada variante na primeira etapa
- usar bottom sheet ou tela cheia no mobile, com alvos de toque de pelo menos 44 px
- no desktop, permitir popover equivalente sem criar um comportamento funcional diferente
- no card administrativo, substituir a lista completa de badges por um resumo como `3 equipes ativas` e uma acao `Ver equipes`
- mostrar a lista completa somente sob demanda, em area expansivel, drawer ou bottom sheet

Criterios de aceite:

- a primeira etapa da pesquisa mostra no maximo uma linha por clube
- um clube nao monopoliza o limite de resultados por possuir muitas variantes
- clubes com somente a equipe principal continuam sendo selecionados com um unico toque
- clubes com varias equipes apresentam uma segunda etapa clara e curta
- somente variantes reais e ativas aparecem como opcoes para novas rodadas
- a selecao continua salvando o `TeamVariant.id` esperado pelo backend
- cards administrativos permanecem compactos independentemente da quantidade de variantes
- o seed deixa de recriar a matriz de 18 combinacoes
- existe relatorio dry-run antes de qualquer saneamento em producao
- historico de partidas existente permanece integro
- fluxo validado em viewport mobile pelo Playwright e revisado visualmente antes do deploy

Ordem executada na entrega:

1. Corrigir o seed e preparar o diagnostico/saneamento dos dados.
2. Definir e testar o contrato agrupado da pesquisa.
3. Implementar a busca mobile e a escolha progressiva de variante.
4. Compactar os cards e a gestao de equipes no admin.
5. Executar o saneamento em producao somente depois do deploy e da verificacao do novo fluxo.

### 40. Criar descoberta, pesquisa e filtros de Mesas para clientes

Status: Concluido, implantado e validado em producao
Prioridade: Alta
Frente: Produto / Backend / Frontend mobile-first / Recomendacao

Refinamento visual solicitado em 2026-11-20: o item 44 substitui a apresentação por abas e filtros dispersos por uma listagem com filtro unificado. A conclusão histórica deste item permanece registrada; as regras de descoberta, elegibilidade e paginação continuam válidas.

Nota de conclusao 2026-10-08:

- descoberta separa `Para voce`, `Minhas` e `Todas`, priorizando Mesas abertas e elegiveis
- pesquisa, filtros, ordenacao, contagens e paginacao são processados no servidor
- filtros são preservados ao abrir uma Mesa e voltar para a listagem
- encerradas ficam ocultas por padrão e oportunidades abertas permanecem acessíveis como fallback
- regressao cobre descoberta e navegação em viewport mobile; paginação completa no banco possui gate dedicado

Origem:

- decisao de produto registrada em 2026-09-24
- clientes precisam de pesquisa, filtros e organizacao semelhantes aos recursos operacionais do admin, mas orientados a encontrar uma Mesa relevante e entrar nela rapidamente
- Mesas com inscricoes abertas devem permanecer em destaque, especialmente quando a janela estiver proxima de fechar

Objetivo:

- transformar a pagina de Mesas em uma superficie de acompanhamento e descoberta
- reduzir o tempo entre abrir a pagina, encontrar uma Mesa adequada e confirmar a entrada
- destacar primeiro o que exige uma acao do cliente, sem esconder o catalogo completo de Mesas abertas

Principio de produto:

- personalizacao muda ordem, destaque e explicacao; ela nao deve esconder Mesas abertas
- quando nao houver dados suficientes sobre o perfil ou nenhuma recomendacao compativel, mostrar todas as Mesas com inscricoes abertas
- Mesas encerradas nao competem com oportunidades de entrada e ficam em `Historico` ou sob filtro explicito
- elegibilidade deve ser transparente: toda Mesa exibida precisa explicar se o usuario pode entrar agora e, quando nao puder, o motivo

Organizacao proposta da pagina:

1. `Continue nas suas Mesas`
- mostrar primeiro Mesas ativas em que o cliente ja participa
- destacar posicao, pontuacao, proxima etapa e acesso rapido aos detalhes
- nao misturar estas Mesas com oportunidades de nova inscricao

2. `Abertas para voce`
- priorizar Mesas publicadas, com inscricao aberta, vagas disponiveis e elegibilidade compativel
- considerar plano, saldo de Tampinhas, regras de acesso e participacoes anteriores
- mostrar uma justificativa curta de recomendacao, como `Voce pode entrar agora`, `Sem entrada` ou `Compativel com seu plano`

3. `Inscricoes terminando`
- destacar Mesas elegiveis cuja inscricao encerra em breve
- o limite inicial sugerido e de ate 72 horas, configuravel no backend
- urgencia deve ser real e baseada em `entryEndDate`, lotacao ou regra oficial de encerramento

4. `Todas as Mesas abertas`
- funcionar como fallback quando `Abertas para voce` estiver vazia ou tiver poucos resultados
- permanecer acessivel mesmo quando existirem recomendacoes personalizadas
- permitir pesquisa, filtros e ordenacao server-side

5. `Proximas Mesas`
- mostrar separadamente Mesas publicadas cuja inscricao ainda nao iniciou
- exibir quando a inscricao abre; lembrete/notificacao pode ser uma evolucao posterior

Navegacao mobile proposta:

- usar segmentos ou abas compactas: `Para voce`, `Minhas` e `Todas`
- manter pesquisa visivel no topo e abrir filtros avancados em bottom sheet
- usar chips horizontais somente para filtros frequentes, sem tentar expor todas as opcoes na primeira tela
- preservar estado de pesquisa, filtros e ordenacao ao abrir uma Mesa e voltar para a lista
- mostrar contador de filtros ativos e acao clara para limpar tudo

Pesquisa e filtros do MVP:

- pesquisar por nome da Mesa e nome/apelido do criador
- situacao da inscricao: `Aberta agora`, `Encerra em breve`, `Abre em breve`
- categoria: `Com Tampinhas`, `Sem entrada`, `Patrocinada`
- acesso: `Posso entrar`, `Compativel com meu plano`, `Com vagas`
- faixa de custo em Tampinhas
- quantidade de vagas ou participantes
- ordenacao: `Recomendadas`, `Inscricao terminando`, `Mais novas`, `Menor entrada` e `Maior recompensa`

Hierarquia dos cards para clientes:

- nome da Mesa e criador
- estado principal visivel: `Inscricoes abertas`, `Termina hoje`, `Abre em 2 dias`, `Lotada` ou `Participando`
- custo de entrada e recompensa principal
- participantes e vagas restantes, quando houver limite
- data/hora de encerramento da inscricao em linguagem relativa e data absoluta nos detalhes
- uma unica acao principal contextual: `Entrar agora`, `Ver Mesa`, `Continuar` ou `Ver requisitos`
- detalhes e regras extensas ficam na pagina da Mesa, evitando cards altos no mobile

Regras iniciais de relevancia:

1. Separar por estado antes de pontuar: participando, pode entrar agora, abre em breve e indisponivel.
2. Dentro de `pode entrar agora`, priorizar elegibilidade, saldo suficiente, vagas e proximidade do encerramento.
3. Usar historico de categorias e faixas de entrada apenas como sinal secundario.
4. Aplicar diversidade para impedir que muitas Mesas do mesmo criador dominem os primeiros resultados.
5. Se os sinais de perfil forem insuficientes, ordenar Mesas abertas por encerramento da inscricao e recencia.
6. Nunca recomendar como disponivel uma Mesa que o usuario nao pode acessar; nesse caso, exibir o requisito explicitamente.

Dados de perfil permitidos no MVP:

- plano e elegibilidade atual
- saldo disponivel de Tampinhas
- Mesas em que participa ou participou
- categorias e faixas de entrada usadas anteriormente
- nao exigir perfil comportamental complexo ou modelo de machine learning

Contrato de backend a avaliar:

- evoluir `GET /api/mesas/available` para aceitar `q`, filtros, ordenacao, pagina e limite
- calcular no backend estados derivados consistentes, como:
  - `registrationState`: `OPEN`, `CLOSING_SOON`, `UPCOMING`, `FULL`, `CLOSED`
  - `accessState`: `CAN_JOIN`, `ALREADY_JOINED`, `OWNER`, `PLAN_REQUIRED`, `INSUFFICIENT_BALANCE`, `NOT_ELIGIBLE`
  - `closesAt`
  - `spotsRemaining`
  - `recommendationReason`
- retornar secoes ou um score estavel que permita ao frontend montar `Abertas para voce` sem duplicar regra de negocio
- paginar no servidor e evitar carregar todas as Mesas ativas para filtrar apenas no navegador
- considerar um endpoint de contagens por filtro para manter chips e abas coerentes

Fallbacks e estados vazios:

- sem recomendacoes personalizadas: mostrar todas as Mesas abertas por encerramento mais proximo
- sem Mesas abertas: mostrar as proximas Mesas publicadas e a opcao de convite
- sem Mesas abertas nem futuras: manter convite e mensagem curta, sem ocupar a tela com filtros vazios
- usuario sem saldo: continuar mostrando oportunidades, mas separar as gratuitas e explicar requisitos das pagas
- usuario sem plano compativel: destacar Mesas acessiveis e permitir visualizar as demais sem simular elegibilidade

MVP entregue:

1. Separar `Minhas`, `Para voce` e `Todas`.
2. Implementar pesquisa por Mesa/criador e filtros por inscricao, categoria e elegibilidade.
3. Ordenar com regras deterministicas, sem machine learning.
4. Destacar `Inscricoes terminando` quando houver opcoes elegiveis.
5. Adicionar paginacao server-side e preservar filtros na navegacao.
6. Medir uso antes de sofisticar a personalizacao.

Antimetas do MVP:

- nao criar feed infinito
- nao esconder Mesas por um algoritmo opaco
- nao misturar encerradas com abertas por padrao
- nao usar urgencia artificial
- nao criar dezenas de chips ou filtros visiveis simultaneamente no mobile
- nao depender de machine learning para entregar valor inicial

Metricas de produto:

- conversao de visualizacao da lista para detalhe da Mesa
- conversao de detalhe para entrada confirmada
- tempo mediano para encontrar e entrar em uma Mesa
- percentual de pesquisas sem resultado
- uso e taxa de limpeza dos filtros
- entrada originada de `Abertas para voce`, `Inscricoes terminando` e `Todas`
- taxa de exibicao de Mesas inelegiveis nos primeiros resultados

Criterios de aceite:

- Mesas em que o cliente participa aparecem separadas das oportunidades de entrada
- Mesas com inscricoes abertas recebem prioridade visual sobre encerradas e futuras
- pesquisa por nome da Mesa e criador funciona no servidor
- cliente consegue filtrar por inscricao, categoria e capacidade de entrada
- usuario elegivel ve primeiro Mesas em que pode entrar agora
- quando nao houver recomendacao compativel, todas as Mesas abertas continuam acessiveis
- Mesas com inscricao proxima do fim recebem destaque verdadeiro e compreensivel
- cada card explica custo, vagas, prazo e acao principal sem ficar excessivamente alto no mobile
- filtros permanecem aplicados ao entrar no detalhe e voltar
- listagem e filtros possuem paginacao e contagens coerentes
- fluxo e estados vazios sao validados em viewport mobile pelo Playwright

Evolucoes futuras ainda sujeitas a decisao de produto:

- qual janela define `Inscricao terminando`: 24, 48 ou 72 horas?
- Mesas exclusivas incompatíveis devem aparecer no fim da lista ou somente sob `Todas`?
- `Maior recompensa` deve considerar valor absoluto ou relacao recompensa/custo?
- devemos permitir favoritar uma Mesa ou pedir lembrete quando a inscricao ainda nao abriu?
- participacao anterior na Mesa do mesmo criador deve aumentar relevancia?

### 41. Regionalizar Mesas de forma opcional

Status: Concluido, implantado e validado em producao em 2026-11-07

Prioridade: P2

Frente: Produto / Backend / Frontend mobile-first / Dados / Privacidade

Decisoes centrais:

- Mesa permanece nacional por padrao
- regionalizacao e localizacao do perfil sao opcionais
- MVP suporta abrangencia nacional, estadual ou municipal
- regiao melhora descoberta, filtros e ordenacao, sem restringir entrada
- regras atuais de categoria, inscricao, saldo, capacidade e duracao nao mudam

Refinamento solicitado em 2026-11-06 (concluido e implantado em 2026-11-07):

- ocultar o campo tecnico de codigo IBGE no perfil e nos formularios de Mesa,
  mantendo seu uso interno
- permitir localizar municipio por nome/UF e tambem por CEP, preenchendo
  municipio, UF e codigo IBGE automaticamente
- o cadastro atual nao possui CEP; usa pais, UF, codigo e nome do municipio
- usar CEP apenas para consulta opcional, sem persistir CEP nem endereco completo
- prever CEP invalido/inexistente e indisponibilidade da consulta, mantendo
  a alternativa de busca por nome

Nota de conclusao 2026-11-07:

- `regionScope` (`NATIONAL`, `STATE`, `CITY`) implantado em Mesa, com localizacao opcional no perfil e descoberta com filtro, contagem e afinidade regional calculados no servidor
- seletor compartilhado de municipio por nome/UF ou CEP no perfil, na criacao e na edicao de Mesa; codigo IBGE permanece interno e o CEP nao e persistido
- API `0f19111` e frontend `e75b5ae` em producao, com health check e rota de localizacao protegida registrados em `output/pdf/boteco12-duelos-regionalizacao-release.json`
- privacidade documentada em [`docs/mesa-regionalizacao-privacidade.md`](/Users/roberson/dev/personal/boteco12-api/docs/mesa-regionalizacao-privacidade.md) e alteracoes administrativas de abrangencia auditadas
- cobertura em `tests/mesa-region-*.test.js`, `tests/location.test.js`, `mesa-region.spec.ts` e `minis-location.spec.ts`
- fora do MVP permanece a Mesa regional exclusiva; nenhuma regra de entrada, saldo, capacidade ou duracao mudou

Backlog detalhado:

- [`docs/backlog-mesas-regionalizacao.md`](/Users/roberson/dev/personal/boteco12-api/docs/backlog-mesas-regionalizacao.md)

### 42. Destacar Duelos X1 na home com o mesmo banner do bloco inferior

Status: Não iniciado

Prioridade: P1

Frente: Frontend / UX jogador — correção visual, sem mudança de regra

Origem: pedido do PO em 2026-11-20, print da home do jogador.

Objetivo:

- o acesso a Duelos X1 (Duelos por tampinhas) na home deve ter o mesmo destaque do banner de baixo da tela

Contexto do print:

- em cima, o X1 é um bloco fino com borda: título "Duelos por tampinhas" e o texto "Escolha uma mini e desafie seus amigos.", com link para `/duelos`
- embaixo, o card "Olá, {nome}" concentra plano, saldo de tampinhas, a frase de estado da rodada e a faixa laranja em largura total ("Minhas escolhas", "Fazer escolhas" ou "Minha escolha")

Tarefas:

- aplicar nesse bloco de X1 o mesmo tratamento do banner inferior: card com gradiente e chamada em faixa laranja
- manter o destino `/duelos` e o banner de escolhas da rodada como estão

Critérios de aceite:

- na home, Duelos X1 e o banner inferior aparecem com o mesmo peso visual
- o toque no X1 continua abrindo a área de duelos
- regras de mini, carteira e palpites permanecem iguais
- validar em desktop e mobile

### 43. Simplificar e facilitar a tela de duelo

Status: Concluido, implantado e validado em producao em 2026-11-21

Prioridade: P1

Frente: Frontend / UX jogador — ajuste de clareza, sem mudança de regra

Origem: pedido do PO em 2026-11-20. A tela de duelo ficou confusa e precisa ser simplificada e facilitada.

Objetivo:

- deixar `/duelos` com um caminho óbvio: escolher a mini, desafiar ou aceitar um X1 e acompanhar os próprios duelos

Contexto da tela atual:

- no mesmo nível convivem cabeçalho, saldo, personalização de perfil, quatro abas (Desafios públicos, Fechados e finalizados, Meus duelos e convites, Mini rodadas), filtro por mini, cards com várias ações (ver, recusar, aceitar, ver perfil) e um detalhe que mistura palpites, aceite, resultado e regras

Tarefas:

- reduzir o que compete pela atenção e deixar uma ação principal visível
- tornar evidente o próximo passo: criar um desafio, aceitar um aberto ou ver os meus
- preservar palpite definitivo, reserva de tampinhas, convite, desafio público, fechamento e apuração

Critérios de aceite:

- um jogador entende o que fazer sem percorrer todas as seções
- criar, aceitar, recusar e acompanhar continuam possíveis
- nenhuma regra de duelo, carteira ou pontuação muda
- validar em desktop e mobile

Nota de conclusao 2026-11-21:

- as quatro abas viraram uma lista unica com filtros compactos (`Todos`, `Apostas altas (50+ tampinhas)`, `Meus duelos`) e acao `Ver finalizados`
- minis abertas passaram para a secao "Escolha sua Mini Rodada"; encerradas ficam recolhidas
- personalizacao de perfil e regras foram para dialogos; o topo concentra `Criar duelo`, `Regras`, nivel/XP, saldo e reserva
- criar, aceitar, recusar e acompanhar continuam disponiveis, sem mudanca de regra de duelo, carteira ou pontuacao
- commits `eb78186`, `bbc34a3`, `4e5094c` e `a110e47`; regressao em `tests/e2e/duels-reorg.spec.ts` e `tests/e2e/duels-filters.spec.ts`
- implantado em producao no deploy `44935662804` (2026-11-21)

### 44. Simplificar a listagem de Mesas com filtro único e cards compactos

Status: Concluido, implantado e validado em producao em 2026-11-24

Prioridade: P1

Frente: Frontend / UX jogador — organização visual e clareza, sem mudança de regra

Origem: pedidos do PO em 2026-11-20, com prints da listagem de Mesas.

Problema:

- banner grande de “Conhecer os lugares”, abas “Para você / Minhas / Todas”, chips regionais e atalhos de filtro ocupam várias faixas antes dos resultados
- controles de uma mesma busca estão dispersos; “Limpar” não redefine visão, região e busca
- cards altos repetem participantes e restrições e podem mostrar custo positivo junto de “Sem entrada”

Decisões aprovadas (revisão 2):

- botão secundário “Ver planos” no topo (`/subscription`, só para `!isPro`), no lugar do `UpgradeCTA` nesta tela
- busca + um único painel “Filtros” com Mostrar (Explorar / Minhas / Criadas por mim), Região (“Todo o Brasil” vira “Nacionais”), Inscrições ou Situação, Entrada (Grátis / Com tampinhas / Patrocinadas, via `maxCost`/`minCost`/`category`), “Só as que posso entrar” e Ordenar; grupos variam por escopo
- escopo padrão dinâmico: Minhas se o usuário tiver Mesa ativa; senão, Explorar
- URL como fonte do estado aplicado (`show`, `q`, `region`, `registration`, `status`, `entry`, `access`, `sort`, `page`), com compatibilidade para links antigos `view=`/`category=`
- cards separados para Explorar e Minhas; `discover` já exclui Mesas próprias, participadas, lotadas e encerradas, e `/api/mesas/me` traz a lista completa com `isOwner`
- uma tabela única de textos na especificação

Entrega:

- PR 1 (frontend): cards compactos e vocabulário financeiro/ocupação, com formatadores testados
- PR 2 (frontend): hook `useMesaListFilters`, `MesaFiltersSheet`, novo topo, filtro único, restauração de rolagem
- tarefa de backend separada (concluida em 2026-11-24): `maxCost`/`minCost` com `COALESCE(accessCost, entryFee)`; checagem de saldo da descoberta para qualquer custo > 0; recomendação “Sem custo de entrada” baseada no custo efetivo

Limites:

- não alterar planos, cobrança, premiação, inscrições, permissões ou algoritmo de recomendação
- substitui a organização visual do item 40 sem reabrir sua conclusão histórica nem retirar funcionalidades
- Explorar continua paginado e filtrado no servidor; não concatenar descoberta com Minhas

Critérios de aceite (resumo; lista completa na especificação, §10):

- sem banner, abas, chips ou atalhos; em 375×667 o primeiro card aparece sem rolar
- aplicar volta à página 1, cancelar descarta, limpar restaura tudo; voltar do detalhe preserva critérios, página e rolagem
- nenhum card mostra custo positivo como grátis; ocupação aparece uma vez; restrição aparece como texto
- validar 320/375/430 px, desktop, zoom de 200% e teclado

Nota de conclusao 2026-11-21 (frontend) e 2026-11-24 (backend):

- entrega de frontend concluida no commit `0cd196b` (PR #20) e implantada no deploy `44935662804`
- topo sem banner, abas ou chips: busca e painel `Filtros`, com `Ver planos` apenas para quem nao tem plano
- `useMesaListFilters` usa a URL como fonte do estado aplicado, aplica na pagina 1, descarta no cancelar, limpa tudo e restaura a rolagem ao voltar do detalhe
- cards compactos em `MesaDiscoveryCard`/`MyMesaCard`, com formatadores cobertos por `mesa-formatters.test.ts`, `mesa-list-filters.test.ts` e `mesa-filters-sheet.test.tsx`
- backend concluido no commit `5c759ba`: saldo classificado pelo custo efetivo > 0 (nao mais pela categoria), recomendacao baseada no custo efetivo, filtros com `COALESCE(accessCost, entryFee)` e `accessState()` morto removido; coberto em `mesa-discovery.postgres.test.js`
- implantado e validado em producao no deploy `45299545091` (2026-11-24, versao `2f36b53e`)

Especificação detalhada:

- [Correção dos cards e simplificação da listagem de Mesas](../../boteco12-frontend/docs/spec-correcao-cards-listagem-mesas.md)
