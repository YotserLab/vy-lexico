import { Loader2, Volume2 } from 'lucide-react';
import { useSpeechPlayback } from '../hooks/useSpeechPlayback';
import { speechService } from '../services/speechService';

// THM-R05: o spinner permanece até speechService resolver no início da reprodução.
export function ThemeSpeakButton({ text, label }: { readonly text: string; readonly label: string }) {
  const { speak, isLoading } = useSpeechPlayback();
  const loading = isLoading('speak');
  if (!speechService.isSupported) return null;

  return (
    <button
      type="button"
      onClick={() => speak('speak', text, 0.92)}
      aria-label={label}
      aria-busy={loading}
      title={label}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
