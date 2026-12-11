# LOGWORK

## 2026-12-09

- Padronização do projeto em pnpm: adicionado `packageManager: pnpm@12.16.1`, gerado/atualizado `pnpm-lock.yaml`, criado `pnpm-workspace.yaml` e removido `bun.lock` após confirmação.
- Alinhamento de dependências: `esbuild` atualizado de `^0.25.0` para `^0.28.0`, eliminando conflito de peer dependency com `vite@8.4.2`.
- Permissões de instalação definidas: build permitido apenas para `esbuild`; builds de `@google/genai` e `protobufjs` negados; agent skills de `dotenv` negadas.
- Verificações registradas: instalação frozen concluída, TypeScript sem erros em `pnpm run lint` e build de produção concluído em `pnpm run build`.
- `osv-scanner` não estava instalado; recomenda-se instalar a ferramenta para auditoria futura do lockfile.

- Criado utilitário Go em `tools/edge-tts/` para gerar audio sprite Edge TTS com 20 palavras do léxico: lê `src/data/lexicon`, sintetiza texto simples em lote via WebSocket, captura metadados `WordBoundary`, salva MP3 e manifesto JSON com tempos.
- Descoberta técnica: o Edge TTS rejeita `<break>` em SSML customizado; a separação das palavras foi implementada com pontuação textual simples, mantendo mapeamento por `WordBoundary`.
- Verificação do utilitário: testes Go passaram, `go vet` limpo, build concluído e prova real gerou sprite de 20 palavras com 19,632 s, 117.792 bytes e manifesto monotônico válido.

- Implementada área experimental de audio sprite na interface de Ajustes: assets copiados para `public/audio`, serviço `audioSprite` com parser/validação de manifesto e reprodutor Web Audio API, componente `SpriteAudioTest` e testes TypeScript com `node:test` via tsx.
- Verificação da interface em navegador: a área renderizou 20 palavras, manifesto e MP3 foram requisitados, clique em `about` não gerou erros de console; testes `pnpm test`, typecheck e build de produção passaram.

- Ampliada a prova de audio sprite para 100 palavras básicas: geração real concluída com 569.952 bytes, duração MP3 de 94,992 s, manifesto com 100 clips monotônicos e última palavra `bean` terminando em 94,486833 s.
- Descoberta técnica adicional: `WordBoundary.Text` pode incluir pontuação final (ex.: `ant.`); implementada normalização de pontuação somente para validação textual, com teste Go. O timeout do gerador passou a escalar automaticamente para `max(60, n*2)` segundos.
- Interface de teste atualizada para exibir quantidade dinâmica de palavras e grade rolável; validação no navegador carregou manifesto/MP3 de 100 palavras, exibiu `100 palavras · 94.5s · 1 MP3` e não registrou erros de console ao acionar reprodução. Verificações finais passaram: `pnpm test`, `pnpm run lint`, `pnpm run build`, `go test` e `git diff --check`.

## 2026-12-10

