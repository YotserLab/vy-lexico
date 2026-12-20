# HANDOFF

## Estado atual — 2026-12-10

- Gerenciador de pacotes padronizado para **pnpm 12.16.1** via campo `packageManager` em `package.json`.
- `bun.lock` foi removido; a instalação canônica passa a ser `pnpm-lock.yaml`.
- `pnpm-workspace.yaml` registra as decisões de permissão:
  - `esbuild`: build permitido;
  - `@google/genai` e `protobufjs`: builds negados por não serem necessários em tempo de instalação;
  - `dotenv`: agent skills negadas por não serem necessárias ao runtime.
- `esbuild` foi alinhado para `^0.28.0`; a instalação resolveu `0.28.2`, compatível com o peer exigido por `vite@8.4.2`.
- Verificações executadas após a mudança: `pnpm install --frozen-lockfile`, `pnpm run lint` e `pnpm run build`.
- Scan OSV executado em 2026-12-11 com `osv-scanner` 2.7.1: 1 vulnerabilidade baixa em `minimatch@11.0.8` no `pnpm-lock.yaml`, com correção disponível em `11.0.10`; o bump não foi aplicado porque alterações de dependência exigem alinhamento prévio.
- `public/banco/` permanece não versionado e agora está explicitamente ignorado no `.gitignore`, junto de `.wrangler/` e do binário compilado `tools/edge-tts/edge-tts`.

- Existe um utilitário Go independente em `tools/edge-tts/` para gerar audio sprites diretamente do Edge TTS: um MP3 em lote e um manifesto JSON com `start`/`end` por palavra. Uso: `cd tools/edge-tts && go run . -n 20 -level basic -out audio`.
- O Edge TTS rejeita SSML customizado com `<break>`; o utilitário usa texto simples com ponto após cada palavra e captura `WordBoundary` para mapear tempos. Alguns boundaries incluem pontuação final no texto retornado (ex.: `ant.`); o gerador normaliza essa pontuação apenas para validar o texto. O timeout padrão do gerador agora escala com a quantidade de palavras (`max(60, n*2)` segundos), podendo ser sobrescrito com `-timeout`.
- A área experimental de teste de audio sprite foi removida de **Ajustes** em 2026-12-11. Os sprites e serviços de suporte continuam disponíveis como infraestrutura, mas não há UI experimental ativa; `SpriteAudioTest.tsx` permanece no working tree como código órfão não importado.
- O teste TypeScript do parser/tempos do sprite pode ser executado com `pnpm test`.

- Existe um piloto isolado de melhoria de pronúncia PT-BR em `tools/pronunciation/` + `src/services/arpabetPronunciation.ts` + `src/services/pronunciationPilot.ts`. Ele **não altera a UI nem o serviço de produção**; apenas gera relatórios comparativos.
- CMUdict está em `tools/pronunciation/data/cmudict.dict` com licença em `tools/pronunciation/data/cmudict-LICENSE`. Cobertura medida no catálogo original de 7.000 palavras, antes da expansão: 6.553/7.000; 447 ausentes; 0 erros de conversão no protótipo. A cobertura contra as 8.311 entradas atuais ainda não foi recalculada.
- O piloto de 100 palavras e duas revisões independentes por agentes estão consolidados em `reports/pronunciation-pilot-evaluation.md`, com dados em `pronunciation-pilot.tsv/json` e revisões estruturadas em `pronunciation-pilot-review.tsv` e `pronunciation-pilot-review-second.tsv`.
- Decisão atual da pronúncia: conversão CMU é promissora para palavras cobertas, mas ainda não deve ser aplicada em massa; fazer um segundo piloto ampliado. Palavras ausentes do CMUdict exigem fonte/revisão adicional e uma política editorial PT-BR antes de curadoria. Permanecem abertos os padrões de acento secundário `AE2`, heterônimos não curados, finais silábicos e fallback morfológico.
- **Correção futura pendente:** tratar as 447 palavras ausentes do CMUdict listadas em `reports/pronunciation-missing-cmu.tsv`. Priorizar as 120 básicas/intermediárias; antes disso definir convenção editorial PT-BR e revisar em lotes com validação cruzada. Não aplicar fallback morfológico automaticamente sem revisão.
- Para regenerar o piloto de pronúncia: `pnpm exec tsx tools/pronunciation/generatePilot.ts`.
- **Geração de audio sprites concluída e validada para o catálogo antigo (2026-12-10):** 72 sprites cobrem apenas as 7.000 palavras originais (basic=2334, intermediate=2333, advanced=2333), voz `en-US-AvaMultilingualNeural` em velocidade normal (`+0%`), saída em `public/audio/sprites` (~42 MiB, ~114 min de áudio). Índice mestre palavra→sprite em `public/audio/sprites/index.json`. Validação dos assets existentes passou com `pnpm exec tsx tools/edge-tts/validateSprites.ts public/audio/sprites 7000`. Houve apenas 2 retries transitórios de rede, recuperados automaticamente. Após a expansão do catálogo para 8.311 entradas, as 1.311 palavras comuns adicionadas ainda não têm sprite; se os sprites forem integrados ao estudo, será preciso regenerar/complementar o batch.
- **Pendência PWA/sprites:** os sprites de `public/audio/sprites` ainda não fazem parte do precache do Workbox e não cobrem o catálogo expandido de 8.311 entradas. Isso não bloqueia a produção atual porque a reprodução principal continua usando `/api/tts` com fallback do navegador; sprites dependem de integração futura.
- Validador de sprites: `pnpm exec tsx tools/edge-tts/validateSprites.ts public/audio/sprites 7000` (já executado com sucesso após o batch).

