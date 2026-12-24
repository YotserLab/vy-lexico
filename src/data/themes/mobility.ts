import type { StudyTheme, ThemeExample, ThemeItem, ThemeItemKind, ThemeSection } from '../studyThemes';

// THM-R13: helpers locais exigem kind explícito em todo item, pois temas de
// rotina/situação priorizam verbos, frases de ação e expressões práticas.
// Este arquivo não importa nada em runtime de studyThemes porque o registro
// central passará a importar este lote (evita dependência circular).
const item = (en: string, pt: string, emoji: string, kind: ThemeItemKind, note?: string): ThemeItem => ({
  en,
  pt,
  emoji,
  kind,
  ...(note ? { note } : {}),
});

const action = (en: string, pt: string, emoji: string, note?: string): ThemeItem => item(en, pt, emoji, 'action', note);
const expression = (en: string, pt: string, emoji: string, note?: string): ThemeItem =>
  item(en, pt, emoji, 'expression', note);
const objectItem = (en: string, pt: string, emoji: string, note?: string): ThemeItem =>
  item(en, pt, emoji, 'object', note);

const section = (id: string, title: string, items: readonly ThemeItem[]): ThemeSection => ({
  id,
  title,
  items,
});

const example = (en: string, pt: string): ThemeExample => ({ en, pt });

