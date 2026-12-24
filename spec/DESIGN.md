# Design (generated; do not edit)

> PWA offline-first para um estudante brasileiro memorizar 8.312 palavras e expressões inglesas comuns com repetição espaçada semanal/mensal e pronúncia neural.  (size L)

## Architecture

```mermaid
graph TD
  subgraph Browser
    UI["React UI<br/>(App.tsx → screen components)"]
    Engine["useStudyEngine<br/>(orchestrator hook)"]
    SessionSvc["sessionBuilder.ts"]
    SRSvc["spacedRepetitionStrategy.ts"]
    SpeechSvc["speechService.ts"]
    PronSvc["pronunciationService.ts"]
    Repo["studyProgressRepository.ts<br/>(SQLite WASM)"]
    AudioCache["ttsAudioCacheStore.ts<br/>(IndexedDB)"]
    BlobStore["indexedDbBlobStore.ts<br/>(IndexedDB)"]
    Catalog["dictionaryCatalog.ts<br/>(TS constants)"]
    SW["Workbox Service Worker"]
    SeoRoutes["seoRoutes.ts<br/>(public route metadata)"]
    EnrichLoader["enrichmentLoader.ts<br/>(async per level)"]
  end

  subgraph Build
    Prerender["tools/seo/prerender.ts<br/>(static HTML fallback)"]
    SeoArtifacts["robots.txt + sitemap.xml<br/>(build artifacts)"]
  end

  subgraph Server
    TtsAPI["/api/tts<br/>(CF Pages Function / Express)"]
    EdgeTTS["Microsoft Edge TTS<br/>(WebSocket)"]
  end

  UI --> Engine
  Engine --> SessionSvc
  Engine --> SRSvc
  Engine --> Repo
  Engine --> SpeechSvc
  Engine --> Catalog
  SessionSvc --> Catalog
  SessionSvc --> SRSvc
  SpeechSvc --> AudioCache
  SpeechSvc --> TtsAPI
  TtsAPI --> EdgeTTS
  Repo --> BlobStore
  UI --> PronSvc
  UI --> SeoRoutes
  UI --> EnrichLoader
  SW -.precaches.-> UI
  AudioCache -. IndexedDB .-> BlobStore
  Prerender -.reads.-> Catalog
  Prerender -.reads.-> SeoRoutes
  Prerender -.writes.-> SeoArtifacts
```

**Stack:**

- **frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 (PWA via vite-plugin-pwa/Workbox)
- **backend**: Cloudflare Pages Function /api/tts (produção) + Express local em server.ts (dev/serve)
- **data**: SQLite WASM (sql.js) em memória persistido como blob no IndexedDB; cache de áudio em IndexedDB
- **tooling**: pnpm 12, vitest, eslint, Go 1.x em tools/edge-tts, tsx para scripts

**Structure:**

- `src/hooks/useStudyEngine.ts: orquestração do motor de estudo`
- `src/services/: estratégia de repetição, montagem de sessão, TTS, pronúncia figurada, datas`
- `src/repositories/: persistência SQLite WASM, blob IndexedDB, cache de áudio, seed demo`
- `src/data/lexicon/: 8.312 entradas raw em arquivos base/expansão por nível`
- `src/components/: visões study/dictionary/retention/settings/themes e UI compartilhada`
- `src/data/studyThemes.ts: registro editorial dos temas; src/data/themes/: lotes de conteúdo por grupo editorial`
- `functions/api/tts.ts: Pages Function de produção; server.ts: Express de dev`
- `shared/edgeTtsCore.ts: protocolo Edge TTS compartilhado cliente/servidor`
- `tools/edge-tts/: utilitário Go de geração batch de sprites; tools/pronunciation/: piloto CMUdict; tools/themes/: scripts de assets visuais temáticos`
- `src/data/seoRoutes.ts: tabela declarativa de rotas públicas, metadados e política de indexação`
- `src/components/HomeView.tsx e src/components/DictionaryIndexView.tsx: páginas públicas editoriais/indexáveis`
- `src/data/enrichment/enrichmentLoader.ts: carregamento assíncrono de enriquecimento por nível`
- `tools/seo/: prerender pós-build, páginas estáticas de índice, robots.txt, sitemap.xml e validação de artefatos`

