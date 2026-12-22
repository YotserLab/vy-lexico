export interface IrregularVerb {
  readonly base: string;
  readonly past: string;
  readonly participle: string;
  readonly translation: string;
  readonly pattern: '1 forma' | '2 formas' | '3 formas';
  readonly note?: string;
}

export interface RegularVerb {
  readonly base: string;
  readonly past: string;
  readonly translation: string;
}

export interface RegularVerbGroup {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly verbs: readonly RegularVerb[];
}

export interface FeaturedVerbExample {
  readonly verb: string;
  readonly forms: string;
  readonly english: string;
  readonly portuguese: string;
  readonly note: string;
}

export interface EdSoundExample {
  readonly word: string;
  readonly hint: string;
}

export interface EdSoundRule {
  readonly sound: string;
  readonly title: string;
  readonly rule: string;
  readonly examples: readonly EdSoundExample[];
}

export interface AiPrompt {
  readonly id: string;
  readonly title: string;
  readonly goal: string;
  readonly text: string;
}

export const IRREGULAR_VERBS: readonly IrregularVerb[] = [
  { base: 'be', past: 'was / were', participle: 'been', translation: 'ser, estar', pattern: '3 formas' },
  { base: 'become', past: 'became', participle: 'become', translation: 'tornar-se', pattern: '2 formas' },
  { base: 'begin', past: 'began', participle: 'begun', translation: 'começar', pattern: '3 formas' },
  { base: 'break', past: 'broke', participle: 'broken', translation: 'quebrar', pattern: '3 formas' },
  { base: 'bring', past: 'brought', participle: 'brought', translation: 'trazer', pattern: '2 formas' },
  { base: 'build', past: 'built', participle: 'built', translation: 'construir', pattern: '2 formas' },
  { base: 'buy', past: 'bought', participle: 'bought', translation: 'comprar', pattern: '2 formas' },
  { base: 'catch', past: 'caught', participle: 'caught', translation: 'pegar, alcançar', pattern: '2 formas' },
  { base: 'choose', past: 'chose', participle: 'chosen', translation: 'escolher', pattern: '3 formas' },
  { base: 'come', past: 'came', participle: 'come', translation: 'vir', pattern: '2 formas' },
  { base: 'cost', past: 'cost', participle: 'cost', translation: 'custar', pattern: '1 forma' },
  { base: 'cut', past: 'cut', participle: 'cut', translation: 'cortar', pattern: '1 forma' },
  { base: 'do', past: 'did', participle: 'done', translation: 'fazer', pattern: '3 formas' },
  { base: 'draw', past: 'drew', participle: 'drawn', translation: 'desenhar', pattern: '3 formas' },
  { base: 'drink', past: 'drank', participle: 'drunk', translation: 'beber', pattern: '3 formas' },
  { base: 'drive', past: 'drove', participle: 'driven', translation: 'dirigir', pattern: '3 formas' },
  { base: 'eat', past: 'ate', participle: 'eaten', translation: 'comer', pattern: '3 formas' },
  { base: 'fall', past: 'fell', participle: 'fallen', translation: 'cair', pattern: '3 formas' },
  { base: 'feel', past: 'felt', participle: 'felt', translation: 'sentir', pattern: '2 formas' },
  { base: 'fight', past: 'fought', participle: 'fought', translation: 'lutar, brigar', pattern: '2 formas' },
  { base: 'find', past: 'found', participle: 'found', translation: 'encontrar', pattern: '2 formas' },
  { base: 'fly', past: 'flew', participle: 'flown', translation: 'voar', pattern: '3 formas' },
  { base: 'forget', past: 'forgot', participle: 'forgotten', translation: 'esquecer', pattern: '3 formas' },
  { base: 'forgive', past: 'forgave', participle: 'forgiven', translation: 'perdoar', pattern: '3 formas' },
  { base: 'get', past: 'got', participle: 'got / gotten', translation: 'conseguir, obter, ficar', pattern: '2 formas', note: 'gotten é mais comum nos EUA' },
  { base: 'give', past: 'gave', participle: 'given', translation: 'dar', pattern: '3 formas' },
  { base: 'go', past: 'went', participle: 'gone', translation: 'ir', pattern: '3 formas' },
  { base: 'grow', past: 'grew', participle: 'grown', translation: 'crescer, cultivar', pattern: '3 formas' },
  { base: 'have', past: 'had', participle: 'had', translation: 'ter', pattern: '2 formas' },
  { base: 'hear', past: 'heard', participle: 'heard', translation: 'ouvir', pattern: '2 formas' },
  { base: 'hide', past: 'hid', participle: 'hidden', translation: 'esconder', pattern: '3 formas' },
  { base: 'hit', past: 'hit', participle: 'hit', translation: 'bater, acertar', pattern: '1 forma' },
  { base: 'hold', past: 'held', participle: 'held', translation: 'segurar, realizar', pattern: '2 formas' },
  { base: 'hurt', past: 'hurt', participle: 'hurt', translation: 'machucar, doer', pattern: '1 forma' },
  { base: 'keep', past: 'kept', participle: 'kept', translation: 'manter, guardar', pattern: '2 formas' },
  { base: 'know', past: 'knew', participle: 'known', translation: 'saber, conhecer', pattern: '3 formas' },
  { base: 'learn', past: 'learnt / learned', participle: 'learnt / learned', translation: 'aprender', pattern: '2 formas' },
  { base: 'leave', past: 'left', participle: 'left', translation: 'sair, deixar', pattern: '2 formas' },
  { base: 'lend', past: 'lent', participle: 'lent', translation: 'emprestar (para alguém)', pattern: '2 formas' },
  { base: 'let', past: 'let', participle: 'let', translation: 'deixar, permitir', pattern: '1 forma' },
  { base: 'lose', past: 'lost', participle: 'lost', translation: 'perder', pattern: '2 formas' },
  { base: 'make', past: 'made', participle: 'made', translation: 'fazer, criar', pattern: '2 formas' },
  { base: 'mean', past: 'meant', participle: 'meant', translation: 'significar, querer dizer', pattern: '2 formas' },
  { base: 'meet', past: 'met', participle: 'met', translation: 'conhecer, encontrar', pattern: '2 formas' },
  { base: 'pay', past: 'paid', participle: 'paid', translation: 'pagar', pattern: '2 formas' },
  { base: 'put', past: 'put', participle: 'put', translation: 'colocar, pôr', pattern: '1 forma' },
  { base: 'read', past: 'read', participle: 'read', translation: 'ler', pattern: '1 forma', note: 'passado tem som /rɛd/' },
  { base: 'ride', past: 'rode', participle: 'ridden', translation: 'andar de bike/moto/cavalo', pattern: '3 formas' },
  { base: 'ring', past: 'rang', participle: 'rung', translation: 'tocar campainha/telefone', pattern: '3 formas' },
  { base: 'run', past: 'ran', participle: 'run', translation: 'correr', pattern: '2 formas' },
  { base: 'say', past: 'said', participle: 'said', translation: 'dizer', pattern: '2 formas' },
  { base: 'see', past: 'saw', participle: 'seen', translation: 'ver', pattern: '3 formas' },
  { base: 'sell', past: 'sold', participle: 'sold', translation: 'vender', pattern: '2 formas' },
  { base: 'send', past: 'sent', participle: 'sent', translation: 'enviar', pattern: '2 formas' },
  { base: 'set', past: 'set', participle: 'set', translation: 'definir, ajustar', pattern: '1 forma' },
  { base: 'show', past: 'showed', participle: 'shown', translation: 'mostrar', pattern: '3 formas' },
  { base: 'shut', past: 'shut', participle: 'shut', translation: 'fechar', pattern: '1 forma' },
  { base: 'sing', past: 'sang', participle: 'sung', translation: 'cantar', pattern: '3 formas' },
  { base: 'sit', past: 'sat', participle: 'sat', translation: 'sentar', pattern: '2 formas' },
  { base: 'sleep', past: 'slept', participle: 'slept', translation: 'dormir', pattern: '2 formas' },
  { base: 'speak', past: 'spoke', participle: 'spoken', translation: 'falar', pattern: '3 formas' },
  { base: 'spend', past: 'spent', participle: 'spent', translation: 'gastar, passar tempo', pattern: '2 formas' },
  { base: 'stand', past: 'stood', participle: 'stood', translation: 'ficar de pé, aguentar', pattern: '2 formas' },
  { base: 'steal', past: 'stole', participle: 'stolen', translation: 'roubar', pattern: '3 formas' },
  { base: 'swim', past: 'swam', participle: 'swum', translation: 'nadar', pattern: '3 formas' },
  { base: 'take', past: 'took', participle: 'taken', translation: 'pegar, levar, tomar', pattern: '3 formas' },
  { base: 'teach', past: 'taught', participle: 'taught', translation: 'ensinar', pattern: '2 formas' },
  { base: 'tell', past: 'told', participle: 'told', translation: 'contar, dizer para alguém', pattern: '2 formas' },
  { base: 'think', past: 'thought', participle: 'thought', translation: 'pensar, achar', pattern: '2 formas' },
  { base: 'throw', past: 'threw', participle: 'thrown', translation: 'jogar, arremessar', pattern: '3 formas' },
  { base: 'understand', past: 'understood', participle: 'understood', translation: 'entender', pattern: '2 formas' },
  { base: 'wake', past: 'woke', participle: 'woken', translation: 'acordar', pattern: '3 formas' },
  { base: 'wear', past: 'wore', participle: 'worn', translation: 'vestir, usar roupa', pattern: '3 formas' },
  { base: 'win', past: 'won', participle: 'won', translation: 'vencer, ganhar', pattern: '2 formas' },
  { base: 'write', past: 'wrote', participle: 'written', translation: 'escrever', pattern: '3 formas' },
  { base: 'beat', past: 'beat', participle: 'beaten', translation: 'bater, vencer', pattern: '2 formas' },
  { base: 'deal', past: 'dealt', participle: 'dealt', translation: 'lidar, negociar', pattern: '2 formas' },
  { base: 'dig', past: 'dug', participle: 'dug', translation: 'cavar, investigar a fundo', pattern: '2 formas' },
  { base: 'freeze', past: 'froze', participle: 'frozen', translation: 'congelar, travar', pattern: '3 formas' },
  { base: 'quit', past: 'quit', participle: 'quit', translation: 'desistir, sair', pattern: '1 forma' },
  { base: 'rise', past: 'rose', participle: 'risen', translation: 'subir, erguer-se', pattern: '3 formas' },
  { base: 'shake', past: 'shook', participle: 'shaken', translation: 'sacudir, tremer', pattern: '3 formas' },
  { base: 'stick', past: 'stuck', participle: 'stuck', translation: 'grudar, ficar preso', pattern: '2 formas' },
  { base: 'tear', past: 'tore', participle: 'torn', translation: 'rasgar', pattern: '3 formas' },
  { base: 'withdraw', past: 'withdrew', participle: 'withdrawn', translation: 'retirar, sacar', pattern: '3 formas' },
];

