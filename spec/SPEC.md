# Spec (generated; do not edit)

**PWA offline-first para um estudante brasileiro memorizar 8.312 palavras e expressões inglesas comuns com repetição espaçada semanal/mensal e pronúncia neural.**  (size L)

**Users:** student: Pessoa única que estuda inglês no próprio dispositivo, sem conta própria; login Google opcional libera a voz neural; visitor: Pessoa que descobre o app por busca ou link social e consome páginas públicas antes de usar o PWA; crawler: Agente automatizado de busca ou rede social que lê HTML público sem necessariamente executar JavaScript

**Scope:** sessão diária de estudo com palavras novas, revisões vencidas e reforço aleatório; dicionário pesquisável de 8.312 palavras e expressões EN-PT em 3 níveis; acompanhamento de retenção, streak e previsão de revisões; pronúncia neural Edge TTS com cache offline e fallback do navegador; backup/restauração local em JSON e SQLite; central de vocabulário temático com subpáginas visuais, rotinas/situações cotidianas e navegação direta por tema; páginas públicas indexáveis com HTML pré-renderizado em build, metadados SEO e cobertura do dicionário por páginas de índice; login Google opcional que libera a voz neural no /api/tts; deslogado o app segue com a voz do navegador

**Out of scope:** sincronização entre dispositivos, perfis multiusuário ou backend de dados de estudo; significados além da tradução PT-BR curta já existente no léxico; integração dos audio sprites pré-gerados ao fluxo de estudo (experimental); correção em massa das transcrições fonéticas PT-BR figuradas (piloto isolado); compartilhamento social, notificações push e gamificação além do streak; geração automática de novas artes finais por IA dentro do app; os assets atuais são gerados externamente e incorporados ao projeto; páginas individuais para cada uma das 8.312 palavras do dicionário na feature inicial de SEO; hreflang, conteúdo multilíngue adicional ou artigos editoriais criados exclusivamente para SEO; dados estruturados JSON-LD específicos por tipo de conteúdo nesta primeira feature de SEO

## study (STD) - Motor de estudo diário com fila de sessão, agendamento de repetição espaçada e métricas de retenção.
- **WordMemoryRecord**: wordId, stage, intervalDays, repetitions, lapses, manualStatus, firstStudiedDate, lastReviewedDate, nextReviewDate
- **DailyActivityLog**: date, newWordsStudied, reviewsCompleted, correctCount
- **StudySessionItem**: entry, record, queueType
- **StudyPreferences**: dailyNewGoal, activeLevelFilter, studyDirection, exerciseMode, autoSpeak, showPronunciation, ttsProvider, ttsVoice, ttsRate, fontScale
- States WordMemoryRecord: new -> weekly(stage 0-3) -> monthly(stage 4) -> mastered(stage 5) | review_later(manual)
- `STD-R01` Resposta 'forgot' retorna o registro ao stage 0 com intervalo de 1 dia e incrementa lapses; as demais qualidades incrementam apenas repetitions.
- `STD-R02` Resposta 'good' progride stage 0→1 (+1d), 1→2 (+2d), 2→3 (+4d), 3→4 (+30d), 4→5 (+30d) e 5→5 (+60d); palavra nova sem registro inicia em stage 1 com +1d.
- `STD-R03` Resposta 'hard' atrasa a progressão (0→1 +1d, 1→1 +2d, 2→2 +3d, 3→3 +7d, demais→4 +15d); resposta 'easy' acelera (novo→2 +3d, 1→3 +7d, 2/3→4 +30d, demais→5 +60d).
- `STD-R04` Marcar como aprendida fixa stage 5, intervalo 60d e manualStatus 'learned'; palavras 'learned' nunca entram como vencidas nem como reforço aleatório.
- `STD-R05` Marcar para revisar depois define manualStatus 'review_later' e adia nextReviewDate em deferDays (padrão 1, mínimo 0), preservando stage quando ≤3 senão volta a stage 1.
- `STD-R06` Um registro está vencido quando manualStatus não é 'learned' e nextReviewDate ≤ hoje; classificação de fase: sem registro=new, learned=mastered, stage≤3=weekly, stage 4=monthly, stage 5=mastered.
- `STD-R07` A fila da sessão combina revisões semanais vencidas, revisões mensais vencidas, até 3 reforços aleatórios de palavras estudadas em dias anteriores, palavras enfileiradas manualmente e palavras novas até a meta diária, com ordenação final por importância decrescente e desempate estável por seed de data+nível+sessão.
- `STD-R08` Palavras de revisão ou reforço nunca consomem a cota de palavras novas do dia; somente itens sem registro anterior (ou com repetitions=0) e queueType novo/manual contam em newWordsStudied.
- `STD-R09` Reforço aleatório (random_recall) respondido sem 'forgot' preserva stage, intervalo e nextReviewDate anteriores quando mais distantes, para não encurtar revisão mensal já conquistada.
- `STD-R10` Reforço aleatório sorteia no máximo até completar 3 itens contando os já concluídos hoje, exclui palavras aprendidas, revisadas hoje ou já sorteadas, prioriza maior importância e usa hash FNV do seed como desempate estável.
- `STD-R11` O streak inicia em 1 no primeiro estudo, incrementa em dias consecutivos e reinicia em 1 após qualquer intervalo maior que 1 dia; estudar de novo no mesmo dia mantém o valor.
- `STD-R12` A cota diária de palavras novas é dailyNewGoal (presets 3/5/7/10/15, padrão 5) somada ao extraNewAllowance da sessão em memória, descontando o que já foi estudado hoje.
- `STD-R13` Palavra nova sorteada vem apenas do nível ativo em activeLevelFilter ('all' usa o catálogo inteiro), exclui qualquer palavra já registrada ou incluída na fila e prioriza maior importância na seleção.
- `STD-R14` studyDirection alterna en-pt/pt-en e exerciseMode alterna flashcard/typing, ambos preferência do usuário sem alterar o agendamento.
- `STD-R15` A preferência fontScale escolhe a escala tipográfica global entre presets nomeados (default=100%, large=115%, xlarge=130%) aplicados como font-size do elemento raiz, escalando de forma uniforme texto e espaçamento rem em todas as telas com efeito imediato, sem recarregar, e persistida junto às demais preferências.

**Stories:**
- `STD-UC01` [P1] Estudante abre a sessão do dia e estuda novas palavras intercaladas com revisões vencidas (STD-R07, STD-R08, STD-R10, STD-R12, STD-R13)
  - Given 5 palavras novas disponíveis e 2 revisões vencidas, when a sessão é montada, then a fila contém as 2 revisões intercaladas e até 5 novas
  - Given meta de 5 novas já atingida hoje, when a sessão é montada, then nenhuma palavra nova entra na fila
- `STD-UC02` [P1] Estudante responde a qualidade da recordação e a próxima revisão é agendada conforme o ciclo (STD-R01, STD-R02, STD-R03, STD-R06)
  - Given palavra em stage 1, when responde 'good', then avança para stage 2 com revisão em 2 dias
  - Given qualquer stage, when responde 'forgot', then volta ao stage 0 com revisão em 1 dia
- `STD-UC03` [P1] Estudante mantém sequência diária de estudo visível no painel (STD-R11)
  - Given streak de 4 dias ontem, when estuda hoje, then streak passa a 5
  - Given último estudo há 3 dias, when estuda hoje, then streak reinicia em 1
- `STD-UC04` [P2] Estudante marca palavra como já conhecida ou para revisar depois (STD-R04, STD-R05)
  - Given palavra nova, when marca como conhecida, then vai para stage 5 sem consumir cota diária
  - Given palavra marcada review_later, when marca de novo, then volta ao status auto ou sai do registro se nunca repetida
- `STD-UC05` [P2] Estudante pede palavras extras ou reembaralha a sessão atual (STD-R12)
  - Given sessão montada, when pede 5 extras, then a cota de novas do dia aumenta em 5 somente nesta sessão
- `STD-UC06` [P3] Estudante aumenta o tamanho da fonte para ler melhor no celular (STD-R15)
  - Given preferência fontScale 'large', when o app abre ou a preferência muda, then o font-size raiz passa a 115% em todas as telas sem recarregar
  - Given preferência fontScale alterada para 'default', when confirmada, then o font-size raiz volta a 100%

## lexicon (LEX) - Catálogo estático de 8.312 palavras e expressões EN-PT em 3 níveis com busca, filtros, paginação e transcrição fonética figurada.
- **DictionaryEntry**: id, en, pt, pos, level
- `LEX-R01` O catálogo contém exatamente 8.312 entradas únicas distribuídas em basic=2976, intermediate=2676 e advanced=2660, cada uma com en, pt, pos e level.
- `LEX-R02` O id é a forma lexical normalizada em minúsculas, salvo quando o 4º campo opcional do formato raw informa um id explícito (também normalizado em minúsculas), o que permite a coexistência de homógrafos; o campo en preserva a grafia canônica de exibição, incluindo maiúsculas de nomes próprios/siglas e espaços ou hífens de expressões lexicalizadas; duplicadas por id são descartadas mantendo a primeira ocorrência.
- `LEX-R03` Linhas raw sem os 3 campos obrigatórios são ignoradas; o campo pos aceita uma lista ordenada de classes separadas por vírgula, cada uma validada contra o conjunto válido (n, v, adj, adv, prep, conj, pron, int, det, num) com tokens inválidos descartados; quando nenhum token válido resta a pos vira ['n']; a primeira classe da lista é a primária.
- `LEX-R04` Dentro de cada nível as entradas são ordenadas alfabeticamente por en com localeCompare; o catálogo completo concatena basic, intermediate e advanced.
- `LEX-R05` A busca do dicionário normaliza texto para minúsculas sem acentos (NFD) e combina correspondência em en ou pt com filtros de nível, classe gramatical e status de memória; o filtro de classe retém a entrada quando qualquer classe da lista pos corresponde à selecionada.
- `LEX-R06` A listagem do dicionário pagina de 50 em 50 entradas e exibe contagem total de resultados filtrados.
- `LEX-R07` A transcrição de pronúncia PT-BR figurada consulta primeiro exceções curadas (~1.672 palavras) e depois regras heurísticas de ortografia; é aproximação didática, não IPA.
- `LEX-R08` A exibição da transcrição figurada na interface depende da preferência showPronunciation.
- `LEX-R09` A importação de vocabulário comum mapeia CEFR A1/A2 para basic, B1 para intermediate e B2 para advanced.
- `LEX-R10` Traduções PT-BR importadas devem usar forma lexical neutra e curta; exceções manuais corrigem traduções de referência imperativas, conjugadas ou claramente contextuais antes da importação.
- `LEX-R11` A interface exibe todas as classes gramaticais da entrada separadas por vírgula via POS_LABELS; a seleção de heterônimos para o piloto de pronúncia usa a pos primária.
- `LEX-R12` A lista pos cobre todas as classes gramaticais do termo inglês que têm sentido presente na tradução; a revisão editorial percorre as entradas cuja tradução contém classe não marcada (ex.: infinitivo PT em verbete não verbal) e corrige o pos, como cost|custo, custar|n,v e export|exportar|v.
- `LEX-R13` Homógrafos que exigem entradas separadas usam o 4º campo raw como id explícito; o modal 'may' (poder, talvez) usa id 'may-modal' enquanto 'May' (mês) mantém o id 'may'.
- `LEX-R14` A URL /dicionario?busca=<termo> inicializa a busca do dicionário com o termo decodificado; navegação interna pode atualizar ou preservar o parâmetro sem alterar os filtros de nível, classe gramatical e status.