**External systems:**

- Microsoft Edge Read Aloud TTS: síntese neural das palavras via websocket (AUD-R01)
- search-and-social-crawlers

## Decisions

- **D01**: SQLite WASM + IndexedDB em vez de backend próprio: app single-user offline-first sem custo de servidor (NF01, NF04)
- **D02**: Edge TTS read-aloud por engenharia reversa em vez de API paga de TTS: custo zero com voz neural de alta qualidade
- **D03**: Cache de áudio em 3 camadas (IndexedDB cliente, edge cache imutável, R2 opcional) para reprodução instantânea e offline
- **D04**: Reescrita de snapshot completo por transação em vez de updates incrementais: volume pequeno do catálogo léxico torna o custo irrelevante e elimina divergência de estado
- **D05**: Sprites MP3 pré-gerados por utilitário Go em batch recobrável, ainda não integrados ao fluxo de estudo (experimental)
- **D06**: Léxico embutido como constantes TypeScript em vez de banco/API: conteúdo estático somente leitura
- **D07**: Expandir o catálogo para 8.312 entradas em vez de substituir palavras: prioridade pedagógica é cobrir lacunas comuns sem perder vocabulário já curado
- **D08**: Armazenar importância fora de word_memory: permite priorizar palavras ainda não estudadas sem criar registro SRS nem afetar elegibilidade/cotas (IMP-R03)
- **D09**: Conteúdo temático embutido como constantes TypeScript em vez de CMS/backend: vocabulário editorial estático precisa funcionar offline sem custo operacional
- **D10**: Assets visuais gerados externamente no Google Flow e fatiados por script reproduzível em vez de geração dentro do app: preserva custo zero, offline-first e controle editorial dos recortes
- **D11**: Organizar a expansão cotidiana em temas específicos agrupados em vez de poucas páginas amplas: preserva URLs diretas e facilita lotes editoriais paralelos
- **D12**: Publicar temas de rotina/situação em modo emoji-first antes de novos sprites: conteúdo pedagógico não fica bloqueado pela geração externa de arte
- **D13**: Pré-render estático pós-build com fallback HTML em vez de SSR/hidratação: Pages é estática, o conteúdo editorial é conhecido em build e React pode substituir o fallback sem risco de mismatch
- **D14**: Cobertura lexical por páginas de nível e índice por letra em vez de páginas por palavra: evita 8.312 páginas thin e mantém build/deploy baratos
- **D15**: Carregar enriquecimento assíncronamente por nível e dividir views por rota: remove cerca de 2 MB de dados editoriais do caminho inicial sem mudar o comportamento de estudo
- **D16**: Proteção anti-abuso do /api/tts em código (fetch metadata + rate limit por IP em memória do isolate) em vez de bindings pagos ou só WAF de zona: custo zero, portável ao Express local; regra de rate limit no WAF da Cloudflare segue recomendada como camada adicional
- **D17**: Login Google via Google Identity Services + verificação do ID token no endpoint tokeninfo em vez de fluxo redirect/JWKS próprio: menos código e nenhuma biblioteca nova, e a verificação externa só acontece uma vez por login
- **D18**: Sessão como cookie HMAC-SHA256 de 30 dias verificada localmente em vez de sessão em KV/R2: zero storage e zero custo, aceitando a ausência de revogação antecipada

## Data Model

### WordMemoryRecord

Fields: wordId: string pk (palavra inglesa minúscula), stage: int 0-5, intervalDays: int >=1, repetitions: int >=0, lapses: int >=0, manualStatus: enum auto|learned|review_later, firstStudiedDate: date iso, lastReviewedDate: date iso, nextReviewDate: date iso