- **vy-spec adopt concluído com FINISHED (2026-12-10):** spec completo do comportamento existente em `spec/` — 4 domínios (study STD, lexicon LEX, speech AUD, persistence PER), 46 regras, 71 itens de checklist, 44 tasks done. Rastreabilidade total: cada regra tem comentário de ID no código e cobertura de teste. Relatórios em `spec/SPEC.md` e `spec/DESIGN.md` (este último agora com diagrama mermaid de arquitetura via campo `architecture_mermaid` do plan.yaml, recurso novo da skill). Protocolo vy-spec registrado no `AGENTS.md` do projeto: mudanças de comportamento exigem atualizar o spec antes (`/vy-spec feature`).
- **Infra de teste migrada para vitest:** `pnpm test` agora roda `vitest run` (jsdom) em vez de `tsx --test`. Novas devDependencies: `vitest`, `jsdom`, `@testing-library/react`, `fake-indexeddb`. O wasm do sql.js é resolvido em testes Node via alias para `test/sqlWasmShim.ts` em `vitest.config.ts`. 82 testes em 13 arquivos, todos passando. Scan OSV posterior encontrou apenas `minimatch@11.0.8` com correção em `11.0.10` (severidade baixa), ainda pendente de decisão de bump.

- **Identidade e publicação Cloudflare Pages (2026-12-11):** app renomeado para **VY Lexico** na UI, metadados/PWA, `package.json` e `wrangler.jsonc`; nome técnico do projeto Pages: `vy-lexico`. Projeto criado na conta Cloudflare **Candido** e produção ativa em `https://vy-lexico.pages.dev/`.
- O 522 inicial em `vy-lexico.pages.dev` foi causado pela ausência de qualquer deployment ativo; após o primeiro upload passou a retornar HTTP 200. O deployment atual foi refeito após remover a área experimental e também retornou HTTP 200.
- `/api/tts` foi validado em produção com resposta `audio/mpeg`, MP3 válido e `Cache-Control: public, max-age=31536000, immutable`.
- `vy-lexico.yotserlab.com` foi adicionado como domínio customizado do Pages, mas permanece `pending` porque o DNS ainda não resolve. Falta criar na zona `yotserlab.com` o registro `CNAME vy-lexico -> vy-lexico.pages.dev` com proxy ativado.
- O build Vite agora remove `dist/banco` automaticamente; `public/banco/` permanece local, não versionado e fora do artefato público.
- Novo script de deploy: `pnpm run deploy` executa build e publica `dist` no Pages (`--project-name vy-lexico --branch main`).
- Scan trufflehog antes da publicação: filesystem sem achados; scan textual do histórico teve 1 achado não verificado do detector Box, triado como falso positivo correspondente à constante pública hex32 usada pelo Edge TTS em `shared/edgeTtsCore.ts` — nenhum valor de secret foi copiado para logs.
- **Versão e slugs públicos (2026-12-11):** versão única definida em `package.json` como `0.2.1`, publicada em produção; alterar a versão apenas em `package.json`. Alterar a versão apenas em `package.json`. Rotas SPA implementadas: `/estudar`, `/dicionario`, `/progresso` e `/ajustes`; `/` permanece alias da view de estudo, e botões voltar/avançar sincronizam a view via `popstate`. Produção validada com HTTP 200 nos quatro slugs.
- **Expansão de vocabulário comum implementada (2026-12-11):** a lacuna editorial confirmada contra o `vy-englishimmersion` era de 1.311 palavras (A1=332, A2=309, B1=343, B2=327). Todas foram importadas deterministicamente por `tools/import_common_vocabulary.py`, expandindo o catálogo de 7.000 para 8.311 entradas: basic=2.975, intermediate=2.676, advanced=2.660. A fonte editorial e as contagens ficam em `reports/common-vocabulary-coverage.md` e `reports/common-vocabulary-missing.tsv`; exceções manuais corrigem traduções conjugadas/imperativas/contextuais antes da geração.
- **Versionamento Git organizado (2026-12-11):** o trabalho acumulado foi separado em commits convencionais na branch `main`, que foi enviada a `origin/main` após a aprovação do deploy final. Trufflehog filesystem não encontrou secrets antes do versionamento. Os 11 commits iniciais tiveram os trailers `Generated with Devin`/`Co-Authored-By` removidos a pedido do usuário, sem alteração de conteúdo.

