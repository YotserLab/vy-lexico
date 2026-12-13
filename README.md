# VY Lexico

Dicionário Inglês–Português com **repetição espaçada** para memorização de vocabulário, construído como PWA offline-first e publicado em Cloudflare Pages.

**Produção:** https://vy-lexico.pages.dev/

## O que é

Um app de estudo de vocabulário em inglês para falantes de português:

- **Catálogo de 8.311 palavras e expressões** em 3 níveis de dificuldade (A1–A2, B1–B2, C1–C2) com tradução, classe gramatical e transcrição fonética aproximada ("como falar").
- **Sessão diária de 5 palavras novas** intercaladas com revisões — palavras que você já sabia não consomem a cota do dia.
- **Repetição espaçada**: ciclo semanal 1d → 3d → 7d, revisão mensal (30 dias) e manutenção de longo prazo, com autoavaliação (`esqueci / difícil / lembrei / fácil / já sabia`).
- **Flashcards** (recordação ativa) e **teste escrito**, nas direções EN → PT ou PT → EN.
- **Importância 1–5** por palavra (estrelas), que prioriza a fila de estudo sem distorcer o agendamento do SRS.
- **Pronúncia neural** via Microsoft Edge TTS (Cloudflare Function `/api/tts`) com cache em IndexedDB e no edge, fallback para a voz do navegador.
- **Progresso**: dashboard de evolução (7/30/90 dias), mapa de constância de 12 semanas, previsão de revisões para os próximos 30 dias e cobertura por nível.
- **Dados 100% locais**: progresso gravado em **SQLite WebAssembly** (`sql.js`) persistido no IndexedDB; exportação/importação do arquivo `.sqlite` ou backup JSON.
- **PWA instalável** e mobile-first, com service worker e cache offline.

## Stack

- **React 19 + TypeScript + Vite 8**, Tailwind CSS 4
- **SQLite WebAssembly** (`sql.js`) + IndexedDB para persistência local
- **Cloudflare Pages + Functions** (proxy `/api/tts` para Edge TTS)
- **vite-plugin-pwa** (Workbox, `generateSW`)
- Testes com **Vitest + Testing Library** (105 testes)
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
  components/    views e UI (Estudar, Dicionário, Progresso, Ajustes)
  domain/        tipos e modelo de domínio
  hooks/         useStudyEngine (motor da sessão)
  repositories/  SQLite WASM, cache de áudio, persistência
  services/      session builder, SRS strategy, speech, analytics
  data/          catálogo de vocabulário (8.311 entradas)
functions/       Cloudflare Function /api/tts
spec/            especificação vy-spec (regras rastreáveis no código)
```

## Documentação interna

- `HANDOFF.md` — estado atual do projeto
- `LOGWORK.md` — histórico técnico append-only
- `spec/SPEC.md` / `spec/DESIGN.md` — relatórios gerados pelo vy-spec

## Licença

Projeto pessoal — sem licença definida no momento.