- Criado protótipo de revisão de pronúncia baseada em fonte fonética objetiva: CMUdict foi baixado em `tools/pronunciation/data/cmudict.dict` com licença própria; parsing agrupa variantes numeradas e remove comentários.
- Implementado conversor ARPAbet → transcrição figurada PT-BR em `src/services/arpabetPronunciation.ts`, com testes para `beady`, `sleepy`, `cherry`, `clearly`, `friendly`, `about` e `computer`.
- Implementado gerador de piloto em `tools/pronunciation/generatePilot.ts` e serviço `src/services/pronunciationPilot.ts`; o relatório compara transcrição legada, variante CMU escolhida e conversão PT-BR sem alterar a UI de produção.
- Cobertura medida no léxico: 7.000 palavras, 6.553 cobertas pelo CMUdict, 447 ausentes e 0 erros de conversão.
- Gerado piloto balanceado de 100 palavras com benchmarks forçados (`about`, `beady`, `cherry`, `clearly`, `close`, `friendly`, `present`, `record`, `sleepy`) e distribuição aproximada de 40 básicas, 30 intermediárias e 30 avançadas.
- Revisão por agente do lote de 100 sinalizou 50 linhas: 30 ausentes do CMUdict, 14 evidências de erro do legado, 3 correções de conversão e 3 correções de seleção de variante por classe gramatical.
- Correções aplicadas com regressão em testes: `G` antes de vogais frontais passa a ser grafado `gu` quando necessário (`against`); sequência reduzida `AH0 W AH0` é suavizada (`actual`); `AH2` preserva STRUT/secundária (`anyone`); seleção por POS cobre `addict` e `abuse`, além de `close`, `record`, `present` e `use`.
- Relatórios atualizados/criados: `reports/pronunciation-pilot.tsv`, `reports/pronunciation-pilot.json`, `reports/pronunciation-pilot-review.tsv` e `reports/pronunciation-pilot-evaluation.md`.
- Decisão técnica do piloto: conversão CMU é favorável para avançar a um segundo piloto ampliado, mas as 447 palavras ausentes do CMUdict não devem ser preenchidas por agente único; exigem segunda fonte/revisão independente. Exemplo de cautela: proposta para `achromatic` foi marcada como questionada por possível omissão de `/oʊ/`.
- Verificações finais do piloto: `pnpm test` 28/28, `pnpm run lint`, `pnpm run build` e `git diff --check` passaram.
- Segunda revisão independente do mesmo lote confirmou as correções estruturais principais (`close`, `record`, `addict`, `against`, `anyone`) e adicionou alertas sobre acento secundário `AE2`, ordem não confiável das variantes CMU, convenção de finais silábicos e fallback morfológico para lacunas.
- Comparando os dois revisores nas 30 palavras ausentes do CMUdict: 18 recomendações idênticas, 12 com divergências majoritariamente de convenção PT-BR e 4 casos incertos no segundo revisor. As lacunas permanecem proibidas de escala automática sem fonte/revisão adicional.
- Corrigido relatório TSV do piloto: a coluna `cmu` passou a conter a variante efetivamente selecionada e a coluna `allVariants` passou a listar todas as variantes; relatório regenerado.
- Verificações após consolidação da segunda revisão: `pnpm test` 28/28, `pnpm run lint`, `pnpm run build` e `git diff --check` passaram.
- Inventário das lacunas fonéticas gerado em `reports/pronunciation-missing-cmu.tsv`: 447 palavras ausentes do CMUdict, distribuídas em 13 básicas, 107 intermediárias e 327 avançadas. Análise exploratória indicou 30 candidatos a compostos e 26 candidatos a derivações usando partes presentes no léxico, mas com falsos positivos; nenhum fallback morfológico foi implementado.
- Pendência registrada no `HANDOFF.md`: correção futura das 447 palavras ausentes do CMUdict, com prioridade para as 120 básicas/intermediárias, dependendo antes de convenção editorial PT-BR e revisão cruzada.
- Implementado modo batch recobrável no utilitário Go de audio sprites: gera chunks por nível, valida MP3/manifesto antes de pular arquivos existentes, executa workers paralelos com retry e monta `index.json` mestre palavra→sprite ao final. Testes Go passaram para chunking, validação, índice e separação por nível.
- Adicionado validador TypeScript `tools/edge-tts/validateSprites.ts` para conferir índice, manifestos, tempos monotônicos, duração/formato dos MP3s via `ffprobe`, duplicidades e arquivos órfãos.
- Iniciada geração real aprovada de 7.000 palavras com voz `en-US-AvaMultilingualNeural` em velocidade normal (`+0%`), chunks de 100 palavras, 72 sprites previstos, 2 workers e saída em `public/audio/sprites`. Comando de retomada: `cd tools/edge-tts && go run . -batch -n 100 -level all -out ../../public/audio/sprites -rate '0%' -workers 2 -retries 3 -timeout 240`.
- Geração batch de audio sprites concluída: 72 sprites, 7.000 palavras, voz `en-US-AvaMultilingualNeural` a `+0%`. Apenas 2 retries transitórios (`intermediate-020`, `intermediate-021`) por connection reset, ambos recuperados. `basic-013` completou normalmente após 2m37s (não era falha, apenas lentidão).
- Validação final dos sprites passou sem erros: 7.000 palavras indexadas, níveis basic=2334/intermediate=2333/advanced=2333, 39,1 MiB de áudio MP3 (42 MiB em disco com manifestos), 113,9 minutos totais, tempos monotônicos, formato verificado via ffprobe, sem duplicatas nem órfãos.
- `HANDOFF.md` atualizado com o resultado do batch e com a pendência PWA: sprites ainda não estão no precache do Workbox e ainda não integram o fluxo de estudo.
- vy-spec adopt executado até FINISHED: spec reverse-engineered do código existente (4 domínios, 46 regras, 44 tasks), checklist de 71 itens respondido por evidência, plano técnico com decisões reais (SQLite WASM+IndexedDB, Edge TTS por engenharia reversa, cache em 3 camadas, snapshot rewrite transacional), comentários de rastreabilidade `XXX-Rnn` inseridos em 14 arquivos-fonte sem alteração de comportamento.
- Cobertura de testes construída do zero para as 46 regras: infra migrada de `tsx --test` para vitest+jsdom com fake-indexeddb e @testing-library/react; shim de alias para o wasm do sql.js; 82 testes/13 arquivos verdes. Suítes novas: estratégia de repetição, montagem de sessão, catálogo léxico, pronúncia, validação Edge TTS, repositório SQLite, hook do motor de estudo, serviço de fala, cache de áudio, componentes de dicionário/estudo.
- Correções incidentais: arquivo de teste do sprite passou a apontar para `public/audio/sprites/basic-001.json` (o experimental `/audio/basic-001.*` não existia mais — SPA fallback devolvia HTML com status 200); `SpriteAudioTest` corrigido para os novos caminhos; comentário JSX de rastreabilidade realocado em StudyWorkspace após quebrar parsing.
- Descoberta registrada: a regra STD-R09 de preservação de data em reforço aleatório só se aplica quando o recálculo encurtaria a revisão (ex.: resposta 'hard' no meio do ciclo mensal) — confirmado por teste.
- `check.py finish` → FINISHED: 44 tasks done, 46 rules with code and tests. Pendências abertas: scan OSV das novas devDependencies, precache PWA dos sprites, integração dos sprites ao fluxo de estudo, 447 palavras ausentes do CMUdict.

