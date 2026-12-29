import { version as appVersion } from '../package.json';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TopBar } from './components/TopBar';
import { lazy, Suspense, useEffect } from 'react';
import { useAppRouter } from './hooks/useAppRouter';
import { useStudyEngine } from './hooks/useStudyEngine';
import {
  disableDriveSync,
  enableDriveSync,
  pullIfNewer,
  pushNow,
} from './services/driveSync';
import { initAuth } from './services/authService';
import { applyFontScale } from './services/fontScale';

// SEO-R12: code splitting por rota — cada view vira um chunk carregado sob demanda
const HomeView = lazy(() =>
  import('./components/HomeView').then((m) => ({ default: m.HomeView })),
);
const StudyWorkspace = lazy(() =>
  import('./components/StudyWorkspace').then((m) => ({
    default: m.StudyWorkspace,
  })),
);
const DictionaryView = lazy(() =>
  import('./components/DictionaryView').then((m) => ({
    default: m.DictionaryView,
  })),
);
const DictionaryIndexView = lazy(() =>
  import('./components/DictionaryIndexView').then((m) => ({
    default: m.DictionaryIndexView,
  })),
);
const RetentionView = lazy(() =>
  import('./components/RetentionView').then((m) => ({
    default: m.RetentionView,
  })),
);
const ThemesView = lazy(() =>
  import('./components/ThemesView').then((m) => ({ default: m.ThemesView })),
);
const PastVerbsGuideView = lazy(() =>
  import('./components/PastVerbsGuideView').then((m) => ({
    default: m.PastVerbsGuideView,
  })),
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({
    default: m.SettingsView,
  })),
);
const PrivacyView = lazy(() =>
  import('./components/LegalView').then((m) => ({ default: m.PrivacyView })),
);
const TermsView = lazy(() =>
  import('./components/LegalView').then((m) => ({ default: m.TermsView })),
);

// SEO-R02/SEO-R09: áreas internas e rotas desconhecidas marcam noindex no cliente;
// o HTML inicial já sai noindex do shell estático
const PUBLIC_VIEWS: ReadonlySet<string> = new Set([
  'home',
  'dictionary',
  'past-verbs',
  'themes',
]);

