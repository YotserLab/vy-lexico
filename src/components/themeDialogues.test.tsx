import assert from 'node:assert/strict';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, test, vi } from 'vitest';
import { createElement } from 'react';
import { speechService } from '../services/speechService';
import { ThemeDialogue } from '../data/studyThemes';
import { ThemeDialogues } from './ThemeDialogues';
import { ThemesView } from './ThemesView';

// THM-R14: dados mockados exercitam múltiplos diálogos e interlocutores;
// o shape segue StudyTheme['dialogues'] de src/data/studyThemes.ts.
const mockDialogues: readonly ThemeDialogue[] = [
  {
    id: 'cafe-order',
    title: 'Ordering at the café',
    lines: [
      { speaker: 'Barista', en: 'Good morning! What can I get you?', pt: 'Bom dia! O que posso servir para você?' },
      { speaker: 'Customer', en: 'A large coffee, please.', pt: 'Um café grande, por favor.' },
      { speaker: 'Barista', en: 'Anything to eat with that?', pt: 'Algo para comer junto?' },
      { speaker: 'Customer', en: 'Yes, a cheese bread.', pt: 'Sim, um pão de queijo.' },
      { speaker: 'Barista', en: 'That will be twelve reais.', pt: 'Vai ficar doze reais.' },
    ],
  },
  {
    id: 'bus-stop',
    title: 'Asking at the bus stop',
    lines: [
      { speaker: 'Passenger', en: 'Does this bus go downtown?', pt: 'Este ônibus vai para o centro?' },
      { speaker: 'Driver', en: 'Yes, hop on.', pt: 'Sim, pode subir.' },
      { speaker: 'Passenger', en: 'How much is the fare?', pt: 'Quanto é a passagem?' },
      { speaker: 'Driver', en: 'Four fifty.', pt: 'Quatro e cinquenta.' },
    ],
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDialogues(dialogues: readonly ThemeDialogue[] = mockDialogues) {
  return render(createElement(ThemeDialogues, { dialogues }));
}

test('THM-R14: títulos de diálogo e falas em inglês com interlocutores renderizam', () => {
  const view = renderDialogues();
  assert.ok(view.getByText('Mini-diálogos situacionais'), 'seção de diálogos renderiza');
  assert.ok(view.getByText('Ordering at the café'), 'título do primeiro diálogo');
  assert.ok(view.getByText('Asking at the bus stop'), 'título do segundo diálogo');
  assert.ok(view.getByText('Good morning! What can I get you?'), 'fala em inglês visível');
  assert.ok(view.getByText('5 falas neste diálogo'), 'contagem de falas do diálogo 1');
  assert.ok(view.getByText('4 falas neste diálogo'), 'contagem de falas do diálogo 2');
});

test('THM-R14: múltiplos interlocutores aparecem como rótulo de cada fala', () => {
  const view = renderDialogues();
  const cafe = view.getByText('Ordering at the café').closest('article');
  assert.ok(cafe, 'artigo do diálogo do café');
  assert.ok(within(cafe).getAllByText('Barista').length >= 2, 'Barista aparece em várias falas');
  assert.ok(within(cafe).getAllByText('Customer').length >= 1, 'Customer aparece como segundo interlocutor');
  const bus = view.getByText('Asking at the bus stop').closest('article');
  assert.ok(bus, 'artigo do diálogo do ônibus');
  assert.ok(within(bus).getAllByText('Passenger').length >= 2, 'Passenger rotulado em várias falas');
  assert.ok(within(bus).getAllByText('Driver').length >= 2, 'Driver rotulado como segundo interlocutor');
});

test('THM-R14: traduções PT-BR começam ocultas e cada clique revela apenas a própria fala', () => {
  const view = renderDialogues();
  assert.equal(view.queryByText('Bom dia! O que posso servir para você?'), null, 'pt da fala 1 oculto');
  assert.equal(view.queryByText('Um café grande, por favor.'), null, 'pt da fala 2 oculto');
  assert.equal(view.queryByText('Sim, um pão de queijo.'), null, 'pt da fala 4 oculto');

  fireEvent.click(view.getByLabelText('Revelar tradução da fala 2 de Customer'));
  assert.ok(view.getByText('Um café grande, por favor.'), 'tradução da fala 2 revelada');
  assert.equal(view.queryByText('Bom dia! O que posso servir para você?'), null, 'fala 1 continua oculta');
  assert.equal(view.queryByText('Sim, um pão de queijo.'), null, 'fala 4 continua oculta');
  assert.equal(view.queryByText('Este ônibus vai para o centro?'), null, 'diálogo vizinho intacto');

  fireEvent.click(view.getByLabelText('Revelar tradução da fala 1 de Barista'));
  assert.ok(view.getByText('Bom dia! O que posso servir para você?'), 'fala 1 revelada depois');
  assert.ok(view.getByText('Um café grande, por favor.'), 'fala 2 permanece revelada, sem re-ocultar');
});

test('THM-R05: áudio por fala usa aria-label e spinner com aria-busy até a reprodução começar', async () => {
  Object.defineProperty(window, 'speechSynthesis', {
    value: {},
    configurable: true,
  });
  let resolveSpeak: () => void = () => {};
  const speakPromise = new Promise<void>((resolve) => {
    resolveSpeak = resolve;
  });
  const speakSpy = vi.spyOn(speechService, 'speakEnglish').mockImplementation(() => speakPromise);
  const view = renderDialogues();

  const button = view.getByLabelText('Ouvir fala 1: Good morning! What can I get you?');
  assert.ok(button, 'botão de áudio da fala existe com aria-label descritivo');
  fireEvent.click(button);
  assert.equal(speakSpy.mock.calls[0]?.[0], 'Good morning! What can I get you?', 'speechService recebe o texto da fala');
  assert.equal(button.getAttribute('aria-busy'), 'true');
  assert.ok(button.querySelector('svg.animate-spin'), 'spinner visível durante o fetch/cache');

  await act(async () => {
    resolveSpeak();
    await speakPromise;
  });
  assert.equal(button.getAttribute('aria-busy'), 'false');
  assert.equal(button.querySelector('svg.animate-spin'), null, 'spinner some quando o áudio começa');
});

test('THM-R14: lista vazia de diálogos não renderiza a seção', () => {
  const view = renderDialogues([]);
  assert.equal(view.queryByText('Mini-diálogos situacionais'), null, 'seção vazia não aparece');
});

test('THM-R14: temas visuais sem diálogos não mostram a seção na subpágina de detalhe', () => {
  const view = render(
    createElement(ThemesView, { activeThemeId: 'frutas', onOpenTheme: vi.fn() }),
  );
  assert.equal(view.queryByText('Mini-diálogos situacionais'), null, 'tema visual sem dialogues não renderiza seção vazia');
});

test('THM-R12/THM-R14: tema editorial real de rotinas renderiza mini-diálogo situacional', () => {
  const view = render(
    createElement(ThemesView, { activeThemeId: 'rotina-diaria', onOpenTheme: vi.fn() }),
  );
  assert.ok(view.getByText('Mini-diálogos situacionais'), 'seção de diálogos aparece no tema editorial');
  assert.ok(view.getByText('Cedo demais?'), 'diálogo real de rotina-diaria renderiza');
  assert.ok(view.getByText('Did you wake up early today?'), 'fala em inglês do diálogo real');
  assert.equal(
    view.queryByText('Você acordou cedo hoje?'),
    null,
    'tradução PT-BR do diálogo real começa oculta',
  );
});
