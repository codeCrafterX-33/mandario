export type LessonWord = { hanzi: string; pinyin: string; meaning: string; hint: string };
export type LessonQuestion = { id: string; prompt: string; chinese?: string; options: { text: string; explanation: string }[]; answer: number };
export type LessonStep = { id: string; title: string; eyebrow: string; kind: 'tones' | 'words' | 'dialogue' | 'characters' | 'pattern' | 'challenge'; intro: string };
export type ChineseLesson = {
  slug: string; number: number; title: string; chinese: string; pinyin: string; subtitle: string;
  minutes: number; color: 'coral' | 'blue'; goals: string[]; words: LessonWord[];
  dialogue: { speaker: string; chinese: string; pinyin: string; english: string }[];
  steps: LessonStep[]; questions: LessonQuestion[];
};

// Original Mandario activities following the topic progression in Developing
// Chinese, Elementary Comprehensive I. No scanned book pages or answer keys.
export const chineseLessons: ChineseLesson[] = [
  {
    slug: 'your-first-hello', number: 1, title: 'Your first hello', chinese: '你好', pinyin: 'nǐ hǎo',
    subtitle: 'A tiny conversation. A very good beginning.', minutes: 12, color: 'coral',
    goals: ['Recognise the four tones', 'Greet a friend or a teacher', 'Build your first Chinese characters'],
    words: [
      {hanzi:'你',pinyin:'nǐ',meaning:'you',hint:'One person you are speaking to.'},
      {hanzi:'好',pinyin:'hǎo',meaning:'good',hint:'Put it after 你 to make a greeting.'},
      {hanzi:'你好',pinyin:'nǐ hǎo',meaning:'hello',hint:'A friendly way to begin. Literally: “you good”.'},
      {hanzi:'您好',pinyin:'nín hǎo',meaning:'hello · respectful',hint:'您 is a respectful form of “you”.'},
      {hanzi:'老师',pinyin:'lǎo shī',meaning:'teacher',hint:'Use a teacher’s title when you greet them.'},
      {hanzi:'老师好',pinyin:'lǎo shī hǎo',meaning:'hello, teacher',hint:'Title + 好 makes a natural greeting.'},
    ],
    dialogue: [
      {speaker:'You',chinese:'你好！',pinyin:'Nǐ hǎo!',english:'Hello!'},
      {speaker:'New friend',chinese:'你好！',pinyin:'Nǐ hǎo!',english:'Hello!'},
      {speaker:'You → teacher',chinese:'老师好！',pinyin:'Lǎo shī hǎo!',english:'Hello, teacher!'},
      {speaker:'Teacher',chinese:'你好！',pinyin:'Nǐ hǎo!',english:'Hello!'},
    ],
    steps: [
      {id:'tone-trails',title:'Ride the tones',eyebrow:'01 · Sound playground',kind:'tones',intro:'In Mandarin, your voice has a shape. Follow the four trails with your finger, then listen.'},
      {id:'hello-pocket',title:'Pack your word pocket',eyebrow:'02 · Six useful phrases',kind:'words',intro:'Tap each card to turn it over. These are the little building blocks of your first conversation.'},
      {id:'first-conversation',title:'Meet someone new',eyebrow:'03 · Conversation corner',kind:'dialogue',intro:'You have just arrived at a Chinese class. Try the lines aloud, then compare with the practice voice.'},
      {id:'character-lab',title:'A few strokes go a long way',eyebrow:'04 · Character lab',kind:'characters',intro:'Chinese characters are built from strokes. Let’s start with three small ones you can draw in the air.'},
      {id:'hello-challenge',title:'Your hello mission',eyebrow:'05 · Put it together',kind:'challenge',intro:'Four tiny situations. No clock, no lost lives. If you miss one, the explanation will help you try again.'},
    ],
    questions: [
      {id:'greet-friend',prompt:'A new classmate smiles at you. What could you say?',options:[{text:'你好！',explanation:'Yes! 你好 is a friendly greeting.'},{text:'老师',explanation:'老师 means “teacher”; it is a title, not a greeting by itself.'},{text:'你',explanation:'你 means “you”. Add 好 to turn it into “hello”.'}],answer:0},
      {id:'greet-teacher',prompt:'Your teacher comes into the room. Choose the greeting that uses their title.',options:[{text:'好老师',explanation:'好老师 means “a good teacher”. Put the title before 好 when greeting them.'},{text:'老师好！',explanation:'Exactly. Title + 好: “Hello, teacher!”'},{text:'你老师',explanation:'This does not make the greeting. Try title + 好.'}],answer:1},
      {id:'tone-rise',prompt:'Which pinyin syllable has the rising, second tone?',options:[{text:'mā',explanation:'The flat mark is first tone: high and level.'},{text:'mǎ',explanation:'The dipping mark is third tone: it goes low.'},{text:'má',explanation:'Yes. The rising mark matches a rising voice.'}],answer:2},
      {id:'respect',prompt:'Which greeting uses the respectful form of “you”?',options:[{text:'你好',explanation:'你好 is a friendly greeting. Look for 您 for the respectful form.'},{text:'您好',explanation:'You got it. 您 (nín) is the respectful “you”.'},{text:'好',explanation:'好 means “good”. It is only part of the greeting.'}],answer:1},
    ],
  },
  {
    slug:'calendar-club',number:8,title:'Calendar club',chinese:'今天几号？',pinyin:'jīn tiān jǐ hào?',
    subtitle:'Make a plan. Say a date. Meet a friend.',minutes:10,color:'blue',
    goals:['Read a month and day', 'Ask today’s date', 'Understand a short plan'],
    words:[
      {hanzi:'今天',pinyin:'jīn tiān',meaning:'today',hint:'The day you are in right now.'},
      {hanzi:'明天',pinyin:'míng tiān',meaning:'tomorrow',hint:'One day after today.'},
      {hanzi:'月',pinyin:'yuè',meaning:'month',hint:'Put the month number before 月.'},
      {hanzi:'号',pinyin:'hào',meaning:'day of the month',hint:'Use it after the day number in spoken dates.'},
      {hanzi:'几号',pinyin:'jǐ hào',meaning:'what date?',hint:'几 asks for the missing number.'},
      {hanzi:'星期',pinyin:'xīng qī',meaning:'week',hint:'星期几 asks which day of the week.'},
    ],
    dialogue:[
      {speaker:'Mina',chinese:'今天几号？',pinyin:'Jīn tiān jǐ hào?',english:'What is the date today?'},
      {speaker:'You',chinese:'今天五月八号。',pinyin:'Jīn tiān wǔ yuè bā hào.',english:'Today is May 8.'},
      {speaker:'Mina',chinese:'明天见！',pinyin:'Míng tiān jiàn!',english:'See you tomorrow!'},
      {speaker:'You',chinese:'明天见！',pinyin:'Míng tiān jiàn!',english:'See you tomorrow!'},
    ],
    steps:[
      {id:'date-pocket',title:'Words for making plans',eyebrow:'01 · Word pocket',kind:'words',intro:'Start with a few time words. Tap the cards to uncover their meanings.'},
      {id:'date-builder',title:'Build a date',eyebrow:'02 · Pattern playground',kind:'pattern',intro:'Chinese dates go from the bigger unit to the smaller one: month, then day. Try making your own.'},
      {id:'date-conversation',title:'A plan with Mina',eyebrow:'03 · Conversation corner',kind:'dialogue',intro:'Read the whole conversation once. Then hide the English and play your part aloud.'},
      {id:'date-challenge',title:'The calendar mission',eyebrow:'04 · Put it together',kind:'challenge',intro:'Can you follow the conversation and put the date in the right order?'},
    ],
    questions:[
      {id:'date-order',prompt:'Which expression means May 8?',options:[{text:'八月五号',explanation:'That is August 5. The month comes first.'},{text:'五月八号',explanation:'Exactly: 五 + 月, then 八 + 号.'},{text:'五月八月',explanation:'The day needs 号, not another 月.'}],answer:1},
      {id:'ask-date',prompt:'Ask “What is the date today?”',options:[{text:'今天几号？',explanation:'Yes. 今天 = today; 几号 = what date?'},{text:'今天星期几？',explanation:'This asks the day of the week, such as Monday, rather than the date.'},{text:'明天见！',explanation:'This means “See you tomorrow!”'}],answer:0},
      {id:'tomorrow',prompt:'Mina says “明天见！” When will you see each other?',chinese:'明天见！',options:[{text:'Today',explanation:'今天 is today. 明天 is the following day.'},{text:'Next month',explanation:'That would use a different expression. 明天 means tomorrow.'},{text:'Tomorrow',explanation:'Exactly. 明天见 means “See you tomorrow!”'}],answer:2},
    ],
  },
];

export function findChineseLesson(slug: string) { return chineseLessons.find(lesson=>lesson.slug===slug); }
export function gradeLessonAnswer(question: LessonQuestion, answer: number) {
  return Number.isInteger(answer) && answer === question.answer;
}
