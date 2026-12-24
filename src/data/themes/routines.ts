import type {
  StudyTheme,
  ThemeItem,
  ThemeSection,
  ThemeExample,
  ThemeDialogue,
  ThemeDialogueLine,
  ThemeItemKind,
} from '../studyThemes';

// THM-R13: kind editorial explícito em todos os itens do lote de rotinas —
// ações e expressões predominam, evitando duplicar objetos já cobertos pelos temas visuais.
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

const line = (speaker: string, en: string, pt: string): ThemeDialogueLine => ({
  speaker,
  en,
  pt,
});

const dialogue = (
  id: string,
  title: string,
  lines: readonly ThemeDialogueLine[],
): ThemeDialogue => ({ id, title, lines });

// THM-R12a: temas editoriais de rotinas em lote próprio, registrados fora deste arquivo.
const routineTheme = (theme: Omit<StudyTheme, 'group' | 'assetStatus'>): StudyTheme => ({
  ...theme,
  group: 'rotinas',
  assetStatus: 'emoji-first',
});

// THM-R12a/THM-R13/THM-R14: 8 temas de rotinas, cada um com 12+ itens EN-PT em seções
// significativas, exemplos naturais, mini-diálogo situacional e practicePrompt em inglês.
export const ROUTINE_THEMES: readonly StudyTheme[] = [
  routineTheme({
    id: 'rotina-diaria',
    title: 'Rotina diária',
    subtitle: 'Ações do dia a dia, do despertar até a hora de dormir.',
    emoji: '⏰',
    gradientClass: 'from-amber-500 to-orange-400',
    sections: [
      section('manha', 'De manhã', [
        item('wake up', 'acordar', '🌅', 'action'),
        item('get up', 'levantar da cama', '🛏️', 'action'),
        item('make the bed', 'arrumar a cama', '🛌', 'action'),
        item('have breakfast', 'tomar café da manhã', '🍳', 'action'),
        item('have coffee', 'tomar café', '☕', 'action'),
        item('check my phone', 'olhar o celular', '📱', 'action'),
      ]),
      section('meio-dia', 'Durante o dia', [
        item('have lunch', 'almoçar', '🍽️', 'action'),
        item('take a break', 'fazer uma pausa', '⏸️', 'action'),
        item('run errands', 'resolver pendências', '🏃', 'action'),
        item('pick up the kids', 'buscar as crianças', '👨‍👧', 'action'),
      ]),
      section('noite', 'À noite', [
        item('have dinner', 'jantar', '🍲', 'action'),
        item('watch TV', 'assistir TV', '📺', 'action'),
        item('take a shower', 'tomar banho', '🚿', 'action'),
        item('set the alarm', 'programar o despertador', '⏰', 'action'),
        item('go to sleep', 'ir dormir', '😴', 'action'),
      ]),
      section('expressoes', 'Expressões do cotidiano', [
        item("I'm running late", 'estou atrasado', '🏃‍♂️', 'expression'),
        item('have a good day', 'tenha um bom dia', '🌞', 'expression'),
        item("I'm exhausted", 'estou exausto', '😮‍💨', 'expression'),
        item('time flies', 'o tempo voa', '🕊️', 'expression'),
      ]),
    ],
    examples: [
      example('I wake up at six and have coffee before anyone else.', 'Eu acordo às seis e tomo café antes de todo mundo.'),
      example('She watched TV for a while and then went to sleep.', 'Ela assistiu TV um pouco e depois foi dormir.'),
      example('We take a break around three in the afternoon.', 'A gente faz uma pausa por volta das três da tarde.'),
      example("Hurry up or you'll be running late!", 'Anda logo ou você vai se atrasar!'),
    ],
    dialogues: [
      dialogue('rotina-diaria-manha', 'Cedo demais?', [
        line('Ana', 'Did you wake up early today?', 'Você acordou cedo hoje?'),
        line('Bruno', 'Yeah, I got up at six and made the bed right away.', 'Sim, levantei às seis e já arrumei a cama.'),
        line('Ana', 'Did you have time for breakfast?', 'Deu tempo de tomar café da manhã?'),
        line('Bruno', 'Just coffee. I was running late for work.', 'Só café. Eu estava atrasado para o trabalho.'),
        line('Ana', 'You need more rest. What time do you go to sleep?', 'Você precisa descansar mais. Que horas você vai dormir?'),
        line('Bruno', 'Around midnight, after watching TV for a bit.', 'Perto da meia-noite, depois de assistir um pouco de TV.'),
      ]),
    ],
    practicePrompt: "Act as an English conversation partner. Ask me about my daily routine from morning to night. Require me to use at least 8 daily routine actions in my answers, correct my mistakes gently, and suggest more natural phrasing after each reply.",
  }),
  routineTheme({
    id: 'higiene-pessoal',
    title: 'Higiene pessoal',
    subtitle: 'Cuidados diários com o corpo, do banho ao sono.',
    emoji: '🧼',
    gradientClass: 'from-cyan-500 to-teal-400',
    sections: [
      section('banho', 'Banho e limpeza', [
        item('take a quick shower', 'tomar um banho rápido', '🚿', 'action'),
        item('take a bath', 'tomar banho de banheira', '🛁', 'action'),
        item('wash my face', 'lavar o rosto', '🧴', 'action'),
        item('wash my hands', 'lavar as mãos', '🤲', 'action'),
        item('wash my body', 'lavar o corpo', '🧼', 'action'),
        item('shampoo my hair', 'lavar o cabelo com xampu', '🧴', 'action'),
        item('dry off with a towel', 'secar-se com a toalha', '🧖', 'action'),
      ]),
      section('boca-unhas', 'Boca e unhas', [
        item('brush my teeth', 'escovar os dentes', '🪥', 'action'),
        item('floss', 'usar fio dental', '🦷', 'action'),
        item('rinse my mouth', 'enxaguar a boca', '💧', 'action'),
        item('trim my nails', 'aparar as unhas', '💅', 'action'),
      ]),
      section('cuidados', 'Cuidados e aparência', [
        item('comb my hair', 'pentear o cabelo', '💇', 'action'),
        item('shave', 'fazer a barba', '🪒', 'action'),
        item('put on deodorant', 'passar desodorante', '🧴', 'action'),
        item('put on sunscreen', 'passar protetor solar', '🧴', 'action'),
      ]),
      section('expressoes', 'Expressões de higiene', [
        item('freshen up', 'se refrescar / se arrumar rapidinho', '😌', 'expression'),
        item('I need a shower', 'preciso de um banho', '🥵', 'expression'),
        item('clean as a whistle', 'limpo de dar inveja', '✨', 'expression'),
      ]),
    ],
    examples: [
      example('I brush my teeth right after breakfast.', 'Eu escovo os dentes logo depois do café da manhã.'),
      example('He took a quick shower before the meeting.', 'Ele tomou um banho rápido antes da reunião.'),
      example('Wash your hands before you eat.', 'Lave as mãos antes de comer.'),
      example('She puts on sunscreen every morning.', 'Ela passa protetor solar toda manhã.'),
    ],
    dialogues: [
      dialogue('higiene-preparando', 'Preparando-se para sair', [
        line('Mãe', 'Are you ready? We leave in ten minutes!', 'Você está pronto? Saímos em dez minutos!'),
        line('Filho', 'Almost! I just need to brush my teeth.', 'Quase! Só preciso escovar os dentes.'),
        line('Mãe', 'Did you take a shower?', 'Você tomou banho?'),
        line('Filho', 'Yes, and I put on deodorant too.', 'Sim, e passei desodorante também.'),
        line('Mãe', 'Great. Comb your hair, it is a mess!', 'Ótimo. Penteie o cabelo, está uma bagunça!'),
      ]),
    ],
    practicePrompt: "Act as an English tutor. Role-play a morning getting-ready scenario with me. Ask questions that make me describe my hygiene routine using at least 8 hygiene actions, correct my reflexive constructions, and teach one more natural alternative each time.",
  }),
  routineTheme({
    id: 'tarefas-domesticas',
    title: 'Tarefas domésticas',
    subtitle: 'Ações de limpeza e organização da casa, sem focar nos objetos.',
    emoji: '🧹',
    gradientClass: 'from-lime-500 to-green-400',
    sections: [
      section('limpeza', 'Limpeza', [
        item('sweep the floor', 'varrer o chão', '🧹', 'action'),
        item('mop the floor', 'passar pano no chão', '🪣', 'action'),
        item('vacuum the carpet', 'aspirar o carpete', '🌀', 'action'),
        item('dust the shelves', 'tirar o pó das prateleiras', '🧽', 'action'),
        item('wipe the counter', 'limpar o balcão', '🧻', 'action'),
        item('take out the trash', 'levar o lixo para fora', '🗑️', 'action'),
      ]),
      section('cozinha-louca', 'Cozinha e louça', [
        item('wash the dishes', 'lavar a louça', '🍽️', 'action'),
        item('dry the dishes', 'secar a louça', '🍽️', 'action'),
        item('load the dishwasher', 'colocar a louça na lava-louças', '🫧', 'action'),
        item('clear the table', 'tirar a mesa', '🍽️', 'action'),
      ]),
      section('roupas-organizacao', 'Roupas e organização', [
        item('do the laundry', 'lavar roupa', '🧺', 'action'),
        item('hang the clothes', 'estender as roupas', '👕', 'action'),
        item('fold the clothes', 'dobrar as roupas', '👚', 'action'),
        item('iron the shirts', 'passar as camisas', '👔', 'action'),
        item('tidy up the room', 'arrumar o quarto', '🛋️', 'action'),
      ]),
      section('expressoes', 'Expressões domésticas', [
        item('chore', 'tarefa doméstica', '📋', 'object', 'substantivo: uma tarefa da casa'),
        item("it's my turn", 'é a minha vez', '🔄', 'expression'),
        item('pitch in', 'dar uma mão / ajudar', '🤝', 'expression'),
        item('spotless', 'impecável / brilhando de limpo', '✨', 'expression'),
      ]),
    ],
    examples: [
      example('I wash the dishes while my husband dries them.', 'Eu lavo a louça enquanto meu marido seca.'),
      example('She took out the trash before leaving for work.', 'Ela levou o lixo para fora antes de sair para o trabalho.'),
      example('We do the laundry every Saturday morning.', 'A gente lava roupa todo sábado de manhã.'),
      example('Everyone pitched in and the house was spotless.', 'Todo mundo deu uma mão e a casa ficou brilhando.'),
    ],
    dialogues: [
      dialogue('tarefas-divisao', 'Dividindo as tarefas', [
        line('Carlos', 'This place is a mess. Whose turn is it?', 'Esse lugar está uma bagunça. É a vez de quem?'),
        line('Duda', "Mine, I guess. Can you pitch in?", 'Minha, acho. Você pode dar uma mão?'),
        line('Carlos', "Sure. I'll wash the dishes if you sweep the floor.", 'Claro. Eu lavo a louça se você varrer o chão.'),
        line('Duda', 'Deal. And someone has to take out the trash.', 'Fechado. E alguém precisa levar o lixo para fora.'),
        line('Carlos', "I'll do it after I load the dishwasher.", 'Eu faço isso depois de colocar a louça na lava-louças.'),
        line('Duda', 'Perfect. The kitchen will be spotless in no time.', 'Perfeito. A cozinha vai ficar brilhando rapidinho.'),
      ]),
    ],
    practicePrompt: "Act as an English conversation partner. Interview me about who does which household chores in my home. Make me use at least 8 chore actions, practice 'whose turn is it' and offer corrections with more idiomatic alternatives after each answer.",
  }),
  routineTheme({
    id: 'trabalho',
    title: 'Trabalho',
    subtitle: 'Rotina profissional: ações e expressões do dia de trabalho.',
    emoji: '💼',
    gradientClass: 'from-slate-500 to-blue-400',
    sections: [
      section('deslocamento', 'Rotina e deslocamento', [
        item('go to work', 'ir trabalhar', '🚶', 'action'),
        item('commute', 'ir e voltar do trabalho', '🚇', 'action'),
        item('clock in', 'bater o ponto (entrada)', '🕘', 'action'),
        item('clock out', 'bater o ponto (saída)', '🕕', 'action'),
        item('work from home', 'trabalhar de casa', '🏠', 'action'),
        item('work overtime', 'fazer hora extra', '⏱️', 'action'),
      ]),
      section('tarefas', 'Tarefas do trabalho', [
        item('check emails', 'verificar e-mails', '📧', 'action'),
        item('attend a meeting', 'participar de uma reunião', '🗣️', 'action'),
        item('meet a deadline', 'cumprir um prazo', '📅', 'action'),
        item('give a presentation', 'fazer uma apresentação', '📊', 'action'),
        item('file a report', 'protocolar um relatório', '🗂️', 'action'),
        item('take a day off', 'tirar um dia de folga', '🏖️', 'action'),
      ]),
      section('expressoes', 'Expressões do escritório', [
        item('back to back meetings', 'reuniões emendadas', '🔁', 'expression'),
        item("I'm swamped", 'estou atolado de trabalho', '🌊', 'expression'),
        item('touch base', 'alinhar rapidamente', '⚾', 'expression'),
        item('call it a day', 'encerrar o dia de trabalho', '🌇', 'expression'),
        item('TGIF', 'ainda bem que é sexta', '🎉', 'expression'),
      ]),
    ],
    examples: [
      example('I check emails first thing when I clock in.', 'Eu verifico os e-mails assim que bato o ponto.'),
      example('She worked from home twice this week.', 'Ela trabalhou de casa duas vezes esta semana.'),
      example('We barely met the deadline, but we did it.', 'Nós quase não cumprimos o prazo, mas conseguimos.'),
      example("I'm swamped today — back to back meetings until five.", 'Estou atolada hoje — reuniões emendadas até as cinco.'),
    ],
    dialogues: [
      dialogue('trabalho-dia-puxado', 'Um dia puxado', [
        line('Rafa', "You look tired. Tough day?", 'Você parece cansado. Dia pesado?'),
        line('Lia', "Very. I'm swamped — three deadlines this week.", 'Muito. Estou atolada — três prazos esta semana.'),
        line('Rafa', 'Did you at least have lunch?', 'Você pelo menos almoçou?'),
        line('Lia', 'No time. My meetings were back to back all afternoon.', 'Sem tempo. Minhas reuniões foram emendadas a tarde toda.'),
        line('Rafa', "You should take a day off soon.", 'Você devia tirar um dia de folga em breve.'),
        line('Lia', 'I will. For now, let\'s just call it a day.', 'Eu vou. Por ora, vamos só encerrar o dia.'),
      ]),
    ],
    practicePrompt: "Act as an English-speaking coworker. Chat with me about our work routine: commuting, meetings, deadlines and time off. Make me use at least 8 workplace actions or expressions, correct errors, and teach one office idiom per answer.",
  }),
  routineTheme({
    id: 'escola-estudo',
    title: 'Escola e estudo',
    subtitle: 'Rotina de estudante: aulas, lição de casa e provas.',
    emoji: '🎓',
    gradientClass: 'from-indigo-500 to-violet-400',
    sections: [
      section('aulas', 'Na escola ou faculdade', [
        item('go to school', 'ir para a escola', '🏫', 'action'),
        item('attend class', 'assistir à aula', '🧑‍🏫', 'action'),
        item('take notes', 'fazer anotações', '📝', 'action'),
        item('raise my hand', 'levantar a mão', '🙋', 'action'),
        item('pay attention', 'prestar atenção', '👀', 'action'),
        item('skip class', 'matar aula', '🚪', 'action'),
      ]),
      section('estudo', 'Estudo e lição', [
        item('do homework', 'fazer a lição de casa', '📚', 'action'),
        item('study for a test', 'estudar para uma prova', '📖', 'action'),
        item('review my notes', 'revisar minhas anotações', '🔍', 'action'),
        item('memorize vocabulary', 'memorizar vocabulário', '🧠', 'action'),
        item('cram for an exam', 'estudar intensamente na véspera', '😵‍💫', 'action'),
      ]),
      section('avaliacao', 'Avaliações e resultados', [
        item('take a test', 'fazer uma prova', '✍️', 'action'),
        item('pass the exam', 'passar na prova', '🎉', 'action'),
        item('fail the exam', 'reprovar na prova', '😞', 'action'),
        item('hand in an assignment', 'entregar um trabalho', '📤', 'action'),
      ]),
      section('expressoes', 'Expressões de estudo', [
        item('hit the books', 'cair nos estudos', '📕', 'expression'),
        item('learn by heart', 'aprender de cor', '❤️', 'expression'),
        item('pull an all-nighter', 'virar a noite estudando', '🌙', 'expression'),
      ]),
    ],
    examples: [
      example('I take notes in every class and review them at night.', 'Eu faço anotações em todas as aulas e reviso à noite.'),
      example('She studied hard for the test and passed with a great grade.', 'Ela estudou muito para a prova e passou com nota ótima.'),
      example('He pulled an all-nighter to finish the assignment.', 'Ele virou a noite para terminar o trabalho.'),
      example('You need to hit the books — the exam is on Friday.', 'Você precisa cair nos estudos — a prova é sexta-feira.'),
    ],
    dialogues: [
      dialogue('escola-prova', 'Na véspera da prova', [
        line('Teo', 'Are you ready for the English test tomorrow?', 'Você está pronto para a prova de inglês amanhã?'),
        line('Bia', 'Not yet. I have to review my notes tonight.', 'Ainda não. Preciso revisar minhas anotações hoje à noite.'),
        line('Teo', 'Want to study together after class?', 'Quer estudar junto depois da aula?'),
        line('Bia', 'Sure! I always memorize vocabulary faster with someone.', 'Claro! Eu sempre memorizo vocabulário mais rápido com alguém.'),
        line('Teo', 'Great. No all-nighter this time, deal?', 'Ótimo. Nada de virar a noite dessa vez, combinado?'),
        line('Bia', 'Deal. We will hit the books at six and finish by nine.', 'Fechado. Vamos cair nos estudos às seis e terminar às nove.'),
      ]),
    ],
    practicePrompt: "Act as an English-speaking classmate. Talk with me about classes, homework and exams. Require me to describe my study routine using at least 8 study actions, correct my phrasing, and quiz me once on the idioms we used.",
  }),
  routineTheme({
    id: 'lazer-brincadeiras',
    title: 'Lazer e brincadeiras',
    subtitle: 'Diversão e tempo livre: brincar, jogar e relaxar.',
    emoji: '🎈',
    gradientClass: 'from-pink-500 to-fuchsia-400',
    sections: [
      section('brincadeiras', 'Brincadeiras', [
        item('play hide and seek', 'brincar de esconde-esconde', '🙈', 'action'),
        item('play tag', 'brincar de pega-pega', '🏃', 'action'),
        item('jump rope', 'pular corda', '🪢', 'action'),
        item('ride a bike', 'andar de bicicleta', '🚲', 'action'),
        item('play frisbee', 'jogar frisbee', '🥏', 'action'),
        item('build a sandcastle', 'construir castelo de areia', '🏖️', 'action'),
      ]),
      section('jogos', 'Jogos e passatempos', [
        item('play video games', 'jogar videogame', '🎮', 'action'),
        item('play board games', 'jogar jogos de tabuleiro', '🎲', 'action'),
        item('do a puzzle', 'montar um quebra-cabeça', '🧩', 'action'),
        item('play cards', 'jogar cartas', '🃏', 'action'),
      ]),
      section('tempo-livre', 'Tempo livre', [
        item('hang out with friends', 'sair com os amigos', '🧑‍🤝‍🧑', 'action'),
        item('go to the movies', 'ir ao cinema', '🎬', 'action'),
        item('listen to music', 'ouvir música', '🎧', 'action'),
        item('read for fun', 'ler por prazer', '📗', 'action'),
        item('take a nap', 'tirar um cochilo', '😴', 'action'),
      ]),
      section('expressoes', 'Expressões de diversão', [
        item('have a blast', 'se divertir muito', '🎉', 'expression'),
        item('killing time', 'matando o tempo', '⏳', 'expression'),
        item('just for fun', 'só por diversão', '😄', 'expression'),
      ]),
    ],
    examples: [
      example('The kids jumped rope in the backyard all afternoon.', 'As crianças pularam corda no quintal a tarde toda.'),
      example('We hung out with friends and played board games.', 'A gente saiu com os amigos e jogou jogos de tabuleiro.'),
      example('She rides her bike to the park every weekend.', 'Ela anda de bicicleta até o parque todo fim de semana.'),
      example('We had a blast at the movies last night.', 'A gente se divertiu muito no cinema ontem à noite.'),
    ],
    dialogues: [
      dialogue('lazer-fim-de-semana', 'Planos de fim de semana', [
        line('Igor', "Any plans for the weekend?", 'Algum plano para o fim de semana?'),
        line('Nina', 'Not really. Maybe just killing time at home.', 'Nenhum, na real. Talvez só matar o tempo em casa.'),
        line('Igor', 'Boring! Come hang out with us at the park.', 'Chato! Vem sair com a gente no parque.'),
        line('Nina', 'What are you guys doing there?', 'O que vocês vão fazer lá?'),
        line('Igor', 'Flying kites, riding bikes — just for fun.', 'Soltar pipa, andar de bicicleta — só por diversão.'),
        line('Nina', "Sounds great. I'm in!", 'Parece ótimo. Estou dentro!'),
      ]),
    ],
    practicePrompt: "Act as an English-speaking friend. Plan a fun weekend with me: games, outdoor play and relaxing. Make me use at least 8 leisure actions in my sentences, correct me naturally, and ask follow-up questions about what I do for fun.",
  }),
  routineTheme({
    id: 'academia-esportes',
    title: 'Academia e esportes',
    subtitle: 'Treino, exercícios e esportes do dia a dia.',
    emoji: '🏋️',
    gradientClass: 'from-red-500 to-rose-400',
    sections: [
      section('academia', 'Na academia', [
        item('work out', 'malhar / treinar', '💪', 'action'),
        item('warm up', 'aquecer', '🔥', 'action'),
        item('stretch', 'alongar', '🤸', 'action'),
        item('lift weights', 'levantar pesos', '🏋️', 'action'),
        item('do push-ups', 'fazer flexões', '🤲', 'action'),
        item('do squats', 'fazer agachamentos', '🦵', 'action'),
        item('run on the treadmill', 'correr na esteira', '🏃', 'action'),
      ]),
      section('esportes', 'Esportes', [
        item('play soccer', 'jogar futebol', '⚽', 'action'),
        item('play volleyball', 'jogar vôlei', '🏐', 'action'),
        item('go swimming', 'ir nadar', '🏊', 'action'),
        item('go for a run', 'sair para correr', '🏃‍♀️', 'action'),
        item('do yoga', 'fazer ioga', '🧘', 'action'),
      ]),
      section('recuperacao', 'Recuperação e hábitos', [
        item('cool down', 'desaquecer / relaxar após o treino', '🧊', 'action'),
        item('drink water', 'beber água', '💧', 'action'),
        item('rest between sets', 'descansar entre as séries', '🪑', 'action'),
      ]),
      section('expressoes', 'Expressões de treino', [
        item('no pain, no gain', 'sem dor, sem ganho', '🏆', 'expression'),
        item('out of shape', 'fora de forma', '🛋️', 'expression'),
        item('feel the burn', 'sentir a queimação', '🔥', 'expression'),
        item('personal best', 'recorde pessoal', '🥇', 'expression'),
      ]),
    ],
    examples: [
      example('I warm up for ten minutes before lifting weights.', 'Eu aqueço por dez minutos antes de levantar pesos.'),
      example('She goes for a run every morning before work.', 'Ela sai para correr toda manhã antes do trabalho.'),
      example('We played volleyball at the beach last Saturday.', 'A gente jogou vôlei na praia no sábado passado.'),
      example("I'm so out of shape — I need to work out more.", 'Estou tão fora de forma — preciso malhar mais.'),
    ],
    dialogues: [
      dialogue('academia-primeiro-dia', 'Primeiro dia de treino', [
        line('Treinador', 'First day at the gym? Let\'s start easy.', 'Primeiro dia na academia? Vamos começar leve.'),
        line('Aluno', "Yes! I'm really out of shape.", 'Sim! Estou muito fora de forma.'),
        line('Treinador', 'No problem. Warm up first, then stretch well.', 'Sem problema. Aqueça primeiro, depois alongue bem.'),
        line('Aluno', 'Should I lift weights today?', 'Devo levantar pesos hoje?'),
        line('Treinador', 'Light ones, yes. And rest between sets.', 'Leves, sim. E descanse entre as séries.'),
        line('Aluno', 'Got it. No pain, no gain, right?', 'Entendi. Sem dor, sem ganho, certo?'),
        line('Treinador', 'Right — but drink water and don\'t overdo it!', 'Isso — mas beba água e não exagere!'),
      ]),
    ],
    practicePrompt: "Act as an English-speaking gym buddy. Chat with me about workouts, sports and healthy habits. Make me describe my exercise routine using at least 8 fitness actions, correct my grammar, and teach one sports expression per exchange.",
  }),
  routineTheme({
    id: 'trabalho-moderno',
    title: 'Trabalho moderno',
    subtitle: 'Reuniões online, e-mails e carreira no mundo do trabalho remoto.',
    emoji: '💻',
    gradientClass: 'from-indigo-600 to-purple-400',
    sections: [
      section('reunioes-chamadas', 'Reuniões e chamadas', [
        item('schedule a meeting', 'agendar uma reunião', '📅', 'action'),
        item('join the call', 'entrar na chamada', '🎧', 'action'),
        item('share my screen', 'compartilhar minha tela', '🖥️', 'action'),
        item('mute the mic', 'silenciar o microfone', '🔇', 'action'),
        item('action items', 'itens de ação', '✅', 'object'),
        item('follow up after the meeting', 'dar retorno depois da reunião', '🔁', 'action'),
        item('reschedule a meeting', 'remarcar uma reunião', '📆', 'action'),
        item('Can everyone hear me?', 'Todos conseguem me ouvir?', '🎙️', 'expression'),
        item("You're on mute", 'você está no mudo', '🔇', 'expression'),
      ]),
      section('emails-mensagens', 'E-mails e mensagens', [
        item('subject line', 'linha de assunto', '✉️', 'object'),
        item('attachment', 'anexo', '📎', 'object'),
        item('reply all', 'responder a todos', '↩️', 'action'),
        item('forward an email', 'encaminhar um e-mail', '➡️', 'action'),
        item('CC someone', 'colocar alguém em cópia', '📋', 'action'),
        item('deadline', 'prazo final', '🗓️', 'object', 'a frase meet a deadline já está no tema Trabalho'),
        item('ASAP', 'o quanto antes', '⚡', 'expression', 'sigla de "as soon as possible"'),
        item('draft an email', 'rascunhar um e-mail', '✍️', 'action'),
      ]),
      section('entrevista-carreira', 'Entrevista e carreira', [
        item('job interview', 'entrevista de emprego', '💼', 'object'),
        item('resume', 'currículo', '📄', 'object'),
        item('position', 'cargo / vaga', '🧑‍💼', 'object'),
        item('apply for a job', 'candidatar-se a uma vaga', '📨', 'action'),
        item('get hired', 'ser contratado', '🤝', 'action'),
        item('promotion', 'promoção', '📈', 'object'),
        item('performance review', 'avaliação de desempenho', '📊', 'object'),
        item('remote work', 'trabalho remoto', '🏠', 'object'),
        item('When can I start?', 'Quando posso começar?', '🚀', 'expression'),
      ]),
    ],
    examples: [
      example('I muted the mic while my dog barked during the call.', 'Eu silenciei o microfone enquanto meu cachorro latia durante a chamada.'),
      example('She scheduled a meeting and CCed the whole team.', 'Ela agendou uma reunião e colocou o time todo em cópia.'),
      example('He updated his resume before the job interview.', 'Ele atualizou o currículo antes da entrevista de emprego.'),
      example('Please reply all with the action items before the deadline.', 'Por favor responda a todos com os itens de ação antes do prazo.'),
    ],
    dialogues: [
      dialogue('trabalho-moderno-entrevista', 'Entrevista de emprego', [
        line('Interviewer', 'Thanks for coming today. Can you tell me about your experience?', 'Obrigado por vir hoje. Pode me falar sobre sua experiência?'),
        line('Candidate', 'Of course. I have worked remotely for three years and led small teams.', 'Claro. Trabalho remotamente há três anos e liderei pequenas equipes.'),
        line('Interviewer', 'Great. This position requires strong communication on video calls.', 'Ótimo. Esta vaga exige boa comunicação em videochamadas.'),
        line('Candidate', 'I run our daily stand-up, share my screen and track the action items.', 'Eu conduzo nossa reunião diária, compartilho a tela e acompanho os itens de ação.'),
        line('Interviewer', 'Nice. We also do a performance review every six months.', 'Legal. Também fazemos avaliação de desempenho a cada seis meses.'),
        line('Candidate', 'That works for me. When can I start?', 'Funciona para mim. Quando posso começar?'),
        line('Interviewer', 'We will follow up by email next week.', 'Vamos dar retorno por e-mail na próxima semana.'),
      ]),
    ],
    practicePrompt: "Act as a hiring manager interviewing me for a remote position. Ask interview questions one at a time, then switch to a daily stand-up meeting where I report my tasks. Correct my English after each answer and teach me one workplace expression per turn.",
  }),
];
