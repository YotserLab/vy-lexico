import { version as appVersion } from '../package.json';
import { DictionaryView } from './components/DictionaryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PastVerbsGuideView } from './components/PastVerbsGuideView';
import { RetentionView } from './components/RetentionView';
import { SettingsView } from './components/SettingsView';
import { StudyWorkspace } from './components/StudyWorkspace';
import { ThemesView } from './components/ThemesView';
import { TopBar } from './components/TopBar';
import { useEffect } from 'react';
import { useAppRouter } from './hooks/useAppRouter';
import { useStudyEngine } from './hooks/useStudyEngine';
import { initAuth } from './services/authService';

export default function App() {
  const { activeView, activeThemeId, navigateToView, navigateToTheme } = useAppRouter();
  const engine = useStudyEngine();

  // AUT-R04: resolve o estado da sessão uma vez na abertura do app
  useEffect(() => {
    void initAuth();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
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
          <>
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
              />
            )}

            {activeView === 'dictionary' && (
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
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>
            VY Lexico v{appVersion} · Dicionário EN–PT (
            {engine.catalog.stats.total.toLocaleString('pt-BR')} palavras em 3
            níveis)
          </span>
          <span>
            SQLite Wasm local · {engine.snapshot.preferences.dailyNewGoal} novas/dia
            · Semanal (1d, 3d, 7d) · Mensal (30d)
          </span>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
