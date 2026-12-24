import React from 'react';
import { ChevronDown } from 'lucide-react';

interface LegalSection {
  readonly title: string;
  readonly body: readonly string[];
}

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    title: 'O que o app guarda',
    body: [
      'Seu progresso de estudo (palavras aprendidas, revisões, preferências) fica salvo apenas no seu dispositivo, em banco local (SQLite WebAssembly + IndexedDB). Nada disso é enviado a servidores nossos — não existe conta nem banco de dados do lado do app.',
    ],
  },
  {
    title: 'Login com Google (opcional)',
    body: [
      'O login com Google é opcional e serve para liberar a voz neural de pronúncia. Ao entrar, o Google nos envia seu e-mail e nome, usados apenas para criar um cookie de sessão (vy_session) válido por até 30 dias. Não guardamos senha nem acessamos outros dados da sua conta.',
    ],
  },
  {
    title: 'Sincronização com Google Drive (opcional)',
    body: [
      'Se você ativar a sincronização nos Ajustes, o app grava uma cópia do seu progresso num arquivo oculto na pasta de dados de aplicativo (appDataFolder) do seu próprio Google Drive — invisível na listagem normal do Drive. O escopo usado (drive.appdata) dá acesso somente a essa pasta, nunca aos seus arquivos.',
      'O conteúdo enviado é apenas o snapshot do progresso (palavras e estatísticas de estudo). Você pode desativar a sincronização a qualquer momento nos Ajustes; o arquivo remoto pode ser apagado pelo próprio Drive ou revogando o acesso do app na sua conta Google.',
    ],
  },
  {
    title: 'Pronúncia (TTS)',
    body: [
      'Para gerar a voz neural, o texto das palavras e frases é enviado à API de voz da Microsoft Edge através de uma função do próprio site. Os áudios gerados ficam em cache no seu dispositivo.',
    ],
  },
  {
    title: 'O que o app não faz',
    body: [
      'Não usamos analytics, rastreadores, cookies de terceiros ou publicidade. Não vendemos nem compartilhamos seus dados com ninguém.',
    ],
  },
  {
    title: 'Retenção e exclusão',
    body: [
      'Você pode apagar todo o progresso local em Ajustes → Apagar todo o progresso, ou limpando os dados do site no navegador. O cookie de sessão expira em 30 dias ou ao sair. O arquivo do Drive pode ser removido desativando a sincronização e excluindo o app na sua conta Google.',
    ],
  },
  {
    title: 'Contato',
    body: [
      'Dúvidas sobre privacidade: veritasyotser@gmail.com. Esta política pode ser atualizada; a versão vigente fica sempre nesta página.',
    ],
  },
];

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    title: 'O serviço',
    body: [
      'O VY Lexico é um aplicativo gratuito de estudo de vocabulário inglês-português, oferecido como está, sem garantias de disponibilidade ou de resultados de aprendizado.',
    ],
  },
  {
    title: 'Uso permitido',
    body: [
      'Uso pessoal e não comercial. O login com Google é opcional e necessário apenas para recursos que dependem dele (voz neural e sincronização). Não é permitido explorar, copiar em massa ou revender o conteúdo do dicionário e dos temas.',
    ],
  },
  {
    title: 'Conteúdo',
    body: [
      'O dicionário, os temas e os exemplos são curadoria editorial própria para fins educacionais. Traduções e exemplos podem conter imprecisões; o uso é por sua conta.',
    ],
  },
  {
    title: 'Serviços de terceiros',
    body: [
      'O app depende de serviços do Google (login e, opcionalmente, Google Drive) e da Microsoft (voz neural Edge TTS), cada um regido pelos próprios termos.',
    ],
  },
  {
    title: 'Mudanças e contato',
    body: [
      'Estes termos podem ser atualizados a qualquer momento; a versão vigente fica nesta página. Contato: veritasyotser@gmail.com.',
    ],
  },
];

const LegalDocument: React.FC<{
  title: string;
  intro: string;
  sections: readonly LegalSection[];
}> = ({ title, intro, sections }) => (
  <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
    <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
      {title}
    </h1>
    <p className="mt-2 text-sm text-slate-500">{intro}</p>
    <div className="mt-8 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
      {sections.map((section) => (
        <details key={section.title} className="group px-5 py-4 sm:px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
            {section.title}
            <ChevronDown
              className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          {section.body.map((paragraph, index) => (
            <p key={index} className="mt-2 text-sm leading-6 text-slate-600">
              {paragraph}
            </p>
          ))}
        </details>
      ))}
    </div>
    <p className="mt-10 text-xs text-slate-400">
      Última atualização: 24 de dezembro de 2026 · VY Lexico
    </p>
  </div>
);

export const PrivacyView: React.FC = () => (
  <LegalDocument
    title="Política de Privacidade"
    intro="O VY Lexico é offline-first: seu estudo mora no seu dispositivo. Esta página explica os poucos pontos em que dados saem dele — sempre por opção sua."
    sections={PRIVACY_SECTIONS}
  />
);

export const TermsView: React.FC = () => (
  <LegalDocument
    title="Termos de Uso"
    intro="Regras simples de uso do VY Lexico."
    sections={TERMS_SECTIONS}
  />
);
