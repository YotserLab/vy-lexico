import React, { useEffect, useRef, useState } from 'react';
import { CloudUpload, Database, Download, Loader2, LogOut, RefreshCw, RotateCcw, Smartphone, Trash2, Upload, Volume2 } from 'lucide-react';
import {
  EDGE_TTS_VOICES,
  EdgeTtsVoiceId,
} from '../../shared/edgeTtsCore';
import { DOMAIN_TAGS } from '../data/tags/domainTags';
import {
  DIFFICULTY_LABELS,
  DifficultyLevel,
  StudyPreferences,
} from '../domain/types';
import { useAuthState } from '../hooks/useAuth';
import { useDriveSyncStatus } from '../hooks/useDriveSync';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { SqliteEngineInfo } from '../repositories/studyProgressRepository';
import { AudioCacheStats } from '../repositories/ttsAudioCacheStore';
import {
  isGoogleLoginAvailable,
  logout,
  renderGoogleSignInButton,
} from '../services/authService';
import { getRemoteStatus, setPrimaryDevice } from '../services/driveSync';
import type { RemoteFileInfo } from '../services/driveSync';
import { speechService } from '../services/speechService';

interface SettingsViewProps {
  readonly preferences: StudyPreferences;
  readonly engineInfo: SqliteEngineInfo;
  readonly onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
  readonly onExportSqlite: () => Uint8Array;
  readonly onImportSqlite: (bytes: Uint8Array) => Promise<void>;
  readonly onExportBackup: () => string;
  readonly onImportBackup: (rawJson: string) => Promise<void>;
  readonly onLoadDemoData: () => void;
  readonly onResetAllProgress: () => Promise<void>;
  readonly onEnableDriveSync: () => Promise<void>;
  readonly onDisableDriveSync: () => void;
  readonly onSyncNow: () => Promise<'received' | 'sent'>;
}

const DAILY_GOAL_PRESETS = [3, 5, 7, 10, 15] as const;
const TTS_RATE_PRESETS = [
  { value: 0.85, label: '0.85×' },
  { value: 0.95, label: '0.95×' },
  { value: 1.0, label: '1.0×' },
  { value: 1.1, label: '1.1×' },
] as const;