**Stories:**
- `LEX-UC01` [P1] Estudante pesquisa palavra no dicionário por termo em inglês ou português (LEX-R05, LEX-R06)
  - Given catálogo carregado, when busca 'cao' sem acento, then encontra traduções que contenham 'cão'
  - Given 120 resultados, when a lista renderiza, then apenas 50 aparecem por página
- `LEX-UC02` [P1] Estudante filtra o dicionário por nível e classe gramatical (LEX-R01, LEX-R04, LEX-R05)
  - Given filtro nível basic, when a lista renderiza, then só aparecem entradas basic ordenadas alfabeticamente
- `LEX-UC04` [P1] Estudante encontra vocabulário comum previamente ausente no dicionário e no estudo (LEX-R01, LEX-R02, LEX-R09, LEX-R10)
  - Given catálogo expandido, when busca 'remember', then encontra verbete basic com tradução neutra 'lembrar, recordar'
  - Given catálogo expandido, when busca 'ice cream', then encontra a expressão multiword basic
  - Given catálogo expandido, when busca 'May', then o id é minúsculo e a exibição preserva a maiúscula do mês
  - Given catálogo expandido, when busca 'may', then encontra 'May' (mês, id may) e 'may' (modal, id may-modal) como entradas distintas
- `LEX-UC06` [P1] Visitante chega de um índice lexical com a busca do dicionário preenchida (LEX-R14)
  - Given a URL /dicionario?busca=ice%20cream, when o dicionário abre, then o campo de busca contém 'ice cream' e a listagem já aparece filtrada
  - Given a URL /dicionario?busca=c%C3%A3o, when o dicionário abre, then o termo decodificado 'cão' é usado na busca normalizada
- `LEX-UC05` [P2] Estudante vê e filtra palavras com mais de uma classe gramatical (LEX-R03, LEX-R05, LEX-R11, LEX-R12)
  - Given entrada 'cost' com pos n,v, when o filtro Verbo está ativo, then 'cost' aparece na listagem com classes 'Substantivo, Verbo'
  - Given linha raw 'export|exportar|v', when o catálogo carrega, then a pos da entrada é a lista ['v'] e ela aparece no filtro de verbos
- `LEX-UC03` [P2] Estudante vê pronúncia figurada ao estudar quando a preferência está ativa (LEX-R07, LEX-R08)
  - Given showPronunciation ativo, when a palavra é exibida, then a transcrição figurada aparece junto ao termo

## speech (AUD) - Pronúncia neural Edge TTS em camadas com cache persistente, validação de parâmetros e fallback para a voz do navegador.
- **AudioCacheEntry**: key, audio, byteLength, lastUsedAt
- **SpeechConfig**: provider, voice, rate
- `AUD-R01` A reprodução segue a cadeia cache IndexedDB → GET /api/tts → fallback Web Speech API do navegador; hit de cache não faz nenhuma chamada de rede.
- `AUD-R02` A chave de cache é voz::rateLabel::texto-em-minúsculas; o IndexedDB mantém no máximo 3000 clipes com remoção LRU pelo último acesso.
- `AUD-R03` As vozes válidas são as 6 do catálogo Edge (Ava, Andrew, Jenny, Guy en-US e Sonia, Ryan en-GB); qualquer outra é rejeitada na validação.
- `AUD-R04` A velocidade é normalizada para percentual SSML estritamente entre -30% e +30%; vazio/inválido cai no padrão -5% (0,95x); multiplicadores 0,5–1,5 são convertidos.
- `AUD-R05` Offline (navigator.onLine false) sem hit de cache ou falha upstream/rede/autoplay cai silenciosamente no TTS do navegador com voz en-US e rate limitado entre 0,6 e 1,4.
- `AUD-R06` O endpoint /api/tts valida texto de no máximo 240 caracteres, voz na lista permitida e rate; responde MP3 com cache imutável de 1 ano no edge e cache LRU de 1000 entradas no servidor Node de desenvolvimento.
- `AUD-R07` Um novo speak() cancela a reprodução e a fala em andamento; requisições /api/tts já disparadas não são abortadas e concluem em segundo plano apenas para gravar no cache, sem reproduzir; texto vazio ou só espaços não é sintetizado; espaços duplicados são colapsados.
- `AUD-R08` Áudio com byteLength 0 ou resposta não-audio do endpoint é tratado como erro e aciona o fallback do navegador.
- `AUD-R09` Quando provider é 'browser', a fala usa diretamente a Web Speech API sem cache nem chamada de rede.
- `AUD-R10` Requisições simultâneas para a mesma chave são deduplicadas compartilhando a mesma Promise em voo.
- `AUD-R11` A limpeza do cache de áudio esvazia IndexedDB e memória sem afetar o progresso de estudo.
- `AUD-R12` Não há UI experimental de sprites ativa; os 72 sprites pré-gerados permanecem apenas como infraestrutura isolada, cobrem somente o catálogo original de 7.000 palavras, não cobrem as 1.311 entradas comuns adicionadas e ainda não integram a reprodução principal.
- `AUD-R13` No card de estudo, um botão dedicado ao lado do botão de pronúncia fala a palavra em inglês diretamente pela Web Speech API do navegador, ignorando o provider configurado, sem cache e sem chamada de rede; o botão compartilha as condições de visibilidade do botão de pronúncia e só é renderizado quando speechSynthesis está disponível.
- `AUD-R14` O endpoint /api/tts rejeita com 403 requisições de origem externa detectadas por fetch metadata: Sec-Fetch-Site cross-site, ou Origin/Referer cujo host não seja nem termine em vy-lexico.pages.dev, vy-lexico.yotserlab.com ou localhost; requisições sem nenhum desses cabeçalhos passam, mas contam no rate limit.
- `AUD-R15` O endpoint /api/tts limita por IP (CF-Connecting-IP, com fallback X-Forwarded-For) em janela deslizante na memória do isolate: até 120 requisições/min e até 30 sínteses novas/min (cache miss) por IP, com teto global de 240 sínteses/min por isolate; excedente responde 429 com Retry-After sem chamar o upstream; hits de edge cache/R2 consomem apenas a cota total; limites configuráveis por variáveis de ambiente; o Express local aplica as mesmas verificações.

**Stories:**
- `AUD-UC01` [P1] Estudante ouve a pronúncia neural de uma palavra durante o estudo (AUD-R01, AUD-R07, AUD-R10)
  - Given palavra nunca ouvida online, when toca, then o MP3 é buscado em /api/tts, cacheado e reproduzido
  - Given a mesma palavra já cacheada, when toca de novo, then reproduz sem rede
- `AUD-UC02` [P1] Estudante offline continua ouvindo palavras já cacheadas e recebe voz do navegador nas demais (AUD-R01, AUD-R05)
  - Given palavra cacheada e navegador offline, when toca, then reproduz do IndexedDB
  - Given palavra não cacheada e navegador offline, when toca, then fala via Web Speech API
- `AUD-UC03` [P2] Estudante personaliza voz, velocidade e provedor de TTS nas configurações (AUD-R03, AUD-R04, AUD-R09)
  - Given provider browser selecionado, when toca, then nenhuma chamada /api/tts acontece
- `AUD-UC04` [P2] Estudante ouve a palavra com a voz do navegador sem depender do servidor TTS (AUD-R13, AUD-R09)
  - Given provider edge ativo, when toca o botão TTS do navegador, then a palavra é falada via speechSynthesis sem chamada a /api/tts
  - Given navegador sem speechSynthesis, when o card é renderizado, then o botão TTS do navegador não aparece
- `AUD-UC05` [P2] Operador mantém o endpoint /api/tts protegido contra abuso externo e rajadas (AUD-R14, AUD-R15)
  - Given requisição com Sec-Fetch-Site cross-site, when chega a /api/tts, then responde 403 sem validar nem sintetizar
  - Given mesmo IP acima da cota de sínteses novas, when pede texto não cacheado, then responde 429 com Retry-After sem chamar o Edge TTS
  - Given texto já presente no edge cache, when IP estourou a cota de síntese, then ainda recebe 200 do cache
  - Given IP com mais de 120 requisições em 1 minuto, when nova requisição, then responde 429

## persistence (PER) - Persistência offline-first do progresso em SQLite WASM serializado em IndexedDB, com migração, backup e restauração.
- **StudyStoreSnapshot**: version, records, dailyLogs, queuedWordIds, importanceByWordId, preferences, streakDays, lastStudyDate
- **WordMemoryTable**: word_id, stage, interval_days, repetitions, lapses, manual_status, first_studied_date, last_reviewed_date, next_review_date
- **DailyLogTable**: date, new_words_studied, reviews_completed, correct_count
- **QueuedWordsTable**: word_id, position
- **WordImportanceTable**: word_id, importance
- **AppMetaTable**: key, value
- `PER-R01` O progresso vive em SQLite WASM (schema versão 3) cujo binário exportado é persistido em IndexedDB após cada gravação; nada é enviado a servidor.
- `PER-R02` O schema contém as tabelas word_memory, daily_logs, queued_words, word_importance e app_meta, com índices em next_review_date e manual_status.
- `PER-R03` Cada save reescreve o snapshot completo dentro de transação BEGIN/COMMIT com ROLLBACK em erro; escritas são serializadas por fila de promises para evitar concorrência.
- `PER-R04` Na primeira inicialização, dados legados da chave localStorage 'lexico_en_pt_progress_v1' são migrados uma única vez e a chave é removida.
- `PER-R05` Binário persistido corrompido ou ilegível é descartado e o banco é recriado vazio sem interromper a inicialização.
- `PER-R06` Bancos antigos sem a coluna manual_status recebem ALTER TABLE defensivo com default 'auto' na abertura.
- `PER-R07` Exportação JSON serializa o snapshot completo; importação valida estrutura obrigatória (records, dailyLogs, queuedWordIds) e rejeita arquivo incompatível com erro explícito.
- `PER-R08` Na importação/normalização, stage é limitado a 0–5, contagens a valores não negativos, intervalDays a no mínimo 1, manualStatus desconhecido vira 'auto' e importância fora de 1–5 é descartada.
- `PER-R09` Exportação SQLite entrega o binário bruto do banco; importação de arquivo inválido é rejeitada com erro sem substituir o banco atual.
- `PER-R10` Reset apaga todo o progresso e preferências com confirmação na interface e grava snapshot vazio; carregar dados demo substitui integralmente o snapshot atual.
- `PER-R11` Preferências padrão: 5 palavras novas/dia, nível basic, direção en-pt, modo flashcard, autoSpeak e showPronunciation ativos, provider edge, voz Ava, rate 0,95 e fontScale default.
- `PER-R12` A fila de palavras manuais (queued_words) preserva a ordem de inserção pela coluna position.
- `PER-R13` Importâncias personalizadas são persistidas em word_importance como inteiros de 1 a 5 independentes de word_memory; palavras sem linha usam o padrão 3.

