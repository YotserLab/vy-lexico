import type {
  StudyTheme,
  ThemeDialogue,
  ThemeExample,
  ThemeItem,
  ThemeItemKind,
  ThemeSection,
} from '../studyThemes';

// THM-R13: todo item define kind explícito; temas de situação usam principalmente action/expression.
const item = (
  en: string,
  pt: string,
  emoji: string,
  kind: ThemeItemKind,
  note?: string,
): ThemeItem => ({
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

// THM-R14: mini-diálogos situacionais EN-PT com dois interlocutores.
const dialogue = (
  id: string,
  title: string,
  lines: readonly { speaker: string; en: string; pt: string }[],
): ThemeDialogue => ({ id, title, lines });

const healthTheme = (theme: Omit<StudyTheme, 'group' | 'assetStatus'>): StudyTheme => ({
  ...theme,
  group: 'saude',
  assetStatus: 'emoji-first',
});

// THM-R12d: o grupo Saúde e emergências inclui emergencias, hospital-saude e farmacia-remedios.
export const HEALTH_THEMES: readonly StudyTheme[] = [
  healthTheme({
    id: 'emergencias',
    title: 'Emergências',
    subtitle: 'Frases para pedir ajuda, chamar socorro e reagir em situações de emergência.',
    emoji: '🚨',
    gradientClass: 'from-red-500 to-orange-400',
    sections: [
      section('pedindo-ajuda', 'Pedindo ajuda', [
        item('Help!', 'Socorro!', '🆘', 'expression'),
        item('I need help', 'Preciso de ajuda', '🙋', 'expression'),
        item("It's an emergency", 'É uma emergência', '🚨', 'expression'),
        item('Are you okay?', 'Você está bem?', '🤕', 'expression'),
        item('Stay calm', 'Mantenha a calma', '🧘', 'expression'),
      ]),
      section('chamando-socorro', 'Chamando socorro', [
        item('Call an ambulance', 'Chame uma ambulância', '🚑', 'action'),
        item('Call the police', 'Chame a polícia', '🚓', 'action'),
        item('Call the fire department', 'Chame os bombeiros', '🚒', 'action'),
        item('emergency room', 'pronto-socorro', '🏥', 'object'),
      ]),
      section('acidentes-primeiros-socorros', 'Acidentes e primeiros socorros', [
        item("There's been an accident", 'Houve um acidente', '💥', 'expression'),
        item('first aid', 'primeiros socorros', '🩹', 'object'),
        item('apply first aid', 'prestar primeiros socorros', '🩹', 'action'),
        item('He is unconscious', 'Ele está inconsciente', '😵', 'expression'),
        item("I can't breathe", 'Não consigo respirar', '😮‍💨', 'expression'),
        item('Where does it hurt?', 'Onde está doendo?', '🤕', 'expression'),
      ]),
    ],
    examples: [
      example('Call an ambulance right now!', 'Chame uma ambulância agora mesmo!'),
      example("There's been an accident on the highway.", 'Houve um acidente na rodovia.'),
      example('She applied first aid until the paramedics arrived.', 'Ela prestou primeiros socorros até os paramédicos chegarem.'),
      example('Stay calm and tell me where it hurts.', 'Mantenha a calma e me diga onde está doendo.'),
    ],
    dialogues: [
      dialogue('ligacao-emergencia', 'Ligação de emergência', [
        { speaker: 'Operator', en: 'Emergency services. What is your emergency?', pt: 'Serviço de emergência. Qual é a sua emergência?' },
        { speaker: 'Caller', en: "There's been an accident near the bridge.", pt: 'Houve um acidente perto da ponte.' },
        { speaker: 'Operator', en: 'Is anyone hurt?', pt: 'Alguém está ferido?' },
        { speaker: 'Caller', en: 'Yes, one man is unconscious. Please send help!', pt: 'Sim, um homem está inconsciente. Por favor, mande ajuda!' },
        { speaker: 'Operator', en: 'An ambulance is on the way. Stay calm and stay on the line.', pt: 'Uma ambulância está a caminho. Mantenha a calma e fique na linha.' },
        { speaker: 'Caller', en: 'Okay, thank you. Please hurry!', pt: 'Tudo bem, obrigado. Por favor, sejam rápidos!' },
      ]),
    ],
    practicePrompt: 'Act as an emergency response trainer. Simulate an emergency phone call in English where I must explain what happened, answer your questions, and ask for an ambulance or the police. Correct my English after each turn.',
  }),
  healthTheme({
    id: 'hospital-saude',
    title: 'Hospital e saúde',
    subtitle: 'Consultas, sintomas, exames e tratamento para se comunicar em clínicas e hospitais.',
    emoji: '🏥',
    gradientClass: 'from-teal-500 to-emerald-400',
    sections: [
      section('consultas', 'Consultas', [
        item('make an appointment', 'marcar uma consulta', '📅', 'action'),
        item('cancel an appointment', 'cancelar uma consulta', '❌', 'action'),
        item('get a checkup', 'fazer um check-up', '🩺', 'action'),
        item('health insurance', 'plano de saúde', '📄', 'object'),
      ]),
      section('sintomas', 'Sintomas e dor', [
        item('I have a fever', 'Estou com febre', '🤒', 'expression'),
        item('I have a headache', 'Estou com dor de cabeça', '🤕', 'expression'),
        item('It hurts here', 'Dói aqui', '😖', 'expression'),
        item('I feel dizzy', 'Estou com tontura', '😵‍💫', 'expression'),
        item("I've had this pain since Monday", 'Estou com essa dor desde segunda-feira', '📆', 'expression'),
      ]),
      section('exames-recuperacao', 'Exames e recuperação', [
        item('X-ray', 'raio-X', '🩻', 'object'),
        item('take a blood test', 'fazer um exame de sangue', '🩸', 'action'),
        item('get an X-ray', 'fazer um raio-X', '🩻', 'action'),
        item("I'm recovering well", 'Estou me recuperando bem', '💪', 'expression'),
        item('You need to rest', 'Você precisa descansar', '🛌', 'expression'),
      ]),
    ],
    examples: [
      example("I'd like to make an appointment with Dr. Smith.", 'Eu gostaria de marcar uma consulta com o Dr. Smith.'),
      example('It hurts here when I breathe deeply.', 'Dói aqui quando eu respiro fundo.'),
      example('The doctor ordered an X-ray and a blood test.', 'O médico pediu um raio-X e um exame de sangue.'),
      example('Does your health insurance cover this treatment?', 'O seu plano de saúde cobre esse tratamento?'),
    ],
    dialogues: [
      dialogue('na-recepcao-clinica', 'Na recepção da clínica', [
        { speaker: 'Receptionist', en: 'Good morning. How can I help you?', pt: 'Bom dia. Como posso ajudar?' },
        { speaker: 'Patient', en: "I'd like to make an appointment. I have a fever and a headache.", pt: 'Eu gostaria de marcar uma consulta. Estou com febre e dor de cabeça.' },
        { speaker: 'Receptionist', en: 'Do you have health insurance?', pt: 'Você tem plano de saúde?' },
        { speaker: 'Patient', en: 'Yes, here is my insurance card.', pt: 'Sim, aqui está meu cartão do plano.' },
        { speaker: 'Receptionist', en: 'The doctor can see you at three this afternoon.', pt: 'O médico pode atendê-lo às três desta tarde.' },
        { speaker: 'Patient', en: 'Perfect. Thank you very much.', pt: 'Perfeito. Muito obrigado.' },
      ]),
    ],
    practicePrompt: 'Act as a doctor in an English-speaking clinic. Interview me about my symptoms, ask follow-up questions, and then give simple advice. After each of my answers, correct my English and suggest more natural phrasing.',
  }),
  healthTheme({
    id: 'farmacia-remedios',
    title: 'Farmácia e remédios',
    subtitle: 'Receitas, medicamentos e instruções de uso para comprar remédios com segurança.',
    emoji: '💊',
    gradientClass: 'from-violet-500 to-purple-400',
    sections: [
      section('na-farmacia', 'Na farmácia', [
        item('prescription', 'receita médica', '📋', 'object'),
        item('fill a prescription', 'aviar uma receita', '📋', 'action'),
        item('Can I buy it over the counter?', 'Posso comprar sem receita?', '🏪', 'expression'),
        item('Do you have a generic version?', 'Vocês têm a versão genérica?', '💊', 'expression'),
      ]),
      section('medicamentos', 'Medicamentos', [
        item('painkiller', 'analgésico', '💊', 'object'),
        item('cough syrup', 'xarope para tosse', '🧴', 'object'),
        item('side effects', 'efeitos colaterais', '⚠️', 'object'),
        item("I'm allergic to penicillin", 'Sou alérgico a penicilina', '🤧', 'expression'),
      ]),
      section('instrucoes-uso', 'Instruções de uso', [
        item('Take it twice a day', 'Tome duas vezes ao dia', '⏰', 'expression'),
        item('on an empty stomach', 'em jejum', '🍽️', 'expression'),
        item('before meals', 'antes das refeições', '🍲', 'expression'),
        item('How many pills should I take?', 'Quantos comprimidos devo tomar?', '💊', 'expression'),
        item('Do not exceed the dose', 'Não exceda a dose', '⚠️', 'expression'),
      ]),
    ],
    examples: [
      example('I need to fill this prescription, please.', 'Preciso aviar esta receita, por favor.'),
      example('Take one painkiller twice a day, after meals.', 'Tome um analgésico duas vezes ao dia, após as refeições.'),
      example('This medicine may cause side effects like dizziness.', 'Este remédio pode causar efeitos colaterais como tontura.'),
      example("I'm allergic to penicillin, so I need an alternative.", 'Sou alérgico a penicilina, então preciso de uma alternativa.'),
    ],
    dialogues: [
      dialogue('comprando-remedio', 'Comprando remédio', [
        { speaker: 'Pharmacist', en: 'Hi, how can I help you today?', pt: 'Olá, como posso ajudar hoje?' },
        { speaker: 'Customer', en: 'I need to fill this prescription for antibiotics.', pt: 'Preciso aviar esta receita de antibiótico.' },
        { speaker: 'Pharmacist', en: 'Are you allergic to any medication?', pt: 'Você é alérgico a algum medicamento?' },
        { speaker: 'Customer', en: "Yes, I'm allergic to penicillin.", pt: 'Sim, sou alérgico a penicilina.' },
        { speaker: 'Pharmacist', en: 'This one is safe for you. Take one pill twice a day, after meals.', pt: 'Este é seguro para você. Tome um comprimido duas vezes ao dia, após as refeições.' },
        { speaker: 'Customer', en: 'Are there any side effects?', pt: 'Há algum efeito colateral?' },
        { speaker: 'Pharmacist', en: 'It may cause mild nausea. Drink plenty of water.', pt: 'Pode causar um leve enjoo. Beba bastante água.' },
      ]),
    ],
    practicePrompt: 'Act as a pharmacist in the United States. I am a customer asking about a medication. Help me practice asking about prescriptions, dosage, allergies, and side effects in English, correcting my sentences after each turn.',
  }),
];