// STD-R15: presets da escala tipográfica global (font-size do elemento raiz)
const FONT_SCALE_PRESETS = [
  { value: 'default', label: 'Padrão' },
  { value: 'large', label: 'Grande' },
  { value: 'xlarge', label: 'Extra grande' },
] as const;

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  engineInfo,
  onUpdatePreferences,
  onExportSqlite,
  onImportSqlite,
  onExportBackup,
  onImportBackup,
  onLoadDemoData,
  onResetAllProgress,
  onEnableDriveSync,
  onDisableDriveSync,
  onSyncNow,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const sqliteInputRef = useRef<HTMLInputElement>(null);
  // PER-R10: reset exige confirmação na interface antes da ação destrutiva
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [audioCacheStats, setAudioCacheStats] = useState<AudioCacheStats>({
    count: 0,
    totalBytes: 0,
  });
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const { speak: speakWithLoading, isLoading: isSpeechLoading } = useSpeechPlayback();
  const auth = useAuthState();
  const driveSync = useDriveSyncStatus();
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleLoginAvailable = isGoogleLoginAvailable();
  // SYN-R08: estado da cópia remota exibido por dispositivo
  const [remoteInfo, setRemoteInfo] = useState<RemoteFileInfo | null>(null);
  const [manualSyncing, setManualSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.authenticated || !driveSync.enabled) {
      setRemoteInfo(null);
      return;
    }
    let active = true;
    void getRemoteStatus().then((info) => {
      if (active) setRemoteInfo(info);
    });
    return () => {
      active = false;
    };
  }, [auth.authenticated, driveSync.enabled, driveSync.lastSyncAt]);

  useEffect(() => {
    let active = true;
    void speechService.getCacheStats().then((stats) => {
      if (active) setAudioCacheStats(stats);
    });
    return () => {
      active = false;
    };
  }, []);

  // AUT-R01/AUT-R07: botão oficial do Google só aparece para usuário deslogado
  useEffect(() => {
    if (auth.authenticated || !googleLoginAvailable) return;
    const container = googleButtonRef.current;
    if (!container) return;
    void renderGoogleSignInButton(container).catch(() => {
      // GIS indisponível (bloqueio de script/rede): o aviso textual permanece
    });
  }, [auth.authenticated, googleLoginAvailable]);

  const refreshAudioCacheStats = async () => {
    const stats = await speechService.getCacheStats();
    setAudioCacheStats(stats);
  };

  const handleTestVoice = () => {
    speechService.configure({
      provider: preferences.ttsProvider,
      voice: preferences.ttsVoice,
      rate: preferences.ttsRate,
    });
    speakWithLoading('test-voice', 'knowledge, thorough, schedule, vocabulary');
    setTimeout(() => {
      void refreshAudioCacheStats();
    }, 1500);
  };

  const handleClearAudioCache = async () => {
    await speechService.clearCache();
    await refreshAudioCacheStats();
    setStatusMessage({
      type: 'ok',
      text: 'Cache local de áudios limpo com sucesso.',
    });
  };

  const handleDownloadSqlite = () => {
    try {
      const bytes = onExportSqlite();
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      const blob = new Blob([buffer], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lexico-${new Date().toISOString().slice(0, 10)}.sqlite`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatusMessage({
        type: 'ok',
        text: 'Backup (.sqlite) exportado com sucesso.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao exportar o backup.',
      });
    }
  };

  const handleSqliteFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const arrayBuffer = await file.arrayBuffer();
      await onImportSqlite(new Uint8Array(arrayBuffer));
      setStatusMessage({
        type: 'ok',
        text: 'Backup importado e progresso restaurado com sucesso.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Arquivo de backup inválido ou incompatível.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleDownloadJson = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lexico-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage({
      type: 'ok',
      text: 'Backup JSON exportado com sucesso.',
    });
  };

  const handleJsonFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      await onImportBackup(content);
      setStatusMessage({
        type: 'ok',
        text: 'Progresso restaurado a partir do arquivo JSON.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível importar este arquivo JSON.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleLoadDemo = () => {
    onLoadDemoData();
    setConfirmingReset(false);
    setStatusMessage({
      type: 'ok',
      text: 'Histórico de demonstração carregado (revisões semanais, mensais, aprendidas e revisar depois).',
    });
  };

  const handleConfirmReset = async () => {
    await onResetAllProgress();
    setConfirmingReset(false);
    setStatusMessage({
      type: 'ok',
      text: 'Progresso apagado. Ambiente limpo para um novo ciclo.',
    });
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Ajustes
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Personalize sua rotina de estudo, pronúncia e dados.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`mb-8 rounded-lg border px-4 py-3 text-xs font-medium ${
            statusMessage.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Preferências de rotina */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">
          Rotina de memorização
        </h2>

        <div className="mt-6 space-y-6 divide-y divide-slate-100">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Novas palavras por dia
              </p>
              <p className="text-xs text-slate-500">
                Recomendado: 5 palavras novas por dia para manter revisões leves.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
              {DAILY_GOAL_PRESETS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => onUpdatePreferences({ dailyNewGoal: goal })}
                  className={`cursor-pointer rounded-md px-3.5 py-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                    preferences.dailyNewGoal === goal
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {goal}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Nível das novas palavras
              </p>
              <p className="text-xs text-slate-500">
                Define de qual faixa de dificuldade saem as palavras novas do dia.
              </p>
            </div>
            <select
              value={preferences.activeLevelFilter}
              onChange={(e) =>
                onUpdatePreferences({
                  activeLevelFilter: e.target.value as DifficultyLevel | 'all',
                })
              }
              aria-label="Nível padrão das novas palavras"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#0F4C81] focus:outline-none"
            >
              <option value="basic">{DIFFICULTY_LABELS.basic} (A1–A2)</option>
              <option value="intermediate">
                {DIFFICULTY_LABELS.intermediate} (B1–B2)
              </option>
              <option value="advanced">{DIFFICULTY_LABELS.advanced} (C1–C2)</option>
              <option value="all">Todos os níveis</option>
            </select>
          </div>

          {/* TAG-R06: foco de domínio multi-seleção persistido com as preferências; revisões seguem globais (TAG-R05) */}
          <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Foco de domínio
              </p>
              <p className="text-xs text-slate-500">
                Palavras novas só dos contextos marcados (TI, jurídico…);
                nenhum marcado = todos. Revisões continuam globais.
              </p>
            </div>
            <div
              role="group"
              aria-label="Foco de domínio das palavras novas"
              className="flex w-fit max-w-xs flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              {DOMAIN_TAGS.map((tag) => {
                const active = preferences.domainFocus.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdatePreferences({
                        domainFocus: active
                          ? preferences.domainFocus.filter(
                              (id) => id !== tag.id,
                            )
                          : [...preferences.domainFocus, tag.id],
                      })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Direção do exercício
              </p>
              <p className="text-xs text-slate-500">
                Pratique compreensão (EN → PT) ou recordação ativa para inglês (PT →
                EN).
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onUpdatePreferences({ studyDirection: 'en-pt' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  preferences.studyDirection === 'en-pt'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN → PT
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ studyDirection: 'pt-en' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  preferences.studyDirection === 'pt-en'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PT → EN
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-6">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Pronúncia automática em inglês
              </p>
              <p className="text-xs text-slate-500">
                Reproduz o áudio da palavra automaticamente ao exibir ou revelar o
                termo em inglês.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.autoSpeak}
              onClick={() =>
                onUpdatePreferences({ autoSpeak: !preferences.autoSpeak })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
                preferences.autoSpeak ? 'bg-[#0F4C81]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                  preferences.autoSpeak ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-6">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Transcrição fonética ("como falar")
              </p>
              <p className="text-xs text-slate-500">
                Exibe a pronúncia aproximada em português abaixo das palavras em
                inglês (ex.: beautiful → /biú-ti-fôu/).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.showPronunciation}
              onClick={() =>
                onUpdatePreferences({
                  showPronunciation: !preferences.showPronunciation,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
                preferences.showPronunciation ? 'bg-[#0F4C81]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                  preferences.showPronunciation ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Aparência — STD-R15 */}
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">Aparência</h2>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Tamanho da fonte
            </p>
            <p className="text-xs text-slate-500">
              Aumenta texto e espaçamento em todas as telas — útil no celular.
            </p>
          </div>
          <div
            className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1"
            aria-label="Tamanho da fonte"
          >
            {FONT_SCALE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() =>
                  onUpdatePreferences({ fontScale: preset.value })
                }
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  preferences.fontScale === preset.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pronúncia Neural Edge TTS + Cache */}
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">Pronúncia</h2>
        <p className="mt-1 text-xs text-slate-500">
          Voz neural de alta qualidade para a pronúncia em inglês. Exige login
          com Google; sem sessão ou sem internet, usa a voz do navegador
          automaticamente.
        </p>

        <div className="mt-6 space-y-6 divide-y divide-slate-100">
          {/* AUT-R05/AUT-R07: a voz neural exige sessão; sem login o app usa a voz do navegador */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Login para voz neural
              </p>
              <p className="text-xs text-slate-500">
                {auth.authenticated
                  ? 'Voz neural liberada para esta sessão.'
                  : 'Entre com Google para usar a voz neural. Sem login, a pronúncia usa a voz do navegador.'}
              </p>
            </div>
            {auth.loading ? null : auth.authenticated ? (
              <div className="flex items-center gap-3">
                <span className="max-w-48 truncate text-xs text-slate-600">
                  {auth.email ?? 'sessão ativa'}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </button>
              </div>
            ) : googleLoginAvailable ? (
              <div ref={googleButtonRef} className="shrink-0" />
            ) : (
              <p className="text-xs text-slate-400">
                Login indisponível neste ambiente.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">Motor de voz</p>
              <p className="text-xs text-slate-500">
                Recomendado: Edge Neural para pronúncia fiel de inglês americano ou
                britânico.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onUpdatePreferences({ ttsProvider: 'edge' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  preferences.ttsProvider === 'edge'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Voz neural (online)
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ ttsProvider: 'browser' })}
                className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  preferences.ttsProvider === 'browser'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Navegador (offline)
              </button>
            </div>
          </div>

          {preferences.ttsProvider === 'edge' && (
            <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900">Voz neural</p>
                <p className="text-xs text-slate-500">
                  Escolha o sotaque e o timbre para os flashcards e dicionário.
                </p>
              </div>
              <select
                value={preferences.ttsVoice}
                onChange={(e) =>
                  onUpdatePreferences({
                    ttsVoice: e.target.value as EdgeTtsVoiceId,
                  })
                }
                aria-label="Voz neural do Edge TTS"
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#0F4C81] focus:outline-none"
              >
                {EDGE_TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} · {v.accent}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Velocidade da fala
              </p>
              <p className="text-xs text-slate-500">
                0.95× facilita perceber sílabas e consoantes finais em inglês.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
              {TTS_RATE_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onUpdatePreferences({ ttsRate: preset.value })}
                  className={`cursor-pointer rounded-md px-3.5 py-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                    preferences.ttsRate === preset.value
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-6">
            <button
              type="button"
              onClick={handleTestVoice}
              aria-busy={isSpeechLoading('test-voice')}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B3B66]"
            >
              {isSpeechLoading('test-voice') ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
              Testar pronúncia
            </button>

            <button
              type="button"
              onClick={() => void handleClearAudioCache()}
              disabled={audioCacheStats.count === 0}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Limpar cache de áudios
            </button>
          </div>
        </div>
      </div>


      {/* Sincronização Google Drive */}
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">Sincronização</h2>
        <p className="mt-1 text-xs text-slate-500">
          Guarda uma cópia do seu progresso num arquivo oculto do seu Google
          Drive, para continuar o estudo em outro dispositivo.
        </p>

        <div className="mt-6 space-y-6 divide-y divide-slate-100">
          {/* SYN-R05/R06: estado e controle da sync por dispositivo; sem login fica inativa */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Google Drive
              </p>
              <p className="text-xs text-slate-500">
                {auth.authenticated
                  ? driveSync.enabled
                    ? driveSync.lastSyncAt
                      ? `Ativa — última cópia em ${new Date(driveSync.lastSyncAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`
                      : 'Ativa — primeira cópia será enviada em instantes.'
                    : 'Inativa — ative para copiar o progresso ao seu Drive.'
                  : 'Entre com Google para sincronizar entre dispositivos.'}
              </p>
              {driveSync.lastError ? (
                <p className="mt-1 text-xs text-amber-700">
                  Última tentativa falhou: {driveSync.lastError}
                </p>
              ) : null}
            </div>
            {auth.authenticated ? (
              <button
                type="button"
                disabled={driveSync.syncing}
                onClick={() => {
                  if (driveSync.enabled) {
                    onDisableDriveSync();
                  } else {
                    void onEnableDriveSync().catch(() => {
                      // erro registrado no estado da sync e exibido acima
                    });
                  }
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-60 ${
                  driveSync.enabled
                    ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'border-[#0F4C81] bg-[#0F4C81] text-white hover:bg-[#0B3B66]'
                }`}
              >
                {driveSync.syncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {driveSync.syncing
                  ? 'Sincronizando…'
                  : driveSync.enabled
                    ? 'Desativar'
                    : 'Ativar'}
              </button>
            ) : null}
          </div>

          {/* SYN-R07: dispositivo principal prevalece em conflito de sync */}
          {auth.authenticated && driveSync.enabled ? (
            <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Dispositivo principal
                </p>
                <p className="text-xs text-slate-500">
                  {driveSync.primary
                    ? 'Este dispositivo mantém o progresso dele em caso de conflito.'
                    : 'Em conflito, este dispositivo recebe a cópia mais recente do Drive.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={driveSync.primary}
                onClick={() => setPrimaryDevice(!driveSync.primary)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  driveSync.primary
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white hover:bg-[#0B3B66]'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                {driveSync.primary ? 'Principal' : 'Definir como principal'}
              </button>
            </div>
          ) : null}

          {/* SYN-R08/R09: status por dispositivo + sincronização manual */}
          {auth.authenticated && driveSync.enabled ? (
            <div className="flex flex-col gap-3 pt-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    Estado da sincronização
                  </p>
                  <dl className="mt-1.5 space-y-1 text-xs text-slate-500">
                    <div className="flex gap-1.5">
                      <dt className="shrink-0 font-medium text-slate-600">Este dispositivo:</dt>
                      <dd>
                        última gravação{' '}
                        {driveSync.lastLocalWriteAt
                          ? new Date(driveSync.lastLocalWriteAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
                          : '—'}
                        {' · '}última cópia{' '}
                        {driveSync.lastSyncAt
                          ? new Date(driveSync.lastSyncAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
                          : '—'}
                      </dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt className="shrink-0 font-medium text-slate-600">Google Drive:</dt>
                      <dd>
                        {remoteInfo
                          ? `cópia de ${new Date(remoteInfo.exportedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${remoteInfo.itemCount != null ? ` · ${remoteInfo.itemCount.toLocaleString('pt-BR')} palavras` : ''}`
                          : 'sem cópia ainda'}
                      </dd>
                    </div>
                  </dl>
                  {syncResult ? (
                    <p className="mt-1.5 text-xs text-slate-600">{syncResult}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={driveSync.syncing || manualSyncing}
                  onClick={() => {
                    setManualSyncing(true);
                    setSyncResult(null);
                    void onSyncNow()
                      .then((result) =>
                        setSyncResult(
                          result === 'received'
                            ? 'Progresso do Drive importado neste dispositivo.'
                            : 'Cópia enviada ao Drive agora.',
                        ),
                      )
                      .catch(() =>
                        setSyncResult('Falha ao sincronizar — tente de novo.'),
                      )
                      .finally(() => setManualSyncing(false));
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  {manualSyncing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {manualSyncing ? 'Sincronizando…' : 'Sincronizar agora'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Backup e progresso */}
      <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Backup e progresso
          </h2>
          <span className="text-xs tabular-nums text-slate-500">
            {engineInfo.wordMemoryRows.toLocaleString('pt-BR')} palavras em
            acompanhamento
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Seu progresso fica salvo neste navegador. Exporte um backup para
          guardar ou transferir para outro dispositivo.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadSqlite}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B3B66]"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            Exportar backup (.sqlite)
          </button>

          <button
            type="button"
            onClick={() => sqliteInputRef.current?.click()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-800 whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Importar backup (.sqlite)
          </button>
          <input
            ref={sqliteInputRef}
            type="file"
            accept=".sqlite,.db,.sqlite3,application/x-sqlite3,application/octet-stream"
            onChange={handleSqliteFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar JSON
          </button>

          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Importar JSON
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleJsonFileChange}
            className="hidden"
          />
        </div>

        <div className="mt-10 border-t border-slate-100 pt-8">
          <h3 className="text-sm font-semibold text-slate-900">
            Demonstração e reinício
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Carregue um histórico de exemplo para testar as revisões, ou apague
            todo o progresso para recomeçar do zero.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#0F4C81]/30 bg-[#0F4C81]/5 px-4 text-xs font-medium text-[#0F4C81] whitespace-nowrap transition-colors hover:bg-[#0F4C81]/10"
            >
              Carregar dados de demonstração
            </button>

            {!confirmingReset ? (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-red-200 px-4 text-xs font-medium text-red-700 whitespace-nowrap transition-colors hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Apagar todo o progresso
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmReset()}
                  className="h-10 cursor-pointer rounded-lg bg-red-600 px-4 text-xs font-medium text-white whitespace-nowrap hover:bg-red-700"
                >
                  Confirmar limpeza total
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="h-10 cursor-pointer rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
