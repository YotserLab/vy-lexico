import type { StudyTheme, ThemeDialogue, ThemeExample, ThemeItem, ThemeItemKind, ThemeSection } from '../studyThemes';

const item = (en: string, pt: string, emoji: string, kind: ThemeItemKind, note?: string): ThemeItem => ({
  en,
  pt,
  emoji,
  kind,
  ...(note ? { note } : {}),
});

const section = (id: string, title: string, items: readonly ThemeItem[]): ThemeSection => ({
  id,
  title,
  items,
});

const example = (en: string, pt: string): ThemeExample => ({ en, pt });

const dialogue = (
  id: string,
  title: string,
  lines: readonly { speaker: string; en: string; pt: string }[],
): ThemeDialogue => ({ id, title, lines });

// THM-R12c: os temas do grupo consumo usam assetStatus emoji-first, sem assets gerados.
const consumptionTheme = (theme: Omit<StudyTheme, 'group' | 'assetStatus'>): StudyTheme => ({
  ...theme,
  group: 'consumo',
  assetStatus: 'emoji-first',
});

// THM-R12c/THM-R13/THM-R14: lote editorial do grupo consumo — interações de restaurante,
// compras/serviços, banco/dinheiro/documentos e cidade/serviços. O foco é a interação
// (pedir, pagar, trocar, abrir conta), não vocabulário de comida/bebida, evitando
// duplicação com outros temas.
// THM-R13: todo item declara kind explícito, majoritariamente action/expression.
export const CONSUMPTION_THEMES: readonly StudyTheme[] = [
  consumptionTheme({
    id: 'restaurante-refeicoes',
    title: 'Restaurante e refeições',
    subtitle: 'Interações completas de restaurante: reservar, pedir, pagar e avaliar o serviço.',
    emoji: '🍽️',
    gradientClass: 'from-orange-500 to-amber-400',
    sections: [
      section('chegada-mesa', 'Chegada e mesa', [
        item('a table for two, please', 'uma mesa para dois, por favor', '🪑', 'expression'),
        item('Do you have a reservation?', 'Você tem reserva?', '📅', 'expression'),
        item('I booked a table under Silva.', 'Reservei uma mesa no nome Silva.', '📝', 'expression'),
        item('Could we sit near the window?', 'Podemos sentar perto da janela?', '🪟', 'expression'),
        item('Is this seat taken?', 'Este lugar está ocupado?', '💺', 'expression'),
      ]),
      section('pedido', 'Pedido', [
        item('Could we see the menu?', 'Podemos ver o cardápio?', '📖', 'expression'),
        item('What do you recommend?', 'O que você recomenda?', '👨‍🍳', 'expression'),
        item("I'll have the grilled salmon.", 'Eu vou querer o salmão grelhado.', '🐟', 'expression'),
        item('Could we have some more water?', 'Pode trazer mais água?', '💧', 'expression'),
        item('to order dessert', 'pedir a sobremesa', '🍰', 'action'),
        item('Is this dish spicy?', 'Este prato é apimentado?', '🌶️', 'expression'),
        item("I'm allergic to nuts.", 'Sou alérgico a nozes.', '⚠️', 'expression'),
      ]),
      section('conta-pagamento', 'Conta e pagamento', [
        item('Could we have the check, please?', 'Pode trazer a conta, por favor?', '🧾', 'expression'),
        item('to split the bill', 'dividir a conta', '➗', 'action'),
        item('Can I pay by card?', 'Posso pagar com cartão?', '💳', 'expression'),
        item('to leave a tip', 'deixar uma gorjeta', '💵', 'action'),
        item('Is the service included?', 'O serviço está incluído?', '🤔', 'expression'),
        item('Keep the change.', 'Fique com o troco.', '🪙', 'expression'),
      ]),
    ],
    examples: [
      example('We asked for a table for two near the window.', 'Pedimos uma mesa para dois perto da janela.'),
      example('The waiter recommended the dish of the day.', 'O garçom recomendou o prato do dia.'),
      example('They split the bill and left a generous tip.', 'Eles dividiram a conta e deixaram uma gorjeta generosa.'),
      example('Could you bring us the check when you have a moment?', 'Pode trazer a conta quando tiver um momento?'),
    ],
    dialogues: [
      dialogue('no-restaurante', 'No restaurante', [
        { speaker: 'Waiter', en: 'Good evening! Do you have a reservation?', pt: 'Boa noite! Vocês têm reserva?' },
        { speaker: 'Customer', en: 'Yes, a table for two under Silva.', pt: 'Sim, uma mesa para dois no nome Silva.' },
        { speaker: 'Waiter', en: 'Right this way. Here are the menus.', pt: 'Por aqui. Aqui estão os cardápios.' },
        { speaker: 'Customer', en: 'Thank you. What do you recommend?', pt: 'Obrigado. O que você recomenda?' },
        { speaker: 'Waiter', en: 'The grilled salmon is very popular tonight.', pt: 'O salmão grelhado está muito pedido hoje.' },
        { speaker: 'Customer', en: "Sounds good. I'll have that, please.", pt: 'Parece ótimo. Vou querer esse, por favor.' },
      ]),
    ],
    practicePrompt:
      'Act as a restaurant waiter in an English-speaking country. Start by seating me, then take my order step by step. Use phrases like "a table for two", "What do you recommend?" and "the check, please". After each of my replies, correct my English and suggest a more natural alternative.',
  }),
  consumptionTheme({
    id: 'compras-servicos',
    title: 'Compras e serviços',
    subtitle: 'Lojas e serviços: preços, descontos, provar roupas, trocas e devoluções.',
    emoji: '🛍️',
    gradientClass: 'from-fuchsia-500 to-pink-400',
    sections: [
      section('na-loja', 'Na loja', [
        item("I'm just looking, thanks.", 'Estou só olhando, obrigado.', '👀', 'expression'),
        item('How much is this?', 'Quanto custa isso?', '🏷️', 'expression'),
        item('Is this on sale?', 'Isto está em promoção?', '🔖', 'expression'),
        item('Can I try this on?', 'Posso experimentar?', '👕', 'expression'),
        item('Where is the fitting room?', 'Onde fica o provador?', '🚪', 'expression'),
        item('Do you have this in a smaller size?', 'Você tem um tamanho menor?', '📏', 'expression'),
      ]),
      section('precos-descontos', 'Preços e descontos', [
        item('to ask for a discount', 'pedir um desconto', '💲', 'action'),
        item('Is there a student discount?', 'Tem desconto para estudante?', '🎓', 'expression'),
        item("That's too expensive for me.", 'Isso é caro demais para mim.', '💸', 'expression'),
        item('to compare prices', 'comparar preços', '⚖️', 'action'),
        item('It comes with a warranty.', 'Vem com garantia.', '📜', 'expression'),
      ]),
      section('pagamento-trocas', 'Pagamento, trocas e devoluções', [
        item('to pay in installments', 'pagar parcelado', '📆', 'action'),
        item('Can I get a receipt?', 'Posso ter o recibo?', '🧾', 'expression'),
        item('to return an item', 'devolver um produto', '↩️', 'action'),
        item('to exchange for a different size', 'trocar por outro tamanho', '🔄', 'action'),
        item('I would like a refund.', 'Gostaria de um reembolso.', '💰', 'expression'),
        item('to schedule a repair service', 'agendar um serviço de reparo', '🔧', 'action'),
      ]),
    ],
    examples: [
      example("I'm just looking, thanks — I'll let you know if I need help.", 'Estou só olhando, obrigado — aviso se precisar de ajuda.'),
      example('She tried on three jackets before choosing one.', 'Ela experimentou três jaquetas antes de escolher uma.'),
      example('The store exchanged the shirt for a bigger size without any problem.', 'A loja trocou a camisa por um tamanho maior sem problema.'),
      example('He returned the headphones and got a full refund.', 'Ele devolveu os fones e recebeu reembolso total.'),
    ],
    dialogues: [
      dialogue('na-loja-de-roupas', 'Na loja de roupas', [
        { speaker: 'Shop assistant', en: 'Hi there! Can I help you find anything?', pt: 'Oi! Posso ajudar a encontrar algo?' },
        { speaker: 'Customer', en: "I'm just looking for now, thanks.", pt: 'Estou só olhando por enquanto, obrigado.' },
        { speaker: 'Shop assistant', en: 'No problem. Everything on that rack is on sale.', pt: 'Sem problema. Tudo naquela arara está em promoção.' },
        { speaker: 'Customer', en: 'Oh, nice. Can I try this jacket on?', pt: 'Ah, legal. Posso experimentar esta jaqueta?' },
        { speaker: 'Shop assistant', en: 'Of course. The fitting room is at the back.', pt: 'Claro. O provador fica no fundo.' },
        { speaker: 'Customer', en: 'It fits well. Is there a discount for paying in cash?', pt: 'Serviu bem. Tem desconto para pagamento à vista?' },
        { speaker: 'Shop assistant', en: 'Yes, ten percent off for cash payments.', pt: 'Sim, dez por cento de desconto à vista.' },
      ]),
    ],
    practicePrompt:
      'Act as a shop assistant in a clothing store. Greet me, offer help, and answer my questions about prices, discounts, sizes and the fitting room. Then role-play a return or exchange. Correct my English after each reply and teach me one more natural alternative phrase per turn.',
  }),
  consumptionTheme({
    id: 'dinheiro-banco-documentos',
    title: 'Dinheiro, banco e documentos',
    subtitle: 'Banco, dinheiro e documentos: abrir conta, transferir, pagar contas e preencher formulários.',
    emoji: '🏦',
    gradientClass: 'from-emerald-600 to-teal-400',
    sections: [
      section('no-banco', 'No banco', [
        item('to open a bank account', 'abrir uma conta bancária', '🏦', 'action'),
        item('to deposit money', 'depositar dinheiro', '💵', 'action'),
        item('to withdraw cash', 'sacar dinheiro', '🏧', 'action'),
        item('to check the balance', 'consultar o saldo', '📊', 'action'),
        item('I would like to speak to the manager.', 'Gostaria de falar com o gerente.', '👔', 'expression'),
      ]),
      section('pagamentos-transferencias', 'Pagamentos e transferências', [
        item('to pay a bill', 'pagar uma conta', '🧾', 'action'),
        item('to transfer money', 'transferir dinheiro', '🔁', 'action'),
        item('to set up automatic payment', 'configurar débito automático', '⚙️', 'action'),
        item('the payment is due on the tenth', 'o pagamento vence no dia dez', '📅', 'expression'),
        item('to exchange currency', 'trocar moeda', '💱', 'action'),
        item('What is the exchange rate?', 'Qual é a taxa de câmbio?', '💹', 'expression'),
      ]),
      section('documentos-formularios', 'Documentos e formulários', [
        item('to show an ID', 'apresentar um documento de identidade', '🪪', 'action'),
        item('a valid passport', 'um passaporte válido', '🛂', 'object'),
        item('to fill out a form', 'preencher um formulário', '📝', 'action'),
        item('proof of address', 'comprovante de residência', '🏠', 'object'),
        item('to sign at the bottom of the page', 'assinar no final da página', '✍️', 'action'),
        item('a certified copy', 'uma cópia autenticada', '📄', 'object'),
      ]),
    ],
    examples: [
      example('She opened a bank account using her passport as ID.', 'Ela abriu uma conta bancária usando o passaporte como documento.'),
      example('I need to withdraw some cash before the trip.', 'Preciso sacar dinheiro antes da viagem.'),
      example('He filled out the form and signed at the bottom of the page.', 'Ele preencheu o formulário e assinou no final da página.'),
      example('You can pay the bill online or at any bank branch.', 'Você pode pagar a conta online ou em qualquer agência bancária.'),
    ],
    dialogues: [
      dialogue('abrindo-conta', 'Abrindo uma conta', [
        { speaker: 'Bank clerk', en: 'Good morning. How can I help you today?', pt: 'Bom dia. Como posso ajudar hoje?' },
        { speaker: 'Customer', en: 'I would like to open a bank account.', pt: 'Gostaria de abrir uma conta bancária.' },
        { speaker: 'Bank clerk', en: 'Sure. Do you have an ID and proof of address?', pt: 'Claro. Você tem um documento de identidade e comprovante de residência?' },
        { speaker: 'Customer', en: 'Yes, here is my passport and a utility bill.', pt: 'Sim, aqui está meu passaporte e uma conta de serviço.' },
        { speaker: 'Bank clerk', en: 'Great. Please fill out this form and sign at the bottom.', pt: 'Ótimo. Por favor, preencha este formulário e assine no final.' },
        { speaker: 'Customer', en: 'Done. Can I deposit some money today?', pt: 'Pronto. Posso depositar dinheiro hoje?' },
      ]),
    ],
    practicePrompt:
      'Act as a bank clerk in an English-speaking country. Help me open a bank account: ask for my ID, proof of address, and guide me through the form. Then help me practice depositing, withdrawing, paying bills and transferring money. Correct my English after each turn and suggest one more natural banking phrase.',
  }),
  consumptionTheme({
    id: 'cidade-servicos',
    title: 'Cidade e serviços',
    subtitle: 'Recados do bairro: correio, padaria, agência bancária e serviços na rua.',
    emoji: '🏙️',
    gradientClass: 'from-violet-600 to-purple-400',
    sections: [
      section('lugares-bairro', 'Lugares do bairro', [
        item('bakery', 'padaria', '🥖', 'object'),
        item('post office', 'correio', '📮', 'object'),
        item('bank branch', 'agência bancária', '🏦', 'object'),
        item('newsstand', 'banca de jornal', '🗞️', 'object'),
        item('butcher shop', 'açougue', '🥩', 'object'),
        item('city hall', 'prefeitura', '🏛️', 'object'),
        item('square', 'praça', '⛲', 'object'),
        item('Is there a bakery nearby?', 'Tem uma padaria por perto?', '🥐', 'expression'),
        item('What time does the post office close?', 'A que horas o correio fecha?', '🕔', 'expression'),
      ]),
      section('servicos-recados', 'Serviços e recados', [
        item('to send a package', 'enviar um pacote', '📦', 'action'),
        item('to mail a letter', 'postar uma carta', '✉️', 'action'),
        item('to buy stamps', 'comprar selos', '🎫', 'action'),
        item('to buy bread', 'comprar pão', '🥖', 'action'),
        item('to get a haircut', 'cortar o cabelo', '💇', 'action'),
        item('to make a photocopy', 'tirar uma xerox', '📄', 'action'),
        item('to pick up a prescription', 'retirar um remédio na farmácia', '💊', 'action'),
        item('to pay a parking ticket', 'pagar uma multa de estacionamento', '🚗', 'action'),
        item('Where do I sign?', 'Onde eu assino?', '✍️', 'expression'),
      ]),
      section('na-rua', 'Na rua', [
        item('sidewalk', 'calçada', '🚶', 'object'),
        item('crosswalk', 'faixa de pedestres', '🚸', 'object'),
        item('traffic light', 'semáforo', '🚦', 'object'),
        item('corner', 'esquina', '📐', 'object'),
        item('block', 'quarteirão', '🏙️', 'object'),
        item('neighborhood', 'bairro', '🏘️', 'object'),
        item('to wait at the crosswalk', 'esperar na faixa de pedestres', '🚸', 'action'),
        item('to turn the corner', 'dobrar a esquina', '↪️', 'action'),
        item('It is two blocks away', 'fica a dois quarteirões daqui', '📍', 'expression'),
      ]),
    ],
    examples: [
      example('I stop by the bakery every morning to buy fresh bread.', 'Eu passo na padaria toda manhã para comprar pão fresco.'),
      example('She went to the post office to send a package and buy stamps.', 'Ela foi ao correio enviar um pacote e comprar selos.'),
      example('The pharmacy is on the corner, two blocks away.', 'A farmácia fica na esquina, a dois quarteirões daqui.'),
      example('He picked up his prescription and then got a haircut.', 'Ele retirou o remédio na farmácia e depois cortou o cabelo.'),
    ],
    dialogues: [
      dialogue('no-correio', 'Enviando um pacote no correio', [
        { speaker: 'Clerk', en: 'Next, please! How can I help you?', pt: 'Próximo, por favor! Em que posso ajudar?' },
        { speaker: 'Customer', en: 'Hi, I would like to send this package to São Paulo.', pt: 'Oi, gostaria de enviar este pacote para São Paulo.' },
        { speaker: 'Clerk', en: 'Let me weigh it. Standard or express delivery?', pt: 'Deixe-me pesá-lo. Entrega padrão ou expressa?' },
        { speaker: 'Customer', en: 'Standard, please. How much will it cost?', pt: 'Padrão, por favor. Quanto vai custar?' },
        { speaker: 'Clerk', en: 'Fifteen reais, and it arrives in five days. Do you need stamps too?', pt: 'Quinze reais, e chega em cinco dias. Precisa de selos também?' },
        { speaker: 'Customer', en: 'No, thanks. Where do I sign?', pt: 'Não, obrigado. Onde eu assino?' },
        { speaker: 'Clerk', en: 'Right here at the bottom. Here is your receipt.', pt: 'Aqui embaixo. Aqui está seu recibo.' },
      ]),
    ],
    practicePrompt:
      'Act as a friendly neighbor in an English-speaking town. Help me run errands around the neighborhood: sending a package at the post office, buying bread at the bakery and asking about services near my block. Correct my English after each reply and suggest a more natural phrase.',
  }),
];