export default function App() {
  const {
    activeView,
    activeThemeId,
    activeDictionaryLevel,
    activeDictionaryLetter,
    navigateToView,
    navigateToTheme,
    navigateToDictionaryIndex,
    navigateToDictionaryLevel,
  } = useAppRouter();
  const engine = useStudyEngine();

  // AUT-R04: resolve o estado da sessão uma vez na abertura do app
  useEffect(() => {
    void initAuth();
  }, []);

  // STD-R15: aplica a escala tipográfica no elemento raiz — todos os rem escalam juntos
  useEffect(() => {
    applyFontScale(engine.snapshot.preferences.fontScale);
  }, [engine.snapshot.preferences.fontScale]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      {!PUBLIC_VIEWS.has(activeView) && (
        <meta name="robots" content="noindex" />
      )}
      <TopBar
        activeView={activeView}
        activeThemeId={activeThemeId}
        pendingCount={engine.sessionQueue.length}
        onNavigate={navigateToView}
        onNavigateTheme={navigateToTheme}
      />

      <main className="flex-1">
        {!engine.isReady ? (
          <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:px-8">
            <p className="text-sm font-medium text-slate-700">
              Inicializando banco SQLite local...
            </p>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:px-8">
                <p className="text-sm font-medium text-slate-500">
                  Carregando página...
                </p>
              </div>
            }
          >
            {engine.initError && (
              <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
                <div
                  role="alert"
                  className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
                >
                  Aviso ao abrir o banco local: {engine.initError}
                </div>
              </div>
            )}

            {activeView === 'home' && (
              <HomeView
                totalWords={engine.catalog.stats.total}
                onNavigate={navigateToView}
              />
            )}

            {activeView === 'notfound' && (
              <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8">
                  <h1 className="font-display text-3xl font-semibold text-slate-950">
                    Página não encontrada
                  </h1>
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    O endereço acessado não corresponde a nenhuma página do VY
                    Lexico.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToView('home')}
                    className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B3B66]"
                  >
                    Voltar ao início
                  </button>
                </div>
              </div>
            )}

            {activeView === 'study' && (
              <StudyWorkspace
                sessionQueue={engine.sessionQueue}
                metrics={engine.metrics}
                preferences={engine.snapshot.preferences}
                strategy={engine.strategy}
                todayIso={engine.todayIso}
                onSubmitReview={engine.submitReview}
                onMarkAsKnown={engine.markAsKnown}
                onToggleReviewLater={engine.toggleReviewLater}
                onStudyReviewLater={engine.studyReviewLaterWords}
                onReshuffleSession={engine.reshuffleSession}
                onUpdatePreferences={engine.updatePreferences}
                onRequestExtraWords={engine.requestExtraWords}
                onOpenDictionary={() => navigateToView('dictionary')}
                onOpenSettings={() => navigateToView('settings')}
                importanceByWordId={engine.snapshot.importanceByWordId}
                onSetWordImportance={engine.setWordImportance}
                practicableCount={engine.practicableCount}
                practice={engine.practice}
                onStartPractice={engine.startPractice}
                onAdvancePractice={engine.advancePractice}
                onEndPractice={engine.endPractice}
              />
            )}

            {activeView === 'dictionary' &&
              (activeDictionaryLetter || activeDictionaryLevel) && (
                <DictionaryIndexView
                  letter={activeDictionaryLetter}
                  levelSlug={activeDictionaryLevel}
                  catalog={engine.catalog}
                  onOpenSearch={(term) =>
                    navigateToView(
                      'dictionary',
                      `?busca=${encodeURIComponent(term)}`,
                    )
                  }
                  onOpenDictionary={() => navigateToView('dictionary')}
                  onOpenLetter={navigateToDictionaryIndex}
                  onOpenLevel={navigateToDictionaryLevel}
                />
              )}

            {activeView === 'dictionary' &&
              !activeDictionaryLetter &&
              !activeDictionaryLevel && (
              <DictionaryView
                catalog={engine.catalog}
                records={engine.snapshot.records}
                queuedWordIds={engine.snapshot.queuedWordIds}
                reviewLaterCount={engine.metrics.reviewLaterCount}
                strategy={engine.strategy}
                todayIso={engine.todayIso}
                onQueueWord={engine.queueWordForToday}
                onRemoveQueuedWord={engine.removeQueuedWord}
                onToggleLearned={engine.toggleLearned}
                onToggleReviewLater={engine.toggleReviewLater}
                onStudyReviewLater={engine.studyReviewLaterWords}
                onGoToStudy={() => navigateToView('study')}
                importanceByWordId={engine.snapshot.importanceByWordId}
                onSetWordImportance={engine.setWordImportance}
              />
            )}

            {activeView === 'retention' && (
              <RetentionView
                catalog={engine.catalog}
                records={engine.snapshot.records}
                dailyLogs={engine.snapshot.dailyLogs}
                metrics={engine.metrics}
                strategy={engine.strategy}
                todayIso={engine.todayIso}
                onToggleLearned={engine.toggleLearned}
                onToggleReviewLater={engine.toggleReviewLater}
                onStudyReviewLater={engine.studyReviewLaterWords}
                onGoToStudy={() => navigateToView('study')}
                importanceByWordId={engine.snapshot.importanceByWordId}
                onSetWordImportance={engine.setWordImportance}
              />
            )}

            {activeView === 'past-verbs' && <PastVerbsGuideView />}

            {activeView === 'themes' && (
              <ThemesView activeThemeId={activeThemeId} onOpenTheme={navigateToTheme} />
            )}

            {activeView === 'privacy' && <PrivacyView />}

            {activeView === 'terms' && <TermsView />}

            {activeView === 'settings' && (
              <SettingsView
                preferences={engine.snapshot.preferences}
                engineInfo={engine.engineInfo}
                onUpdatePreferences={engine.updatePreferences}
                onExportSqlite={engine.exportSqliteBinary}
                onImportSqlite={engine.importSqliteBinary}
                onExportBackup={engine.exportBackupJson}
                onImportBackup={engine.importBackupJson}
                onLoadDemoData={engine.loadDemoData}
                onResetAllProgress={engine.resetAllProgress}
                onEnableDriveSync={() => enableDriveSync(engine.snapshot)}
                onDisableDriveSync={disableDriveSync}
                onSyncNow={async () => {
                  const remote = await pullIfNewer(true);
                  if (remote) {
                    await engine.mergeRemoteSnapshot(remote);
                    return 'merged';
                  }
                  await pushNow(engine.snapshot, true);
                  return 'sent';
                }}
              />
            )}
          </Suspense>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>
            VY Lexico v{appVersion} · Dicionário EN–PT (
            {engine.catalog.stats.total.toLocaleString('pt-BR')} palavras em 3
            níveis)
          </span>
          <span className="flex items-center gap-4">
            <a
              href="/privacidade"
              onClick={(e) => {
                e.preventDefault();
                navigateToView('privacy');
              }}
              className="hover:text-slate-700"
            >
              Privacidade
            </a>
            <a
              href="/termos"
              onClick={(e) => {
                e.preventDefault();
                navigateToView('terms');
              }}
              className="hover:text-slate-700"
            >
              Termos
            </a>
          </span>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
