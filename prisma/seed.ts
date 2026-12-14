import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
import { AnswerOption, ExamType, QuestionSection } from "../generated/prisma/enums";
import { prismadb as prisma } from "../lib/prismadb";
import { syncUnitCheckpoints } from "../lib/publish-unit-checkpoints";

const categories = [
  {
    name: "HSK 1–2 Foundations",
    slug: "hsk-1-2",
    description: "Beginner HSK mock exams and drills covering everyday Mandarin, tones, and core 300 words.",
    hskLevel: 1,
  },
  {
    name: "HSK 3–4 Intermediate",
    slug: "hsk-3-4",
    description: "Intermediate HSK simulations for conversational fluency, grammar structures, and 1,200+ words.",
    hskLevel: 3,
  },
  {
    name: "HSK 5–6 Advanced",
    slug: "hsk-5-6",
    description: "Advanced academic and professional Mandarin mock exams for HSK 5 and HSK 6 mastery.",
    hskLevel: 5,
  },
  {
    name: "Free Practice & Diagnostics",
    slug: "free-practice",
    description: "Free timed HSK mock exams and skill drills to benchmark your Mandarin level.",
    hskLevel: 1,
  },
];

const examsData = [
  {
    categorySlug: "free-practice",
    title: "Free HSK 1 Full Mock Exam",
    slug: "free-hsk-1-mock",
    price: 0,
    duration: 35,
    subjects: ["Listening", "Reading", "Vocabulary"],
    hskLevel: 1,
    examType: ExamType.HSK_MOCK,
    allowPinyinToggle: true,
    questions: [
      {
        section: QuestionSection.LISTENING,
        questionText: "听录音，选择正确的意思：他每天早上七点去学校。",
        pinyin: "Tā měitiān zǎoshang qī diǎn qù xuéxiào.",
        englishTranslation: "He goes to school at 7:00 every morning.",
        optionA: "He goes to school at 7:00 AM every day.",
        optionB: "He comes home from school at 7:00 PM.",
        optionC: "He eats breakfast at 8:00 AM.",
        optionD: "He studies Chinese at home.",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "每天 (měitiān) means every day, 早上七点 (zǎoshang qī diǎn) means 7:00 in the morning, and 去学校 (qù xuéxiào) means to go to school.",
      },
      {
        section: QuestionSection.LISTENING,
        questionText: "听对话，回答问题：女：请问，火车站怎么走？男：往前走，左边就是。",
        pinyin: "Nǚ: Qǐngwèn, huǒchēzhàn zěnme zǒu? Nán: Wǎng qián zǒu, zuǒbian jiù shì.",
        englishTranslation: "Woman: Excuse me, how do I get to the train station? Man: Go straight ahead, it's right on the left.",
        optionA: "The train station is behind them.",
        optionB: "Go straight ahead and it is on the left.",
        optionC: "Turn right at the hospital.",
        optionD: "The train station is closed today.",
        optionE: "",
        correctAnswer: AnswerOption.B,
        explanation: "往前走 (wǎng qián zǒu) means walk forward/straight ahead, and 左边 (zuǒbian) means left side.",
      },
      {
        section: QuestionSection.READING,
        questionText: "今天天气很冷，我想喝一杯热茶。下面哪句话是对的？",
        pinyin: "Jīntiān tiānqì hěn lěng, wǒ xiǎng hē yì bēi rè chá.",
        englishTranslation: "Today the weather is very cold; I want to drink a cup of hot tea.",
        optionA: "说话人想喝冷茶。",
        optionB: "今天天气很热。",
        optionC: "说话人想喝热茶。",
        optionD: "说话人不喜欢喝茶。",
        optionE: "",
        correctAnswer: AnswerOption.C,
        explanation: "The sentence states 我想喝一杯热茶 (I want to drink a cup of hot tea) because 今天天气很冷 (today is very cold).",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "选择正确的量词填空：我买了一（  ）书。",
        pinyin: "Wǒ mǎi le yì (  ) shū.",
        englishTranslation: "I bought a (measure word) book.",
        optionA: "本 (běn)",
        optionB: "杯 (bēi)",
        optionC: "张 (zhāng)",
        optionD: "只 (zhī)",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "本 (běn) is the standard measure word for bound items like books (书) and magazines.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "哪句语序正确？",
        pinyin: "Nǎ jù yǔxù zhèngquè?",
        englishTranslation: "Which sentence has the correct word order?",
        optionA: "我在北京住三年了。",
        optionB: "我住在北京三年了。",
        optionC: "三年我在北京住了。",
        optionD: "北京我住三年了在。",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "In Mandarin, location phrases with 在 usually precede the verb: 在北京住 (live in Beijing), followed by duration 三年了.",
      },
    ],
  },
  {
    categorySlug: "hsk-1-2",
    title: "HSK 1 Listening Drill",
    slug: "hsk-1-listening-drill",
    price: 0,
    duration: 20,
    subjects: ["Listening", "Daily Conversation"],
    hskLevel: 1,
    examType: ExamType.LISTENING_QUIZ,
    allowPinyinToggle: true,
    questions: [
      {
        section: QuestionSection.LISTENING,
        questionText: "你听到了什么时间？现在是下午三点一刻。",
        pinyin: "Xiànzài shì xiàwǔ sān diǎn yí kè.",
        englishTranslation: "It is 3:15 PM right now.",
        optionA: "3:15 PM",
        optionB: "3:30 PM",
        optionC: "3:45 PM",
        optionD: "2:15 PM",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "一刻 (yí kè) means one quarter-hour (15 minutes). 下午三点一刻 is 3:15 PM.",
      },
      {
        section: QuestionSection.LISTENING,
        questionText: "男的想买什么？男：小姐，这个苹果多少钱一斤？",
        pinyin: "Nán: Xiǎojiě, zhège píngguǒ duōshao qián yì jīn?",
        englishTranslation: "Man: Miss, how much are these apples per jin (500g)?",
        optionA: "Watermelon",
        optionB: "Apples",
        optionC: "Tea",
        optionD: "Rice",
        optionE: "",
        correctAnswer: AnswerOption.B,
        explanation: "苹果 (píngguǒ) means apple.",
      },
      {
        section: QuestionSection.LISTENING,
        questionText: "谁会说汉语？大卫的汉语说得很好，他姐姐也会一点儿。",
        pinyin: "Dàwèi de Hànyǔ shuō de hěn hǎo, tā jiějie yě huì yìdiǎnr.",
        englishTranslation: "David speaks Chinese very well, and his older sister knows a little too.",
        optionA: "Only David's teacher",
        optionB: "Neither David nor his sister",
        optionC: "David and his older sister",
        optionD: "Only David's younger brother",
        optionE: "",
        correctAnswer: AnswerOption.C,
        explanation: "Both David (大卫) and his older sister (他姐姐) speak Chinese.",
      },
    ],
  },
  {
    categorySlug: "hsk-1-2",
    title: "HSK 2 Reading & Grammar Quiz",
    slug: "hsk-2-reading-grammar-quiz",
    price: 19,
    duration: 25,
    subjects: ["Reading", "Grammar", "Particles"],
    hskLevel: 2,
    examType: ExamType.READING_QUIZ,
    allowPinyinToggle: true,
    questions: [
      {
        section: QuestionSection.GRAMMAR,
        questionText: "选择最合适的词：他跑得（  ）我快。",
        pinyin: "Tā pǎo de (  ) wǒ kuài.",
        englishTranslation: "He runs faster than me.",
        optionA: "比 (bǐ)",
        optionB: "和 (hé)",
        optionC: "把 (bǎ)",
        optionD: "被 (bèi)",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "比 (bǐ) is used for comparisons: A + verb + 得 + 比 + B + adjective.",
      },
      {
        section: QuestionSection.READING,
        questionText: "因为明天要考试，所以他今天晚上早早就睡了。他为什么早睡？",
        pinyin: "Yīnwèi míngtiān yào kǎoshì, suǒyǐ tā jīntiān wǎnshang zǎozǎo jiù shuì le.",
        englishTranslation: "Because there is an exam tomorrow, he went to sleep early tonight.",
        optionA: "因为他生病了。",
        optionB: "因为明天有考试。",
        optionC: "因为他太累了。",
        optionD: "因为他要去旅游。",
        optionE: "",
        correctAnswer: AnswerOption.B,
        explanation: "因为明天要考试 (because there is an exam tomorrow) directly gives the reason.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "“虽然……但是……”表示什么关系？",
        pinyin: "“Suīrán... dànshì...” biǎoshì shénme guānxì?",
        englishTranslation: "What relationship does 'suīrán... dànshì...' express?",
        optionA: "Cause and effect",
        optionB: "Condition",
        optionC: "Concession / Contrast (Although... but...)",
        optionD: "Sequence",
        optionE: "",
        correctAnswer: AnswerOption.C,
        explanation: "虽然 (although) ... 但是 (but/yet) expresses a contrastive/concessive relationship.",
      },
    ],
  },
  {
    categorySlug: "hsk-3-4",
    title: "HSK 3 Comprehensive Mock Exam",
    slug: "hsk-3-comprehensive-mock",
    price: 29,
    duration: 90,
    subjects: ["Listening", "Reading", "Grammar", "Vocabulary"],
    hskLevel: 3,
    examType: ExamType.HSK_MOCK,
    allowPinyinToggle: false,
    questions: [
      {
        section: QuestionSection.LISTENING,
        questionText: "男：这次会议安排在周三上午还是周四下午？女：本来是周三，后来经理改到周四了。会议什么时候开？",
        pinyin: "Nán: Zhè cì huìyì ānpái zài Zhōusān shàngwǔ háishi Zhōusì xiàwǔ? Nǚ: Běnlái shì Zhōusān, hòulái jīnglǐ gǎi dào Zhōusì le.",
        englishTranslation: "Man: Is the meeting scheduled for Wednesday morning or Thursday afternoon? Woman: Originally Wednesday, later the manager changed it to Thursday.",
        optionA: "周三上午",
        optionB: "周四下午",
        optionC: "周五上午",
        optionD: "周二下午",
        optionE: "",
        correctAnswer: AnswerOption.B,
        explanation: "改到周四了 means it was changed to Thursday (周四下午).",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "请把桌子上（  ）杯子拿过来。",
        pinyin: "Qǐng bǎ zhuōzi shàng (  ) bēizi ná guòlái.",
        englishTranslation: "Please bring over the cup on the table.",
        optionA: "的",
        optionB: "地",
        optionC: "得",
        optionD: "了",
        optionE: "",
        correctAnswer: AnswerOption.A,
        explanation: "的 links a modifying phrase (桌子上, on the table) to a noun (杯子, cup).",
      },
      {
        section: QuestionSection.READING,
        questionText: "学习汉语不仅要多听多说，而且要每天坚持阅读。这句话强调什么？",
        pinyin: "Xuéxí Hànyǔ bùjǐn yào duō tīng duō shuō, érqiě yào měitiān jiānchí yuèdú.",
        englishTranslation: "Learning Chinese requires not only listening and speaking a lot, but also persisting in reading every day.",
        optionA: "只需要练习听力",
        optionB: "听说和每天阅读都很重要",
        optionC: "汉字不需要写",
        optionD: "每天只读一分钟就够了",
        optionE: "",
        correctAnswer: AnswerOption.B,
        explanation: "不仅……而且…… (not only... but also...) emphasizes both listening/speaking and daily reading.",
      },
    ],
  },
];