export const REGULAR_VERB_GROUPS: readonly RegularVerbGroup[] = [
  {
    id: 'daily',
    title: 'Dia a dia',
    description: 'Verbos regulares frequentes para rotina, casa, deslocamento e preferências.',
    verbs: [
      { base: 'answer', past: 'answered', translation: 'responder' },
      { base: 'arrive', past: 'arrived', translation: 'chegar' },
      { base: 'ask', past: 'asked', translation: 'perguntar, pedir' },
      { base: 'call', past: 'called', translation: 'ligar, chamar' },
      { base: 'change', past: 'changed', translation: 'mudar, trocar' },
      { base: 'clean', past: 'cleaned', translation: 'limpar' },
      { base: 'close', past: 'closed', translation: 'fechar' },
      { base: 'cook', past: 'cooked', translation: 'cozinhar' },
      { base: 'enjoy', past: 'enjoyed', translation: 'aproveitar, curtir' },
      { base: 'finish', past: 'finished', translation: 'terminar' },
      { base: 'happen', past: 'happened', translation: 'acontecer' },
      { base: 'help', past: 'helped', translation: 'ajudar' },
      { base: 'hope', past: 'hoped', translation: 'esperar, desejar' },
      { base: 'like', past: 'liked', translation: 'gostar' },
      { base: 'listen', past: 'listened', translation: 'ouvir com atenção' },
      { base: 'live', past: 'lived', translation: 'viver, morar' },
      { base: 'look', past: 'looked', translation: 'olhar, parecer' },
      { base: 'love', past: 'loved', translation: 'amar' },
      { base: 'miss', past: 'missed', translation: 'sentir falta, perder' },
      { base: 'move', past: 'moved', translation: 'mover, mudar' },
      { base: 'need', past: 'needed', translation: 'precisar' },
      { base: 'open', past: 'opened', translation: 'abrir' },
      { base: 'order', past: 'ordered', translation: 'pedir, ordenar' },
      { base: 'plan', past: 'planned', translation: 'planejar' },
      { base: 'play', past: 'played', translation: 'jogar, brincar, tocar' },
      { base: 'remember', past: 'remembered', translation: 'lembrar' },
      { base: 'return', past: 'returned', translation: 'retornar, devolver' },
      { base: 'save', past: 'saved', translation: 'salvar, economizar' },
      { base: 'start', past: 'started', translation: 'começar, iniciar' },
      { base: 'stay', past: 'stayed', translation: 'ficar, permanecer' },
      { base: 'stop', past: 'stopped', translation: 'parar' },
      { base: 'study', past: 'studied', translation: 'estudar' },
      { base: 'talk', past: 'talked', translation: 'conversar' },
      { base: 'travel', past: 'traveled', translation: 'viajar' },
      { base: 'try', past: 'tried', translation: 'tentar, experimentar' },
      { base: 'use', past: 'used', translation: 'usar' },
      { base: 'visit', past: 'visited', translation: 'visitar' },
      { base: 'wait', past: 'waited', translation: 'esperar, aguardar' },
      { base: 'walk', past: 'walked', translation: 'caminhar' },
      { base: 'want', past: 'wanted', translation: 'querer' },
      { base: 'wash', past: 'washed', translation: 'lavar' },
      { base: 'watch', past: 'watched', translation: 'assistir' },
      { base: 'work', past: 'worked', translation: 'trabalhar' },
    ],
  },
  {
    id: 'tech',
    title: 'Trabalho e tecnologia',
    description: 'Verbos úteis para contar o que você fez em projetos, suporte, código e operação.',
    verbs: [
      { base: 'analyze', past: 'analyzed', translation: 'analisar' },
      { base: 'automate', past: 'automated', translation: 'automatizar' },
      { base: 'check', past: 'checked', translation: 'verificar, conferir' },
      { base: 'commit', past: 'committed', translation: 'fazer commit' },
      { base: 'configure', past: 'configured', translation: 'configurar' },
      { base: 'debug', past: 'debugged', translation: 'depurar' },
      { base: 'deploy', past: 'deployed', translation: 'publicar, implantar' },
      { base: 'document', past: 'documented', translation: 'documentar' },
      { base: 'escalate', past: 'escalated', translation: 'escalonar' },
      { base: 'fix', past: 'fixed', translation: 'corrigir' },
      { base: 'implement', past: 'implemented', translation: 'implementar' },
      { base: 'investigate', past: 'investigated', translation: 'investigar' },
      { base: 'maintain', past: 'maintained', translation: 'manter' },
      { base: 'merge', past: 'merged', translation: 'mesclar' },
      { base: 'monitor', past: 'monitored', translation: 'monitorar' },
      { base: 'prioritize', past: 'prioritized', translation: 'priorizar' },
      { base: 'refactor', past: 'refactored', translation: 'refatorar' },
      { base: 'release', past: 'released', translation: 'lançar, liberar' },
      { base: 'resolve', past: 'resolved', translation: 'resolver' },
      { base: 'review', past: 'reviewed', translation: 'revisar' },
      { base: 'test', past: 'tested', translation: 'testar' },
      { base: 'update', past: 'updated', translation: 'atualizar' },
      { base: 'validate', past: 'validated', translation: 'validar' },
      { base: 'verify', past: 'verified', translation: 'verificar, confirmar' },
    ],
  },
  {
    id: 'communication',
    title: 'Comunicação e estudo',
    description: 'Verbos para explicar ideias, praticar idiomas, compartilhar contexto e melhorar.',
    verbs: [
      { base: 'compare', past: 'compared', translation: 'comparar' },
      { base: 'describe', past: 'described', translation: 'descrever' },
      { base: 'discuss', past: 'discussed', translation: 'discutir' },
      { base: 'explain', past: 'explained', translation: 'explicar' },
      { base: 'follow', past: 'followed', translation: 'seguir, acompanhar' },
      { base: 'improve', past: 'improved', translation: 'melhorar' },
      { base: 'practice', past: 'practiced', translation: 'praticar' },
      { base: 'prepare', past: 'prepared', translation: 'preparar' },
      { base: 'present', past: 'presented', translation: 'apresentar' },
      { base: 'repeat', past: 'repeated', translation: 'repetir' },
      { base: 'share', past: 'shared', translation: 'compartilhar' },
      { base: 'translate', past: 'translated', translation: 'traduzir' },
    ],
  },
];

