# VY Lexico

Dicionário Inglês–Português com **repetição espaçada** para memorização de vocabulário, construído como PWA offline-first e publicado em Cloudflare Pages.

**Produção:** https://lexico.yotserlab.com/ (mirror: https://vy-lexico.pages.dev/)

## O que é

Um app de estudo de vocabulário em inglês para falantes de português:

- **Catálogo de 8.312 palavras e expressões** em 3 níveis de dificuldade (A1–A2, B1–B2, C1–C2) com tradução, classe gramatical (incl. multi-classe), transcrição fonética aproximada ("como falar") e enriquecimento com exemplos.
- **Sinônimos mascarados** (92% do léxico): 1–3 sinônimos em inglês gerados via Datamuse + fallback IA, exibidos antes da definição no estudo e no dicionário — cada um com tradução PT revelável por toque individual, mesmo padrão de mascaramento da definição e das traduções dos exemplos.
- **Sessão diária de 5 palavras novas** intercaladas com revisões — palavras que você já sabia não consomem a cota do dia.
- **Treino livre do dia** ("Treinar de novo"): repete as palavras do dia a qualquer momento, embaralhadas de novo por rodada, sem contar progresso.
- **Repetição espaçada**: ciclo semanal 1d → 3d → 7d, revisão mensal (30 dias) e manutenção de longo prazo, com autoavaliação (`esqueci / difícil / lembrei / fácil / já sabia`).
- **Flashcards** (recordação ativa) e **teste escrito**, nas direções EN → PT ou PT → EN.
- **Importância 1–5** por palavra (estrelas), que prioriza a fila de estudo sem distorcer o agendamento do SRS.
- **Foco de domínio**: 6 domínios temáticos (tech, jurídico, negócios, saúde, acadêmico, dia a dia) selecionáveis em múltipla escolha — palavras novas vêm da união dos domínios marcados.
- **Temas de estudo**: 6 eixos temáticos (rotinas, mobilidade, consumo, saúde, relações, vocabulário visual) com frases, diálogos e imagens — conteúdo editorial separado do SRS.
- **Guia de verbos no passado**: referência de conjugação para os verbos irregulares mais frequentes.
- **Login Google** (OAuth via Cloudflare Functions `/api/auth/*`, cookie `vy_session` de 30 dias).
- **Sincronização opcional via Google Drive**: snapshot do progresso gravado na pasta oculta `appDataFolder` (escopo `drive.appdata`), com **merge por entidade** — união de registros por palavra (prevalece o mais avançado), logs, fila e importâncias, então nenhum dispositivo perde progresso; painel de status (gravações locais vs. cópia no Drive), botão "Sincronizar agora" e pull automático ao voltar pro app. Consentimento do Google só sai de ação explícita — caminhos automáticos nunca abrem popup.
- **Pronúncia neural** via Microsoft Edge TTS (Cloudflare Function `/api/tts`) com cache em IndexedDB e no edge, fallback para a voz do navegador.
- **Progresso**: dashboard de evolução (7/30/90 dias), mapa de constância de 12 semanas, previsão de revisões para os próximos 30 dias e cobertura por nível.
- **Dados locais primeiro**: progresso gravado em **SQLite WebAssembly** (`sql.js`) persistido no IndexedDB; exportação/importação do arquivo `.sqlite` ou backup JSON — o sync é opt-in.
- **PWA instalável** e mobile-first, com service worker e cache offline; escala de fonte ajustável; controles secundários do estudo dobráveis no mobile para minimizar rolagem.
- **SEO**: rotas públicas pré-renderizadas, sitemap e páginas legais (`/privacidade`, `/termos`).

## Stack

- **React 19 + TypeScript + Vite 8**, Tailwind CSS 4
- **SQLite WebAssembly** (`sql.js`) + IndexedDB para persistência local
- **Cloudflare Pages + Functions** (`/api/tts` proxy Edge TTS; `/api/auth/*` Google OAuth)
- **vite-plugin-pwa** (Workbox, `generateSW`)
- Testes com **Vitest + Testing Library** (353 testes)
- Especificação rastreável com **vy-spec** (`spec/` — domínios, regras e tasks)

## Desenvolvimento

```sh
pnpm install --frozen-lockfile
pnpm run dev        # dev server (porta 3000)
pnpm run lint       # tsc --noEmit
pnpm test           # vitest
pnpm run build      # build de produção + PWA
pnpm run deploy     # build + deploy no Cloudflare Pages
```

## Estrutura

```
src/
  components/    views e UI (Estudar, Dicionário, Progresso, Verbos, Temas, Ajustes)
  domain/        tipos e modelo de domínio
  hooks/         useStudyEngine (motor da sessão), useDriveSync
  repositories/  SQLite WASM, cache de áudio, persistência
  services/      session builder, SRS strategy, speech, analytics, driveSync
  data/          catálogo de vocabulário (8.312 entradas), enriquecimento, sinônimos, temas, tags
functions/       Cloudflare Functions (/api/tts, /api/auth/google|logout|me, _middleware)
tools/           pipelines offline (sinônimos via Datamuse+IA, SEO, pronúncia, TTS)
spec/            especificação vy-spec (regras rastreáveis no código)
```

## Documentação interna

- `HANDOFF.md` — estado atual do projeto
- `LOGWORK.md` — histórico técnico append-only
- `spec/SPEC.md` / `spec/DESIGN.md` — relatórios gerados pelo vy-spec

## Licença

Projeto pessoal — sem licença definida no momento.