const vocabularySeed = [
  { hskLevel: 1, hanzi: "你好", pinyin: "nǐ hǎo", english: "hello", partOfSpeech: "expression", exampleHanzi: "你好，很高兴认识你。", examplePinyin: "Nǐ hǎo, hěn gāoxìng rènshi nǐ.", exampleEnglish: "Hello, nice to meet you." },
  { hskLevel: 1, hanzi: "谢谢", pinyin: "xièxie", english: "thank you", partOfSpeech: "verb", exampleHanzi: "谢谢你的帮助！", examplePinyin: "Xièxie nǐ de bāngzhù!", exampleEnglish: "Thank you for your help!" },
  { hskLevel: 1, hanzi: "学习", pinyin: "xuéxí", english: "to study; to learn", partOfSpeech: "verb", exampleHanzi: "我在学习汉语。", examplePinyin: "Wǒ zài xuéxí Hànyǔ.", exampleEnglish: "I am studying Chinese." },
  { hskLevel: 1, hanzi: "朋友", pinyin: "péngyou", english: "friend", partOfSpeech: "noun", exampleHanzi: "他是我的好朋友。", examplePinyin: "Tā shì wǒ de hǎo péngyou.", exampleEnglish: "He is my good friend." },
  { hskLevel: 1, hanzi: "学校", pinyin: "xuéxiào", english: "school", partOfSpeech: "noun", exampleHanzi: "学校离我家不远。", examplePinyin: "Xuéxiào lí wǒ jiā bù yuǎn.", exampleEnglish: "The school is not far from my home." },
  { hskLevel: 1, hanzi: "喜欢", pinyin: "xǐhuan", english: "to like", partOfSpeech: "verb", exampleHanzi: "我非常喜欢喝茶。", examplePinyin: "Wǒ fēicháng xǐhuan hē chá.", exampleEnglish: "I really like drinking tea." },
  { hskLevel: 1, hanzi: "明天", pinyin: "míngtiān", english: "tomorrow", partOfSpeech: "noun", exampleHanzi: "明天早上八点见。", examplePinyin: "Míngtiān zǎoshang bā diǎn jiàn.", exampleEnglish: "See you tomorrow morning at eight." },
  { hskLevel: 1, hanzi: "医生", pinyin: "yīshēng", english: "doctor", partOfSpeech: "noun", exampleHanzi: "她姐姐是一名医生。", examplePinyin: "Tā jiějie shì yì míng yīshēng.", exampleEnglish: "Her older sister is a doctor." },
  { hskLevel: 2, hanzi: "准备", pinyin: "zhǔnbèi", english: "to prepare; to intend", partOfSpeech: "verb", exampleHanzi: "我正在准备HSK考试。", examplePinyin: "Wǒ zhèngzài zhǔnbèi HSK kǎoshì.", exampleEnglish: "I am preparing for the HSK exam." },
  { hskLevel: 2, hanzi: "旅游", pinyin: "lǚyóu", english: "to travel", partOfSpeech: "verb", exampleHanzi: "今年夏天我想去北京旅游。", examplePinyin: "Jīnnián xiàtiān wǒ xiǎng qù Běijīng lǚyóu.", exampleEnglish: "This summer I want to travel to Beijing." },
  { hskLevel: 2, hanzi: "问题", pinyin: "wèntí", english: "question; problem", partOfSpeech: "noun", exampleHanzi: "你还有别的问题吗？", examplePinyin: "Nǐ hái yǒu bié de wèntí ma?", exampleEnglish: "Do you have any other questions?" },
  { hskLevel: 2, hanzi: "虽然", pinyin: "suīrán", english: "although", partOfSpeech: "conjunction", exampleHanzi: "虽然下雨了，但是他还是去了。", examplePinyin: "Suīrán xiàyǔ le, dànshì tā háishi qù le.", exampleEnglish: "Although it rained, he still went." },
  { hskLevel: 2, hanzi: "帮助", pinyin: "bāngzhù", english: "to help; assistance", partOfSpeech: "verb/noun", exampleHanzi: "老师经常帮助我们练习发音。", examplePinyin: "Lǎoshī jīngcháng bāngzhù wǒmen liànxí fāyīn.", exampleEnglish: "The teacher often helps us practice pronunciation." },
  { hskLevel: 2, hanzi: "意思", pinyin: "yìsi", english: "meaning; idea", partOfSpeech: "noun", exampleHanzi: "这个汉字是什么意思？", examplePinyin: "Zhège Hànzì shì shénme yìsi?", exampleEnglish: "What does this Chinese character mean?" },
  { hskLevel: 3, hanzi: "坚持", pinyin: "jiānchí", english: "to persist; to persevere", partOfSpeech: "verb", exampleHanzi: "学语言最重要的是每天坚持。", examplePinyin: "Xué yǔyán zuì zhòngyào de shì měitiān jiānchí.", exampleEnglish: "The most important thing in learning a language is persisting every day." },
  { hskLevel: 3, hanzi: "环境", pinyin: "huánjìng", english: "environment; surroundings", partOfSpeech: "noun", exampleHanzi: "这里的学习环境很安静。", examplePinyin: "Zhèlǐ de xuéxí huánjìng hěn ānjìng.", exampleEnglish: "The study environment here is very quiet." },
  { hskLevel: 3, hanzi: "决定", pinyin: "juédìng", english: "to decide; decision", partOfSpeech: "verb/noun", exampleHanzi: "她决定下个月参加HSK三级考试。", examplePinyin: "Tā juédìng xià ge yuè cānjiā HSK sān jí kǎoshì.", exampleEnglish: "She decided to take the HSK 3 exam next month." },
  { hskLevel: 3, hanzi: "提高", pinyin: "tígāo", english: "to improve; to raise", partOfSpeech: "verb", exampleHanzi: "多听录音能提高你的听力水平。", examplePinyin: "Duō tīng lùyīn néng tígāo nǐ de tīnglì shuǐpíng.", exampleEnglish: "Listening to recordings more can improve your listening level." },
  { hskLevel: 3, hanzi: "习惯", pinyin: "xíguàn", english: "habit; to be used to", partOfSpeech: "noun/verb", exampleHanzi: "我习惯早上背单词。", examplePinyin: "Wǒ xíguàn zǎoshang bèi dāncí.", exampleEnglish: "I am used to memorizing vocabulary in the morning." },
  { hskLevel: 3, hanzi: "影响", pinyin: "yǐngxiǎng", english: "to influence; effect", partOfSpeech: "verb/noun", exampleHanzi: "声调不准会影响别人理解。", examplePinyin: "Shēngdiào bù zhǔn huì yǐngxiǎng biérén lǐjiě.", exampleEnglish: "Inaccurate tones can affect others' understanding." },
];