### DailyActivityLog

Fields: date: date iso pk, newWordsStudied: int >=0, reviewsCompleted: int >=0, correctCount: int >=0

### StudySessionItem

Fields: entry: DictionaryEntry, record: WordMemoryRecord|null, queueType: enum weekly_review|monthly_review|random_recall|new_today|queued

### StudyPreferences

Fields: dailyNewGoal: int preset 3|5|7|10|15, activeLevelFilter: enum basic|intermediate|advanced|all, studyDirection: enum en-pt|pt-en, exerciseMode: enum flashcard|typing, autoSpeak: bool, showPronunciation: bool, ttsProvider: enum edge|browser, ttsVoice: enum 6 vozes Edge, ttsRate: number 0.5-1.5, fontScale: enum default|large|xlarge, domainFocus: enum all|tech|legal|business|medical|academic

### DictionaryEntry

Fields: id: string lowercase unique, en: string grafia canônica de exibição, pt: string tradução curta, pos: lista ordenada de classes n|v|adj|adv|prep|conj|pron|int|det|num (primeira = primária), level: enum basic|intermediate|advanced, tags: lista opcional de domínios TAG-R01

### WordEnrichment

Fields: wordId: string fk DictionaryEntry.id, definition: string inglês simples, examples: lista de 3 frases em inglês

### WordMemoryTable

Fields: projeção SQL de WordMemoryRecord: colunas snake_case, word_id pk

### WordImportance

Fields: wordId: string pk, importance: int 1-5, ausente significa padrão 3

### DomainTag

Fields: id: enum tech|legal|business|medical|academic pk, label: string PT-BR

### DomainTagAssignment

Fields: wordId: string fk DictionaryEntry.id, tags: lista de DomainTag.id, multi-tag permitida

### WordImportanceTable

Fields: word_id: text pk, importance: integer 1-5

### DailyLogTable

Fields: projeção SQL de DailyActivityLog: date pk

### QueuedWordsTable

Fields: word_id: text pk, position: int ordem de inserção

### AppMetaTable

Fields: key: text pk, value: text (preferences json, streak_days, last_study_date, schema_version)

### SpeechConfig

Fields: provider: enum edge|browser, voice: enum 6 vozes Edge, rate: number

### AudioCacheEntry

Fields: key: string voice::rate::texto, audio: ArrayBuffer mp3, byteLength: int, lastUsedAt: timestamp LRU

### StudyTheme

Fields: id: slug unique, title: string pt-BR, subtitle: string, emoji: string, group: enum visual|rotinas|mobilidade|consumo|saude|relacoes, assetStatus: enum generated|emoji-first, sections: ThemeSection[], examples: ThemeExample[], dialogues: ThemeDialogue[], practicePrompt: string

### ThemeSection

Fields: id: slug unique dentro do tema, title: string pt-BR, items: ThemeItem[]

### ThemeItem

Fields: en: string, pt: string, emoji: string, note: string opcional, kind: enum object|action|expression, default object para legado

### ThemeExample

Fields: en: string, pt: string

### ThemeDialogue

Fields: id: slug unique dentro do tema, title: string pt-BR, lines: ThemeDialogueLine[] 4-8

### DriveSyncConfig

Fields: enabled: bool por dispositivo, fileId: string id do arquivo no appDataFolder, lastSyncAt: string iso do último upload/download aplicado

### RemoteSnapshot

Fields: exportedAt: string iso de quando o snapshot foi exportado, snapshot: StudyStoreSnapshot exportado em json

### GoogleIdentity

Fields: sub: string id Google único, email: string, name: string

### SessionPayload

Fields: sub: string id Google, email: string, name: string, iat: timestamp emissão, exp: timestamp até 30 dias

### ClientAuthState

Fields: authenticated: bool, email: string|null, name: string|null

### ThemeDialogueLine

Fields: speaker: string curto, en: string, pt: string

### ThemeVisualAssets