- **Importância personalizada 1–5 concluída (2026-12-11):** cada palavra pode ter prioridade 1–5, padrão 3, controlada por estrelas em Estudar, Dicionário e Progresso. A importância fica em `word_importance`/snapshot v3, independente de `word_memory`; ela prioriza seleção e ordenação da fila sem alterar cotas, stage, intervalos ou datas do SRS. Voltar ao nível 3 remove a personalização.
- **Estado vy-spec atual:** FINISHED, 5 domínios, 55 regras e 52/52 tasks done. As features `001-expand-common-vocabulary`, `002-word-importance` e `003-importance-session-stability` estão done; relatórios regenerados em `spec/SPEC.md` e `spec/DESIGN.md`.

- **Validação de produção local da release 0.2.0 (2026-12-11):** `pnpm test` 100/100, `pnpm run lint`, build Vite/PWA, testes Go e `go vet`, validação dos 72 sprites antigos, smoke test dos slugs `/`, `/estudar`, `/dicionario`, `/progresso` e `/ajustes`, busca de `remember` no navegador com tradução `lembrar, recordar`, resposta `/api/tts` em `audio/mpeg` com cache imutável e erro 400 para texto vazio. `dist/banco` ausente. Trufflehog filesystem sem findings. OSV segue com apenas `minimatch@11.0.8` (severidade baixa, fix 11.0.10) pendente de decisão de bump. `validate-code --strict --ignore-scope` passou com 3/3 blocos de lógica rastreados; o escopo completo ainda aponta ferramentas experimentais fora das tasks e artefato gerado `.wrangler`.

- **Release 0.2.0 publicada (2026-12-11):** deploy final executado a partir do estado commitado em `https://vy-lexico.pages.dev/` (deployment `7508e160`). Produção validada com HTTP 200 em `/`, `/estudar`, `/dicionario`, `/progresso` e `/ajustes`; HTML/manifest citando 8.311 palavras e expressões; bundle contendo versão 0.2.0, catálogo expandido e UI de importância; service worker com fallback de navegação e denylist `/api/`; `/api/tts` com erro 400 para texto vazio e MP3 válido `audio/mpeg` com cache imutável/`EDGE-HIT`. `vy-lexico.yotserlab.com` continua sem DNS até a criação manual do CNAME.

- **Correção UX da importância pronta localmente (2026-12-11):** registrar importância não troca mais o card ativo; o item atual é preservado sem inflar a cota visível de novas e é liberado ao responder/remover/reorganizar. O seletor exibe um `👍` animado por ~1s com confirmação acessível. Patch `0.2.1` publicado em produção e validado no bundle; `main` sincronizada com `origin/main`.

- **Rodada mobile-first de frontend implementada localmente (2026-12-13):** ajuste visual sem mudança de regras de negócio. `index.css` elevou os tokens base `text-xs/sm/base` (13/15/17px), adicionou `.responsive-table` que transforma as tabelas de Dicionário e Progresso em cards empilhados abaixo de `sm` com `data-label`, e removeu `divide-y` mobile via `sm:divide-y`. TopBar passou a empilhar wordmark/ações e navegação no mobile, mantendo linha única em `sm+`; paddings verticais das views e alvos de toque (`h-10` em ações principais no mobile) foram ajustados. Verificações: `pnpm run lint`, `pnpm test` 105/105 e `pnpm run build` passaram; preview local disponível em `vite preview` sem deploy.

## Comandos úteis

```sh
pnpm install --frozen-lockfile
pnpm run dev
pnpm run lint
pnpm test
pnpm run build
pnpm run deploy
```

- **Segunda rodada mobile-first (2026-12-13):** respiro visual em todas as views — seções com `py-8 sm:py-10`, cards `sm:p-8`, pills/botões de filtro maiores, selects `h-9`, busca `h-11`, notas do flashcard `min-h-[68px]`, cards de tabela mais espaçados e TopBar mobile mais alto. Verificações: lint, 105/105 testes e build OK; commits locais, sem deploy.