**Stories:**
- `PER-UC01` [P1] Estudante fecha e reabre o app encontrando todo o progresso intacto (PER-R01, PER-R02, PER-R03)
  - Given estudo realizado, when o app reabre, then registros, logs, fila, preferências e streak são restaurados do IndexedDB
- `PER-UC02` [P1] Estudante exporta backup JSON e restaura em seguida (PER-R07, PER-R08)
  - Given backup exportado, when importado, then o snapshot normalizado substitui o estado atual
  - Given JSON com estrutura inválida, when importado, then erro é exibido e nada muda
- `PER-UC03` [P2] Estudante migra progresso antigo do localStorage automaticamente (PER-R04)
  - Given chave legada presente e banco vazio, when o app inicializa, then o progresso aparece no SQLite e a chave some
- `PER-UC04` [P2] Estudante zera o progresso após confirmar a ação destrutiva (PER-R10)
  - Given confirmação de reset, when executa, then registros, logs, fila e preferências voltam ao estado inicial

## importance (IMP) - Prioridade pessoal 1–5 atribuída às palavras para influenciar seleção e ordem de revisão sem alterar o ciclo de memória.
- **WordImportance**: wordId, importance
- `IMP-R01` Importância da palavra é inteiro de 1 a 5 com padrão 3 quando não explicitada; ela é preferência do usuário independente do registro de memória.
- `IMP-R02` Importância influencia seleção e ordenação da fila em ordem decrescente (5→1), com empates pela ordem estável da seed, sem alterar cotas, elegibilidade, stages, intervalos ou nextReviewDate.
- `IMP-R03` Definir importância não cria registro de memória nem conta como estudo; alterar para o padrão 3 remove a personalização persistida.
- `IMP-R04` O usuário pode alterar a importância no card de estudo, no dicionário e na agenda de progresso; todas as visões refletem o mesmo valor persistido.
- `IMP-R05` Alterar a importância da palavra atual não substitui nem interrompe o card ativo; a nova prioridade vale para o restante da fila e o card é liberado ao responder, remover ou reorganizar a sessão.
- `IMP-R06` Alterar a importância exibe uma confirmação visual positiva curta no próprio seletor, sem navegar, avançar a sessão ou registrar resposta de estudo.

**Stories:**
- `IMP-UC01` [P2] Estudante define importância de 1 a 5 para controlar a prioridade de relembrar palavras (IMP-R01, IMP-R02, IMP-R03, IMP-R04, IMP-R05, IMP-R06)
  - Given palavra sem importância explícita, when a fila é montada, then ela é tratada como importância 3
  - Given duas palavras elegíveis com importância 5 e 1, when a fila é montada, then a de importância 5 aparece antes da de importância 1
  - Given palavra ainda não estudada, when define importância 4, then nenhum registro de memória é criado e a cota diária não muda
  - Given importância alterada no dicionário, when abre estudo ou progresso, then o mesmo valor aparece nessas visões
  - Given card atual em estudo, when altera sua importância, then a mesma palavra permanece ativa e nenhuma resposta é registrada
  - Given importância alterada em qualquer visão, when o controle confirma, then uma indicação visual positiva curta aparece no próprio seletor

## enrichment (ENR) - Definição curta em inglês e 3 frases de exemplo por palavra, geradas em lotes e exibidas no estudo e no dicionário com pronúncia via TTS.
- **WordEnrichment**: wordId, definition, examples, examplesPt
- `ENR-R01` Cada entrada pode ter enriquecimento com uma definição curta em inglês e exatamente 3 frases de exemplo em inglês, armazenado em arquivos raw por nível no formato id|definição|ex1|ex2|ex3, com traduções PT opcionais nos campos 6-8 (id|definição|ex1|ex2|ex3|pt1|pt2|pt3); linhas sem pelo menos os 5 campos ou com id inexistente no catálogo são ignoradas e a entrada sem enriquecimento exibe normalmente sem a seção.
- `ENR-R02` No card de estudo a seção de enriquecimento aparece logo após a palavra: primeiro a definição em inglês, depois as 3 frases; cada texto tem botão de pronúncia via TTS (/api/tts com fallback do navegador) e não há MP3 pré-gerado.
- `ENR-R03` O dicionário exibe a mesma seção de enriquecimento da entrada (definição antes das frases, com os mesmos botões TTS) sob demanda na listagem.
- `ENR-R04` A definição é uma frase explicativa completa em inglês simples no estilo de learner's dictionary (ex.: 'If you X, you…', 'A/An X is a thing/person that…'), adequada ao nível da entrada e com detalhe de uso suficiente para entender a palavra sem tradução; as frases de exemplo são curtas, cotidianas e fáceis de memorizar.
- `ENR-R05` A definição começa oculta (mascarada) em todas as superfícies que a exibem e é revelada apenas por toque/clique explícito; as frases de exemplo permanecem visíveis. O estado de revelação não persiste entre navegações. Em modo pt-en não revelado a seção inteira segue oculta conforme ENR-R02.
- `ENR-R06` Cada frase de exemplo tem tradução em português armazenada como campos 6-8 do raw, exibida oculta sob a frase e revelada por toque/clique explícito (mesmo padrão da definição); cada frase também tem um link que abre o Google Translate com o texto em inglês preenchido. Frase sem tradução armazenada omite apenas o controle de tradução.
- `ENR-R07` Os dados raw de enriquecimento são carregados assíncronamente por nível fora do bundle inicial; ao abrir uma superfície de enriquecimento, o app carrega o nível correspondente e só então exibe definição e exemplos preservando mascaramento, traduções, áudio e sem exibir conteúdo de uma palavra anterior após troca de card.

**Stories:**
- `ENR-UC01` [P2] Estudante lê definição em inglês e ouve frases de exemplo ao estudar (ENR-R01, ENR-R02, ENR-R03, ENR-R04)
  - Given entrada com enriquecimento, when o card de estudo abre, then a definição em inglês aparece logo após a palavra, antes das 3 frases de exemplo
  - Given entrada sem enriquecimento, when o card de estudo abre, then nenhuma seção extra é exibida
  - Given frase de exemplo com botão TTS, when o botão é clicado, then a frase é falada em inglês via /api/tts ou fallback do navegador
- `ENR-UC02` [P2] Estudante toca na definição oculta para ler o significado em inglês (ENR-R05, ENR-R06, ENR-R02, ENR-R03)
  - Given entrada com enriquecimento, when a seção abre no estudo ou no dicionário, then a definição aparece mascarada e as frases visíveis
  - Given definição mascarada, when o estudante toca nela, then o texto completo é revelado
  - Given frase de exemplo com tradução, when o estudante toca no controle de tradução, then a tradução em português aparece sob a frase
  - Given frase de exemplo, when o link de tradução é clicado, then o Google Translate abre em nova aba com a frase em inglês preenchida

## themes (THM) - Central de estudo temático com subpáginas de vocabulário visual, rotinas, situações cotidianas, áudio e assets visuais otimizados.
- **StudyTheme**: id, title, subtitle, emoji, group, assetStatus, sections, examples, dialogues, practicePrompt
- **ThemeSection**: id, title, items
- **ThemeItem**: en, pt, emoji, note, kind
- **ThemeExample**: en, pt
- **ThemeDialogue**: id, title, lines
- **ThemeDialogueLine**: speaker, en, pt
- **ThemeVisualAssets**: mainImage, spriteImage, itemImages
- `THM-R01` O grupo Vocabulário visual da central /temas lista pelo menos 10 temas, incluindo corpo humano externo, corpo humano interno, cores, casa, animais, transportes, profissões, frutas, verduras e legumes, comidas e bebidas.
- `THM-R02` Cada tema possui subpágina com URL direta /temas/<id>; uma rota de tema inexistente mostra estado de não encontrado com caminho de volta ao hub.
- `THM-R03` Cada subpágina organiza o vocabulário em seções e contém pelo menos 12 itens EN-PT no total.
- `THM-R04` Cada item tem visual próprio, termo em inglês com botão de áudio e tradução PT-BR inicialmente oculta até toque/clique explícito.
- `THM-R05` Todo botão de áudio de item, exemplo ou fala de diálogo usa speechService e mostra spinner com aria-busy até a reprodução começar.
- `THM-R06` Cada subpágina contém pelo menos 3 frases de exemplo EN-PT e um prompt de prática com IA copiável.
- `THM-R07` Os prompts usados para gerar sprite/ilustrações ficam documentados fora da interface do app em tools/themes/PROMPTS_SPRITES_TEMAS.md, sem bloco de prompts de imagem nas subpáginas.
- `THM-R08` O item Temas aparece na navegação desktop e no menu hambúrguer mobile, e a navegação interna atualiza a URL sem recarregar o app.
- `THM-R09` Temas com assetStatus generated têm assets visuais em /img/themes/<id>/ com ilustração principal, sprite sheet completo e um recorte individual por item; o nome usa slug lowercase com palavras separadas por hífen e pontuação removida.
- `THM-R10` Temas com assetStatus emoji-first usam emoji como visual principal sem requisitar recortes; se um recorte de tema generated falhar, o emoji aparece com role img e aria-label do termo sem quebrar áudio nem revelação.
- `THM-R11` O item Temas da navegação desktop abre um dropdown com links para o hub e cada tema; no mobile, o item expande a lista de temas dentro do menu hambúrguer.
- `THM-R12` {'summary': 'O catálogo inclui 29 temas específicos de rotina/situação distribuídos nos cinco grupos não visuais.', 'parts': {'THM-R12a': 'Rotinas e ações inclui rotina-diaria, higiene-pessoal, tarefas-domesticas, trabalho, escola-estudo, lazer-brincadeiras, academia-esportes e trabalho-moderno.', 'THM-R12b': 'Mobilidade e passeios inclui transporte-transito, passeios-parque, viagem-hospedagem, informacoes-direcoes e aeroporto-aviao.', 'THM-R12c': 'Consumo e serviços inclui restaurante-refeicoes, compras-servicos, dinheiro-banco-documentos e cidade-servicos.', 'THM-R12d': 'Saúde e emergências inclui emergencias, hospital-saude e farmacia-remedios.', 'THM-R12e': 'Relações e vida prática inclui familia-visitas, igreja-fe, solidariedade-voluntariado, tecnologia-comunicacao, clima-tempo, falsos-cognatos, numeros-datas-horas, sentimentos-emocoes e small-talk-telefonema.'}}
- `THM-R13` Todo item possui kind object, action ou expression; itens legados sem kind usam object como default, enquanto temas de rotina/situação usam principalmente verbos, frases de ação e expressões práticas EN-PT.
- `THM-R14` Cada tema de rotina/situação contém pelo menos um mini-diálogo situacional EN-PT de 4 a 8 falas com pelo menos dois interlocutores, áudio nas falas inglesas e tradução PT-BR revelável.
- `THM-R15` O campo group usa visual, rotinas, mobilidade, consumo, saude ou relacoes; hub e menus exibem esses grupos como Vocabulário visual, Rotinas e ações, Mobilidade e passeios, Consumo e serviços, Saúde e emergências e Relações e vida prática.