export const FEATURED_EXAMPLES: readonly FeaturedVerbExample[] = [
  {
    verb: 'build',
    forms: 'build → built → built',
    english: 'I built a small tool to validate my notes.',
    portuguese: 'Eu construí uma pequena ferramenta para validar minhas notas.',
    note: 'Use built tanto no passado simples quanto no particípio.',
  },
  {
    verb: 'fix',
    forms: 'fix → fixed → fixed',
    english: 'I fixed a production bug after checking the logs.',
    portuguese: 'Eu corrigi um bug em produção depois de verificar os logs.',
    note: 'Regular com som final /t/: fixed soa como “fikst”.',
  },
  {
    verb: 'write',
    forms: 'write → wrote → written',
    english: 'I wrote three sentences about my weekend.',
    portuguese: 'Eu escrevi três frases sobre meu fim de semana.',
    note: 'Wrote é passado simples; written aparece em have written e voz passiva.',
  },
  {
    verb: 'go',
    forms: 'go → went → gone',
    english: 'I went to bed late because I studied English.',
    portuguese: 'Eu fui dormir tarde porque estudei inglês.',
    note: 'Went é uma forma totalmente irregular e muito frequente.',
  },
  {
    verb: 'review',
    forms: 'review → reviewed → reviewed',
    english: 'I reviewed the documentation before the meeting.',
    portuguese: 'Eu revisei a documentação antes da reunião.',
    note: 'Excelente verbo para relatórios de trabalho e status updates.',
  },
  {
    verb: 'take',
    forms: 'take → took → taken',
    english: 'I took notes during the interview practice.',
    portuguese: 'Eu anotei durante a prática de entrevista.',
    note: 'Took é passado simples; taken é o particípio.',
  },
];

