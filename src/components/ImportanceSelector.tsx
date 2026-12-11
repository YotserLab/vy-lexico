import React from 'react';
import { Star } from 'lucide-react';
import { WordImportanceLevel } from '../domain/types';

interface ImportanceSelectorProps {
  readonly value: WordImportanceLevel;
  readonly onChange: (importance: WordImportanceLevel) => void;
  readonly compact?: boolean;
  readonly label?: string;
}

const LEVELS: readonly WordImportanceLevel[] = [1, 2, 3, 4, 5];

// IMP-R04: mesmo controle de importância reutilizado nas visões de estudo, dicionário e progresso
export const ImportanceSelector: React.FC<ImportanceSelectorProps> = ({
  value,
  onChange,
  compact = false,
  label,
}) => {
  return (
    <div className="inline-flex items-center gap-1.5" role="radiogroup" aria-label={label ?? 'Importância da palavra'}>
      {label && <span className="text-[11px] font-medium text-slate-500">{label}</span>}
      {LEVELS.map((level) => {
        const active = level <= value;
        return (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={level === value}
            aria-label={`Importância ${level} de 5`}
            title={`Importância ${level} de 5`}
            onClick={() => onChange(level)}
            className={`inline-flex cursor-pointer items-center justify-center rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F4C81] ${
              compact ? 'h-5 w-4' : 'h-7 w-5'
            } ${active ? 'text-amber-500 hover:text-amber-600' : 'text-slate-300 hover:text-amber-400'}`}
          >
            <Star
              className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}
              fill={active ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
};
