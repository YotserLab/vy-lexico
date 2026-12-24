import type {
  StudyTheme,
  ThemeDialogue,
  ThemeExample,
  ThemeItem,
  ThemeItemKind,
  ThemeSection,
} from '../studyThemes';

const item = (
  kind: ThemeItemKind,
  en: string,
  pt: string,
  emoji: string,
  note?: string,
): ThemeItem => ({
  kind,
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

const dialogue = (
  id: string,
  title: string,
  lines: readonly ThemeDialogue['lines'][number][],
): ThemeDialogue => ({ id, title, lines });

// THM-R12e/THM-R15: estes nove temas formam o lote editorial de Relações e vida prática.
const lifeTheme = (theme: Omit<StudyTheme, 'group' | 'assetStatus'>): StudyTheme => ({
  ...theme,
  group: 'relacoes',
  assetStatus: 'emoji-first',
});

export const LIFE_THEMES: readonly StudyTheme[] = [
  lifeTheme({
    id: 'familia-visitas',
    title: 'Família e visitas',
    subtitle: 'Frases para visitar parentes, receber pessoas e conversar sobre a família.',
    emoji: '👨‍👩‍👧‍👦',
    gradientClass: 'from-amber-500 to-rose-400',
    sections: [
      // THM-R13: verbos e frases de ação dominam o tema, evitando repetir objetos visuais.
      section('visitar-parentes', 'Visitar parentes', [
        item('action', 'visit my relatives', 'visitar meus parentes', '🧓'),
        item('action', 'stop by my parents’ house', 'passar na casa dos meus pais', '🏡'),
        item('action', 'spend time with family', 'passar tempo com a família', '🕰️'),
        item('action', 'catch up with my cousins', 'colocar o papo em dia com meus primos', '💬'),
      ]),
      section('receber-pessoas', 'Receber pessoas', [
        item('expression', 'Make yourself at home.', 'Fique à vontade.', '🛋️'),
        item('expression', 'Can I get you something to drink?', 'Quer beber alguma coisa?', '🥤'),
        item('action', 'show guests around', 'mostrar a casa aos convidados', '🚶'),
        item('expression', 'Thanks for having us.', 'Obrigado por nos receber.', '🙏'),
      ]),
      section('conversa-familiar', 'Conversa familiar', [
        item('expression', 'How is everyone doing?', 'Como todos estão?', '👋'),
        item('expression', 'It has been ages!', 'Faz uma eternidade!', '⏳'),
        item('action', 'introduce my partner', 'apresentar meu companheiro/minha companheira', '🤝'),
        item('expression', 'We should get together more often.', 'Devíamos nos reunir mais vezes.', '📅'),
      ]),
    ],
    examples: [
      example('We visited my grandmother on Sunday afternoon.', 'Nós visitamos minha avó no domingo à tarde.'),
      example('Make yourself at home while I finish cooking.', 'Fique à vontade enquanto eu termino de cozinhar.'),
      example('I stopped by my aunt’s house to drop off a gift.', 'Passei na casa da minha tia para deixar um presente.'),
      example('They stayed for dinner and we caught up on family news.', 'Eles ficaram para jantar e colocamos as novidades da família em dia.'),
    ],
    dialogues: [
      // THM-R14: mini-diálogo situacional com seis falas e dois interlocutores.
      dialogue('visita-avos', 'Visita aos avós', [
        { speaker: 'Grandmother', en: 'Come in! It is so good to see you.', pt: 'Entrem! É tão bom ver vocês.' },
        { speaker: 'Visitor', en: 'Thanks for having us. How have you been?', pt: 'Obrigado por nos receber. Como a senhora tem passado?' },
        { speaker: 'Grandmother', en: 'I am doing well. Make yourself at home.', pt: 'Estou bem. Fiquem à vontade.' },
        { speaker: 'Visitor', en: 'Can we help with anything in the kitchen?', pt: 'Podemos ajudar com alguma coisa na cozinha?' },
        { speaker: 'Grandmother', en: 'Just sit down and tell me your news.', pt: 'Apenas sentem-se e me contem as novidades.' },
        { speaker: 'Visitor', en: 'We should get together more often.', pt: 'Devíamos nos reunir mais vezes.' },
      ]),
    ],
    practicePrompt: 'Act as an English conversation partner. Role-play a weekend family visit with me, including greetings, small talk, offering drinks, helping the host, and saying goodbye. Correct my grammar and suggest more natural phrasing after each answer.',
  }),
  lifeTheme({
    id: 'igreja-fe',
    title: 'Igreja e fé',
    subtitle: 'Expressões respeitosas para cultos, comunidade, fé e convites religiosos.',
    emoji: '⛪',
    gradientClass: 'from-indigo-500 to-violet-400',
    sections: [
      // THM-R12e: vocabulário social e prático de igreja/fé sem transformar o tema em lista de objetos.
      section('participar-culto', 'Participar do culto', [
        item('action', 'attend a service', 'participar de um culto', '🙏'),
        item('action', 'sing a hymn', 'cantar um hino', '🎶'),
        item('action', 'listen to the sermon', 'ouvir o sermão', '👂'),
        item('action', 'pray for someone', 'orar por alguém', '🕊️'),
      ]),
      section('falar-de-fe', 'Falar de fé', [
        item('expression', 'I keep you in my prayers.', 'Você está em minhas orações.', '🙏'),
        item('expression', 'That gave me hope.', 'Isso me deu esperança.', '✨'),
        item('expression', 'Faith helps me through hard times.', 'A fé me ajuda nos momentos difíceis.', '💛'),
        item('expression', 'I respect your beliefs.', 'Eu respeito suas crenças.', '🤝'),
      ]),
      section('comunidade', 'Comunidade', [
        item('action', 'join a Bible study group', 'participar de um grupo de estudo bíblico', '📖'),
        item('action', 'volunteer after the service', 'ser voluntário depois do culto', '🤲'),
        item('expression', 'Everyone is welcome here.', 'Todos são bem-vindos aqui.', '💒'),
        item('expression', 'Would you like to come with us?', 'Você gostaria de vir conosco?', '💌'),
      ]),
    ],
    examples: [
      example('She attends a service every Sunday morning.', 'Ela participa de um culto todo domingo de manhã.'),
      example('We prayed for our neighbor after the meeting.', 'Oramos pelo nosso vizinho depois da reunião.'),
      example('He joined a Bible study group to meet people.', 'Ele participou de um grupo de estudo bíblico para conhecer pessoas.'),
      example('Everyone is welcome, regardless of background.', 'Todos são bem-vindos, independentemente da origem.'),
    ],
    dialogues: [
      // THM-R14: convite respeitoso em diálogo de seis falas.
      dialogue('convite-culto', 'Convite para um culto', [
        { speaker: 'Ana', en: 'Our church has a service on Saturday evening.', pt: 'Nossa igreja tem um culto no sábado à noite.' },
        { speaker: 'Marco', en: 'What time does it start?', pt: 'A que horas começa?' },
        { speaker: 'Ana', en: 'At six. Everyone is welcome there.', pt: 'Às seis. Todos são bem-vindos lá.' },
        { speaker: 'Marco', en: 'I have never been to your church before.', pt: 'Nunca fui à sua igreja antes.' },
        { speaker: 'Ana', en: 'No problem. You can sit with me.', pt: 'Sem problema. Você pode sentar comigo.' },
        { speaker: 'Marco', en: 'Thanks. I would like to come with you.', pt: 'Obrigado. Eu gostaria de ir com você.' },
      ]),
    ],
    practicePrompt: 'Act as a respectful English tutor. Create a conversation about attending a religious service, talking about faith, accepting or declining an invitation politely, and welcoming a newcomer. Ask follow-up questions and correct my wording.',
  }),
  lifeTheme({
    id: 'solidariedade-voluntariado',
    title: 'Solidariedade e voluntariado',
    subtitle: 'Ações para ajudar pessoas, doar, servir comunidades e fazer visitas solidárias.',
    emoji: '🤝',
    gradientClass: 'from-emerald-500 to-teal-400',
    sections: [
      // THM-R13: ações de solidariedade e expressões de oferta/impacto são o núcleo editorial.
      section('ajudar-pessoas', 'Ajudar pessoas', [
        item('action', 'volunteer at a shelter', 'ser voluntário em um abrigo', '🏠'),
        item('action', 'help an elderly neighbor', 'ajudar um vizinho idoso', '🧓'),
        item('action', 'check on someone', 'ver como alguém está', '📞'),
        item('action', 'give someone a ride', 'dar carona para alguém', '🚗'),
      ]),
      section('doacoes', 'Doações e campanhas', [
        item('action', 'donate food', 'doar alimentos', '🥫'),
        item('action', 'collect clothes for charity', 'arrecadar roupas para caridade', '👕'),
        item('action', 'raise money for a cause', 'arrecadar dinheiro para uma causa', '💛'),
        item('action', 'organize a donation drive', 'organizar uma campanha de doação', '📦'),
      ]),
      section('servico-comunitario', 'Serviço comunitário', [
        item('action', 'serve meals to the community', 'servir refeições à comunidade', '🍲'),
        item('action', 'visit patients in the hospital', 'visitar pacientes no hospital', '🏥'),
        item('expression', 'How can I help?', 'Como posso ajudar?', '🙋'),
        item('expression', 'Every little bit helps.', 'Cada pequena ajuda faz diferença.', '🌱'),
      ]),
    ],
    examples: [
      example('They volunteer at a shelter twice a month.', 'Eles são voluntários em um abrigo duas vezes por mês.'),
      example('We collected coats for families in need.', 'Arrecadamos casacos para famílias necessitadas.'),
      example('She checks on her elderly neighbor every morning.', 'Ela vê como a vizinha idosa está toda manhã.'),
      example('Even a small donation can help someone.', 'Mesmo uma pequena doação pode ajudar alguém.'),
    ],
    dialogues: [
      // THM-R14: coordenação de voluntariado em seis falas.
      dialogue('primeiro-dia-voluntario', 'Primeiro dia de voluntariado', [
        { speaker: 'Coordinator', en: 'Welcome! Have you volunteered here before?', pt: 'Bem-vindo! Você já foi voluntário aqui antes?' },
        { speaker: 'Volunteer', en: 'No, this is my first time. How can I help?', pt: 'Não, é minha primeira vez. Como posso ajudar?' },
        { speaker: 'Coordinator', en: 'You can help us organize the donations.', pt: 'Você pode nos ajudar a organizar as doações.' },
        { speaker: 'Volunteer', en: 'Should I separate clothes and food?', pt: 'Devo separar roupas e alimentos?' },
        { speaker: 'Coordinator', en: 'Yes, please. After that, we will pack the boxes.', pt: 'Sim, por favor. Depois disso, vamos embalar as caixas.' },
        { speaker: 'Volunteer', en: 'Great. I am glad every little bit helps.', pt: 'Ótimo. Fico feliz que cada pequena ajuda faça diferença.' },
      ]),
    ],
    practicePrompt: 'Act as a volunteer coordinator. Interview me in English about how I can help a community project, including availability, skills, donations, visiting people, and teamwork. Correct my answers and teach one more natural alternative each time.',
  }),
  lifeTheme({
    id: 'tecnologia-comunicacao',
    title: 'Tecnologia e comunicação',
    subtitle: 'Frases práticas para chamadas, mensagens, internet e problemas de conexão.',
    emoji: '📱',
    gradientClass: 'from-sky-500 to-blue-400',
    sections: [
      // THM-R12e: comunicação digital como prática social, não como catálogo de aparelhos.
      section('mensagens', 'Mensagens', [
        item('action', 'send me a text', 'me mande uma mensagem', '💬'),
        item('action', 'reply to a message', 'responder a uma mensagem', '↩️'),
        item('action', 'forward the details', 'encaminhar os detalhes', '📨'),
        item('expression', 'I will get back to you soon.', 'Retorno para você em breve.', '⏱️'),
      ]),
      section('chamadas', 'Chamadas', [
        item('action', 'give me a call', 'me ligar', '📞'),
        item('action', 'join a video call', 'entrar em uma videochamada', '🎥'),
        item('expression', 'Can you hear me now?', 'Você consegue me ouvir agora?', '🔊'),
        item('expression', 'You are breaking up.', 'Sua voz está picotando.', '📶'),
      ]),
      section('conexao', 'Conexão e uso', [
        item('action', 'connect to the Wi-Fi', 'conectar ao Wi-Fi', '📡'),
        item('action', 'share the password', 'compartilhar a senha', '🔑'),
        item('expression', 'The internet is down.', 'A internet caiu.', '⚠️'),
        item('expression', 'Let me look it up online.', 'Deixe-me pesquisar isso online.', '🔎'),
      ]),
    ],
    examples: [
      example('Send me a text when you arrive.', 'Mande-me uma mensagem quando você chegar.'),
      example('I joined the video call five minutes early.', 'Entrei na videochamada cinco minutos mais cedo.'),
      example('The internet is down, so I cannot reply right now.', 'A internet caiu, então não consigo responder agora.'),
      example('She shared the Wi-Fi password with her guests.', 'Ela compartilhou a senha do Wi-Fi com as visitas.'),
    ],
    dialogues: [
      // THM-R14: problema comum de comunicação em seis falas.
      dialogue('chamada-picotando', 'Chamada com problema', [
        { speaker: 'Lia', en: 'Hi, can you hear me now?', pt: 'Oi, você consegue me ouvir agora?' },
        { speaker: 'Tom', en: 'Not very well. You are breaking up.', pt: 'Não muito bem. Sua voz está picotando.' },
        { speaker: 'Lia', en: 'Maybe my Wi-Fi is unstable.', pt: 'Talvez meu Wi-Fi esteja instável.' },
        { speaker: 'Tom', en: 'Try turning your video off.', pt: 'Tente desligar seu vídeo.' },
        { speaker: 'Lia', en: 'That is better. I will send you the details by text.', pt: 'Assim está melhor. Vou mandar os detalhes por mensagem.' },
        { speaker: 'Tom', en: 'Perfect. I will get back to you soon.', pt: 'Perfeito. Retorno para você em breve.' },
      ]),
    ],
    practicePrompt: 'Act as a patient English-speaking friend. Simulate texting and phone conversations about plans, video calls, weak internet, sharing information, and asking someone to repeat. Correct unnatural phrasing and explain useful alternatives.',
  }),
  lifeTheme({
    id: 'clima-tempo',
    title: 'Clima e tempo',
    subtitle: 'Small talk sobre previsão, temperatura, chuva, calor, frio e planos.',
    emoji: '🌦️',
    gradientClass: 'from-cyan-500 to-emerald-400',
    sections: [
      // THM-R13: expressões de small talk e ações ligadas ao clima têm prioridade editorial.
      section('small-talk', 'Conversa leve', [
        item('expression', 'Lovely weather today, isn’t it?', 'Tempo lindo hoje, não é?', '☀️'),
        item('expression', 'It looks like rain.', 'Parece que vai chover.', '🌧️'),
        item('expression', 'What is the weather like there?', 'Como está o tempo aí?', '🌤️'),
        item('expression', 'I hope it clears up soon.', 'Espero que o tempo abra logo.', '🌈'),
      ]),
      section('sensacoes', 'Temperatura e sensações', [
        item('expression', 'It is freezing outside.', 'Está congelando lá fora.', '🥶'),
        item('expression', 'It is boiling hot today.', 'Está um calor escaldante hoje.', '🥵'),
        item('expression', 'There is a nice breeze.', 'Há uma brisa agradável.', '🍃'),
        item('expression', 'The humidity is unbearable.', 'A umidade está insuportável.', '💦'),
      ]),
      section('planos', 'Planos conforme o tempo', [
        item('action', 'check the forecast', 'verificar a previsão do tempo', '📅'),
        item('action', 'bring an umbrella', 'levar um guarda-chuva', '☂️'),
        item('action', 'reschedule because of the storm', 'remarcar por causa da tempestade', '⛈️'),
        item('action', 'dress in layers', 'vestir-se em camadas', '🧥'),
      ]),
    ],
    examples: [
      example('It looks like rain, so I will bring an umbrella.', 'Parece que vai chover, então vou levar um guarda-chuva.'),
      example('What is the weather like in your city today?', 'Como está o tempo na sua cidade hoje?'),
      example('The humidity is unbearable this afternoon.', 'A umidade está insuportável nesta tarde.'),
      example('We rescheduled the picnic because of the storm.', 'Remarcamos o piquenique por causa da tempestade.'),
    ],
    dialogues: [
      // THM-R14: small talk climática com decisão prática em seis falas.
      dialogue('previsao-passeio', 'Previsão para um passeio', [
        { speaker: 'Nina', en: 'Lovely weather today, isn’t it?', pt: 'Tempo lindo hoje, não é?' },
        { speaker: 'Paul', en: 'Yes, but I heard it looks like rain later.', pt: 'Sim, mas ouvi que parece que vai chover mais tarde.' },
        { speaker: 'Nina', en: 'Did you check the forecast?', pt: 'Você verificou a previsão do tempo?' },
        { speaker: 'Paul', en: 'Yes. There may be a storm after lunch.', pt: 'Sim. Pode haver uma tempestade depois do almoço.' },
        { speaker: 'Nina', en: 'Then I will bring an umbrella.', pt: 'Então vou levar um guarda-chuva.' },
        { speaker: 'Paul', en: 'Good idea. We can reschedule if it gets worse.', pt: 'Boa ideia. Podemos remarcar se piorar.' },
      ]),
    ],
    practicePrompt: 'Act as an English conversation partner. Start weather small talk with me, compare the weather in different cities, discuss the forecast, and help me change plans because of rain, heat, cold, or storms. Correct my grammar and pronunciation notes after each turn.',
  }),
  lifeTheme({
    id: 'falsos-cognatos',
    title: 'Falsos cognatos',
    subtitle: 'Palavras parecidas entre inglês e português que enganam na tradução.',
    emoji: '⚠️',
    gradientClass: 'from-purple-500 to-fuchsia-400',
    sections: [
      // TCG-R02: todo item carrega note dizendo o que parece em PT vs. o que significa de verdade.
      section('armadilhas-classicas', 'Armadilhas clássicas', [
        item('expression', 'actually', 'na verdade', '⚠️', 'parece "atualmente"; não é'),
        item('action', 'pretend', 'fingir', '🎭', 'parece "pretender"; não é'),
        item('action', 'push', 'empurrar', '👉', 'parece "puxe"; não é'),
        item('object', 'parents', 'pais', '👪', 'parece "parentes"; não é'),
        item('object', 'library', 'biblioteca', '📚', 'parece "livraria"; não é'),
        item('expression', 'eventually', 'no fim das contas', '🕰️', 'parece "eventualmente" (às vezes); não é'),
      ]),
      section('palavras-parecidas', 'Palavras parecidas', [
        item('object', 'fabric', 'tecido', '🧵', 'parece "fábrica"; não é'),
        item('object', 'college', 'faculdade', '🎓', 'parece "colégio"; não é'),
        item('object', 'novel', 'romance literário', '📖', 'parece "novela"; não é'),
        item('action', 'intend', 'ter intenção', '🎯', 'parece "entender"; não é'),
        item('object', 'exit', 'saída', '🚪', 'parece "êxito"; não é'),
        item('object', 'pasta', 'massa', '🍝', 'parece "pasta" (de papel ou de dente); não é'),
      ]),
      section('mais-armadilhas', 'Mais armadilhas', [
        item('object', 'jar', 'pote', '🫙', 'parece "jarro"; não é'),
        item('expression', 'sensible', 'sensato', '🧠', 'parece "sensível"; não é'),
        item('action', 'assist', 'ajudar', '🤝', 'parece "assistir" (ver); não é'),
        item('object', 'data', 'dados', '📊', 'parece "data do calendário"; não é'),
        item('expression', 'constipated', 'com o intestino preso', '🚽', 'parece "constipado" (resfriado); não é'),
        item('expression', 'comprehensive', 'abrangente', '🌐', 'parece "compreensivo" (que compreende); não é'),
        item('expression', 'exquisite', 'requintado', '✨', 'parece "esquisito"; não é'),
      ]),
    ],
    examples: [
      example('I do not actually live downtown; I live in the suburbs.', 'Na verdade eu não moro no centro; moro no subúrbio.'),
      example('She pretended to be asleep when I entered the room.', 'Ela fingiu estar dormindo quando entrei no quarto.'),
      example('Push the door; it does not pull.', 'Empurre a porta; ela não abre puxando.'),
      example('He eventually apologized for the mistake.', 'No fim das contas, ele se desculpou pelo erro.'),
    ],
    dialogues: [
      // TCG-R02: dois amigos, um confundido por um falso amigo.
      dialogue('falso-amigo-festa', 'Confusão com falso amigo', [
        { speaker: 'Bia', en: 'The party was actually really fun!', pt: 'A festa foi, na verdade, muito divertida!' },
        { speaker: 'Leo', en: 'Wait — you mean the party is happening right now?', pt: 'Espera — quer dizer que a festa está acontecendo agora?' },
        { speaker: 'Bia', en: 'No! "Actually" means "na verdade", not "atualmente".', pt: 'Não! "Actually" quer dizer "na verdade", não "atualmente".' },
        { speaker: 'Leo', en: 'Oh! And yesterday a sign told me to push the door.', pt: 'Ah! E ontem uma placa me mandou dar "push" na porta.' },
        { speaker: 'Bia', en: 'Right — "push" is empurrar, not puxe!', pt: 'Isso — "push" é empurrar, não puxe!' },
        { speaker: 'Leo', en: 'English is full of false friends. I need to study them.', pt: 'O inglês está cheio de falsos amigos. Preciso estudá-los.' },
      ]),
    ],
    practicePrompt: 'Act as an English teacher who specializes in false friends between English and Portuguese. Quiz me with tricky words like "actually", "pretend", "push" and "library", ask me to translate and use each in a sentence, and correct my mistakes with the real meaning.',
  }),
  lifeTheme({
    id: 'numeros-datas-horas',
    title: 'Números, datas e horas',
    subtitle: 'Números, dias, meses, horários e frequência para marcar e combinar compromissos.',
    emoji: '🔢',
    gradientClass: 'from-orange-500 to-amber-400',
    sections: [
      // THM-R13: expressões de quantidade, calendário e relógio dominam o tema.
      section('numeros', 'Números e quantidades', [
        item('object', 'twenty-five', 'vinte e cinco', '🔢'),
        item('object', 'first', 'primeiro', '🥇'),
        item('object', 'second', 'segundo', '🥈'),
        item('expression', 'a couple of', 'alguns, uns poucos', '✌️'),
        item('expression', 'dozens of', 'dezenas de', '📦'),
        item('expression', 'half', 'metade', '➗'),
      ]),
      section('dias-meses', 'Dias e meses', [
        item('expression', 'on Monday', 'na segunda-feira', '📅'),
        item('expression', 'in July', 'em julho', '🗓️'),
        item('expression', 'at the weekend', 'no fim de semana', '🌴'),
        item('expression', 'yesterday', 'ontem', '⏪'),
        item('expression', 'the day after tomorrow', 'depois de amanhã', '⏩'),
      ]),
      section('horas-frequencia', 'Horas e frequência', [
        item('expression', 'half past three', 'três e meia', '🕞'),
        item('expression', 'quarter to five', 'quinze para as cinco', '🕓'),
        item('expression', 'at noon', 'ao meio-dia', '🌞'),
        item('expression', 'every other day', 'dia sim, dia não', '🔁'),
        item('expression', 'twice a week', 'duas vezes por semana', '2️⃣'),
        item('expression', 'once a month', 'uma vez por mês', '1️⃣'),
      ]),
    ],
    examples: [
      example('The meeting is at half past nine.', 'A reunião é às nove e meia.'),
      example('We play soccer twice a week.', 'Jogamos futebol duas vezes por semana.'),
      example('Her birthday is in July, on a Monday this year.', 'O aniversário dela é em julho, numa segunda-feira este ano.'),
      example('I will see you the day after tomorrow.', 'Vejo você depois de amanhã.'),
    ],
    dialogues: [
      // THM-R14: combinar horário e dia em seis falas.
      dialogue('marcando-aula', 'Marcando um horário', [
        { speaker: 'Ana', en: 'What time does the class start?', pt: 'A que horas a aula começa?' },
        { speaker: 'Ben', en: 'At half past three. Can you come?', pt: 'Às três e meia. Você consegue vir?' },
        { speaker: 'Ana', en: 'Not today. Is there a class at the weekend?', pt: 'Hoje não. Tem aula no fim de semana?' },
        { speaker: 'Ben', en: 'Yes, on Saturday at noon.', pt: 'Sim, no sábado ao meio-dia.' },
        { speaker: 'Ana', en: 'Perfect. And how often do you go?', pt: 'Perfeito. E com que frequência você vai?' },
        { speaker: 'Ben', en: 'Twice a week, every Monday and Thursday.', pt: 'Duas vezes por semana, toda segunda e quinta.' },
      ]),
    ],
    practicePrompt: 'Act as an English conversation partner. Practice scheduling with me: ask about times (half past, quarter to), days and months, and how often I do things (once a week, every other day). Correct my answers and teach more natural ways to say dates and times in English.',
  }),
  lifeTheme({
    id: 'sentimentos-emocoes',
    title: 'Sentimentos e emoções',
    subtitle: 'Como nomear e conversar sobre emoções positivas, difíceis e estados do dia a dia.',
    emoji: '💗',
    gradientClass: 'from-rose-500 to-pink-400',
    sections: [
      // THM-R13: vocabulário de emoções como expressões para falar de si e dos outros.
      section('emocoes-positivas', 'Emoções positivas', [
        item('expression', 'happy', 'feliz', '😊'),
        item('expression', 'excited', 'empolgado', '🤩'),
        item('expression', 'proud', 'orgulhoso', '🏆'),
        item('expression', 'grateful', 'grato', '🙏'),
        item('expression', 'relieved', 'aliviado', '😮‍💨'),
        item('expression', 'calm', 'calmo', '🧘'),
      ]),
      section('emocoes-dificeis', 'Emoções difíceis', [
        item('expression', 'sad', 'triste', '😢'),
        item('expression', 'angry', 'bravo', '😠'),
        item('expression', 'worried', 'preocupado', '😟'),
        item('expression', 'frustrated', 'frustrado', '😤'),
        item('expression', 'disappointed', 'decepcionado', '😞'),
        item('expression', 'embarrassed', 'envergonhado', '🙈'),
        item('expression', 'lonely', 'sozinho', '🥺'),
      ]),
      section('estados-nuances', 'Estados e nuances', [
        item('expression', 'tired', 'cansado', '😴'),
        item('expression', 'bored', 'entediado', '🥱'),
        item('expression', 'confused', 'confuso', '😕'),
        item('expression', 'surprised', 'surpreso', '😲'),
        item('expression', 'jealous', 'com ciúmes', '😒'),
        item('expression', 'homesick', 'com saudade de casa', '🏡'),
        item('expression', 'nervous', 'nervoso', '😬'),
      ]),
    ],
    examples: [
      example('I am so proud of you for finishing the course.', 'Estou tão orgulhoso de você por terminar o curso.'),
      example('She felt relieved when the exam ended.', 'Ela se sentiu aliviada quando a prova terminou.'),
      example('He gets nervous before speaking in public.', 'Ele fica nervoso antes de falar em público.'),
      example('I was embarrassed when I forgot her name.', 'Fiquei envergonhado quando esqueci o nome dela.'),
    ],
    dialogues: [
      // THM-R14: amigo perguntando se está tudo bem em seis falas.
      dialogue('voce-esta-bem', 'Você está bem?', [
        { speaker: 'Mia', en: 'Hey, are you okay? You seem worried.', pt: 'Ei, você está bem? Você parece preocupado.' },
        { speaker: 'Dan', en: 'I am a little nervous about my interview today.', pt: 'Estou um pouco nervoso com minha entrevista hoje.' },
        { speaker: 'Mia', en: 'I understand. Try to stay calm and breathe.', pt: 'Eu entendo. Tente ficar calmo e respirar.' },
        { speaker: 'Dan', en: 'Thanks. I am also excited — it is a great job.', pt: 'Obrigado. Também estou empolgado — é um ótimo emprego.' },
        { speaker: 'Mia', en: 'You will do great. I am already proud of you.', pt: 'Você vai se sair muito bem. Já estou orgulhosa de você.' },
        { speaker: 'Dan', en: 'That makes me feel relieved and grateful.', pt: 'Isso me faz sentir aliviado e grato.' },
      ]),
    ],
    practicePrompt: 'Act as an empathetic English-speaking friend. Ask me how I feel today and why, help me name emotions like excited, frustrated, homesick or relieved, and respond naturally. Correct my sentences and show me more natural ways to express feelings.',
  }),
  lifeTheme({
    id: 'small-talk-telefonema',
    title: 'Small talk e telefonema',
    subtitle: 'Cumprimentos, apresentações, conversa fiada e frases para ligações e mensagens.',
    emoji: '📞',
    gradientClass: 'from-teal-500 to-cyan-400',
    sections: [
      // THM-R13: expressões sociais e de telefonema são o núcleo editorial do tema.
      section('cumprimentos-papo', 'Cumprimentos e papo', [
        item('expression', 'How is it going?', 'Como vai? Como estão as coisas?', '👋'),
        item('expression', 'Long time no see!', 'Quanto tempo sem te ver!', '⏳'),
        item('expression', 'What have you been up to?', 'O que você tem feito?', '🤔'),
        item('object', 'small talk', 'conversa fiada', '💬'),
        item('action', 'catch up', 'colocar o papo em dia', '☕'),
      ]),
      section('apresentacoes', 'Apresentações', [
        item('expression', 'Nice to meet you.', 'Prazer em conhecer você.', '🤝'),
        item('expression', 'This is my friend, Carla.', 'Esta é minha amiga, Carla.', '🧑‍🤝‍🧑'),
        item('expression', 'Let me introduce myself.', 'Deixe-me me apresentar.', '🙋'),
        item('expression', 'I have heard a lot about you.', 'Ouvi falar muito de você.', '👂'),
      ]),
      section('telefone-mensagens', 'Telefone e mensagens', [
        item('expression', 'Speaking.', 'Sou eu. É ele/ela falando.', '📞'),
        item('expression', 'Can you hear me?', 'Você está me ouvindo?', '🔊'),
        item('expression', 'I will call you back.', 'Eu te ligo de volta.', '🔁'),
        item('object', 'bad signal', 'sinal ruim', '📶'),
        item('action', 'leave a voicemail', 'deixar um recado de voz', '📩'),
        item('action', 'text me', 'me mandar mensagem', '💬'),
      ]),
    ],
    examples: [
      example('Long time no see! What have you been up to?', 'Quanto tempo sem te ver! O que você tem feito?'),
      example('This is Ana speaking. Can you hear me?', 'É a Ana falando. Você está me ouvindo?'),
      example('The signal is bad; I will call you back later.', 'O sinal está ruim; eu te ligo de volta mais tarde.'),
      example('He was not home, so I left a voicemail.', 'Ele não estava em casa, então deixei um recado de voz.'),
    ],
    dialogues: [
      // THM-R14: ligação telefônica entre duas pessoas em seis falas.
      dialogue('ligacao-amiga', 'Ligação para uma amiga', [
        { speaker: 'Sara', en: 'Hello? Hi, it is Sara. Can you hear me?', pt: 'Alô? Oi, é a Sara. Você está me ouvindo?' },
        { speaker: 'Rui', en: 'Yes, hi! Long time no see!', pt: 'Sim, oi! Quanto tempo sem te ver!' },
        { speaker: 'Sara', en: 'What have you been up to lately?', pt: 'O que você tem feito ultimamente?' },
        { speaker: 'Rui', en: 'Working a lot. Sorry, the signal is bad here.', pt: 'Trabalhando muito. Desculpa, o sinal está ruim aqui.' },
        { speaker: 'Sara', en: 'No problem. I will text you the address.', pt: 'Sem problema. Vou te mandar o endereço por mensagem.' },
        { speaker: 'Rui', en: 'Great. Let us catch up properly this weekend.', pt: 'Ótimo. Vamos colocar o papo em dia direito neste fim de semana.' },
      ]),
    ],
    practicePrompt: 'Act as an English-speaking friend calling me on the phone. Start with small talk (how is it going, what have you been up to), include phone situations like bad signal, calling back and leaving a voicemail, and correct my phrasing after each turn.',
  }),
];