export const ED_SOUND_RULES: readonly EdSoundRule[] = [
  {
    sound: '/t/',
    title: 'Som seco de T',
    rule: 'Depois de sons surdos como p, k, f, s, sh e ch. Não existe vogal extra no final.',
    examples: [
      { word: 'worked', hint: 'uôrkt' },
      { word: 'fixed', hint: 'fikst' },
      { word: 'watched', hint: 'uótcht' },
      { word: 'helped', hint: 'hélpt' },
    ],
  },
  {
    sound: '/d/',
    title: 'Som sonoro de D',
    rule: 'Depois de vogais e sons sonoros como l, n, r, v, g e m. O final é curto.',
    examples: [
      { word: 'cleaned', hint: 'clínd' },
      { word: 'played', hint: 'plêid' },
      { word: 'reviewed', hint: 'ri-viúd' },
      { word: 'refactored', hint: 'ri-fék-tord' },
    ],
  },
  {
    sound: '/ɪd/',
    title: 'Sílaba extra ID',
    rule: 'Somente depois de T ou D. Aqui sim existe uma sílaba extra no final.',
    examples: [
      { word: 'needed', hint: 'ní-ded' },
      { word: 'wanted', hint: 'uón-ted' },
      { word: 'decided', hint: 'di-sái-ded' },
      { word: 'tested', hint: 'tés-ted' },
    ],
  },
];