**Stories:**
- `THM-UC01` [P1] Estudante abre o hub de temas e entra em uma subpágina por card ou URL direta (THM-R01, THM-R02, THM-R08, THM-R11)
  - Given o app em /temas, when a central renderiza, then aparecem cards para corpo humano, cores, casa, animais, transportes, profissões, frutas, verduras, comidas e bebidas
  - Given a URL direta /temas/cores, when o app carrega, then a subpágina de cores é exibida sem passar pelo hub
  - Given a URL /temas/inexistente, when o app carrega, then aparece estado de tema não encontrado com ação para voltar ao hub
  - Given o menu Temas, when o estudante interage no desktop ou mobile, then pode abrir o hub ou navegar diretamente para um tema específico
- `THM-UC02` [P1] Estudante estuda vocabulário visual com tradução sob demanda e áudio (THM-R03, THM-R04, THM-R05, THM-R09, THM-R10)
  - Given a subpágina de frutas, when renderiza, then os itens aparecem agrupados com traduções ocultas
  - Given uma tradução oculta, when o estudante toca nela, then somente aquela tradução é revelada
  - Given um clique no botão de áudio, when o áudio ainda está sendo buscado, then o botão mostra spinner até a reprodução começar
  - Given uma subpágina com assets gerados, when um item renderiza, then o card usa o recorte individual correspondente ao termo
  - Given um recorte individual ausente ou inválido, when a imagem falha, then o card mantém o emoji como fallback acessível
- `THM-UC04` [P1] Estudante navega pelo catálogo expandido agrupado e abre um tema específico de rotina ou situação (THM-R12, THM-R15, THM-R02, THM-R08, THM-R11)
  - Given o app em /temas, when a central renderiza, then os temas aparecem agrupados em Vocabulário visual, Rotinas e ações, Mobilidade e passeios, Consumo e serviços, Saúde e emergências, e Relações e vida prática
  - Given o catálogo expandido, when o estudante procura rotinas, then encontra temas como rotina-diaria, higiene-pessoal, tarefas-domesticas, trabalho, escola-estudo, lazer-brincadeiras e academia-esportes
  - Given o menu Temas, when o catálogo expandido renderiza, then os links permanecem organizados por grupo sem depender de recarregar o app
  - Given a URL direta /temas/rotina-diaria, when o app carrega, then a subpágina correspondente é exibida
- `THM-UC05` [P1] Estudante estuda verbos, frases de ação e expressões práticas do cotidiano com tradução sob demanda e áudio (THM-R13, THM-R03, THM-R04, THM-R05)
  - Given a subpágina rotina-diaria, when renderiza, then há itens como take a shower, brush my teeth, have coffee, watch TV e go to sleep organizados em seções
  - Given uma subpágina de rotina/situação, when um item é uma ação ou expressão, then seu kind editorial diferencia esse conteúdo de objetos visuais
  - Given uma tradução oculta de frase de ação, when o estudante toca nela, then somente aquela tradução é revelada
  - Given um item de ação, when o estudante toca no áudio, then speechService reproduz o texto inglês com spinner até iniciar
- `THM-UC06` [P1] Estudante pratica mini-diálogos situacionais em inglês com tradução PT-BR revelável (THM-R14, THM-R05)
  - Given uma subpágina de restaurante, when a área de diálogos renderiza, then há pelo menos um mini-diálogo situacional de 4 a 8 falas
  - Given uma fala inglesa de diálogo, when o estudante toca no áudio, then speechService reproduz a fala com spinner até iniciar
  - Given uma tradução PT-BR de fala, when o estudante toca nela, then a tradução é revelada sem afetar as demais falas
- `THM-UC03` [P2] Estudante copia prompt de prática para usar em IA externa, enquanto prompts de arte ficam documentados fora da interface (THM-R06, THM-R07)
  - Given uma subpágina temática, when a página renderiza, then não há bloco de prompts de imagem, mas há prompt de prática copiável
  - Given uma subpágina temática, when a área de frases renderiza, then há pelo menos 3 exemplos EN-PT com áudio em inglês

## themes-catalog (TCG) - Expansão editorial do catálogo /temas com temas novos de vocabulário prático, falsos cognatos e situações cotidianas.
- **StudyTheme**: id, title, subtitle, emoji, group, assetStatus, sections, examples, dialogues, practicePrompt
- **ThemeItem**: en, pt, emoji, note, kind
- `TCG-R01` O catálogo inclui 8 temas novos: roupas-calcados no grupo visual (emoji-first, 12º tema visual), aeroporto-aviao em mobilidade, cidade-servicos em consumo, trabalho-moderno em rotinas, e falsos-cognatos, numeros-datas-horas, sentimentos-emocoes e small-talk-telefonema em relacoes; cada um com seções, pelo menos 12 itens, 3 exemplos, prompt de prática e mini-diálogo.
- `TCG-R02` No tema falsos-cognatos, cada item registra em note o par enganoso: o falso amigo em inglês, o significado real em PT-BR e o termo PT que ele simula; o card ensina a diferença em vez de só traduzir.

**Stories:**
- `TCG-UC01` [P1] Estudante encontra os 8 temas novos do catálogo expandido agrupados nos grupos existentes (TCG-R01, TCG-R02)
  - Given o app em /temas, when a central renderiza, then Vocabulário visual inclui roupas-calcados e os grupos editoriais incluem aeroporto-aviao, cidade-servicos, trabalho-moderno, falsos-cognatos, numeros-datas-horas, sentimentos-emocoes e small-talk-telefonema
  - Given a URL direta /temas/falsos-cognatos, when o app carrega, then cada item exibe note com o par enganoso (o que parece e o que significa)
  - Given qualquer um dos 8 temas novos, when a subpágina renderiza, then há seções com pelo menos 12 itens, 3 exemplos, prompt de prática e mini-diálogo

## tags (TAG) - Domínios temáticos (TI, jurídico, negócios, saúde, acadêmico) atribuídos a entradas do léxico para filtrar dicionário e focar o estudo em contexto profissional.
- **DomainTag**: id, label
- **DomainTagAssignment**: wordId, tags
- **StudyPreferences**: domainFocus
- `TAG-R01` O conjunto editorial de domínios é tech (Tecnologia/TI), legal (Jurídico), business (Negócios e finanças), medical (Saúde), academic (Acadêmico) e daily (Conversa do dia a dia — phrasal verbs, expressões e vocabulário de interação cotidiana); novos domínios entram por dados sem alterar código.
- `TAG-R02` As atribuições vivem em arquivo de dados gerado no formato wordId|tag[,tag...] cobrindo apenas wordIds existentes no catálogo; uma palavra pode ter várias tags e entradas sem linha no arquivo não têm domínio.
- `TAG-R03` O catálogo junta as tags por wordId na entrada (entry.tags) e expõe listagem por domínio, reutilizando o mesmo padrão de join do enriquecimento.
- `TAG-R04` O dicionário oferece filtro por domínio que exibe somente entradas com a tag escolhida, combinável com a busca textual e o filtro de nível existentes.
- `TAG-R05` A preferência domainFocus (lista de domínios; vazia equivale a todos) restringe as palavras novas da sessão de estudo às entradas com qualquer uma das tags selecionadas; revisões já agendadas permanecem globais e não são suprimidas pelo filtro.
- `TAG-R06` O seletor de foco por domínio nos Ajustes permite marcar vários domínios com rótulos PT-BR e persiste com as demais preferências (default = todos).

**Stories:**
- `TAG-UC01` [P1] Estudante filtra o dicionário por domínio profissional e vê só palavras daquela área (TAG-R01, TAG-R04)
  - Given o dicionário aberto, when o estudante escolhe o domínio tech, then a lista mostra apenas entradas com a tag tech em qualquer nível
  - Given o filtro de domínio ativo, when o estudante também digita na busca, then a busca aplica sobre o subconjunto do domínio
- `TAG-UC02` [P1] Estudante marca um ou mais domínios de foco nos Ajustes e as palavras novas da sessão vêm só desses contextos (TAG-R05, TAG-R06)
  - Given domainFocus [tech] salvo, when a sessão monta palavras novas, then todas têm a tag tech
  - Given domainFocus [tech, legal] salvo, when a sessão monta palavras novas, then cada nova palavra tem tech ou legal
  - Given domainFocus [tech] e revisões agendadas de outros domínios, when a sessão abre, then as revisões vencidas aparecem normalmente
  - Given domainFocus vazio, when a sessão monta palavras novas, then o domínio não restringe a seleção

