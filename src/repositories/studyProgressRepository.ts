import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {
  DailyActivityLog,
  ManualWordStatus,
  RetentionStage,
  StudyPreferences,
  StudyStoreSnapshot,
  WordImportanceLevel,
  WordMemoryRecord,
} from '../domain/types';
import {
  DEFAULT_EDGE_VOICE,
  DEFAULT_TTS_RATE,
} from '../../shared/edgeTtsCore';
import { IBinaryBlobStore, sqliteBlobStore } from './indexedDbBlobStore';
import { normalizeDomainFocus } from '../data/tags/domainTags';

export const STORE_VERSION = 3;
const LEGACY_LOCAL_STORAGE_KEY = 'lexico_en_pt_progress_v1';

// PER-R11: preferências padrão (5/dia, basic, en-pt, flashcard, edge/Ava/0.95)
export const DEFAULT_PREFERENCES: StudyPreferences = {
  dailyNewGoal: 5,
  activeLevelFilter: 'basic',
  studyDirection: 'en-pt',
  exerciseMode: 'flashcard',
  autoSpeak: true,
  showPronunciation: true,
  ttsProvider: 'edge',
  ttsVoice: DEFAULT_EDGE_VOICE,
  ttsRate: DEFAULT_TTS_RATE,
  fontScale: 'default',
  domainFocus: [],
};

export function createEmptySnapshot(): StudyStoreSnapshot {
  return {
    version: STORE_VERSION,
    records: {},
    dailyLogs: {},
    queuedWordIds: [],
    importanceByWordId: {},
    preferences: { ...DEFAULT_PREFERENCES },
    streakDays: 0,
    lastStudyDate: null,
  };
}

export interface SqliteEngineInfo {
  readonly engine: 'sqlite-wasm';
  readonly byteLength: number;
  readonly wordMemoryRows: number;
  readonly dailyLogRows: number;
}

export interface IAsyncStudyProgressRepository {
  init(): Promise<StudyStoreSnapshot>;
  save(snapshot: StudyStoreSnapshot): Promise<void>;
  clear(): Promise<StudyStoreSnapshot>;
  exportJson(snapshot: StudyStoreSnapshot): string;
  importJson(rawJson: string): Promise<StudyStoreSnapshot>;
  exportSqliteBinary(): Uint8Array;
  importSqliteBinary(bytes: Uint8Array): Promise<StudyStoreSnapshot>;
  getEngineInfo(): SqliteEngineInfo;
}

