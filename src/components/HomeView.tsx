import React from 'react';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  History,
  LayoutGrid,
  WifiOff,
} from 'lucide-react';
import type { AppView } from '../services/appRoutes';

interface HomeViewProps {
  readonly totalWords: number;
  readonly onNavigate: (view: AppView) => void;
}

interface HomeLink {
  readonly view: AppView;
  readonly title: string;
  readonly description: string;
  readonly icon: React.ReactNode;
}

// SEO-R02: landing pública com a proposta do app e links para as áreas principais
export const HomeView: React.FC<HomeViewProps> = ({
  totalWords,
  onNavigate,
}) => {
  const links: readonly HomeLink[] = [
    {
      view: 'study',
      title: 'Estudar agora',
      description:
        'Sessão diária com repetição espaçada semanal e revisão mensal.',
      icon: <GraduationCap className="h-6 w-6" aria-hidden="true" />,
    },
    {
      view: 'dictionary',
      title: 'Dicionário EN–PT',
      description: `${totalWords.toLocaleString('pt-BR')} palavras em 3 níveis, com pronúncia e exemplos.`,
      icon: <BookOpen className="h-6 w-6" aria-hidden="true" />,
    },
    {
      view: 'themes',
      title: 'Temas de vocabulário',
      description: 'Listas temáticas para situações do dia a dia.',
      icon: <LayoutGrid className="h-6 w-6" aria-hidden="true" />,
    },
    {
      view: 'past-verbs',
      title: 'Verbos no passado',
      description: 'Guia de regulares e irregulares com exemplos EN–PT.',
      icon: <History className="h-6 w-6" aria-hidden="true" />,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-widest text-[#0F4C81] uppercase">
          Dicionário e memória EN–PT
        </p>
        <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          Inglês que fica na memória
        </h1>
        <p className="mt-5 text-base leading-7 text-slate-600 sm:text-lg">
          O VY Lexico combina um dicionário inglês-português com{' '}
          {totalWords.toLocaleString('pt-BR')} palavras em 3 níveis e um
          estudo diário de poucos minutos com repetição espaçada — novas
          palavras na primeira semana, revisão mensal para fixar.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('study')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B3B66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            Começar a estudar
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dictionary')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#0F4C81] hover:text-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            Explorar o dicionário
          </button>
        </div>
        <p className="mt-6 inline-flex items-center gap-2 text-xs text-slate-500">
          <WifiOff className="h-4 w-4" aria-hidden="true" />
          Funciona offline — seu progresso fica salvo no próprio navegador.
        </p>
      </section>

      <section className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((link) => (
          <button
            key={link.view}
            type="button"
            onClick={() => onNavigate(link.view)}
            className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#0F4C81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#0F4C81]">
              {link.icon}
            </span>
            <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              {link.title}
              <ArrowRight
                className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F4C81]"
                aria-hidden="true"
              />
            </span>
            <span className="mt-1.5 block text-xs leading-5 text-slate-500">
              {link.description}
            </span>
          </button>
        ))}
      </section>
    </div>
  );
};