// THM-R12b: lote editorial do grupo mobilidade, emoji-first, cobrindo
// transporte-transito, passeios-parque, viagem-hospedagem, informacoes-direcoes
// e aeroporto-aviao.
export const MOBILITY_THEMES: readonly StudyTheme[] = [
  {
    id: 'transporte-transito',
    title: 'Transporte e trânsito',
    subtitle: 'Frases práticas para pegar ônibus, lidar com trânsito e se locomover.',
    emoji: '🚌',
    gradientClass: 'from-blue-500 to-sky-400',
    group: 'mobilidade',
    assetStatus: 'emoji-first',
    sections: [
      section('pegar-transporte', 'Pegar transporte', [
        action('catch the bus', 'pegar o ônibus', '🚌'),
        action('miss the bus', 'perder o ônibus', '😩'),
        action('get on the bus', 'embarcar no ônibus', '🚍'),
        action('get off at the next stop', 'descer na próxima parada', '🚏'),
        action('transfer to another line', 'fazer baldeação para outra linha', '🔄'),
        expression('Does this bus go downtown?', 'Este ônibus vai para o centro?', '🗺️'),
      ]),
      section('transito', 'Trânsito e atrasos', [
        action('get stuck in traffic', 'ficar preso no trânsito', '🚧'),
        expression('I am running late', 'estou atrasado(a)', '⏰'),
        expression('There is a lot of traffic today', 'o trânsito está pesado hoje', '🚗'),
        action('take a shortcut', 'pegar um atalho', '↔️'),
        action('walk instead', 'ir a pé em vez disso', '🚶'),
      ]),
      section('pagamento-horarios', 'Pagamento e horários', [
        objectItem('bus fare', 'tarifa de ônibus', '🎟️', 'preço da passagem'),
        objectItem('bus pass', 'passe de ônibus', '💳'),
        expression('How much is the fare?', 'Quanto custa a tarifa?', '💵'),
        expression('What time does the bus leave?', 'Que horas sai o ônibus?', '🕐'),
        action('check the schedule', 'conferir os horários', '📅'),
      ]),
    ],
    examples: [
      example('I missed the bus and had to walk to work.', 'Eu perdi o ônibus e tive que ir a pé ao trabalho.'),
      example('We got stuck in traffic for almost an hour.', 'Ficamos presos no trânsito por quase uma hora.'),
      example('You need to transfer at Central Station.', 'Você precisa fazer baldeação na Estação Central.'),
      example('She pays the fare with a bus pass.', 'Ela paga a tarifa com um passe de ônibus.'),
    ],
    dialogues: [
      {
        id: 'dialogo-ponto-onibus',
        title: 'No ponto de ônibus',
        lines: [
          { speaker: 'Maria', en: 'Excuse me, does this bus go downtown?', pt: 'Com licença, este ônibus vai para o centro?' },
          { speaker: 'John', en: 'Yes, it does. It leaves in about five minutes.', pt: 'Vai sim. Ele sai em uns cinco minutos.' },
          { speaker: 'Maria', en: 'Great! How much is the fare?', pt: 'Ótimo! Quanto custa a tarifa?' },
          { speaker: 'John', en: 'Two fifty. You can pay with a bus pass too.', pt: 'Dois e cinquenta. Dá para pagar com passe também.' },
          { speaker: 'Maria', en: 'I am running late for work. I hope there is no traffic.', pt: 'Estou atrasada para o trabalho. Tomara que não tenha trânsito.' },
          { speaker: 'John', en: 'At this hour it is usually fine. Good luck!', pt: 'A essa hora costuma ser tranquilo. Boa sorte!' },
        ],
      },
    ],
    practicePrompt:
      'Act as a daily commuter in an English-speaking city. Role-play situations at bus stops and subway stations with me in English: ask where I am going, mention delays and traffic, correct my phrasing gently, and quiz me on useful expressions for public transportation.',
  },
  {
    id: 'passeios-parque',
    title: 'Passeios e parque',
    subtitle: 'Ações e frases para aproveitar parques, piqueniques e passeios ao ar livre.',
    emoji: '🌳',
    gradientClass: 'from-emerald-500 to-green-400',
    group: 'mobilidade',
    assetStatus: 'emoji-first',
    sections: [
      section('passear', 'Passear e aproveitar', [
        action('go for a walk', 'fazer uma caminhada', '🚶'),
        action('walk the dog', 'passear com o cachorro', '🐕'),
        action('have a picnic', 'fazer um piquenique', '🧺'),
        action('ride a bike in the park', 'andar de bicicleta no parque', '🚲'),
        action('sit on a bench', 'sentar em um banco', '🪑'),
        action('feed the ducks', 'alimentar os patos', '🦆'),
      ]),
      section('criancas-diversao', 'Crianças e diversão', [
        objectItem('playground', 'parquinho infantil', '🛝'),
        objectItem('swing', 'balanço', '🛝'),
        action('play on the swings', 'brincar nos balanços', '😄'),
        action('fly a kite', 'empinar pipa', '🪁'),
        expression('The kids are having fun', 'as crianças estão se divertindo', '🎈'),
      ]),
      section('convites-comentarios', 'Convites e comentários', [
        expression('Let’s go to the park this afternoon', 'vamos ao parque hoje à tarde', '🌤️'),
        expression('What a nice day for a picnic!', 'que dia bom para um piquenique!', '☀️'),
        expression('Shall we walk by the lake?', 'vamos caminhar perto do lago?', '🏞️'),
        expression('Watch out for the bikes', 'cuidado com as bicicletas', '⚠️'),
        action('spread out the blanket', 'estender a toalha no chão', '🧺'),
      ]),
    ],
    examples: [
      example('We had a picnic by the lake on Sunday.', 'Nós fizemos um piquenique à beira do lago no domingo.'),
      example('He walks the dog every morning before work.', 'Ele passeia com o cachorro toda manhã antes do trabalho.'),
      example('The kids spent hours playing on the playground.', 'As crianças passaram horas brincando no parquinho.'),
      example('Let’s go for a walk after lunch.', 'Vamos caminhar depois do almoço.'),
    ],
    dialogues: [
      {
        id: 'dialogo-parque',
        title: 'Tarde no parque',
        lines: [
          { speaker: 'Ana', en: 'What a nice day! Shall we have a picnic?', pt: 'Que dia bom! Vamos fazer um piquenique?' },
          { speaker: 'Lucas', en: 'Great idea. I can spread out the blanket under that tree.', pt: 'Boa ideia. Posso estender a toalha debaixo daquela árvore.' },
          { speaker: 'Ana', en: 'I brought sandwiches and juice. Did you bring the kite?', pt: 'Trouxe sanduíches e suco. Você trouxe a pipa?' },
          { speaker: 'Lucas', en: 'Yes! The kids can fly it near the playground.', pt: 'Sim! As crianças podem empinar perto do parquinho.' },
          { speaker: 'Ana', en: 'Perfect. Afterwards, let’s walk by the lake.', pt: 'Perfeito. Depois vamos caminhar perto do lago.' },
        ],
      },
    ],
    practicePrompt:
      'Act as a friend inviting me to spend a weekend outdoors. Role-play in English: suggest a walk in the park, a picnic, or activities with kids and dogs; ask my preferences, react naturally, and correct my English when needed.',
  },
  {
    id: 'viagem-hospedagem',
    title: 'Viagem e hospedagem',
    subtitle: 'Expressões para aeroporto, check-in em hotel e imprevistos de viagem.',
    emoji: '🏨',
    gradientClass: 'from-indigo-500 to-violet-400',
    group: 'mobilidade',
    assetStatus: 'emoji-first',
    sections: [
      section('aeroporto', 'No aeroporto', [
        objectItem('boarding pass', 'cartão de embarque', '🎫'),
        objectItem('luggage', 'bagagem', '🧳'),
        action('check in online', 'fazer check-in online', '💻'),
        action('go through security', 'passar pela segurança', '🛂'),
        action('board the plane', 'embarcar no avião', '✈️'),
        expression('My flight is delayed', 'meu voo está atrasado', '⏳'),
      ]),
      section('hotel-checkin', 'Chegada ao hotel', [
        action('check in at the hotel', 'fazer check-in no hotel', '🏨'),
        expression('I have a reservation', 'eu tenho uma reserva', '📋'),
        expression('What time is breakfast?', 'A que horas é o café da manhã?', '🍳'),
        objectItem('room key', 'chave do quarto', '🔑'),
        action('carry the bags upstairs', 'levar as malas para o quarto', '🛎️'),
      ]),
      section('hotel-checkout-problemas', 'Saída e imprevistos', [
        action('check out of the hotel', 'fazer check-out do hotel', '🚪'),
        expression('Could I have a late checkout?', 'Posso sair mais tarde do quarto?', '🕛'),
        expression('The room is too noisy', 'o quarto é muito barulhento', '🔊'),
        action('ask for another towel', 'pedir outra toalha', '🧺'),
        expression('Is breakfast included?', 'O café da manhã está incluído?', '☕'),
      ]),
    ],
    examples: [
      example('We checked in online before going to the airport.', 'Fizemos o check-in online antes de ir ao aeroporto.'),
      example('Her flight was delayed by two hours.', 'O voo dela atrasou duas horas.'),
      example('I have a reservation under the name Silva.', 'Tenho uma reserva no nome Silva.'),
      example('They checked out of the hotel at noon.', 'Eles fizeram check-out do hotel ao meio-dia.'),
    ],
    dialogues: [
      {
        id: 'dialogo-hotel',
        title: 'Check-in no hotel',
        lines: [
          { speaker: 'Receptionist', en: 'Good evening! How can I help you?', pt: 'Boa noite! Em que posso ajudar?' },
          { speaker: 'Traveler', en: 'Good evening. I have a reservation under the name Silva.', pt: 'Boa noite. Tenho uma reserva no nome Silva.' },
          { speaker: 'Receptionist', en: 'Yes, I found it. A double room for three nights, correct?', pt: 'Sim, encontrei. Um quarto duplo por três noites, correto?' },
          { speaker: 'Traveler', en: 'That’s right. What time is breakfast?', pt: 'Isso mesmo. A que horas é o café da manhã?' },
          { speaker: 'Receptionist', en: 'From six thirty to ten. Here is your room key. Floor three.', pt: 'Das seis e meia às dez. Aqui está a chave do quarto. Terceiro andar.' },
          { speaker: 'Traveler', en: 'Thank you. Could I have a late checkout on Sunday?', pt: 'Obrigado. Posso sair mais tarde no domingo?' },
          { speaker: 'Receptionist', en: 'Of course, until two in the afternoon.', pt: 'Claro, até as duas da tarde.' },
        ],
      },
    ],
    practicePrompt:
      'Act as a hotel receptionist and airline staff member. Role-play in English: hotel check-in, asking about breakfast and checkout times, flight delays and boarding passes. Correct my mistakes and teach me polite travel expressions.',
  },
  {
    id: 'informacoes-direcoes',
    title: 'Informações e direções',
    subtitle: 'Como perguntar e entender direções, distâncias e pontos de referência.',
    emoji: '🧭',
    gradientClass: 'from-teal-500 to-cyan-400',
    group: 'mobilidade',
    assetStatus: 'emoji-first',
    sections: [
      section('perguntar', 'Perguntar o caminho', [
        expression('Where is the subway station?', 'Onde fica a estação de metrô?', '📍'),
        expression('How do I get to the museum?', 'Como eu chego ao museu?', '🏛️'),
        expression('Is it far from here?', 'Fica longe daqui?', '🤔'),
        expression('I am lost', 'estou perdido(a)', '😵'),
        expression('Can you show me on the map?', 'Você pode me mostrar no mapa?', '🗺️'),
      ]),
      section('dar-direcoes', 'Dar direções', [
        action('turn left', 'virar à esquerda', '⬅️'),
        action('turn right', 'virar à direita', '➡️'),
        action('go straight ahead', 'seguir em frente', '⬆️'),
        action('cross the street', 'atravessar a rua', '🚸'),
        action('go past the bank', 'passar pelo banco', '🏦'),
        expression('It is on the corner', 'fica na esquina', '📐'),
      ]),
      section('distancia-referencia', 'Distância e referência', [
        expression('It is about five minutes away', 'fica a uns cinco minutos daqui', '🚶'),
        expression('It is next to the pharmacy', 'fica ao lado da farmácia', '💊'),
        expression('It is across from the post office', 'fica em frente aos correios', '📮'),
        expression('You can’t miss it', 'não tem como errar', '✅'),
        action('follow the signs', 'seguir as placas', '🪧'),
      ]),
    ],
    examples: [
      example('Turn left at the traffic light and go straight.', 'Vire à esquerda no semáforo e siga em frente.'),
      example('The museum is about ten minutes away on foot.', 'O museu fica a uns dez minutos a pé.'),
      example('Excuse me, I am lost. How do I get to the station?', 'Com licença, estou perdido. Como chego à estação?'),
      example('Go past the bank and it is on the corner.', 'Passe pelo banco e fica na esquina.'),
    ],
    dialogues: [
      {
        id: 'dialogo-direcoes',
        title: 'Pedindo direções na rua',
        lines: [
          { speaker: 'Tourist', en: 'Excuse me, I am lost. Where is the subway station?', pt: 'Com licença, estou perdido. Onde fica a estação de metrô?' },
          { speaker: 'Local', en: 'It is not far. Go straight ahead for two blocks.', pt: 'Não é longe. Siga em frente por dois quarteirões.' },
          { speaker: 'Tourist', en: 'Okay, straight for two blocks.', pt: 'Entendi, em frente por dois quarteirões.' },
          { speaker: 'Local', en: 'Then turn left at the pharmacy. You will see it on the corner.', pt: 'Depois vire à esquerda na farmácia. Você vai ver a estação na esquina.' },
          { speaker: 'Tourist', en: 'Turn left at the pharmacy. Is it across from the post office?', pt: 'Virar à esquerda na farmácia. Fica em frente aos correios?' },
          { speaker: 'Local', en: 'Exactly! You can’t miss it.', pt: 'Exatamente! Não tem como errar.' },
          { speaker: 'Tourist', en: 'Thank you so much!', pt: 'Muito obrigado!' },
        ],
      },
    ],
    practicePrompt:
      'Act as a helpful local in an English-speaking city. I am a tourist who needs directions. Answer my questions in natural English using landmarks, blocks, left/right and distances; then quiz me by asking me to repeat or follow directions on an imaginary map.',
  },
  {
    id: 'aeroporto-aviao',
    title: 'Aeroporto e avião',
    subtitle: 'Do balcão de check-in à esteira de bagagem: toda a viagem de avião.',
    emoji: '✈️',
    gradientClass: 'from-sky-600 to-slate-400',
    group: 'mobilidade',
    assetStatus: 'emoji-first',
    sections: [
      section('check-in-bagagem', 'Check-in e bagagem', [
        objectItem('checked baggage', 'bagagem despachada', '🧳'),
        objectItem('carry-on bag', 'bagagem de mão', '🎒'),
        objectItem('check-in counter', 'balcão de check-in', '🛫'),
        objectItem('window seat', 'assento na janela', '🪟'),
        action('drop off my bags', 'despachar as malas', '🛄'),
        expression('I would like an aisle seat', 'eu gostaria de um assento no corredor', '💺'),
        expression('How many bags can I check?', 'Quantas malas posso despachar?', '⚖️'),
      ]),
      section('seguranca-embarque', 'Segurança e embarque', [
        objectItem('security checkpoint', 'controle de segurança', '🛂'),
        objectItem('gate', 'portão de embarque', '🚪'),
        objectItem('departure board', 'painel de partidas', '📋'),
        action('take off my shoes at security', 'tirar os sapatos na segurança', '👟'),
        action('line up to board', 'entrar na fila de embarque', '🧍'),
        expression('The gate has changed', 'o portão de embarque mudou', '🔄'),
        expression('My connection leaves in thirty minutes', 'minha conexão sai em trinta minutos', '⏱️'),
      ]),
      section('no-aviao', 'No avião', [
        action('fasten your seatbelt', 'afivelar o cinto de segurança', '🔗'),
        objectItem('overhead bin', 'compartimento de bagagem', '🧳'),
        objectItem('flight attendant', 'comissário(a) de bordo', '👩‍✈️'),
        action('take off', 'decolar', '🛫'),
        action('land', 'pousar', '🛬'),
        objectItem('turbulence', 'turbulência', '🌬️'),
        expression('Could I have some water, please?', 'Você poderia me trazer água, por favor?', '🥤'),
      ]),
      section('chegada', 'Chegada e imigração', [
        action('go through immigration', 'passar pela imigração', '🛂'),
        action('go through customs', 'passar pela alfândega', '🔍'),
        objectItem('baggage claim', 'esteira de bagagem', '🛄'),
        action('pick someone up at the airport', 'buscar alguém no aeroporto', '🚗'),
        expression('Do you have anything to declare?', 'Você tem algo a declarar?', '📦'),
        action('show my passport', 'apresentar o passaporte', '📘'),
      ]),
    ],
    examples: [
      example('We dropped off our bags and went straight to the gate.', 'Despachamos as malas e fomos direto para o portão.'),
      example('The plane took off on time despite the rain.', 'O avião decolou no horário apesar da chuva.'),
      example('Please fasten your seatbelt — we are expecting turbulence.', 'Por favor afivele o cinto — esperamos turbulência.'),
      example('She grabbed her suitcase at baggage claim and went through customs.', 'Ela pegou a mala na esteira de bagagem e passou pela alfândega.'),
    ],
    dialogues: [
      {
        id: 'dialogo-checkin',
        title: 'No balcão de check-in',
        lines: [
          { speaker: 'Agent', en: 'Good morning! Where are you flying today?', pt: 'Bom dia! Para onde você está voando hoje?' },
          { speaker: 'Passenger', en: 'Good morning. I am flying to New York.', pt: 'Bom dia. Estou voando para Nova York.' },
          { speaker: 'Agent', en: 'May I see your passport, please?', pt: 'Posso ver seu passaporte, por favor?' },
          { speaker: 'Passenger', en: 'Here you go. Can I get a window seat?', pt: 'Aqui está. Posso ficar com um assento na janela?' },
          { speaker: 'Agent', en: 'Of course. How many bags are you checking?', pt: 'Claro. Quantas malas você vai despachar?' },
          { speaker: 'Passenger', en: 'Just this one. The other is my carry-on bag.', pt: 'Só esta. A outra é minha bagagem de mão.' },
          { speaker: 'Agent', en: 'Perfect. Your flight boards at gate twelve. Have a nice trip!', pt: 'Perfeito. Seu voo embarca no portão doze. Boa viagem!' },
        ],
      },
    ],
    practicePrompt:
      'Act as an airline check-in agent at a busy airport. Role-play the whole airport experience in English: checking bags, choosing a seat, going through security, finding the gate, boarding and arrival procedures. Correct my English gently after each reply and teach me one useful travel phrase per turn.',
  },
];
