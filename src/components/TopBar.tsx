import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import type { AppView } from '../services/appRoutes';

export type { AppView } from '../services/appRoutes';

interface TopBarProps {
  readonly activeView: AppView;
  readonly pendingCount: number;
  readonly onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: readonly { id: AppView; label: string }[] = [
  { id: 'study', label: 'Estudar' },
  { id: 'dictionary', label: 'Dicionário' },
  { id: 'retention', label: 'Progresso' },
  { id: 'settings', label: 'Ajustes' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  pendingCount,
  onNavigate,
}) => {
  const handlePrimaryAction = () => {
    if (activeView === 'study') {
      onNavigate('dictionary');
    } else {
      onNavigate('study');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-0 lg:px-8">
        <div className="flex items-center justify-between gap-3 sm:contents">
          {/* Zona 1: Wordmark limpa em elemento único */}
          <button
            type="button"
            onClick={() => onNavigate('study')}
            className="font-display shrink-0 cursor-pointer text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F4C81] sm:order-1"
          >
            VY Lexico
          </button>

          {/* Zona 3: Ação primária + instalação PWA quando disponível */}
          <div className="flex shrink-0 items-center gap-2.5 sm:order-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="hidden shrink-0 cursor-pointer rounded-lg bg-[#0F4C81] px-4 py-2 text-sm font-medium text-white whitespace-nowrap transition-colors duration-150 hover:bg-[#0B3B66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] sm:inline-flex"
            >
              {activeView === 'study'
                ? 'Explorar dicionário'
                : pendingCount > 0
                  ? `Estudar (${pendingCount})`
                  : 'Sessão de hoje'}
            </button>
          </div>
        </div>

        {/* Zona 2: Links de navegação limpos em uma única linha */}
        <nav
          aria-label="Navegação principal"
          className="order-3 flex items-center gap-0.5 overflow-x-auto sm:order-2 sm:flex-1 sm:justify-center sm:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex-1 cursor-pointer px-1 py-3 text-center text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F4C81] sm:flex-none sm:px-3.5 ${
                  isActive
                    ? 'text-[#0F4C81] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:bg-[#0F4C81]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