## 2026-12-10 — vy-spec: architecture_mermaid no DESIGN.md

- Skill vy-spec estendida: campo opcional `architecture_mermaid` em `plan.yaml` é emitido verbatim em bloco ```mermaid no topo da seção Architecture do DESIGN.md gerado (não-gated, sem bump de SPEC_VERSION).
- Documentado em SKILL.md/README.md/writing-rules.md/templates da skill; 23/23 testes pytest passando, exemplo continua verde.
- Diagrama de arquitetura migrado do design.md do kiro para `spec/plan.yaml` (labels convertidos de `\n` para `<br/>`, que é o formato confiável em mermaid); DESIGN.md regenerado com o grafo Browser/Server completo.

## 2026-12-11

- Renomeada a identidade do app para **VY Lexico** na UI, título/metadados, manifest PWA, `metadata.json`, `package.json` (`vy-lexico`) e `wrangler.jsonc`. Chaves internas de storage e nomes de dados não foram alteradas para evitar migração ou perda de compatibilidade.
- Criado projeto Cloudflare Pages `vy-lexico` na conta Candido. O erro 522 inicial foi investigado e tinha como causa ausência de deployment ativo; após o primeiro deploy, `https://vy-lexico.pages.dev/` passou a responder HTTP 200.
- Deploy de produção validado: HTML com título `VY Lexico`, manifest PWA com `short_name` `VY Lexico`, sprites públicos acessíveis e `/api/tts` retornando `audio/mpeg` válido com cache imutável de 1 ano.
- `public/banco/` foi identificado como artefato local não versionado que o Vite copiava para `dist`; o build agora remove `dist/banco` automaticamente para evitar exposição pública em deploys futuros.
- Adicionado script `pnpm run deploy` para buildar e publicar `dist` com `wrangler pages deploy dist --project-name vy-lexico --branch main`.
- Removida da interface de Ajustes a área “Teste de audio sprite (experimental)”; novo deploy de produção concluído e string ausente do artefato. O componente `SpriteAudioTest.tsx` permanece no working tree como código experimental órfão, sem importação/uso na UI.
- Domínio customizado `vy-lexico.yotserlab.com` adicionado ao Pages. Status posterior: `pending`, com `verification_data.error_message = CNAME record not set`; o token OAuth do Wrangler não tem permissão `Zone.DNS`, então a criação do CNAME ficou para ação manual no dashboard. Registro necessário: `CNAME vy-lexico -> vy-lexico.pages.dev`, proxied.
- Scan trufflehog antes da publicação: filesystem sem findings. O scan textual do histórico reportou 1 finding não verificado do detector Box; triagem sem exposição de valor indicou falso positivo na constante pública hex32 do Edge TTS em `shared/edgeTtsCore.ts`, não uma credencial Box.
- Verificações da rodada: `pnpm run lint`, `pnpm test` (82/82), `pnpm run build` e deploy Wrangler passaram.
- Implementada versão única do app em `package.json` (`0.1.0`), importada pelo bundle e exibida no rodapé como `VY Lexico v0.1.0`; não há segundo local de edição da versão.
- Implementadas rotas SPA em português para as quatro views: `/estudar`, `/dicionario`, `/progresso` e `/ajustes`. `/` e caminhos desconhecidos resolvem para estudo; navegação usa History API e `popstate` sincroniza voltar/avançar. Workbox já possui fallback de navegação para `index.html` com denylist `/api/`, então deep links também têm suporte offline após precache.
- Verificações da rodada: testes focados criados primeiro em TDD, `pnpm run lint`, `pnpm test` (86/86), `pnpm run build` e deploy Wrangler passaram. Produção validada em `https://vy-lexico.pages.dev/` com HTTP 200 nos quatro slugs, bundle contendo `0.1.0` e as rotas, e `/api/tts` retornando `audio/mpeg`.