// PER-R02: schema com word_memory, daily_logs, queued_words, app_meta e índices
const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS word_memory (
    word_id TEXT PRIMARY KEY,
    stage INTEGER NOT NULL,
    interval_days INTEGER NOT NULL,
    repetitions INTEGER NOT NULL,
    lapses INTEGER NOT NULL,
    manual_status TEXT NOT NULL DEFAULT 'auto',
    first_studied_date TEXT NOT NULL,
    last_reviewed_date TEXT NOT NULL,
    next_review_date TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_logs (
    date TEXT PRIMARY KEY,
    new_words_studied INTEGER NOT NULL,
    reviews_completed INTEGER NOT NULL,
    correct_count INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS queued_words (
    word_id TEXT PRIMARY KEY,
    position INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS word_importance (
    word_id TEXT PRIMARY KEY,
    importance INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_word_memory_next_review
    ON word_memory (next_review_date);

  CREATE INDEX IF NOT EXISTS idx_word_memory_manual_status
    ON word_memory (manual_status);
`;

// PER-R08: stage limitado a 0-5 na normalização
function clampStage(raw: number): RetentionStage {
  if (raw <= 0) return 0;
  if (raw >= 5) return 5;
  return raw as RetentionStage;
}


// IMP-R01/IMP-R03/PER-R08: só inteiros 1–5 são válidos; o padrão 3 não é persistido como personalização
function normalizeImportance(raw: unknown): WordImportanceLevel | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  if (raw < 1 || raw > 5) return null;
  return raw as WordImportanceLevel;
}

function normalizeManualStatus(raw: unknown): ManualWordStatus {
  if (raw === 'learned' || raw === 'review_later') return raw;
  return 'auto';
}

// PER-R07/PER-R08: importação valida estrutura obrigatória e normaliza/clampa valores
export function normalizeSnapshot(candidate: unknown): StudyStoreSnapshot {
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Estrutura de backup inválida.');
  }
  const obj = candidate as Record<string, unknown>;
  if (
    typeof obj.records !== 'object' ||
    obj.records === null ||
    typeof obj.dailyLogs !== 'object' ||
    obj.dailyLogs === null ||
    !Array.isArray(obj.queuedWordIds)
  ) {
    throw new Error('Arquivo JSON incompatível com o esquema do VY Lexico.');
  }

  const normalizedRecords: Record<string, WordMemoryRecord> = {};
  for (const [id, rawRec] of Object.entries(
    obj.records as Record<string, Record<string, unknown>>,
  )) {
    if (!rawRec || typeof rawRec !== 'object') continue;
    normalizedRecords[id] = {
      wordId: String(rawRec.wordId ?? id),
      stage: clampStage(Number(rawRec.stage ?? 0)),
      intervalDays: Math.max(1, Number(rawRec.intervalDays ?? 1)),
      repetitions: Math.max(0, Number(rawRec.repetitions ?? 0)),
      lapses: Math.max(0, Number(rawRec.lapses ?? 0)),
      manualStatus: normalizeManualStatus(rawRec.manualStatus),
      firstStudiedDate: String(rawRec.firstStudiedDate ?? ''),
      lastReviewedDate: String(rawRec.lastReviewedDate ?? ''),
      nextReviewDate: String(rawRec.nextReviewDate ?? ''),
    };
  }

  const normalizedLogs: Record<string, DailyActivityLog> = {};
  for (const [date, rawLog] of Object.entries(
    obj.dailyLogs as Record<string, Record<string, unknown>>,
  )) {
    if (!rawLog || typeof rawLog !== 'object') continue;
    normalizedLogs[date] = {
      date: String(rawLog.date ?? date),
      newWordsStudied: Math.max(0, Number(rawLog.newWordsStudied ?? 0)),
      reviewsCompleted: Math.max(0, Number(rawLog.reviewsCompleted ?? 0)),
      correctCount: Math.max(0, Number(rawLog.correctCount ?? 0)),
    };
  }

  const rawImportance =
    typeof obj.importanceByWordId === 'object' && obj.importanceByWordId !== null
      ? (obj.importanceByWordId as Record<string, unknown>)
      : {};
  const importanceByWordId: Record<string, WordImportanceLevel> = {};
  for (const [wordId, rawValue] of Object.entries(rawImportance)) {
    const importance = normalizeImportance(rawValue);
    if (importance !== null && importance !== 3) {
      importanceByWordId[wordId] = importance;
    }
  }

  const rawPrefs =
    typeof obj.preferences === 'object' && obj.preferences !== null
      ? (obj.preferences as Partial<StudyPreferences>)
      : {};

  return {
    version: STORE_VERSION,
    records: normalizedRecords,
    dailyLogs: normalizedLogs,
    queuedWordIds: (obj.queuedWordIds as unknown[]).map(String),
    importanceByWordId,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...rawPrefs,
      domainFocus: normalizeDomainFocus(rawPrefs.domainFocus),
    },
    streakDays: Math.max(0, Number(obj.streakDays ?? 0)),
    lastStudyDate:
      typeof obj.lastStudyDate === 'string' ? obj.lastStudyDate : null,
  };
}

export class SqliteWasmProgressRepository
  implements IAsyncStudyProgressRepository
{
  private sqlModule: SqlJsStatic | null = null;
  private db: Database | null = null;
  private readonly blobStore: IBinaryBlobStore;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(blobStore: IBinaryBlobStore = sqliteBlobStore) {
    this.blobStore = blobStore;
  }

  private async ensureSqlModule(): Promise<SqlJsStatic> {
    if (this.sqlModule) return this.sqlModule;
    this.sqlModule = await initSqlJs({
      locateFile: () => sqlWasmUrl,
    });
    return this.sqlModule;
  }

  private ensureSchema(database: Database): void {
    database.run(SCHEMA_SQL);
    // Migração defensiva para bancos antigos sem coluna manual_status
    const cols = database.exec('PRAGMA table_info(word_memory);');
    const colNames = new Set(
      (cols[0]?.values ?? []).map((row) => String(row[1])),
    );
    // PER-R06: migração defensiva de bancos antigos sem manual_status
    if (!colNames.has('manual_status')) {
      database.run(
        "ALTER TABLE word_memory ADD COLUMN manual_status TEXT NOT NULL DEFAULT 'auto';",
      );
    }
  }

  // PER-R01: binário SQLite persistido em IndexedDB; PER-R05: corrompido recria vazio
  public async init(): Promise<StudyStoreSnapshot> {
    const SQL = await this.ensureSqlModule();
    const persistedBytes = await this.blobStore.read();

    if (persistedBytes && persistedBytes.byteLength > 0) {
      try {
        this.db = new SQL.Database(persistedBytes);
        this.ensureSchema(this.db);
        return this.readSnapshotFromDb(this.db);
      } catch {
        // Se o binário estiver corrompido, recria banco limpo
      }
    }

    this.db = new SQL.Database();
    this.ensureSchema(this.db);

    // Migração única de eventual progresso anterior salvo em localStorage
    const migrated = this.tryMigrateLegacyLocalStorage();
    if (migrated) {
      await this.save(migrated);
      return migrated;
    }

    const empty = createEmptySnapshot();
    this.writeSnapshotToDb(this.db, empty);
    await this.blobStore.write(this.db.export());
    return empty;
  }

  // PER-R04: migração única do localStorage legado com remoção da chave
  private tryMigrateLegacyLocalStorage(): StudyStoreSnapshot | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const snapshot = normalizeSnapshot(parsed);
      window.localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
      return snapshot;
    } catch {
      return null;
    }
  }

  private readSnapshotFromDb(database: Database): StudyStoreSnapshot {
    const records: Record<string, WordMemoryRecord> = {};
    const wordStmt = database.prepare(`
      SELECT word_id, stage, interval_days, repetitions, lapses, manual_status,
             first_studied_date, last_reviewed_date, next_review_date
      FROM word_memory
    `);
    while (wordStmt.step()) {
      const row = wordStmt.getAsObject();
      const wordId = String(row.word_id);
      records[wordId] = {
        wordId,
        stage: clampStage(Number(row.stage)),
        intervalDays: Math.max(1, Number(row.interval_days)),
        repetitions: Math.max(0, Number(row.repetitions)),
        lapses: Math.max(0, Number(row.lapses)),
        manualStatus: normalizeManualStatus(row.manual_status),
        firstStudiedDate: String(row.first_studied_date),
        lastReviewedDate: String(row.last_reviewed_date),
        nextReviewDate: String(row.next_review_date),
      };
    }
    wordStmt.free();

    const dailyLogs: Record<string, DailyActivityLog> = {};
    const logStmt = database.prepare(`
      SELECT date, new_words_studied, reviews_completed, correct_count
      FROM daily_logs
    `);
    while (logStmt.step()) {
      const row = logStmt.getAsObject();
      const date = String(row.date);
      dailyLogs[date] = {
        date,
        newWordsStudied: Number(row.new_words_studied),
        reviewsCompleted: Number(row.reviews_completed),
        correctCount: Number(row.correct_count),
      };
    }
    logStmt.free();

    const queuedWordIds: string[] = [];
    const queueStmt = database.prepare(
      'SELECT word_id FROM queued_words ORDER BY position ASC',
    );
    while (queueStmt.step()) {
      const row = queueStmt.getAsObject();
      queuedWordIds.push(String(row.word_id));
    }
    queueStmt.free();

    // IMP-R03/PER-R13: importância independe de word_memory; ausência/padrão 3 não viram personalização
    const importanceByWordId: Record<string, WordImportanceLevel> = {};
    const importanceStmt = database.prepare(
      'SELECT word_id, importance FROM word_importance',
    );
    while (importanceStmt.step()) {
      const row = importanceStmt.getAsObject();
      const importance = normalizeImportance(row.importance);
      if (importance !== null && importance !== 3) {
        importanceByWordId[String(row.word_id)] = importance;
      }
    }
    importanceStmt.free();

    const meta = new Map<string, string>();
    const metaStmt = database.prepare('SELECT key, value FROM app_meta');
    while (metaStmt.step()) {
      const row = metaStmt.getAsObject();
      meta.set(String(row.key), String(row.value));
    }
    metaStmt.free();

    let preferences = { ...DEFAULT_PREFERENCES };
    const rawPrefs = meta.get('preferences');
    if (rawPrefs) {
      try {
        const stored = JSON.parse(rawPrefs) as Partial<StudyPreferences>;
        preferences = {
          ...DEFAULT_PREFERENCES,
          ...stored,
          domainFocus: normalizeDomainFocus(stored.domainFocus),
        };
      } catch {
        preferences = { ...DEFAULT_PREFERENCES };
      }
    }

    const streakDays = Math.max(0, Number(meta.get('streak_days') ?? '0'));
    const rawLastDate = meta.get('last_study_date');
    const lastStudyDate = rawLastDate && rawLastDate.length > 0 ? rawLastDate : null;

    return {
      version: STORE_VERSION,
      records,
      dailyLogs,
      queuedWordIds,
      importanceByWordId,
      preferences,
      streakDays,
      lastStudyDate,
    };
  }

  // PER-R03: rewrite completo em transação com rollback; PER-R12: fila preserva ordem por position
  private writeSnapshotToDb(
    database: Database,
    snapshot: StudyStoreSnapshot,
  ): void {
    database.run('BEGIN TRANSACTION;');
    try {
      database.run('DELETE FROM word_memory;');
      const insertWord = database.prepare(`
        INSERT INTO word_memory (
          word_id, stage, interval_days, repetitions, lapses, manual_status,
          first_studied_date, last_reviewed_date, next_review_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const rec of Object.values(snapshot.records)) {
        insertWord.run([
          rec.wordId,
          rec.stage,
          rec.intervalDays,
          rec.repetitions,
          rec.lapses,
          rec.manualStatus,
          rec.firstStudiedDate,
          rec.lastReviewedDate,
          rec.nextReviewDate,
        ]);
      }
      insertWord.free();

      database.run('DELETE FROM daily_logs;');
      const insertLog = database.prepare(`
        INSERT INTO daily_logs (date, new_words_studied, reviews_completed, correct_count)
        VALUES (?, ?, ?, ?)
      `);
      for (const log of Object.values(snapshot.dailyLogs)) {
        insertLog.run([
          log.date,
          log.newWordsStudied,
          log.reviewsCompleted,
          log.correctCount,
        ]);
      }
      insertLog.free();

      database.run('DELETE FROM queued_words;');
      const insertQueue = database.prepare(
        'INSERT INTO queued_words (word_id, position) VALUES (?, ?)',
      );
      snapshot.queuedWordIds.forEach((wordId, idx) => {
        insertQueue.run([wordId, idx]);
      });
      insertQueue.free();

      database.run('DELETE FROM word_importance;');
      const insertImportance = database.prepare(
        'INSERT INTO word_importance (word_id, importance) VALUES (?, ?)',
      );
      for (const [wordId, importance] of Object.entries(snapshot.importanceByWordId)) {
        if (importance !== 3) {
          insertImportance.run([wordId, importance]);
        }
      }
      insertImportance.free();

      const upsertMeta = database.prepare(
        'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)',
      );
      upsertMeta.run(['schema_version', String(STORE_VERSION)]);
      upsertMeta.run(['preferences', JSON.stringify(snapshot.preferences)]);
      upsertMeta.run(['streak_days', String(snapshot.streakDays)]);
      upsertMeta.run(['last_study_date', snapshot.lastStudyDate ?? '']);
      upsertMeta.free();

      database.run('COMMIT;');
    } catch (err) {
      database.run('ROLLBACK;');
      throw err;
    }
  }

  // PER-R03: escritas serializadas por fila de promises
  public async save(snapshot: StudyStoreSnapshot): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      if (!this.db) {
        const SQL = await this.ensureSqlModule();
        this.db = new SQL.Database();
        this.ensureSchema(this.db);
      }
      this.writeSnapshotToDb(this.db, snapshot);
      const binary = this.db.export();
      await this.blobStore.write(binary);
    });
    return this.writeQueue;
  }

  // PER-R10: reset apaga todo o progresso e grava snapshot vazio
  public async clear(): Promise<StudyStoreSnapshot> {
    const empty = createEmptySnapshot();
    const SQL = await this.ensureSqlModule();
    if (this.db) {
      this.db.close();
    }
    this.db = new SQL.Database();
    this.ensureSchema(this.db);
    this.writeSnapshotToDb(this.db, empty);
    await this.blobStore.clear();
    await this.blobStore.write(this.db.export());
    return empty;
  }

  public exportJson(snapshot: StudyStoreSnapshot): string {
    return JSON.stringify(snapshot, null, 2);
  }

  public async importJson(rawJson: string): Promise<StudyStoreSnapshot> {
    const parsed: unknown = JSON.parse(rawJson);
    const normalized = normalizeSnapshot(parsed);
    await this.save(normalized);
    return normalized;
  }

  public exportSqliteBinary(): Uint8Array {
    if (!this.db) {
      throw new Error('Banco SQLite ainda não inicializado.');
    }
    return this.db.export();
  }

  // PER-R09: importação de SQLite inválido é rejeitada sem substituir o banco
  public async importSqliteBinary(
    bytes: Uint8Array,
  ): Promise<StudyStoreSnapshot> {
    const SQL = await this.ensureSqlModule();
    const candidateDb = new SQL.Database(bytes);
    try {
      this.ensureSchema(candidateDb);
      const snapshot = this.readSnapshotFromDb(candidateDb);
      if (this.db) {
        this.db.close();
      }
      this.db = candidateDb;
      await this.blobStore.write(this.db.export());
      return snapshot;
    } catch {
      candidateDb.close();
      throw new Error('Arquivo SQLite (.sqlite/.db) inválido ou incompatível.');
    }
  }

  public getEngineInfo(): SqliteEngineInfo {
    if (!this.db) {
      return {
        engine: 'sqlite-wasm',
        byteLength: 0,
        wordMemoryRows: 0,
        dailyLogRows: 0,
      };
    }
    const bytes = this.db.export();
    const wm = this.db.exec('SELECT COUNT(*) FROM word_memory;');
    const dl = this.db.exec('SELECT COUNT(*) FROM daily_logs;');
    return {
      engine: 'sqlite-wasm',
      byteLength: bytes.byteLength,
      wordMemoryRows: Number(wm[0]?.values[0]?.[0] ?? 0),
      dailyLogRows: Number(dl[0]?.values[0]?.[0] ?? 0),
    };
  }
}

export const studyProgressRepository: IAsyncStudyProgressRepository =
  new SqliteWasmProgressRepository();
