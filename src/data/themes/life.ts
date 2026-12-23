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

// THM-R12e/THM-R15: estes cinco temas formam o lote editorial de Relações e vida prática.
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
];
