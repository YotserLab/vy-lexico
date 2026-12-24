import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  History,
  Menu,
  Palette,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { countThemeItems, STUDY_THEMES, THEME_GROUPS } from '../data/studyThemes';
import type { StudyTheme, ThemeGroupId } from '../data/studyThemes';
import type { AppView } from '../services/appRoutes';

export type { AppView } from '../services/appRoutes';

export interface ThemeGroupSection {
  readonly groupId: ThemeGroupId;
  readonly groupTitle: string;
  readonly themes: readonly StudyTheme[];
}

// THM-R15: agrupa os temas na ordem declarada de THEME_GROUPS, omitindo grupos vazios.
export const groupThemesByGroup = (themes: readonly StudyTheme[]): readonly ThemeGroupSection[] =>
  THEME_GROUPS.flatMap((group) => {
    const inGroup = themes.filter((theme) => theme.group === group.id);
    return inGroup.length === 0
      ? []
      : [{ groupId: group.id, groupTitle: group.title, themes: inGroup }];
  });

interface TopBarProps {
  readonly activeView: AppView;
  readonly activeThemeId?: string | null;
  readonly pendingCount: number;
  readonly onNavigate: (view: AppView) => void;
  readonly onNavigateTheme: (themeId: string | null) => void;
}

const NAV_ITEMS: readonly { id: AppView; label: string; icon: LucideIcon }[] = [
  { id: 'study', label: 'Estudar', icon: GraduationCap },
  { id: 'dictionary', label: 'Dicionário', icon: BookOpen },
  { id: 'retention', label: 'Progresso', icon: TrendingUp },
  { id: 'past-verbs', label: 'Verbos', icon: History },
  { id: 'themes', label: 'Temas', icon: Palette },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  activeThemeId = null,
  pendingCount,
  onNavigate,
  onNavigateTheme,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopThemesOpen, setDesktopThemesOpen] = useState(false);
  const [mobileThemesOpen, setMobileThemesOpen] = useState(false);
  const desktopThemesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setDesktopThemesOpen(false);
    setMobileThemesOpen(false);
  }, [activeView, activeThemeId]);

  useEffect(() => {
    if (!desktopThemesOpen) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      if (!desktopThemesRef.current?.contains(event.target as Node)) {
        setDesktopThemesOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDesktopThemesOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [desktopThemesOpen]);

  const navigate = (view: AppView) => {
    setMobileMenuOpen(false);
    setDesktopThemesOpen(false);
    setMobileThemesOpen(false);
    onNavigate(view);
  };

  const navigateTheme = (themeId: string | null) => {
    setMobileMenuOpen(false);
    setDesktopThemesOpen(false);
    setMobileThemesOpen(false);
    onNavigateTheme(themeId);
  };

  const handlePrimaryAction = () => {
    if (activeView === 'study') {
      navigate('dictionary');
    } else {
      navigate('study');
    }
  };

  const desktopItemClass = (isActive: boolean) =>
    `relative flex-none cursor-pointer px-1 py-3 text-center text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F4C81] sm:px-3 ${
      isActive
        ? 'text-[#0F4C81] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:bg-[#0F4C81]'
        : 'text-slate-600 hover:text-slate-900'
    }`;

  // Itens mobile em cartões com ícone + chevron: leem como menu, não como texto solto
  const mobileItemClass = (isActive: boolean) =>
    `flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
      isActive
        ? 'border-[#0F4C81]/40 bg-blue-50 text-[#0F4C81]'
        : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950'
    }`;

  const mobileIconClass = (isActive: boolean) =>
    `h-5 w-5 shrink-0 ${isActive ? 'text-[#0F4C81]' : 'text-slate-400'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-0 lg:px-8">
        <div className="flex items-center justify-between gap-3 sm:contents">
          {/* Zona 1: Wordmark limpa em elemento único */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display shrink-0 cursor-pointer text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F4C81] sm:order-1"
          >
            VY Lexico
          </button>

          {/* Zona 3: Ação primária + instalação PWA quando disponível */}
          <div className="flex shrink-0 items-center gap-2.5 sm:order-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] sm:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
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

        {/* Zona 2: Links de navegação limpos em uma única linha no desktop */}
        <nav
          aria-label="Navegação principal"
          className="order-3 hidden items-center gap-0.5 sm:order-2 sm:flex sm:flex-1 sm:justify-center sm:gap-4 lg:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;

            if (item.id === 'themes') {
              return (
                <div key={item.id} ref={desktopThemesRef} className="relative flex-none">
                  <button
                    type="button"
                    onClick={() => setDesktopThemesOpen((open) => !open)}
                    aria-haspopup="menu"
                    aria-expanded={desktopThemesOpen}
                    aria-controls="desktop-themes-menu"
                    className={`${desktopItemClass(isActive)} inline-flex items-center gap-1.5`}
                  >
                    {item.label}
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${desktopThemesOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {desktopThemesOpen && (
                    <div
                      id="desktop-themes-menu"
                      role="menu"
                      aria-label="Temas de vocabulário"
                      className="absolute top-full left-1/2 z-40 mt-1 max-h-[calc(100vh-6rem)] w-72 -translate-x-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                    >
                      {/* THM-R11: dropdown desktop com hub e atalhos diretos para todos os temas */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => navigateTheme(null)}
                        className={`w-full cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
                          isActive && activeThemeId === null ? 'bg-blue-50 text-[#0F4C81]' : 'text-slate-700'
                        }`}
                      >
                        Todos os temas
                      </button>
                      <div className="my-2 border-t border-slate-100" />
                      {/* THM-R15: links organizados sob os cabeçalhos dos grupos na ordem de THEME_GROUPS */}
                      {groupThemesByGroup(STUDY_THEMES).map((section) => (
                        <div key={section.groupId}>
                          <div
                            aria-hidden="true"
                            className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase"
                          >
                            {section.groupTitle}
                          </div>
                          {section.themes.map((theme) => (
                            <button
                              key={theme.id}
                              type="button"
                              role="menuitem"
                              onClick={() => navigateTheme(theme.id)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
                                activeThemeId === theme.id ? 'bg-blue-50 text-[#0F4C81]' : 'text-slate-700'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span aria-hidden="true">{theme.emoji}</span>
                                <span className="truncate font-medium">{theme.title}</span>
                              </span>
                              <span className="shrink-0 text-xs text-slate-400">{countThemeItems(theme)}</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={desktopItemClass(isActive)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Menu de navegação mobile"
          className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-t border-slate-200 bg-white sm:hidden"
        >
          <div className="mx-auto grid max-w-6xl gap-1 px-4 py-3 sm:px-6 lg:px-8">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;

              if (item.id === 'themes') {
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => setMobileThemesOpen((open) => !open)}
                      aria-label={mobileThemesOpen ? 'Recolher lista de temas' : 'Expandir lista de temas'}
                      aria-expanded={mobileThemesOpen}
                      aria-controls="mobile-themes-list"
                      className={`${mobileItemClass(isActive)} w-full`}
                    >
                      <item.icon className={mobileIconClass(isActive)} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${mobileThemesOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {mobileThemesOpen && (
                      <div
                        id="mobile-themes-list"
                        className="mt-1 ml-4 grid min-w-0 gap-1 overflow-x-hidden border-l border-slate-200 pl-3"
                      >
                        {/* THM-R11: no mobile, a lista de temas expande dentro do menu hambúrguer */}
                        <button
                          type="button"
                          onClick={() => navigateTheme(null)}
                          className={`cursor-pointer border-b border-slate-100 px-3 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
                            isActive && activeThemeId === null
                              ? 'bg-blue-50 text-[#0F4C81]'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                          }`}
                        >
                          Todos os temas
                        </button>
                        {/* THM-R15: mesmos grupos do desktop, com rótulos claros e espaçamento mobile */}
                        {groupThemesByGroup(STUDY_THEMES).map((section) => (
                          <div key={section.groupId} className="grid min-w-0 gap-1">
                            <div
                              aria-hidden="true"
                              className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase"
                            >
                              {section.groupTitle}
                            </div>
                            {section.themes.map((theme) => (
                              <button
                                key={theme.id}
                                type="button"
                                onClick={() => navigateTheme(theme.id)}
                                className={`flex min-w-0 cursor-pointer items-center gap-2 border-b border-slate-100 px-3 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81] ${
                                  activeThemeId === theme.id
                                    ? 'bg-blue-50 text-[#0F4C81]'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                                }`}
                              >
                                <span aria-hidden="true">{theme.emoji}</span>
                                <span className="truncate">{theme.title}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={mobileItemClass(isActive)}
                >
                  <item.icon className={mobileIconClass(isActive)} aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0F4C81]' : 'text-slate-300'}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
};