Fields: mainImage: /img/themes/<id>/main.jpg, spriteImage: /img/themes/<id>/sprite.jpg, itemImages: /img/themes/<id>/items/<slug>.webp

### StudyStoreSnapshot

Fields: version: int 3, records: map wordId->WordMemoryRecord, dailyLogs: map date->DailyActivityLog, queuedWordIds: lista ordenada, importanceByWordId: map wordId->importance 1-5, preferences: StudyPreferences, streakDays: int >=0, lastStudyDate: date iso|null

### PublicRoute

Fields: path: string rota pública, title: string único <=60, description: string única <=160, canonicalUrl: absolute url, ogImage: absolute url 1200x630, robotsPolicy: enum index|noindex, inSitemap: bool

### DictionaryIndexPage

Fields: letter: a-z|0-9, entries: DictionaryEntry[] agrupadas por nível, levelCounts: map level->int

### SitemapEntry

Fields: loc: absolute url, lastmod: date iso do build


## Data Flows

### study-review

**Happy path:** student -> StudyWorkspace -> useStudyEngine.submitReview [STD-R01] -> strategy.applyReview -> snapshot -> repository.save -> SQLite WASM -> IndexedDB blob

### set-importance

**Happy path:** student -> ImportanceSelector -> useStudyEngine.setWordImportance [IMP-R01] -> snapshot.importanceByWordId -> repository.save -> word_importance -> IndexedDB blob

### speak-word

**Happy path:** student -> speechService -> IndexedDB cache hit? -> /api/tts -> Edge TTS websocket -> MP3 -> cache IndexedDB + edge cache -> HTMLAudio

### seo-prerender

**Happy path:** vite build -> tools/seo/prerender.ts -> seoRoutes + studyThemes + dictionaryCatalog -> HTML estático por rota + robots.txt + sitemap.xml -> dist/

### load-enrichment

**Happy path:** student abre WordEnrichment -> enrichmentLoader.load(level) -> dynamic import do raw do nível -> parse/cache em memória -> WordEnrichment


## Interfaces

### `get-tts-audio` [http]

**Flow:** speech → study

**Rules:** AUD-R03, AUD-R04, AUD-R06, AUD-R08

- `study-session-screen`: useStudyEngine -> StudyWorkspace (screen) -> STD-R07, STD-R08, STD-R12, STD-R13, IMP-R02, IMP-R04
- `dictionary-screen`: dictionaryCatalog -> DictionaryView (screen) -> LEX-R04, LEX-R05, LEX-R06, IMP-R04
- `themes-screen`: studyThemes -> ThemesView (screen) -> THM-R01, THM-R02, THM-R03, THM-R04, THM-R05, THM-R06, THM-R07, THM-R08, THM-R09, THM-R10, THM-R11, THM-R12, THM-R13, THM-R14, THM-R15
### `seo-prerender` [job]

**Flow:** seo → search-and-social-crawlers

**Rules:** SEO-R01, SEO-R04, SEO-R05, SEO-R06, SEO-R08, SEO-R10, SEO-R11

**Idempotency:** rebuild regenera os mesmos arquivos a partir do mesmo conteúdo e SITE_URL

**On failure:** falha de geração interrompe o build com erro explícito

- `dictionary-index-screen`: dictionaryCatalog -> DictionaryIndexView (screen) -> SEO-R03, SEO-R04, LEX-R14

## Error Handling

**api:** parâmetros inválidos 400; falha upstream Edge TTS 502; cliente cai para voz do navegador

**persistence:** binário corrompido recria banco vazio; import inválido rejeitado com mensagem sem alterar estado

**external_services:** sem retry no cliente; fallback imediato para Web Speech API

**seo_build:** falha ao gerar HTML, sitemap ou imagem social interrompe o build; enriquecimento assíncrono com falha omite a seção sem quebrar estudo/dicionário


---
*Generated by `CHECK report` from `plan.yaml` — edit the source, not this file.*

