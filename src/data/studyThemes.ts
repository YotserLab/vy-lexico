export interface ThemeItem {
  readonly en: string;
  readonly pt: string;
  readonly emoji: string;
  readonly note?: string;
}

export interface ThemeSection {
  readonly id: string;
  readonly title: string;
  readonly items: readonly ThemeItem[];
}

export interface ThemeExample {
  readonly en: string;
  readonly pt: string;
}

export interface StudyTheme {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly emoji: string;
  readonly gradientClass: string;
  readonly sections: readonly ThemeSection[];
  readonly examples: readonly ThemeExample[];
  readonly practicePrompt: string;
}

const item = (en: string, pt: string, emoji: string, note?: string): ThemeItem => ({
  en,
  pt,
  emoji,
  ...(note ? { note } : {}),
});

const section = (id: string, title: string, items: readonly ThemeItem[]): ThemeSection => ({
  id,
  title,
  items,
});

const example = (en: string, pt: string): ThemeExample => ({ en, pt });

function flattenItems(sections: readonly ThemeSection[]): readonly ThemeItem[] {
  return sections.flatMap((themeSection) => themeSection.items);
}

// THM-R01/THM-R03: 11 temas editoriais, cada um com seções e pelo menos 12 itens EN-PT.
export const STUDY_THEMES: readonly StudyTheme[] = [
  {
    id: 'corpo-externo',
    title: 'Corpo humano externo',
    subtitle: 'Partes visíveis do corpo para descrever pessoas, dor e movimentos.',
    emoji: '🧍',
    gradientClass: 'from-sky-500 to-cyan-400',
    sections: [
      section('cabeca-rosto', 'Cabeça e rosto', [
        item('head', 'cabeça', '🗣️'),
        item('hair', 'cabelo', '💇'),
        item('face', 'rosto', '🙂'),
        item('forehead', 'testa', '🤔'),
        item('eye', 'olho', '👁️'),
        item('eyebrow', 'sobrancelha', '〰️'),
        item('ear', 'orelha', '👂'),
        item('nose', 'nariz', '👃'),
        item('mouth', 'boca', '👄'),
        item('lip', 'lábio', '💋'),
        item('tooth', 'dente', '🦷'),
        item('tongue', 'língua', '👅'),
        item('chin', 'queixo', '🫦'),
      ]),
      section('tronco', 'Tronco', [
        item('neck', 'pescoço', '🧣'),
        item('shoulder', 'ombro', '🤷'),
        item('chest', 'peito', '🫁'),
        item('back', 'costas', '🔙'),
        item('waist', 'cintura', '📏'),
        item('belly button', 'umbigo', '🔘'),
      ]),
      section('bracos-maos', 'Braços e mãos', [
        item('arm', 'braço', '💪'),
        item('elbow', 'cotovelo', '🦾'),
        item('wrist', 'pulso', '⌚'),
        item('hand', 'mão', '✋'),
        item('finger', 'dedo da mão', '☝️'),
        item('thumb', 'polegar', '👍'),
        item('nail', 'unha', '💅'),
      ]),
      section('pernas-pes', 'Pernas e pés', [
        item('leg', 'perna', '🦵'),
        item('knee', 'joelho', '🦵'),
        item('ankle', 'tornozelo', '🧦'),
        item('foot', 'pé', '🦶'),
        item('toe', 'dedo do pé', '🦶'),
        item('heel', 'calcanhar', '👠'),
      ]),
    ],
    examples: [
      example('She hurt her knee while running.', 'Ela machucou o joelho enquanto corria.'),
      example('My shoulders are tense after work.', 'Meus ombros ficam tensos depois do trabalho.'),
      example('He raised his hand to ask a question.', 'Ele levantou a mão para fazer uma pergunta.'),
      example('The baby grabbed my finger.', 'O bebê segurou meu dedo.'),
    ],
    practicePrompt: "Act as an English tutor. Create a dialogue at a doctor's office using at least 12 external body parts. After each of my answers, correct my grammar and ask one follow-up question.",
  },
  {
    id: 'corpo-interno',
    title: 'Corpo humano interno',
    subtitle: 'Órgãos e estruturas internas para saúde, sintomas e explicações simples.',
    emoji: '🫀',
    gradientClass: 'from-rose-500 to-red-400',
    sections: [
      section('orgaos', 'Órgãos principais', [
        item('brain', 'cérebro', '🧠'),
        item('heart', 'coração', '❤️'),
        item('lung', 'pulmão', '🫁'),
        item('liver', 'fígado', '🟤'),
        item('kidney', 'rim', '🫘'),
        item('stomach', 'estômago', '🌀'),
        item('intestine', 'intestino', '〰️'),
        item('bladder', 'bexiga', '💧'),
      ]),
      section('estruturas', 'Estruturas e sistemas', [
        item('muscle', 'músculo', '💪'),
        item('bone', 'osso', '🦴'),
        item('skin', 'pele', '🖐️'),
        item('spine', 'coluna vertebral', '🦴'),
        item('rib', 'costela', '🦴'),
        item('joint', 'articulação', '🦵'),
        item('nerve', 'nervo', '⚡'),
      ]),
      section('circulacao', 'Circulação e respiração', [
        item('blood', 'sangue', '🩸'),
        item('vein', 'veia', '🩸'),
        item('artery', 'artéria', '🩸'),
        item('throat', 'garganta', '🗣️'),
        item('windpipe', 'traqueia', '🌬️'),
      ]),
    ],
    examples: [
      example('The heart pumps blood through the body.', 'O coração bombeia sangue pelo corpo.'),
      example('Exercise strengthens your muscles and bones.', 'Exercício fortalece músculos e ossos.'),
      example('She felt a sharp pain in her stomach.', 'Ela sentiu uma dor aguda no estômago.'),
      example('The doctor examined his lungs.', 'O médico examinou os pulmões dele.'),
    ],
    practicePrompt: 'Act as a biology teacher. Quiz me in English about internal body parts. Give one clue at a time, wait for my answer, correct me kindly, and use simple health examples.',
  },
  {
    id: 'cores',
    title: 'Cores',
    subtitle: 'Cores básicas, variações e expressões úteis para descrever objetos.',
    emoji: '🎨',
    gradientClass: 'from-violet-500 to-fuchsia-400',
    sections: [
      section('basicas', 'Cores básicas', [
        item('red', 'vermelho', '🟥'),
        item('blue', 'azul', '🟦'),
        item('green', 'verde', '🟩'),
        item('yellow', 'amarelo', '🟨'),
        item('orange', 'laranja', '🟧'),
        item('purple', 'roxo', '🟪'),
        item('pink', 'rosa', '🌸'),
        item('brown', 'marrom', '🟫'),
      ]),
      section('neutras', 'Neutras', [
        item('black', 'preto', '⬛'),
        item('white', 'branco', '⬜'),
        item('gray', 'cinza', '◻️'),
        item('beige', 'bege', '🏻'),
        item('cream', 'creme', '🍦'),
      ]),
      section('variacoes', 'Variações e materiais', [
        item('light blue', 'azul-claro', '🩵'),
        item('dark blue', 'azul-escuro', '🟦'),
        item('light green', 'verde-claro', '💚'),
        item('dark green', 'verde-escuro', '🌲'),
        item('gold', 'dourado', '🥇'),
        item('silver', 'prateado', '🥈'),
        item('bronze', 'bronze', '🥉'),
        item('transparent', 'transparente', '🫥'),
      ]),
    ],
    examples: [
      example('The sky is light blue this morning.', 'O céu está azul-claro nesta manhã.'),
      example('She bought a dark green jacket.', 'Ela comprou uma jaqueta verde-escura.'),
      example('My laptop is silver and black.', 'Meu notebook é prateado e preto.'),
      example('The walls are painted beige.', 'As paredes são pintadas de bege.'),
    ],
    practicePrompt: 'Act as an English conversation partner. Show me imaginary objects and ask me to describe their colors, shades, and materials. Correct articles and adjective order after every answer.',
  },
  {
    id: 'casa',
    title: 'Casa',
    subtitle: 'Cômodos, móveis e objetos comuns da cozinha, sala, quarto e banheiro.',
    emoji: '🏠',
    gradientClass: 'from-amber-500 to-orange-400',
    sections: [
      section('comodos', 'Cômodos', [
        item('house', 'casa', '🏠'),
        item('apartment', 'apartamento', '🏢'),
        item('kitchen', 'cozinha', '🍳'),
        item('living room', 'sala de estar', '🛋️'),
        item('bedroom', 'quarto', '🛏️'),
        item('bathroom', 'banheiro', '🚿'),
        item('office', 'escritório', '💻'),
        item('laundry room', 'área de serviço', '🧺'),
        item('garage', 'garagem', '🚗'),
        item('garden', 'jardim', '🌷'),
      ]),
      section('cozinha-itens', 'Cozinha', [
        item('refrigerator', 'geladeira', '🧊'),
        item('stove', 'fogão', '🔥'),
        item('oven', 'forno', '♨️'),
        item('microwave', 'micro-ondas', '📦'),
        item('sink', 'pia', '🚰'),
        item('cabinet', 'armário', '🗄️'),
        item('table', 'mesa', '🍽️'),
        item('chair', 'cadeira', '🪑'),
      ]),
      section('sala-quarto', 'Sala e quarto', [
        item('sofa', 'sofá', '🛋️'),
        item('armchair', 'poltrona', '🪑'),
        item('television', 'televisão', '📺'),
        item('bookshelf', 'estante', '📚'),
        item('bed', 'cama', '🛏️'),
        item('pillow', 'travesseiro', '☁️'),
        item('blanket', 'cobertor', '🧣'),
        item('wardrobe', 'guarda-roupa', '🚪'),
        item('mirror', 'espelho', '🪞'),
        item('lamp', 'luminária', '💡'),
      ]),
      section('banheiro', 'Banheiro', [
        item('shower', 'chuveiro', '🚿'),
        item('toilet', 'vaso sanitário', '🚽'),
        item('bathtub', 'banheira', '🛁'),
        item('towel', 'toalha', '🧻'),
        item('soap', 'sabonete', '🧼'),
        item('toothbrush', 'escova de dentes', '🪥'),
      ]),
    ],
    examples: [
      example('The refrigerator is next to the stove.', 'A geladeira fica ao lado do fogão.'),
      example('We watch television in the living room.', 'Nós assistimos televisão na sala de estar.'),
      example('There is a mirror above the bathroom sink.', 'Há um espelho acima da pia do banheiro.'),
      example('My office is small but comfortable.', 'Meu escritório é pequeno, mas confortável.'),
    ],
    practicePrompt: 'Act as an English tutor. Ask me to describe my house room by room in English. Ask where objects are, using prepositions like next to, behind, under, and in front of. Correct each sentence.',
  },
  {
    id: 'animais',
    title: 'Animais mais comuns',
    subtitle: 'Animais domésticos, da fazenda e selvagens para conversas do dia a dia.',
    emoji: '🐶',
    gradientClass: 'from-emerald-500 to-lime-400',
    sections: [
      section('domesticos', 'Domésticos', [
        item('dog', 'cachorro', '🐶'),
        item('cat', 'gato', '🐱'),
        item('bird', 'pássaro', '🐦'),
        item('fish', 'peixe', '🐟'),
        item('rabbit', 'coelho', '🐰'),
        item('hamster', 'hamster', '🐹'),
        item('turtle', 'tartaruga', '🐢'),
      ]),
      section('fazenda', 'Fazenda', [
        item('horse', 'cavalo', '🐴'),
        item('cow', 'vaca', '🐄'),
        item('pig', 'porco', '🐖'),
        item('chicken', 'galinha', '🐔'),
        item('duck', 'pato', '🦆'),
        item('sheep', 'ovelha', '🐑'),
        item('goat', 'cabra', '🐐'),
        item('donkey', 'burro', '🫏'),
      ]),
      section('selvagens', 'Selvagens', [
        item('lion', 'leão', '🦁'),
        item('tiger', 'tigre', '🐯'),
        item('elephant', 'elefante', '🐘'),
        item('monkey', 'macaco', '🐒'),
        item('bear', 'urso', '🐻'),
        item('snake', 'cobra', '🐍'),
        item('frog', 'sapo', '🐸'),
        item('wolf', 'lobo', '🐺'),
        item('fox', 'raposa', '🦊'),
      ]),
    ],
    examples: [
      example('The dog is sleeping under the table.', 'O cachorro está dormindo embaixo da mesa.'),
      example('My cat likes to sit near the window.', 'Meu gato gosta de sentar perto da janela.'),
      example('We saw horses and cows on the farm.', 'Vimos cavalos e vacas na fazenda.'),
      example('The elephant is larger than the lion.', 'O elefante é maior que o leão.'),
    ],
    practicePrompt: 'Act as an English teacher. Create a guessing game about animals. Give clues about size, habitat, food, and sounds. I will guess in English; correct my sentences after each guess.',
  },
  {
    id: 'transportes',
    title: 'Transportes',
    subtitle: 'Veículos, lugares e palavras para se locomover e viajar.',
    emoji: '🚗',
    gradientClass: 'from-blue-600 to-indigo-400',
    sections: [
      section('terrestres', 'Terrestres', [
        item('car', 'carro', '🚗'),
        item('bus', 'ônibus', '🚌'),
        item('train', 'trem', '🚆'),
        item('subway', 'metrô', '🚇'),
        item('bicycle', 'bicicleta', '🚲'),
        item('motorcycle', 'motocicleta', '🏍️'),
        item('truck', 'caminhão', '🚚'),
        item('taxi', 'táxi', '🚕'),
        item('van', 'van', '🚐'),
        item('scooter', 'patinete', '🛴'),
      ]),
      section('aereos-aquaticos', 'Aéreos e aquáticos', [
        item('airplane', 'avião', '✈️'),
        item('helicopter', 'helicóptero', '🚁'),
        item('boat', 'barco', '⛵'),
        item('ship', 'navio', '🚢'),
        item('ferry', 'balsa', '⛴️'),
      ]),
      section('viagem', 'Viagem e serviços', [
        item('airport', 'aeroporto', '🛫'),
        item('bus station', 'rodoviária', '🚌'),
        item('train station', 'estação de trem', '🚉'),
        item('ticket', 'passagem/bilhete', '🎫'),
        item('driver', 'motorista', '🧑‍✈️'),
        item('passenger', 'passageiro', '🧳'),
        item('ambulance', 'ambulância', '🚑'),
        item('fire truck', 'caminhão de bombeiros', '🚒'),
        item('police car', 'viatura policial', '🚓'),
      ]),
    ],
    examples: [
      example('I usually take the subway to work.', 'Eu geralmente pego o metrô para o trabalho.'),
      example('The train station is twenty minutes away.', 'A estação de trem fica a vinte minutos daqui.'),
      example('We bought bus tickets online.', 'Nós compramos passagens de ônibus online.'),
      example('The airplane landed safely.', 'O avião pousou em segurança.'),
    ],
    practicePrompt: 'Act as a travel conversation partner. Role-play situations at an airport, train station, and bus stop in English. Ask me for tickets, times, destinations, and transportation preferences.',
  },
  {
    id: 'profissoes',
    title: 'Profissões',
    subtitle: 'Profissões e áreas de trabalho para conversas, currículo e entrevistas.',
    emoji: '👩‍💻',
    gradientClass: 'from-slate-600 to-sky-400',
    sections: [
      section('saude-educacao', 'Saúde e educação', [
        item('teacher', 'professor/professora', '👩‍🏫'),
        item('doctor', 'médico/médica', '🧑‍⚕️'),
        item('nurse', 'enfermeiro/enfermeira', '👩‍⚕️'),
        item('dentist', 'dentista', '🦷'),
        item('scientist', 'cientista', '🧑‍🔬'),
      ]),
      section('tecnologia-negocios', 'Tecnologia e negócios', [
        item('software developer', 'desenvolvedor de software', '👩‍💻'),
        item('engineer', 'engenheiro/engenheira', '👷'),
        item('designer', 'designer', '🎨'),
        item('manager', 'gerente', '📋'),
        item('accountant', 'contador/contadora', '🧾'),
        item('salesperson', 'vendedor/vendedora', '🛍️'),
        item('lawyer', 'advogado/advogada', '⚖️'),
        item('writer', 'escritor/escritora', '✍️'),
      ]),
      section('servicos', 'Serviços e ofícios', [
        item('chef', 'chef de cozinha', '👨‍🍳'),
        item('waiter', 'garçom', '🤵'),
        item('waitress', 'garçonete', '🤵‍♀️'),
        item('driver', 'motorista', '🚗'),
        item('farmer', 'agricultor/agricultora', '👩‍🌾'),
        item('mechanic', 'mecânico/mecânica', '🔧'),
        item('electrician', 'eletricista', '💡'),
        item('plumber', 'encanador/encanadora', '🔧'),
        item('police officer', 'policial', '👮'),
        item('firefighter', 'bombeiro/bombeira', '🚒'),
        item('artist', 'artista', '🎭'),
        item('musician', 'músico/música', '🎵'),
      ]),
    ],
    examples: [
      example('She works as a software developer.', 'Ela trabalha como desenvolvedora de software.'),
      example('The nurse helped the patient.', 'O enfermeiro ajudou o paciente.'),
      example('My brother is an electrician.', 'Meu irmão é eletricista.'),
      example('The chef is preparing lunch.', 'O chef está preparando o almoço.'),
    ],
    practicePrompt: 'Act as an interviewer. Ask me about my profession, responsibilities, tools, and career goals in English. Then ask follow-up questions as if this were a job interview.',
  },
  {
    id: 'frutas',
    title: 'Frutas',
    subtitle: 'Frutas comuns para compras, alimentação e descrições de sabor.',
    emoji: '🍎',
    gradientClass: 'from-red-500 to-pink-400',
    sections: [
      section('comuns', 'Comuns', [
        item('apple', 'maçã', '🍎'),
        item('banana', 'banana', '🍌'),
        item('orange', 'laranja', '🍊'),
        item('grape', 'uva', '🍇'),
        item('strawberry', 'morango', '🍓'),
        item('watermelon', 'melancia', '🍉'),
        item('pineapple', 'abacaxi', '🍍'),
        item('mango', 'manga', '🥭'),
        item('pear', 'pera', '🍐'),
        item('peach', 'pêssego', '🍑'),
      ]),
      section('citricas-tropicais', 'Cítricas e tropicais', [
        item('lemon', 'limão', '🍋'),
        item('lime', 'lima/limão verde', '🍋‍🟩'),
        item('papaya', 'mamão', '🥭'),
        item('coconut', 'coco', '🥥'),
        item('kiwi', 'kiwi', '🥝'),
        item('passion fruit', 'maracujá', '🟡'),
      ]),
      section('outras', 'Outras', [
        item('cherry', 'cereja', '🍒'),
        item('plum', 'ameixa', '🟣'),
        item('blueberry', 'mirtilo', '🫐'),
        item('raspberry', 'framboesa', '🍇'),
        item('blackberry', 'amora', '🫐'),
        item('avocado', 'abacate', '🥑'),
      ]),
    ],
    examples: [
      example('I eat an apple every morning.', 'Eu como uma maçã toda manhã.'),
      example('This mango is very sweet.', 'Esta manga está muito doce.'),
      example('She made juice with oranges and lemons.', 'Ela fez suco com laranjas e limões.'),
      example('The watermelon is cold and refreshing.', 'A melancia está gelada e refrescante.'),
    ],
    practicePrompt: 'Act as a market vendor. Role-play a fruit shopping conversation in English. Ask what I want, quantities, prices, ripeness, and whether I prefer sweet or sour fruit.',
  },
  {
    id: 'verduras-legumes',
    title: 'Verduras e legumes',
    subtitle: 'Vegetais e ingredientes para receitas, mercado e alimentação saudável.',
    emoji: '🥦',
    gradientClass: 'from-green-600 to-emerald-400',
    sections: [
      section('folhas', 'Folhas e flores', [
        item('lettuce', 'alface', '🥬'),
        item('spinach', 'espinafre', '🥬'),
        item('cabbage', 'repolho', '🥬'),
        item('broccoli', 'brócolis', '🥦'),
        item('cauliflower', 'couve-flor', '🥦'),
        item('arugula', 'rúcula', '🌿'),
      ]),
      section('raizes', 'Raízes e bulbos', [
        item('carrot', 'cenoura', '🥕'),
        item('potato', 'batata', '🥔'),
        item('sweet potato', 'batata-doce', '🍠'),
        item('onion', 'cebola', '🧅'),
        item('garlic', 'alho', '🧄'),
        item('beet', 'beterraba', '🟣'),
      ]),
      section('legumes', 'Legumes e outros', [
        item('tomato', 'tomate', '🍅'),
        item('cucumber', 'pepino', '🥒'),
        item('zucchini', 'abobrinha', '🥒'),
        item('eggplant', 'berinjela', '🍆'),
        item('pumpkin', 'abóbora', '🎃'),
        item('pepper', 'pimentão/pimenta', '🫑'),
        item('corn', 'milho', '🌽'),
        item('bean', 'feijão', '🫘'),
        item('pea', 'ervilha', '🫛'),
        item('mushroom', 'cogumelo', '🍄'),
        item('asparagus', 'aspargo', '🌱'),
      ]),
    ],
    examples: [
      example('I need onions, garlic, and tomatoes for the sauce.', 'Preciso de cebolas, alho e tomates para o molho.'),
      example('She cooked rice with carrots and peas.', 'Ela cozinhou arroz com cenouras e ervilhas.'),
      example('Broccoli is good in the oven.', 'Brócolis fica bom no forno.'),
      example('The pumpkin soup is hot.', 'A sopa de abóbora está quente.'),
    ],
    practicePrompt: 'Act as a cooking teacher. Give me a simple recipe in English and quiz me about the vegetables, quantities, and preparation steps. Correct my answers and pronunciation notes.',
  },
  {
    id: 'comidas',
    title: 'Comidas',
    subtitle: 'Refeições, ingredientes e pratos comuns para restaurantes e dia a dia.',
    emoji: '🍽️',
    gradientClass: 'from-orange-500 to-yellow-400',
    sections: [
      section('refeicoes', 'Refeições', [
        item('breakfast', 'café da manhã', '🍳'),
        item('lunch', 'almoço', '🍽️'),
        item('dinner', 'jantar', '🍲'),
        item('snack', 'lanche', '🍪'),
        item('dessert', 'sobremesa', '🍰'),
      ]),
      section('basicos', 'Alimentos básicos', [
        item('bread', 'pão', '🍞'),
        item('rice', 'arroz', '🍚'),
        item('beans', 'feijão', '🫘'),
        item('pasta', 'massa/macarrão', '🍝'),
        item('egg', 'ovo', '🥚'),
        item('cheese', 'queijo', '🧀'),
        item('meat', 'carne', '🥩'),
        item('chicken', 'frango', '🍗'),
        item('fish', 'peixe', '🐟'),
        item('salad', 'salada', '🥗'),
        item('soup', 'sopa', '🍲'),
      ]),
      section('rapidas-doces', 'Rápidas e doces', [
        item('pizza', 'pizza', '🍕'),
        item('sandwich', 'sanduíche', '🥪'),
        item('hamburger', 'hambúrguer', '🍔'),
        item('french fries', 'batata frita', '🍟'),
        item('cake', 'bolo', '🍰'),
        item('cookie', 'biscoito', '🍪'),
        item('ice cream', 'sorvete', '🍨'),
        item('chocolate', 'chocolate', '🍫'),
        item('sauce', 'molho', '🥫'),
      ]),
    ],
    examples: [
      example('We had rice, beans, and chicken for lunch.', 'Nós almoçamos arroz, feijão e frango.'),
      example('I usually drink coffee and eat bread for breakfast.', 'Eu geralmente tomo café e como pão no café da manhã.'),
      example('They ordered pizza for dinner.', 'Eles pediram pizza no jantar.'),
      example('This soup needs more salt.', 'Esta sopa precisa de mais sal.'),
    ],
    practicePrompt: 'Act as a waiter in an American restaurant. Take my order in English, ask about drinks, side dishes, cooking preferences, and dessert. Correct my order politely.',
  },
  {
    id: 'bebidas',
    title: 'Bebidas',
    subtitle: 'Bebidas quentes, frias e comuns em casa, cafés e restaurantes.',
    emoji: '☕',
    gradientClass: 'from-cyan-600 to-blue-400',
    sections: [
      section('quentes', 'Quentes', [
        item('coffee', 'café', '☕'),
        item('tea', 'chá', '🍵'),
        item('hot chocolate', 'chocolate quente', '🍫'),
        item('espresso', 'espresso', '☕'),
        item('cappuccino', 'cappuccino', '☕'),
        item('herbal tea', 'chá de ervas', '🌿'),
      ]),
      section('frias', 'Frias e comuns', [
        item('water', 'água', '💧'),
        item('sparkling water', 'água com gás', '🫧'),
        item('milk', 'leite', '🥛'),
        item('juice', 'suco', '🧃'),
        item('orange juice', 'suco de laranja', '🍊'),
        item('lemonade', 'limonada', '🍋'),
        item('iced tea', 'chá gelado', '🧋'),
        item('soda', 'refrigerante', '🥤'),
        item('smoothie', 'smoothie/vitamina', '🥤'),
      ]),
      section('alcoolicas', 'Alcoólicas', [
        item('beer', 'cerveja', '🍺'),
        item('wine', 'vinho', '🍷'),
        item('cocktail', 'coquetel', '🍸'),
        item('whiskey', 'uísque', '🥃'),
      ]),
    ],
    examples: [
      example('Can I have a glass of water, please?', 'Posso ter um copo de água, por favor?'),
      example('She drinks coffee without sugar.', 'Ela toma café sem açúcar.'),
      example('I ordered orange juice and iced tea.', 'Eu pedi suco de laranja e chá gelado.'),
      example('The hot chocolate is very sweet.', 'O chocolate quente está muito doce.'),
    ],
    practicePrompt: 'Act as a barista. Practice a café conversation with me in English: greeting, drink choice, size, milk type, sugar, temperature, and payment. Correct me after each turn.',
  },
];

// THM-R09: assets visuais seguem convenção estável /img/themes/<id>/ para uso offline.
export function themeAssetSlug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getThemeItemImagePath(themeId: string, itemEn: string): string {
  return `/img/themes/${themeId}/items/${themeAssetSlug(itemEn)}.webp`;
}

export function getThemeMainImagePath(themeId: string): string {
  return `/img/themes/${themeId}/main.webp`;
}

export function getThemeSpriteImagePath(themeId: string): string {
  return `/img/themes/${themeId}/sprite.webp`;
}

export function getStudyTheme(id: string): StudyTheme | undefined {
  return STUDY_THEMES.find((theme) => theme.id === id);
}

export function countThemeItems(theme: StudyTheme): number {
  return flattenItems(theme.sections).length;
}