## seo (SEO) - Descoberta pública do app com páginas estáticas indexáveis, metadados por rota, imagens sociais e cobertura escalável do dicionário.
- **PublicRoute**: path, title, description, canonicalUrl, ogImage, robotsPolicy, inSitemap
- **DictionaryIndexPage**: letter, entries, levelCounts
- **SitemapEntry**: loc, lastmod
- `SEO-R01` As rotas públicas /, /temas, /temas/<id> registrado, /verbos-passado, /dicionario, /dicionario/<nivel> e /dicionario/indice/<letra> com entradas são pré-renderizadas em build; o HTML inicial contém o conteúdo principal legível sem JavaScript.
- `SEO-R02` A rota / é uma landing page pública com proposta do app e links para /estudar, /dicionario, /temas e /verbos-passado; /estudar, /progresso e /ajustes são áreas internas noindex fora do sitemap.
- `SEO-R03` O dicionário ganha 3 páginas de nível (basico, intermediario, avancado) e páginas de índice por letra geradas do mesmo dictionaryCatalog; páginas individuais por palavra ficam fora do escopo desta feature.
- `SEO-R04` Cada página /dicionario/indice/<letra> lista entradas EN-PT da letra agrupadas por nível com links para /dicionario?busca=<termo>; a letra é a primeira letra a-z normalizada sem acento, entradas fora de a-z usam 0-9, e letras sem entradas não geram página nem entram no sitemap.
- `SEO-R05` Toda rota pública tem title único de até 60 caracteres, meta description única de até 160 caracteres e canonical absoluto sem query params e sem barra final duplicada, exceto a home /.
- `SEO-R06` Toda rota pública emite og:title, og:description, og:type, og:url, og:image, og:image:width=1200, og:image:height=630, og:locale=pt_BR, og:site_name, twitter:card=summary_large_image, twitter:title, twitter:description e twitter:image com URLs absolutas; existe uma imagem social padrão 1200x630 usada por todas as rotas.
- `SEO-R07` /robots.txt permite rastreamento das rotas públicas, bloqueia apenas /api/ e referencia a URL absoluta de /sitemap.xml; /estudar, /progresso e /ajustes permanecem rastreáveis para que o noindex seja lido.
- `SEO-R08` /sitemap.xml é gerado no build e lista apenas rotas públicas indexáveis existentes, com loc absoluto e lastmod da data do build.
- `SEO-R09` URLs inexistentes ou temas desconhecidos não entram no sitemap; o estado de não encontrado usa noindex e oferece caminho de volta, mesmo quando a infraestrutura estática responde 200.
- `SEO-R10` O conteúdo pré-renderizado funciona como fallback sem JavaScript, com textos editoriais completos e links navegáveis mesmo quando a versão interativa oculta traduções até toque; ao carregar, o React substitui o fallback preservando a mesma rota pública.
- `SEO-R11` canonical, og:url e sitemap usam SITE_URL absoluto configurável; quando SITE_URL não é informado, o build usa https://vy-lexico.pages.dev como fallback documentado e nunca emite canonical relativo.
- `SEO-R12` As rotas públicas usam code splitting por rota e o bundle inicial não embute os dados raw de enriquecimento; o carregamento assíncrono desses dados preserva o comportamento editorial existente.
- `SEO-R13` Os HTMLs pré-renderizados são excluídos do precache obrigatório do service worker; offline-first continua pelo shell/app já precacheado, enquanto o HTML estático é prioridade da primeira resposta HTTP.

**Stories:**
- `SEO-UC01` [P1] Visitante descobre uma página pública por busca ou link social e entende o conteúdo sem executar JavaScript (SEO-R01, SEO-R02, SEO-R05, SEO-R06, SEO-R10)
  - Given a URL /temas/cores, when o HTML inicial chega, then title, description, canonical e conteúdo principal da subpágina já estão no markup sem executar JavaScript
  - Given a home /, when o HTML inicial renderiza, then aparecem a proposta do app e links para estudar, dicionário, temas e verbos no passado
  - Given uma página pública compartilhada, when o crawler de rede social lê o HTML, then og:image absoluto 1200x630 e twitter:card estão presentes
  - Given JavaScript desabilitado, when o visitante abre /verbos-passado, then o guia permanece legível e os links internos funcionam
- `SEO-UC02` [P1] Crawler indexa páginas públicas e cobertura lexical por índices em vez de páginas thin por palavra (SEO-R03, SEO-R04, SEO-R07, SEO-R08, SEO-R09)
  - Given /robots.txt, when o crawler lê, then encontra bloqueio de áreas internas e a linha Sitemap absoluta
  - Given /sitemap.xml, when parseado, then contém /, /dicionario, 3 páginas de nível, letras de índice com entradas, /temas, cada /temas/<id> e /verbos-passado
  - Given /dicionario/indice/a, when o HTML inicial renderiza, then entradas EN-PT da letra A aparecem agrupadas por nível com links de busca
  - Given /temas/inexistente, when acessado, then a página não consta no sitemap e o estado exibido usa noindex
  - Given /estudar, /progresso ou /ajustes, when o HTML inicial é lido, then há meta robots noindex e a URL não consta no sitemap
- `SEO-UC03` [P1] Página pública mantém carregamento inicial enxuto mesmo com catálogo e enriquecimento grandes (SEO-R12, SEO-R13)
  - Given build de produção, when os chunks são inspecionados, then os dados raw de enriquecimento não estão no chunk inicial das rotas públicas
  - Given uma rota pública fria, when o HTML chega, then o conteúdo principal é visível antes do carregamento do JavaScript da rota
  - Given o service worker gerado, when o precache é inspecionado, then HTMLs pré-renderizados de rotas públicas não aparecem como entradas obrigatórias individuais