- Organização Git do trabalho acumulado concluída em 11 commits locais convencionais na branch `main` (sem push): ignore de artefatos locais, tooling pnpm/Vitest, navegação/identidade, deploy Pages, pipeline e assets de sprites, piloto CMU, diagnósticos de fala, testes e spec executável. `main` ficou 11 commits à frente de `origin/main`.
- Antes do versionamento, `trufflehog filesystem` rodou com exclusões de artefatos/binários e reportou `findings=0`; nenhum valor de secret foi copiado ou registrado. Scan OSV com `osv-scanner` 2.7.1 reportou apenas `minimatch@11.0.8` no `pnpm-lock.yaml`, severidade baixa, fix em `11.0.10`; lockfile não foi alterado porque bump de dependência exige alinhamento prévio.
- Ajuste incidental de portabilidade antes do commit: o alias do wasm do sql.js em `vitest.config.ts` deixou de usar caminho absoluto da máquina e passou a resolver `./test/sqlWasmShim.ts` a partir do próprio config.

- Verificado que `tools/pronunciation/data/cmudict.dict` é byte a byte idêntico ao `cmusphinx/cmudict` master em 2026-12-11: SHA-256 `81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22`, 135.166 linhas e 3.618.488 bytes. `/mnt/projetos` e `/var/mnt/projetos` resolvem para o mesmo arquivo neste ambiente.
- Análise de cobertura lexical comum concluída sem alterar o catálogo: referência não-técnica deduplicada do `vy-englishimmersion` tem 2.958 palavras únicas; o VY Lexico cobre 1.647 (55,7%) e deixa 1.311 lacunas após ajuste conservador de variantes britânicas/americanas. Lacunas por CEFR: A1=332, A2=309, B1=343, B2=327; 1.247 são lexemas simples, 28 funções centrais, 25 datas/siglas/capitalizadas e 11 multiword/hifenizadas. Contra American Oxford 3000 faltam 1.303/2.972; contra Oxford 5000, 2.575/4.946. Há ampla capacidade de substituição editorial: basic tem 733 entradas fora do Oxford 5000 e 557 fora de Oxford 5000+Google 10k, mas nenhuma remoção deve ser automática porque frequência subestima vocabulário concreto didático. Relatório e fila de revisão: `reports/common-vocabulary-coverage.md` e `reports/common-vocabulary-missing.tsv`.
