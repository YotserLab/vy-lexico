import type { EdgeTtsVoiceId } from '../../shared/edgeTtsCore';

export type DifficultyLevel = 'basic' | 'intermediate' | 'advanced';

export type PartOfSpeech =
  | 'n'
  | 'v'
  | 'adj'
  | 'adv'
  | 'prep'
  | 'conj'
  | 'pron'
  | 'int'
  | 'det'
  | 'num';

// TAG-R01: domínios temáticos editoriais; novos domínios entram por dados, sem código novo
export type DomainTagId =
  | 'tech'
  | 'legal'
  | 'business'
  | 'medical'
  | 'academic'
  | 'daily';

export interface DomainTag {
  readonly id: DomainTagId;
  readonly label: string;
}

export interface DictionaryEntry {
  readonly id: string;
  readonly en: string;
  readonly pt: string;
  // LEX-R03: lista ordenada de classes gramaticais; a primeira é a primária
  readonly pos: readonly PartOfSpeech[];
  readonly level: DifficultyLevel;
  readonly enrichment?: WordEnrichment;
  // ENR-R08: sinônimos em inglês (1-3, mais conhecidos primeiro); ausente = carregar por nível
  readonly synonyms?: readonly WordSynonym[];
  // TAG-R03: domínios atribuídos por wordId no arquivo de dados gerado; ausente = sem domínio
  readonly tags?: readonly DomainTagId[];
}

// ENR-R08: par sinônimo + tradução PT opcional (raw: id|s1|s2|s3|pt1|pt2|pt3)
export interface WordSynonym {
  readonly en: string;
  readonly pt?: string;
}

export interface WordEnrichment {
  readonly wordId: string;
  readonly definition: string;
  readonly examples: readonly [string, string, string];
  readonly examplesPt?: readonly [string, string, string];
}

/**
 * Estágios do ciclo de memorização:
 * 0: Nova (estudada hoje -> 1ª repetição em +1 dia)
 * 1: Reforço 24h (revisada no dia 1 -> próxima em +2 dias, dia 3)
 * 2: Reforço 72h (revisada no dia 3 -> próxima em +4 dias, dia 7 — fecha a semana)
 * 3: Consolidação Semanal (revisada em 7 dias -> avança para revisão mensal em +30 dias)
 * 4: Revisão Mensal (revisada após 30 dias -> próxima manutenção mensal em +30 dias)
 * 5: Fixada (aprovada em revisão mensal -> manutenção de longo prazo a cada 30–60 dias)
 */
export type RetentionStage = 0 | 1 | 2 | 3 | 4 | 5;

export type RecallQuality = 'forgot' | 'hard' | 'good' | 'easy';

export type RetentionPhase = 'new' | 'weekly' | 'monthly' | 'mastered';

export type ManualWordStatus = 'auto' | 'learned' | 'review_later';

// IMP-R01: importância personalizada 1–5; ausência de personalização equivale a 3
export type WordImportanceLevel = 1 | 2 | 3 | 4 | 5;
export const DEFAULT_WORD_IMPORTANCE: WordImportanceLevel = 3;

export interface WordMemoryRecord {
  readonly wordId: string;
  readonly stage: RetentionStage;
  readonly intervalDays: number;
  readonly repetitions: number;
  readonly lapses: number;
  readonly manualStatus: ManualWordStatus;
  readonly firstStudiedDate: string; // YYYY-MM-DD
  readonly lastReviewedDate: string; // YYYY-MM-DD
  readonly nextReviewDate: string; // YYYY-MM-DD
}

export type TtsProvider = 'edge' | 'browser';

// STD-R15: escala tipográfica global aplicada ao font-size do elemento raiz
export type FontScale = 'default' | 'large' | 'xlarge';
export const FONT_SCALE_PERCENT: Record<FontScale, number> = {
  default: 100,
  large: 115,
  xlarge: 130,
};

export interface StudyPreferences {
  readonly dailyNewGoal: number;
  readonly activeLevelFilter: DifficultyLevel | 'all';
  readonly studyDirection: 'en-pt' | 'pt-en';
  readonly exerciseMode: 'flashcard' | 'typing';
  readonly autoSpeak: boolean;
  readonly showPronunciation: boolean;
  readonly ttsProvider: TtsProvider;
  readonly ttsVoice: EdgeTtsVoiceId;
  readonly ttsRate: number;
  readonly fontScale: FontScale;
  // TAG-R05: foco de domínio das palavras novas; lista vazia não restringe
  readonly domainFocus: readonly DomainTagId[];
}

export interface DailyActivityLog {
  readonly date: string; // YYYY-MM-DD
  readonly newWordsStudied: number;
  readonly reviewsCompleted: number;
  readonly correctCount: number;
}

export interface StudyStoreSnapshot {
  readonly version: number;
  readonly records: Record<string, WordMemoryRecord>;
  readonly dailyLogs: Record<string, DailyActivityLog>;
  readonly queuedWordIds: readonly string[];
  readonly importanceByWordId: Record<string, WordImportanceLevel>;
  readonly preferences: StudyPreferences;
  readonly streakDays: number;
  readonly lastStudyDate: string | null;
}

export interface StudySessionItem {
  readonly entry: DictionaryEntry;
  readonly record: WordMemoryRecord | null;
  readonly queueType:
    | 'weekly_review'
    | 'monthly_review'
    | 'random_recall'
    | 'new_today'
    | 'queued';
}

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  basic: 'Básico',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
};

export const DIFFICULTY_CEFR: Record<DifficultyLevel, string> = {
  basic: 'A1–A2',
  intermediate: 'B1–B2',
  advanced: 'C1–C2',
};

export const POS_LABELS: Record<PartOfSpeech, string> = {
  n: 'Substantivo',
  v: 'Verbo',
  adj: 'Adjetivo',
  adv: 'Advérbio',
  prep: 'Preposição',
  conj: 'Conjunção',
  pron: 'Pronome',
  int: 'Interjeição',
  det: 'Determinante',
  num: 'Numeral',
};

export const STAGE_LABELS: Record<RetentionStage, string> = {
  0: 'Recém-estudada (24h)',
  1: 'Reforço 24h (Dia 1)',
  2: 'Reforço 72h (Dia 3)',
  3: 'Fechamento Semanal (Dia 7)',
  4: 'Revisão Mensal (30 dias)',
  5: 'Fixada (Manutenção)',
};