## auth (AUT) - Login Google opcional que libera a voz neural no /api/tts; sem sessão o app inteiro continua funcionando e a pronúncia cai no TTS do navegador.
- **GoogleIdentity**: sub, email, name
- **SessionPayload**: sub, email, name, iat, exp
- **ClientAuthState**: authenticated, email, name
- States SessionPayload: emitida -> ativa -> expirada | logout
- `AUT-R01` O login usa Google Identity Services com qualquer conta Google válida; não existe cadastro próprio, senha, e-mail de verificação nem multi-fator.
- `AUT-R02` POST /api/auth/google recebe {credential} com o ID token do Google e valida assinatura, aud igual a GOOGLE_CLIENT_ID, iss accounts.google.com e exp via endpoint tokeninfo; token inválido responde 401 sem emitir sessão.
- `AUT-R03` A sessão é o cookie vy_session HttpOnly, SameSite=Lax, Secure, assinado com HMAC-SHA256 (SESSION_SECRET), payload {sub, email, name, iat, exp} com validade de 30 dias, verificado localmente no isolate sem storage.
- `AUT-R04` GET /api/auth/me informa se a sessão é válida com email e nome; POST /api/auth/logout expira o cookie imediatamente — não há revogação antes da validade.
- `AUT-R05` /api/tts exige sessão válida: ausente, adulterado ou expirado responde 401 AUTH_REQUIRED antes da validação de parâmetros e de qualquer cache ou síntese; a checagem ocorre após o rate limit total, então floods não autenticados consomem a cota de requisições.
- `AUT-R06` Sem sessão o app continua funcional para todo o estudo; a pronúncia cai na Web Speech API do navegador pelo mesmo caminho do fallback de erro, e os controles de áudio exibem aviso discreto de que o login libera a voz neural.
- `AUT-R07` Ajustes mostram o estado da sessão (e-mail quando logado), botão Entrar com Google e Sair; após o login o TTS neural volta a funcionar sem recarregar a página.
- `AUT-R08` O Express local implementa os mesmos endpoints e validações; AUTH_DISABLED=1 desativa a exigência de sessão apenas em desenvolvimento.
- `AUT-R09` Sem GOOGLE_CLIENT_ID ou SESSION_SECRET configurados, /api/tts responde 401 AUTH_REQUIRED (falha fechada, nunca libera síntese) e /api/auth/* responde 503.

**Stories:**
- `AUT-UC01` [P1] Estudante entra com Google para liberar a voz neural (AUT-R01, AUT-R02, AUT-R03, AUT-R05, AUT-R07)
  - Given app aberto sem sessão, when clica Entrar com Google e conclui, then a sessão é emitida por 30 dias e o próximo áudio usa /api/tts
  - Given ID token adulterado ou expirado, when POST /api/auth/google, then responde 401 e nenhum cookie é emitido
- `AUT-UC02` [P1] Estudante deslogado continua estudando com a voz do navegador (AUT-R05, AUT-R06)
  - Given sem cookie de sessão, when toca a pronúncia, then /api/tts responde 401 e o app fala via Web Speech API sem quebrar o fluxo
  - Given sem sessão, when olha os controles de áudio, then vê aviso de que o login libera a voz neural
- `AUT-UC03` [P2] Estudante sai da conta e volta ao modo anônimo (AUT-R04, AUT-R06, AUT-R07)
  - Given logado, when clica Sair, then o cookie expira, /api/auth/me passa a responder deslogado e o áudio volta ao fallback do navegador

## sync (SYN) - Sincronização opcional do snapshot de progresso com a pasta oculta appDataFolder do Google Drive do usuário, last-write-wins, sem backend próprio.
- **DriveSyncConfig**: enabled, fileId, lastSyncAt, lastLocalWriteAt, primary
- **RemoteSnapshot**: exportedAt, snapshot
- States DriveSyncConfig: desativado -> ativado (com arquivo criado) -> desativado | erro
- `SYN-R01` A sincronização usa a pasta oculta appDataFolder do Google Drive via escopo incremental drive.appdata e exige sessão Google ativa; a ativação é opt-in e por dispositivo.
- `SYN-R02` Após cada gravação local, o snapshot exportado em JSON é enviado ao arquivo único do app no Drive com debounce; falhas de rede não bloqueiam nem perdem o uso local.
- `SYN-R03` Na inicialização com sync ativo, um snapshot remoto com exportedAt mais recente que a gravação local substitui o estado local (last-write-wins); remoto mais antigo ou igual nunca sobrescreve o local, exceto no dispositivo principal em conflito (SYN-R07).
- `SYN-R04` O token de acesso ao Drive é obtido pelo token client do Google Identity Services com renovação silenciosa; o escopo drive.appdata é pedido só na ativação da sync, não no login base.
- `SYN-R05` Os Ajustes exibem o estado da sincronização (ativa, última sincronização, erro recente), permitem ativar ou desativar por dispositivo sem apagar o arquivo remoto e marcar o dispositivo como principal.
- `SYN-R06` Sem usuário autenticado, a seção de sincronização mostra orientação de login e permanece inativa.
- `SYN-R07` O dispositivo marcado como principal, ao detectar remoto mais novo e gravações locais após a última sincronização (conflito), mantém o estado local e o próximo push o impõe ao remoto em vez de importar; sem gravações locais novas ou sem histórico de sync, o pull normal do SYN-R03 acontece.

**Stories:**
- `SYN-UC01` [P1] Estudante logado ativa a sincronização nos Ajustes e o primeiro upload cria o arquivo no appDataFolder (SYN-R01, SYN-R02, SYN-R04, SYN-R05)
  - Given usuário autenticado, when ativa a sincronização, then o app pede consentimento drive.appdata e cria o arquivo remoto com o snapshot atual
  - Given sync ativa, when o estudante responde um card, then um upload debounced envia o novo snapshot
- `SYN-UC02` [P1] Estudante abre o app num segundo dispositivo e recebe o progresso mais recente (SYN-R01, SYN-R03, SYN-R04)
  - Given remote exportedAt maior que a gravação local, when o app inicia, then o snapshot remoto é importado
  - Given remote mais antigo que o local, when o app inicia, then o local prevalece e o próximo save atualiza o remoto
- `SYN-UC04` [P1] Estudante marca o celular como dispositivo principal e o progresso dele prevalece em conflito com outro dispositivo (SYN-R03, SYN-R05, SYN-R07)
  - Given dispositivo principal com gravações locais após a última sync e remoto mais novo, when o app inicia, then o local é mantido e o próximo push sobrescreve o remoto
  - Given dispositivo principal sem gravações locais novas e remoto mais novo, when o app inicia, then o snapshot remoto é importado normalmente
  - Given dispositivo não marcado como principal, when remoto é mais novo, then o snapshot remoto é importado normalmente
- `SYN-UC03` [P2] Falha de rede durante a sincronização não afeta o estudo (SYN-R02, SYN-R05)
  - Given sync ativa sem rede, when o estudante estuda, then tudo grava local e a seção mostra o erro na próxima leitura de estado

## Non-functional
- `NF01` O app funciona offline-first como PWA; progresso e áudios já ouvidos ficam disponíveis sem rede.
- `NF02` A síntese Edge TTS é cacheada em camadas (IndexedDB, edge cache, R2 opcional) com resposta imutável de 1 ano no edge.
- `NF03` Dependências JavaScript são fixadas em lockfile (pnpm-lock.yaml).
- `NF04` Todo o progresso do usuário permanece no dispositivo (SQLite WASM + IndexedDB); nenhum dado de estudo é enviado a servidor próprio.
- `NF05` Rotas públicas entregam o conteúdo principal no HTML inicial sem depender de JavaScript e mantêm o JavaScript inicial separado por rota.

## Assumptions (assumed, not confirmed)
- `A01` Um único usuário por dispositivo/navegador; não há identidade nem isolamento multiusuário.
- `A02` O idioma da interface é pt-BR e o conteúdo estudado é en-US/en-GB.
- `A03` O texto das palavras enviado ao Microsoft Edge TTS não é considerado dado pessoal sensível.
- `A04` As transcrições PT-BR figuradas atuais são heurísticas aproximadas e sabidamente imperfeitas; a melhoria é trabalho futuro já registrado.
- `A05` A estratégia de repetição implementada (1d→2d→4d→30d→60d) é o comportamento desejado, conforme documentado no código.
- `A06` A expansão usa o vocabulário de referência do vy-englishimmersion como fila editorial aprovada pelo usuário, incluindo expressões multiword e variantes de grafia.
- `A07` Traduções importadas são normalizadas por regras e exceções manuais, mas ainda podem exigir revisão editorial fina posterior.
- `A08` A origem pública canônica é https://vy-lexico.pages.dev até que um domínio customizado seja configurado; SITE_URL pode sobrescrever essa origem em builds futuros.

## Constraints
- **team**: 1 desenvolvedor, sem equipe de operações
- **budget_monthly**: R$ 0 (hospedagem estática Cloudflare Pages)
- **infra_allowed**: ['cloudflare-pages', 'cloudflare-pages-functions', 'cloudflare-r2-optional', 'node-express-dev']
- **infra_forbidden**: ['kubernetes', 'service-mesh', 'dedicated-database-server']

## Technical plan
- **frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 (PWA via vite-plugin-pwa/Workbox)
- **backend**: Cloudflare Pages Function /api/tts (produção) + Express local em server.ts (dev/serve)
- **data**: SQLite WASM (sql.js) em memória persistido como blob no IndexedDB; cache de áudio em IndexedDB
- **tooling**: pnpm 12, vitest, eslint, Go 1.x em tools/edge-tts, tsx para scripts
- `D01` SQLite WASM + IndexedDB em vez de backend próprio: app single-user offline-first sem custo de servidor (NF01, NF04)
- `D02` Edge TTS read-aloud por engenharia reversa em vez de API paga de TTS: custo zero com voz neural de alta qualidade
- `D03` Cache de áudio em 3 camadas (IndexedDB cliente, edge cache imutável, R2 opcional) para reprodução instantânea e offline
- `D04` Reescrita de snapshot completo por transação em vez de updates incrementais: volume pequeno do catálogo léxico torna o custo irrelevante e elimina divergência de estado
- `D05` Sprites MP3 pré-gerados por utilitário Go em batch recobrável, ainda não integrados ao fluxo de estudo (experimental)
- `D06` Léxico embutido como constantes TypeScript em vez de banco/API: conteúdo estático somente leitura
- `D07` Expandir o catálogo para 8.312 entradas em vez de substituir palavras: prioridade pedagógica é cobrir lacunas comuns sem perder vocabulário já curado
- `D08` Armazenar importância fora de word_memory: permite priorizar palavras ainda não estudadas sem criar registro SRS nem afetar elegibilidade/cotas (IMP-R03)
- `D09` Conteúdo temático embutido como constantes TypeScript em vez de CMS/backend: vocabulário editorial estático precisa funcionar offline sem custo operacional
- `D10` Assets visuais gerados externamente no Google Flow e fatiados por script reproduzível em vez de geração dentro do app: preserva custo zero, offline-first e controle editorial dos recortes
- `D11` Organizar a expansão cotidiana em temas específicos agrupados em vez de poucas páginas amplas: preserva URLs diretas e facilita lotes editoriais paralelos
- `D12` Publicar temas de rotina/situação em modo emoji-first antes de novos sprites: conteúdo pedagógico não fica bloqueado pela geração externa de arte
- `D13` Pré-render estático pós-build com fallback HTML em vez de SSR/hidratação: Pages é estática, o conteúdo editorial é conhecido em build e React pode substituir o fallback sem risco de mismatch
- `D14` Cobertura lexical por páginas de nível e índice por letra em vez de páginas por palavra: evita 8.312 páginas thin e mantém build/deploy baratos
- `D15` Carregar enriquecimento assíncronamente por nível e dividir views por rota: remove cerca de 2 MB de dados editoriais do caminho inicial sem mudar o comportamento de estudo
- `D16` Proteção anti-abuso do /api/tts em código (fetch metadata + rate limit por IP em memória do isolate) em vez de bindings pagos ou só WAF de zona: custo zero, portável ao Express local; regra de rate limit no WAF da Cloudflare segue recomendada como camada adicional
- `D17` Login Google via Google Identity Services + verificação do ID token no endpoint tokeninfo em vez de fluxo redirect/JWKS próprio: menos código e nenhuma biblioteca nova, e a verificação externa só acontece uma vez por login
- `D18` Sessão como cookie HMAC-SHA256 de 30 dias verificada localmente em vez de sessão em KV/R2: zero storage e zero custo, aceitando a ausência de revogação antecipada

## Data model
- **WordMemoryRecord**: wordId: string pk (palavra inglesa minúscula), stage: int 0-5, intervalDays: int >=1, repetitions: int >=0, lapses: int >=0, manualStatus: enum auto|learned|review_later, firstStudiedDate: date iso, lastReviewedDate: date iso, nextReviewDate: date iso
- **DailyActivityLog**: date: date iso pk, newWordsStudied: int >=0, reviewsCompleted: int >=0, correctCount: int >=0
- **StudySessionItem**: entry: DictionaryEntry, record: WordMemoryRecord|null, queueType: enum weekly_review|monthly_review|random_recall|new_today|queued
- **StudyPreferences**: dailyNewGoal: int preset 3|5|7|10|15, activeLevelFilter: enum basic|intermediate|advanced|all, studyDirection: enum en-pt|pt-en, exerciseMode: enum flashcard|typing, autoSpeak: bool, showPronunciation: bool, ttsProvider: enum edge|browser, ttsVoice: enum 6 vozes Edge, ttsRate: number 0.5-1.5, fontScale: enum default|large|xlarge, domainFocus: enum all|tech|legal|business|medical|academic
- **DictionaryEntry**: id: string lowercase unique, en: string grafia canônica de exibição, pt: string tradução curta, pos: lista ordenada de classes n|v|adj|adv|prep|conj|pron|int|det|num (primeira = primária), level: enum basic|intermediate|advanced, tags: lista opcional de domínios TAG-R01
- **WordEnrichment**: wordId: string fk DictionaryEntry.id, definition: string inglês simples, examples: lista de 3 frases em inglês
- **WordMemoryTable**: projeção SQL de WordMemoryRecord: colunas snake_case, word_id pk
- **WordImportance**: wordId: string pk, importance: int 1-5, ausente significa padrão 3
- **DomainTag**: id: enum tech|legal|business|medical|academic pk, label: string PT-BR
- **DomainTagAssignment**: wordId: string fk DictionaryEntry.id, tags: lista de DomainTag.id, multi-tag permitida
- **WordImportanceTable**: word_id: text pk, importance: integer 1-5
- **DailyLogTable**: projeção SQL de DailyActivityLog: date pk
- **QueuedWordsTable**: word_id: text pk, position: int ordem de inserção
- **AppMetaTable**: key: text pk, value: text (preferences json, streak_days, last_study_date, schema_version)
- **SpeechConfig**: provider: enum edge|browser, voice: enum 6 vozes Edge, rate: number
- **AudioCacheEntry**: key: string voice::rate::texto, audio: ArrayBuffer mp3, byteLength: int, lastUsedAt: timestamp LRU
- **StudyTheme**: id: slug unique, title: string pt-BR, subtitle: string, emoji: string, group: enum visual|rotinas|mobilidade|consumo|saude|relacoes, assetStatus: enum generated|emoji-first, sections: ThemeSection[], examples: ThemeExample[], dialogues: ThemeDialogue[], practicePrompt: string
- **ThemeSection**: id: slug unique dentro do tema, title: string pt-BR, items: ThemeItem[]
- **ThemeItem**: en: string, pt: string, emoji: string, note: string opcional, kind: enum object|action|expression, default object para legado
- **ThemeExample**: en: string, pt: string
- **ThemeDialogue**: id: slug unique dentro do tema, title: string pt-BR, lines: ThemeDialogueLine[] 4-8
- **DriveSyncConfig**: enabled: bool por dispositivo, fileId: string id do arquivo no appDataFolder, lastSyncAt: string iso do último upload/download aplicado
- **RemoteSnapshot**: exportedAt: string iso de quando o snapshot foi exportado, snapshot: StudyStoreSnapshot exportado em json
- **GoogleIdentity**: sub: string id Google único, email: string, name: string
- **SessionPayload**: sub: string id Google, email: string, name: string, iat: timestamp emissão, exp: timestamp até 30 dias
- **ClientAuthState**: authenticated: bool, email: string|null, name: string|null
- **ThemeDialogueLine**: speaker: string curto, en: string, pt: string
- **ThemeVisualAssets**: mainImage: /img/themes/<id>/main.jpg, spriteImage: /img/themes/<id>/sprite.jpg, itemImages: /img/themes/<id>/items/<slug>.webp
- **StudyStoreSnapshot**: version: int 3, records: map wordId->WordMemoryRecord, dailyLogs: map date->DailyActivityLog, queuedWordIds: lista ordenada, importanceByWordId: map wordId->importance 1-5, preferences: StudyPreferences, streakDays: int >=0, lastStudyDate: date iso|null
- **PublicRoute**: path: string rota pública, title: string único <=60, description: string única <=160, canonicalUrl: absolute url, ogImage: absolute url 1200x630, robotsPolicy: enum index|noindex, inSitemap: bool
- **DictionaryIndexPage**: letter: a-z|0-9, entries: DictionaryEntry[] agrupadas por nível, levelCounts: map level->int
- **SitemapEntry**: loc: absolute url, lastmod: date iso do build

## Contracts
- Contract `get-tts-audio` [http] speech -> study (AUD-R03, AUD-R04, AUD-R06, AUD-R08)
- Contract `study-session-screen`: useStudyEngine -> StudyWorkspace (screen) -> STD-R07, STD-R08, STD-R12, STD-R13, IMP-R02, IMP-R04
- Contract `dictionary-screen`: dictionaryCatalog -> DictionaryView (screen) -> LEX-R04, LEX-R05, LEX-R06, IMP-R04
- Contract `themes-screen`: studyThemes -> ThemesView (screen) -> THM-R01, THM-R02, THM-R03, THM-R04, THM-R05, THM-R06, THM-R07, THM-R08, THM-R09, THM-R10, THM-R11, THM-R12, THM-R13, THM-R14, THM-R15
- Contract `seo-prerender` [job] seo -> search-and-social-crawlers (SEO-R01, SEO-R04, SEO-R05, SEO-R06, SEO-R08, SEO-R10, SEO-R11)
  - idempotency: rebuild regenera os mesmos arquivos a partir do mesmo conteúdo e SITE_URL
  - on_failure: falha de geração interrompe o build com erro explícito
- Contract `dictionary-index-screen`: dictionaryCatalog -> DictionaryIndexView (screen) -> SEO-R03, SEO-R04, LEX-R14

## Tasks (dependency order; MVP = P1)
- [x] `T01` Baseline: persistência SQLite WASM + IndexedDB com migração e backup (PER-UC01, P1) **MVP**
- [x] `T02` Baseline: exportação/importação JSON e SQLite, reset e dados demo (PER-UC02, P1) **MVP**
- [x] `T03` Baseline: estratégia de repetição espaçada semanal/mensal (STD-UC02, P1) **MVP**
- [x] `T04` Baseline: montagem da fila de sessão diária e métricas do motor (STD-UC01, P1) **MVP** after T01, T03
- [x] `T05` Baseline: marcações manuais (conhecida/revisar depois), extras e reembaralhar (STD-UC04, P2) after T04
- [x] `T06` Baseline: catálogo léxico de 7.000 palavras com parsing e ordenação (LEX-UC02, P1) **MVP**
- [x] `T07` Baseline: busca, filtros, paginação e pronúncia figurada no dicionário (LEX-UC01, P1) **MVP** after T06
- [x] `T08` Baseline: síntese Edge TTS em camadas com cache e fallback (AUD-UC01, P1) **MVP**
- [x] `T09` Baseline: degradação offline para voz do navegador (AUD-UC02, P1) **MVP** after T08
- [x] `T10` Baseline: área experimental de audio sprite isolada do fluxo de estudo (AUD-UC03, P2)
- [x] `T94` Declare public SEO route inventory and metadata model (SEO-UC01, P1) **MVP**
- [x] `T95` Add public landing page, home routing, and noindex internal areas (SEO-UC01, P1) **MVP** after T94
- [x] `T97` Add dictionary index routes and deep-linked dictionary search (LEX-UC06, P1) **MVP** [parallel] after T95
- [x] `T100` Split public and application routes into lazy bundles (SEO-UC03, P1) **MVP** after T97
- [x] `T101` Load enrichment data asynchronously by level (SEO-UC03, P1) **MVP** after T100
- [x] `T96` Build static prerender engine for core public pages (SEO-UC01, P1) **MVP** [parallel] after T95
- [x] `T98` Prerender dictionary level and letter index pages (SEO-UC02, P1) **MVP** after T96, T97
- [x] `T99` Generate robots.txt, sitemap.xml, and default social image (SEO-UC02, P1) **MVP** [parallel] after T98
- [x] `T102` Validate prerendered HTML, sitemap coverage, canonical tags, and production build (SEO-UC02, P1) **MVP** after T99, T101
- [x] `T103` Add browser Web Speech TTS button to the study card (AUD-UC04, P2)
- [x] `T104` Let in-flight TTS fetches complete for cache and raise text limit (setup, -)
- [x] `T105` Protect /api/tts against external abuse with origin gating and per-IP rate limits (AUD-UC05, P2)
- [x] `T106` Shared auth session module: Google ID token verification and signed session cookie (AUT-UC01, P1) **MVP**
- [x] `T107` Auth endpoints and /api/tts session gating in Pages Function and Express (AUT-UC02, P1) **MVP**
- [x] `T108` Client auth service, Settings login UI and audio login notice (AUT-UC03, P2)
- [x] `T109` Font scale preference: model, root font-size effect and Settings selector (STD-UC06, P3)
- [x] `T11` Baseline: streak diário visível no painel de progresso (STD-UC03, P1) **MVP** after T04
- [x] `T110` Relações themes: falsos-cognatos (THM-R17 notes), numeros-datas-horas, sentimentos-emocoes, small-talk-telefonema (TCG-UC01, P1) **MVP**
- [x] `T111` Editorial themes: aeroporto-aviao (mobilidade), cidade-servicos (consumo), trabalho-moderno (rotinas) (TCG-UC01, P1) **MVP**
- [x] `T112` Visual theme roupas-calcados emoji-first (12th visual theme) (TCG-UC01, P1) **MVP**
- [x] `T113` DomainTag model, generated tags file parser and catalog join (entry.tags, getByDomain) (TAG-UC01, P1) **MVP**
- [x] `T114` Tag attribution: agents classify 8.312 lexicon entries into the 5 domains (sparse coverage) (TAG-UC01, P1) **MVP**
- [x] `T115` Domain filter in DictionaryView and domainFocus preference in Settings + sessionBuilder filtering (TAG-UC02, P1) **MVP**
- [x] `T116` Multi-select domainFocus: preference as domain list, sessionBuilder union filter, Settings toggle UI (TAG-UC02, P1) **MVP**
- [x] `T117` Add daily domain: label in DOMAIN_TAGS + classify everyday-conversation entries across levels (TAG-UC02, P1) **MVP**
- [x] `T118` DriveSync service: GIS token client (drive.appdata), appDataFolder file CRUD, config store, timestamp compare (SYN-UC01, P1) **MVP**
- [x] `T119` Wire sync into engine: pull newer remote on init, debounced push after save (SYN-UC02, P1) **MVP**
- [x] `T12` Baseline: migração única do localStorage legado (PER-UC03, P2) after T01
- [x] `T120` Settings sync section: enable/disable toggle, status, last sync, login hint (SYN-UC03, P2)
- [x] `T121` Drive sync: primary device keeps local on conflict and pushes it over remote (SYN-UC04, P1) **MVP**
- [x] `T122` Settings sync card: primary device toggle per device (SYN-UC04, P1) **MVP**
- [x] `T13` Baseline: reset de progresso com confirmação (PER-UC04, P2) after T01
- [x] `T14` Baseline: exibição condicional da pronúncia figurada (LEX-UC03, P2) after T06
- [x] `T15` Baseline: personalização de voz, velocidade e provedor TTS (AUD-UC03, P2) after T08
- [x] `T16` Baseline: pedido de palavras extras e reembaralhamento da sessão (STD-UC05, P2) after T04
- [x] `T17` Converge AUD-R01: no test (AUD-UC01, P1) **MVP**
- [x] `T18` Converge AUD-R02: no test (setup, -)
- [x] `T19` Converge AUD-R05: no test (AUD-UC02, P1) **MVP**
- [x] `T20` Converge AUD-R07: no test (AUD-UC01, P1) **MVP**
- [x] `T21` Converge AUD-R08: no test (setup, -)
- [x] `T22` Converge AUD-R09: no test (AUD-UC03, P2)
- [x] `T23` Converge AUD-R10: no test (AUD-UC01, P1) **MVP**
- [x] `T24` Converge AUD-R11: no test (setup, -)
- [x] `T25` Converge AUD-R12: no test (setup, -)
- [x] `T26` Converge LEX-R06: no test (LEX-UC01, P1) **MVP**
- [x] `T27` Converge LEX-R08: no test (LEX-UC03, P2)
- [x] `T28` Converge PER-R01: no test (PER-UC01, P1) **MVP**
- [x] `T29` Converge PER-R02: no test (PER-UC01, P1) **MVP**
- [x] `T30` Converge PER-R03: no test (PER-UC01, P1) **MVP**
- [x] `T31` Converge PER-R04: no test (PER-UC03, P2)
- [x] `T32` Converge PER-R05: no test (setup, -)
- [x] `T33` Converge PER-R06: no test (setup, -)
- [x] `T34` Converge PER-R07: no test (PER-UC02, P1) **MVP**
- [x] `T35` Converge PER-R08: no test (PER-UC02, P1) **MVP**
- [x] `T36` Converge PER-R09: no test (setup, -)
- [x] `T37` Converge PER-R10: no test (PER-UC04, P2)
- [x] `T38` Converge PER-R11: no test (setup, -)
- [x] `T39` Converge PER-R12: no test (setup, -)
- [x] `T40` Converge STD-R08: no test (STD-UC01, P1) **MVP**
- [x] `T41` Converge STD-R09: no test (setup, -)
- [x] `T42` Converge STD-R11: no test (STD-UC03, P1) **MVP**
- [x] `T43` Converge STD-R12: no test (STD-UC01, P1) **MVP**
- [x] `T44` Converge STD-R14: no test (setup, -)
- [x] `T45` Support canonical display casing and extended POS tags (setup, -)
- [x] `T46` Generate curated common vocabulary expansion data (LEX-UC04, P1) **MVP** after T45
- [x] `T47` Document expanded sprite coverage gap (setup, -) after T46
- [x] `T48` Persist custom word importance in local snapshot (IMP-UC01, P2) after T01
- [x] `T49` Prioritize session queue selection and ordering by importance (IMP-UC01, P2) after T48
- [x] `T50` Add study engine action for word importance (IMP-UC01, P2) after T48
- [x] `T51` Surface importance controls in study, dictionary and progress (IMP-UC01, P2) after T49, T50
- [x] `T52` Keep active card stable and confirm importance changes (IMP-UC01, P2) after T51
- [x] `T53` Parse multi-pos list and optional explicit id in raw lexicon (LEX-UC05, P2) after T52
- [x] `T54` Filter and display multiple part-of-speech labels (LEX-UC05, P2) after T53
- [x] `T55` Use primary pos for pronunciation heteronym selection (LEX-UC05, P2) after T53
- [x] `T56` Add may modal homograph and fix PDF verb pos entries (LEX-UC05, P2) after T53
- [x] `T57` Editorial pos review of remaining mixed-class entries (LEX-UC05, P2) after T56
- [x] `T58` Enrichment raw format, types and catalog join (ENR-UC01, P2) after T53
- [x] `T59` Show definition and example sentences with TTS in study card (ENR-UC01, P2) after T58
- [x] `T60` Show enrichment section in dictionary rows (ENR-UC01, P2) after T59
- [x] `T61` Generate basic-level enrichment content (ENR-UC01, P2) [parallel] after T58
- [x] `T62` Generate intermediate-level enrichment content (ENR-UC01, P2) [parallel] after T58
- [x] `T63` Generate advanced-level enrichment content (ENR-UC01, P2) [parallel] after T58
- [x] `T64` Mask definition until tap in enrichment section (ENR-UC02, P2)
- [x] `T65` Rewrite basic-level definitions as full learner-style sentences (ENR-UC01, P2) [parallel] after T64
- [x] `T66` Rewrite intermediate-level definitions as full learner-style sentences (ENR-UC01, P2) [parallel] after T64
- [x] `T67` Rewrite advanced-level definitions as full learner-style sentences (ENR-UC01, P2) [parallel] after T64
- [x] `T68` Example translation fields in parser + masked PT reveal + Google Translate link (ENR-UC02, P2)
- [x] `T69` Generate PT translations for basic-level example sentences (ENR-UC02, P2) [parallel] after T65, T68
- [x] `T70` Generate PT translations for intermediate-level example sentences (ENR-UC02, P2) [parallel] after T66, T68
- [x] `T71` Generate PT translations for advanced-level example sentences (ENR-UC02, P2) [parallel] after T67, T68
- [x] `T72` Fix advanced filler/error example sentences and PT translations (ENR-UC02, P2) [parallel] after T71
- [x] `T73` Fix basic broken/fragment example sentences and PT translations (ENR-UC02, P2) [parallel] after T69
- [x] `T74` Fix intermediate flagged example sentences and PT translations (ENR-UC02, P2) [parallel] after T70
- [x] `T75` Create static thematic study content with sections and examples (THM-UC01, P1) **MVP**
- [x] `T76` Add themes hub and direct theme subpage routes to navigation (THM-UC01, P1) **MVP** after T75
- [x] `T77` Build interactive thematic vocabulary cards with hidden translations and audio loading (THM-UC02, P1) **MVP** after T76
- [x] `T78` Add thematic examples plus copyable AI practice prompt (THM-UC03, P2) after T77
- [x] `T79` Organize and slice generated theme image assets (THM-UC02, P1) **MVP** after T77
- [x] `T80` Integrate real theme artwork with per-item image fallback (THM-UC02, P1) **MVP** after T79
- [x] `T81` Move image generation prompts out of theme pages (THM-UC03, P2) after T80
- [x] `T82` Add desktop dropdown and mobile expandable theme navigation (THM-UC01, P1) **MVP** after T76
- [x] `T83` Extend theme schema and split existing visual themes into a group data file (THM-UC05, P1) **MVP**
- [x] `T84` Render grouped hub, emoji-first cards, and item kind presentation (THM-UC04, P1) **MVP** [parallel] after T83
- [x] `T85` Render grouped desktop and mobile theme navigation (THM-UC04, P1) **MVP** [parallel] after T83
- [x] `T86` Render situational mini-dialogues with revealable translations and audio loading (THM-UC06, P1) **MVP** after T84
- [x] `T87` Add routines and actions editorial batch (THM-UC05, P1) **MVP** [parallel] after T83
- [x] `T88` Add mobility and outings editorial batch (THM-UC05, P1) **MVP** [parallel] after T83
- [x] `T89` Add shopping and services editorial batch (THM-UC05, P1) **MVP** [parallel] after T83
- [x] `T90` Add health and emergencies editorial batch (THM-UC05, P1) **MVP** [parallel] after T83
- [x] `T91` Add community and practical life editorial batch (THM-UC05, P1) **MVP** [parallel] after T83
- [x] `T92` Register all editorial batches and enforce complete catalog coverage (THM-UC04, P1) **MVP** after T87, T88, T89, T90, T91
- [x] `T93` Validate expanded catalog routes, fallbacks, menus, dialogues, and production build (THM-UC04, P1) **MVP** after T85, T86, T92

## Changelog (features)
- `001-expand-common-vocabulary` [done] Expandir o catálogo de 7.000 para 8.311 entradas adicionando todo o vocabulário comum ausente do relatório editorial aprovado. (adds: LEX-R09, LEX-R10; changes: LEX-R01, LEX-R02, LEX-R03, AUD-R12)
- `002-word-importance` [done] Adicionar importância pessoal 1–5 por palavra para priorizar seleção e ordenação da fila sem alterar o agendamento principal de repetição. (adds: IMP-R01, IMP-R02, IMP-R03, IMP-R04, PER-R13; changes: STD-R07, STD-R10, STD-R13, PER-R01, PER-R02, PER-R08)
- `003-importance-session-stability` [done] Manter a palavra atual estável ao alterar importância e exibir confirmação visual positiva curta, evitando avanço acidental da sessão. (adds: IMP-R05, IMP-R06)
- `004-multi-pos` [done] Permitir múltiplas classes gramaticais por entrada (pos como lista ordenada, primária primeiro), id explícito opcional no 4º campo raw para homógrafos (may modal vs May mês) e revisão editorial completa das entradas com classe não marcada na tradução. (adds: LEX-R11, LEX-R12, LEX-R13; changes: LEX-R02, LEX-R03, LEX-R05)
- `005-word-enrichment` [done] Enriquecer cada entrada com definição curta em inglês e 3 frases de exemplo geradas em lotes por agentes, exibidas no card de estudo e no dicionário com pronúncia via TTS (sem MP3 pré-gerado). (adds: ENR-R01, ENR-R02, ENR-R03, ENR-R04)
- `006-definition-reveal-rewrite` [done] Definição e traduções de exemplo começam ocultas (reveladas por toque), definições reescritas como frases explicativas completas estilo COBUILD, tradução PT gerada por frase nos campos 6-8 do raw e link Google Translate por frase. (adds: ENR-R05, ENR-R06; changes: ENR-R01, ENR-R04)
- `007-thematic-study-pages` [done] Adiciona central /temas com subpáginas visuais de vocabulário, áudio e prompts copiáveis para sprites/ilustrações geradas por IA externa. (adds: THM-R01, THM-R02, THM-R03, THM-R04, THM-R05, THM-R06, THM-R07, THM-R08)
- `008-theme-image-assets` [done] Integra aos temas os assets visuais gerados no Google Flow, com recortes individuais por termo e fallback emoji. (adds: THM-R09, THM-R10)
- `009-theme-menu-and-prompt-cleanup` [done] Refina a navegação temática com submenu desktop/mobile e remove da interface os prompts de geração de imagens. (adds: THM-R11; changes: THM-R07)
- `010-daily-life-situations` [done] Expande /temas com 22 temas específicos de rotinas e situações cotidianas, combinando verbos/frases úteis e mini-diálogos em um catálogo agrupado emoji-first. (adds: THM-R12, THM-R13, THM-R14, THM-R15; changes: THM-R01, THM-R05, THM-R09, THM-R10)
- `011-seo-friendly` [done] Torna páginas públicas indexáveis com pré-render estático em build, landing page, metadados por rota, robots, sitemap, imagem social e cobertura do dicionário por nível/letra; inclui carregamento enxuto essencial. (adds: SEO-R01, SEO-R02, SEO-R03, SEO-R04, SEO-R05, SEO-R06, SEO-R07, SEO-R08, SEO-R09, SEO-R10, SEO-R11, SEO-R12, SEO-R13, ENR-R07, LEX-R14)
- `012-study-browser-tts` [done] Adiciona ao card de estudo um segundo botão de áudio que fala a palavra em inglês diretamente pela Web Speech API do navegador, ignorando o provider configurado, para ouvir sem depender do servidor TTS. (adds: AUD-R13)
- `013-tts-cache-completion` [done] Corrige o cache de áudio TTS de frases/definições: sínteses em voo não são mais abortadas por um novo speak (concluem só para gravar no cache), o limite de texto do /api/tts sobe para 240 caracteres cobrindo todas as definições, e a abertura do IndexedDB re-tenta após falha em vez de ficar rejeitada para sempre. (changes: AUD-R06, AUD-R07)
- `014-tts-abuse-protection` [done] Protege o endpoint /api/tts contra abuso: bloqueio 403 de origens externas via fetch metadata (Sec-Fetch-Site/Origin/Referer) e rate limit por IP com 429 + Retry-After que não consome upstream em hits de cache; as mesmas verificações valem para o Express local. (adds: AUD-R14, AUD-R15)
- `015-google-auth` [done] Adiciona domínio auth: login opcional via Google Identity Services emite cookie de sessão HMAC de 30 dias que libera /api/tts (401 AUTH_REQUIRED sem sessão); deslogado o app segue completo com a voz do navegador. (adds: AUT-R01, AUT-R02, AUT-R03, AUT-R04, AUT-R05, AUT-R06, AUT-R07, AUT-R08, AUT-R09)
- `016-font-scale` [done] Preferência fontScale em Ajustes com presets (default 100%, large 115%, xlarge 130%) aplicados ao font-size raiz para texto maior no mobile, com efeito imediato e persistida com as demais preferências. (adds: STD-R15; changes: PER-R11)
- `017-theme-catalog-expansion` [done] Expande o catálogo de /temas com 8 novos temas editoriais — falsos cognatos, números/datas/horas, sentimentos, roupas, aeroporto, trabalho moderno, small talk e cidade — distribuídos nos seis grupos existentes. (adds: TCG-R01, TCG-R02; changes: THM-R12)
- `018-domain-tags` [done] Domínios temáticos (tech/legal/business/medical/academic) marcados por wordId em arquivo de dados gerado, com filtro no dicionário e foco de domínio nas palavras novas da sessão de estudo. (adds: TAG-R01, TAG-R02, TAG-R03, TAG-R04, TAG-R05, TAG-R06)
- `019-domain-focus-multi` [done] domainFocus passa de seleção única para multi-seleção de domínios (lista; vazia = todos) nos Ajustes e no filtro de palavras novas da sessão. (changes: TAG-R05, TAG-R06)
- `020-domain-daily` [done] Novo domínio editorial daily (conversa do dia a dia — phrasal verbs, expressões cotidianas, vocabulário de interação) incorporado ao conjunto de tags e classificado no léxico. (changes: TAG-R01)
- `021-drive-sync` [done] Sincronização opcional do progresso com Google Drive (appDataFolder, escopo drive.appdata incremental, last-write-wins), opt-in por dispositivo para usuário logado. (adds: SYN-R01, SYN-R02, SYN-R03, SYN-R04, SYN-R05, SYN-R06)
- `022-022-sync-primary-device` [done] Dispositivo marcado como principal prevalece em conflito de sync (mantém o local e o próximo push impõe ao remoto), em vez de sempre importar o remoto mais novo. (adds: SYN-R07; changes: SYN-R03, SYN-R05)

---
Gate status: OK
