import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Volume2 } from 'lucide-react';
import {
  AudioSpritePlayer,
  SpriteManifest,
} from '../services/audioSprite';

function formatSeconds(seconds: number): string {
  return `${seconds.toFixed(1)}s`;
}

// AUD-R12: componente experimental órfão; sprites são infraestrutura isolada do fluxo de estudo
export const SpriteAudioTest: React.FC = () => {
  const player = useMemo(
    () => new AudioSpritePlayer('/audio/sprites/basic-001.json'),
    [],
  );
  const activeTimerRef = useRef<number | null>(null);
  const [manifest, setManifest] = useState<SpriteManifest | null>(null);
  const [activeWord, setActiveWord] = useState<string | null>(null);
  const [loadingWord, setLoadingWord] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    player
      .loadManifest()
      .then((loadedManifest) => {
        if (mounted) setManifest(loadedManifest);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Falha ao carregar o manifesto do audio sprite.',
        );
      });

    return () => {
      mounted = false;
      player.stop();
      if (activeTimerRef.current !== null) {
        window.clearTimeout(activeTimerRef.current);
      }
    };
  }, [player]);

  const clearActiveTimer = () => {
    if (activeTimerRef.current !== null) {
      window.clearTimeout(activeTimerRef.current);
      activeTimerRef.current = null;
    }
  };

  const handlePlay = async (word: string) => {
    setError(null);
    setLoadingWord(word);
    try {
      const duration = await player.playWord(word);
      clearActiveTimer();
      setActiveWord(word);
      activeTimerRef.current = window.setTimeout(
        () => setActiveWord(null),
        Math.ceil(duration * 1000) + 120,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Falha ao reproduzir trecho do audio sprite.',
      );
    } finally {
      setLoadingWord(null);
    }
  };

  const handleStop = () => {
    player.stop();
    clearActiveTimer();
    setActiveWord(null);
  };

  const totalDuration = manifest
    ? Math.max(...manifest.clips.map((clip) => clip.end))
    : 0;

  return (
    <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Teste de audio sprite (experimental)
        </h2>
        {manifest && (
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {manifest.clips.length} palavras · {formatSeconds(totalDuration)} · 1 MP3
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Um único arquivo MP3 contém as primeiras {manifest?.clips.length ?? 0} palavras
        do nível básico. Cada botão usa Web Audio API para tocar apenas o trecho
        mapeado pelo manifesto JSON, sem criar um arquivo de áudio por palavra.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {!manifest && !error && (
        <div className="mt-5 text-xs text-slate-500">
          Carregando manifesto do sprite…
        </div>
      )}

      {manifest && (
        <>
          <div className="mt-5 grid max-h-96 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-5">
            {manifest.clips.map((clip) => {
              const isActive = activeWord === clip.word;
              const isLoading = loadingWord === clip.word;
              return (
                <button
                  key={clip.word}
                  type="button"
                  onClick={() => void handlePlay(clip.word)}
                  disabled={isLoading}
                  className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 font-mono text-xs font-medium transition-colors disabled:cursor-wait disabled:opacity-70 ${
                    isActive
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-[#0F4C81]/50 hover:bg-[#0F4C81]/5 hover:text-[#0F4C81]'
                  }`}
                  title={`${formatSeconds(clip.start)}–${formatSeconds(clip.end)}`}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {clip.word}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleStop}
              disabled={!activeWord}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              Parar
            </button>
            <a
              href="/audio/sprites/basic-001.mp3"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#0F4C81] hover:underline"
            >
              Abrir MP3 completo
            </a>
            <a
              href="/audio/sprites/basic-001.json"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#0F4C81] hover:underline"
            >
              Ver manifesto JSON
            </a>
          </div>
        </>
      )}
    </div>
  );
};