async function main() {
  const categoryMap = new Map<string, string>();

  for (const category of categories) {
    const saved = await prisma.examCategory.upsert({
      where: { slug: category.slug },
      update: category,
      create: category,
    });
    categoryMap.set(category.slug, saved.id);
  }

  for (const exam of examsData) {
    const categoryId = categoryMap.get(exam.categorySlug);
    if (!categoryId) continue;

    const savedExam = await prisma.exam.upsert({
      where: { slug: exam.slug },
      update: {
        categoryId,
        title: exam.title,
        price: exam.price,
        duration: exam.duration,
        questionCount: exam.questions.length,
        subjects: exam.subjects,
        hskLevel: exam.hskLevel,
        examType: exam.examType,
        allowPinyinToggle: exam.allowPinyinToggle,
      },
      create: {
        categoryId,
        title: exam.title,
        slug: exam.slug,
        price: exam.price,
        duration: exam.duration,
        questionCount: exam.questions.length,
        subjects: exam.subjects,
        hskLevel: exam.hskLevel,
        examType: exam.examType,
        allowPinyinToggle: exam.allowPinyinToggle,
      },
    });

    const existingCount = await prisma.question.count({
      where: { examId: savedExam.id },
    });

    if (existingCount === 0) {
      await prisma.question.createMany({
        data: exam.questions.map((question) => ({
          examId: savedExam.id,
          ...question,
        })),
      });
    }
  }

  await syncUnitCheckpoints(prisma, null, "insert-missing");

  const existingVocabCount = await prisma.vocabularyItem.count();
  if (existingVocabCount === 0) {
    await prisma.vocabularyItem.createMany({
      data: vocabularySeed,
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
