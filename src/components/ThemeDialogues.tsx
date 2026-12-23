import { useState } from 'react';
import { Eye, MessagesSquare } from 'lucide-react';
import { ThemeDialogue, ThemeDialogueLine } from '../data/studyThemes';
import { ThemeSpeakButton } from './ThemeSpeakButton';

// THM-R14: cada fala revela sua tradução PT-BR de forma independente, sem re-ocultar.
function DialogueLineRow({
  dialogueId,
  line,
  index,
}: {
  readonly dialogueId: string;
  readonly line: ThemeDialogueLine;
  readonly index: number;
}) {
  const [revealed, setRevealed] = useState(false);
  const lineRef = `${dialogueId}-line-${index + 1}`;

  return (
    <li className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#0F4C81]">
            {line.speaker}
          </span>
          <p className="mt-2 text-sm font-semibold leading-6 text-slate-900 [overflow-wrap:anywhere]">
            {line.en}
          </p>
        </div>
        {/* THM-R05: áudio por fala reutiliza o mesmo botão de spinner de itens/exemplos. */}
        <ThemeSpeakButton text={line.en} label={`Ouvir fala ${index + 1}: ${line.en}`} />
      </div>
      {revealed ? (
        <p
          data-testid={`${lineRef}-pt`}
          className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 [overflow-wrap:anywhere]"
        >
          {line.pt}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          aria-label={`Revelar tradução da fala ${index + 1} de ${line.speaker}`}
          className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          Mostrar tradução
        </button>
      )}
    </li>
  );
}

// THM-R14: mini-diálogos situacionais EN-PT com 4 a 8 falas e pelo menos dois interlocutores.
export function ThemeDialogues({ dialogues }: { readonly dialogues: readonly ThemeDialogue[] }) {
  if (dialogues.length === 0) return null;

  return (
    <section className="mt-10 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-label="Mini-diálogos situacionais">
      <div className="flex items-center gap-2">
        <MessagesSquare className="h-5 w-5 text-[#0F4C81]" />
        <h2 className="font-display text-2xl font-semibold text-slate-950">Mini-diálogos situacionais</h2>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Ouça cada fala em inglês e revele a tradução apenas quando quiser conferir.
      </p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {dialogues.map((dialogue) => (
          <article
            key={dialogue.id}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >
            <header className="border-b border-slate-100 bg-slate-50 px-4 py-3">
              <h3 className="font-display text-lg font-semibold text-slate-950 [overflow-wrap:anywhere]">
                {dialogue.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {dialogue.lines.length} falas neste diálogo
              </p>
            </header>
            <ul className="grid gap-3 p-4">
              {dialogue.lines.map((line, index) => (
                <DialogueLineRow
                  key={`${dialogue.id}-${index}-${line.speaker}`}
                  dialogueId={dialogue.id}
                  line={line}
                  index={index}
                />
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