export const AI_PROMPTS: readonly AiPrompt[] = [
  {
    id: 'conversation',
    title: 'Conversação guiada',
    goal: 'Falar sobre ontem, fim de semana ou último projeto sem decorar frases.',
    text: 'Aja como um professor de inglês nativo e paciente. Quero praticar verbos no passado simples (Simple Past). Faça uma conversa natural comigo perguntando sobre o meu dia de ontem, meu último fim de semana ou meu último projeto. Faça apenas UMA pergunta por vez. Depois que eu responder, corrija meus erros de forma gentil, mostre como um nativo diria a mesma frase e faça a próxima pergunta.',
  },
  {
    id: 'quiz',
    title: 'Quiz de irregulares',
    goal: 'Memorizar as formas sem olhar a tabela.',
    text: 'Crie um quiz interativo para eu treinar verbos irregulares no passado em inglês. Envie 5 frases curtas em inglês com uma lacuna no lugar do verbo no passado e coloque o verbo no infinitivo entre parênteses. Exemplo: I ____ (buy) a coffee yesterday. Espere eu responder todas as 5, corrija cada uma, explique rapidamente o que eu errar e dê a minha pontuação final.',
  },
  {
    id: 'diary',
    title: 'Correção de diário',
    goal: 'Transformar fatos reais da semana em inglês natural.',
    text: 'Vou escrever um pequeno texto contando o que aconteceu na minha semana em inglês. Quero que você: 1) corrija todos os verbos no passado que eu errar; 2) liste os verbos corrigidos mostrando Infinitivo -> Passado; 3) reescreva meu texto inteiro de forma mais natural no nível B1; 4) aponte apenas os 3 erros mais importantes. Aqui vai o meu texto: [cole seu texto aqui]',
  },
  {
    id: 'story',
    title: 'História para completar',
    goal: 'Praticar leitura, interpretação e resposta em frases completas.',
    text: 'Escreva uma história curta e divertida com cerca de 120 palavras sobre uma viagem inesperada usando 10 verbos irregulares no passado. Deixe os 10 verbos em negrito e, no final, liste a tradução de cada um deles. Depois crie 3 perguntas de interpretação para eu responder em inglês usando frases completas no passado.',
  },
  {
    id: 'interview',
    title: 'Entrevista com PAR',
    goal: 'Contar experiências profissionais com Problem → Action → Resolution.',
    text: 'Aja como um entrevistador técnico internacional. Faça perguntas comportamentais começando com "Tell me about a time...". Eu quero responder em 3 frases usando PAR: Problem, Action e Resolution, todos os verbos no passado. Depois da minha resposta, avalie se os verbos estão realmente no passado, se a resolução ficou clara e mostre uma versão mais natural em até 3 frases.',
  },
  {
    id: 'pronunciation',
    title: 'Treino dos 3 sons de -ed',
    goal: 'Destravar a pronúncia de worked, cleaned e needed.',
    text: 'Aja como um treinador de pronúncia de inglês. Crie um treino curto com 12 verbos regulares no passado separados pelos sons finais /t/, /d/ e /ɪd/. Primeiro pergunte qual som final cada verbo tem. Depois corrija minhas respostas e crie 3 frases para eu repetir em voz alta usando worked, cleaned, needed, fixed, reviewed e tested.',
  },
];

export const SIMPLE_PAST_SIGNALS = [
  'yesterday',
  'last night / last week / last year',
  'in 2020',
  'two days ago',
  'this morning',
] as const;

export const PRESENT_PERFECT_SIGNALS = [
  'ever / never',
  'already',
  'yet',
  'since 2020',
  'for two years',
] as const;