- **Correção de scroll horizontal mobile (2026-12-13):** `min-w-0` em filhos de grid, `overflow-wrap:anywhere` em palavras longas e `overflow-x: clip` global em `html`/`body`. Lint, 105/105 testes e build OK; commit local, sem deploy.

- **Menu mobile sem scroll horizontal (2026-12-13):** itens do TopBar distribuem a largura com `flex-1` no mobile; desktop inalterado. Lint/build OK; commit local, sem deploy.

- **Botões de nota do flashcard corrigidos (2026-12-13):** textos internos agora quebram linha em vez de vazar para o botão vizinho no mobile. Lint/build OK; commit local, sem deploy.

- **Release 0.2.2 publicada (2026-12-13):** deploy `46c085e3` em produção e `main` sincronizada com `origin/main`. Validação: cinco slugs 200, bundle com versão 0.2.2 e correções mobile no CSS, `/api/tts` 400 para entrada vazia.

- **Espelho GitHub na org (2026-12-13):** repositório público `YotserLab/vy-lexico` criado e `main` publicada (remote `yotserlab`); `c4tom/app-memo-eng` segue como remote `origin`.

- **Multi-pos + revisão editorial concluídos (2026-12-18):** feature 004 (`004-multi-pos`) fechada — `DictionaryEntry.pos` é `PartOfSpeech[]` ordenado (1ª = primária), id explícito opcional no 4º campo (`may-modal` coexiste com `May|maio`), catálogo 8.312 entradas. Revisão T57: 306 entradas ganharam classe adicional/corrigida (ex.: `export`→v, `fish`/`water`→n,v); ~85 falsos positivos -ar/-er/-ir mantidos. UI de dicionário filtra/exibe multi-classe.

- **Spec FINISHED — features 004 e 005 concluídas (2026-12-18):** 63 tasks/62 regras, `check.py finish` OK, SPEC.md/DESIGN.md regenerados, `vitest` 116/116, `tsc` limpo. Enriquecimento completo nos 3 níveis: basic 2.976 + intermediate 2.676 + advanced 2.660 = 8.312 linhas (`id|definição EN|3 exemplos`), exibidas no estudo e no dicionário com TTS por texto. Working tree com todas as mudanças não-commitadas; deploy/commit pendente de aprovação.

- **Enriquecimento de dicionário em andamento (2026-12-18):** as tasks T61/T62/T63 geram `id|definição EN|3 exemplos` por entrada em `src/data/enrichment/`. Concluído: `basicEnrichment.ts` (T61, 2.976 linhas) e `intermediateEnrichment.ts` (T62, 2.676 linhas, ordem alfabética global, validado: 5 campos, sem acentos PT, sem duplicatas). Pendente: `advancedEnrichment.ts` (T63). O teste ENR-UC01 usa `abate` como entrada sem seção de enriquecimento — se o advanced for preenchido, o id do teste precisa mudar. Estado vy-spec: 57→59/63 tasks.

- **Reescrita ENR-R04 do nível intermediate concluída (T66):** as 2.676 definições de `src/data/enrichment/intermediateEnrichment.ts` agora são frases explicativas completas estilo COBUILD (10–21 palavras, B1–B2), sem acentos PT e sem `|` na definição. Ids/ordem/3 exemplos preservados byte-a-byte (0 diffs campos 3–5). `vitest` 118/118, `tsc` limpo. Status da regeneração ENR-R04: basic (T65) e intermediate (T66) concluídos; advanced (T67) pendente.

- **Release 0.3.0 publicada + feature 006 concluída (2026-12-18):** spec FINISHED 74/74 tasks, 64 regras, 6 domínios. Feature 006 (`006-definition-reveal-rewrite`): definições reescritas em estilo COBUILD full-sentence (8.312), definição e traduções PT dos exemplos começam mascaradas e revelam por toque, link Google Translate por frase, raw de enriquecimento com 8 campos (`id|def|ex1|ex2|ex3|pt1|pt2|pt3`). QA editorial + correções cirúrgicas nos 3 níveis (368 frases-filler advanced, 41 basic, 6 intermediate). `vitest` 118/118, `tsc` limpo. Deploy `416c8ac` → https://dbf10702.vy-lexico.pages.dev (produção); `main` sincronizada em `origin` e `yotserlab`. Atenção: PWA pode exigir hard-refresh (Ctrl+Shift+R) para trocar o bundle do service worker.
