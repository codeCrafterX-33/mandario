import hsk2CheckpointData from "@/content/course/hsk-2/unit-checkpoints.json";
import hsk3CheckpointData from "@/content/course/hsk-3/unit-checkpoints.json";
import hsk4CheckpointData from "@/content/course/hsk-4/unit-checkpoints.json";
import hsk5CheckpointData from "@/content/course/hsk-5/unit-checkpoints.json";
import hsk6CheckpointData from "@/content/course/hsk-6/unit-checkpoints.json";
import { AnswerOption, ExamType, QuestionSection } from "@/generated/prisma/enums";
import type { CourseTrackId } from "./chinese-course-types";
import { resolveCourseAudioUrl } from "./course-audio";
import type { QuestionPresentation } from "./hsk-paper";

export type HskUnitCheckpointQuestion = {
  sourceLessonSlug?: string;
  section: QuestionSection;
  questionText: string;
  pinyin: string;
  englishTranslation: string;
  audioText?: string;
  audioUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionPinyin?: [string, string, string, string];
  presentation?: QuestionPresentation;
  correctAnswer: AnswerOption;
  explanation: string;
};

export type HskUnitCheckpoint = {
  slug: string;
  title: string;
  description: string;
  unitNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  lessonRange: string;
  endLessonNumber: 4 | 8 | 12 | 16 | 20 | 24 | 28 | 32 | 36 | 40;
  categorySlug: string;
  hskLevel: 1 | 2 | 3 | 4 | 5 | 6;
  examType: ExamType;
  price: 0;
  duration: 5;
  allowPinyinToggle: true;
  subjects: string[];
  questions: HskUnitCheckpointQuestion[];
};

export type RawCheckpointQuestion = Omit<HskUnitCheckpointQuestion, "audioUrl" | "presentation">;

export function withResolvedAudio(
  questions: RawCheckpointQuestion[],
  trackId: CourseTrackId = "hsk-1",
): HskUnitCheckpointQuestion[] {
  return questions.map((q, idx) => ({
    ...q,
    audioUrl: q.audioText
      ? resolveCourseAudioUrl(q.audioText, "female", trackId)
      : null,
    presentation: q.optionPinyin
      ? { number: idx + 1, part: "", optionPinyin: q.optionPinyin }
      : undefined,
  }));
}

export const hskUnitCheckpoints: HskUnitCheckpoint[] = [
  {
    slug: "hsk-1-unit-1-checkpoint",
    title: "HSK 1 Unit 1 Checkpoint · Lessons 1–4",
    description:
      "5-minute workbook checkpoint covering greetings, introductions, café orders, numbers, and dates & clock time.",
    unitNumber: 1,
    lessonRange: "Lessons 1–4",
    endLessonNumber: 4,
    categorySlug: "hsk-1-2",
    hskLevel: 1,
    examType: ExamType.READING_QUIZ,
    price: 0,
    duration: 5,
    allowPinyinToggle: true,
    subjects: ["Listening", "Reading", "Vocabulary", "Grammar"],
    questions: withResolvedAudio([
      {
        section: QuestionSection.LISTENING,
        audioText: "认识你很高兴！",
        questionText: "听录音，选出最合适的意思：",
        pinyin: "Tīng lùyīn, xuǎnchū zuì héshì de yìsi:",
        englishTranslation: "Nice to meet you!",
        optionA: "Thank you very much!",
        optionB: "Nice to meet you!",
        optionC: "See you tomorrow!",
        optionD: "I am sorry!",
        correctAnswer: AnswerOption.B,
        explanation:
          "认识你很高兴 (rènshi nǐ hěn gāoxìng) is the standard polite greeting for 'Nice to meet you!'",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "高明不是老师，他是我的朋友。",
        questionText: "听录音，高明是谁？",
        pinyin: "Tīng lùyīn, Gāo Míng shì shéi?",
        englishTranslation: "Gao Ming is not a teacher; he is my friend.",
        optionA: "说话人的老师",
        optionB: "说话人的朋友",
        optionC: "说话人的同学",
        optionD: "说话人的医生",
        optionPinyin: [
          "shuōhuàrén de lǎoshī",
          "shuōhuàrén de péngyou",
          "shuōhuàrén de tóngxué",
          "shuōhuàrén de yīshēng",
        ],
        correctAnswer: AnswerOption.B,
        explanation:
          "The recording says 高明不是老师，他是我的朋友 (Gao Ming is not a teacher; he is my friend).",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "今天我想喝一杯茶，吃米饭。",
        questionText: "听录音，说话人今天想吃什么、喝什么？",
        pinyin: "Tīng lùyīn, shuōhuàrén jīntiān xiǎng chī shénme, hē shénme?",
        englishTranslation: "Today I would like to drink a cup of tea and eat rice.",
        optionA: "喝水，吃苹果",
        optionB: "喝茶，吃米饭",
        optionC: "喝咖啡，吃面包",
        optionD: "喝茶，吃水果",
        optionPinyin: [
          "hē shuǐ, chī píngguǒ",
          "hē chá, chī mǐfàn",
          "hē kāfēi, chī miànbāo",
          "hē chá, chī shuǐguǒ",
        ],
        correctAnswer: AnswerOption.B,
        explanation:
          "喝一杯茶 (drink a cup of tea) and 吃米饭 (eat rice) match option B.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "现在九点十分。",
        questionText: "听录音，现在几点？",
        pinyin: "Tīng lùyīn, xiànzài jǐ diǎn?",
        englishTranslation: "It is 9:10 right now.",
        optionA: "9:05",
        optionB: "9:10",
        optionC: "10:09",
        optionD: "8:10",
        correctAnswer: AnswerOption.B,
        explanation: "九点 (9 o'clock) + 十分 (10 minutes) = 9:10.",
      },
      {
        section: QuestionSection.READING,
        questionText: "林安是中国人，高明不是中国人，他是美国人。谁是美国人？",
        pinyin: "Lín Ān shì Zhōngguórén, Gāo Míng bú shì Zhōngguórén, tā shì Měiguórén. Shéi shì Měiguórén?",
        englishTranslation:
          "Lin An is Chinese. Gao Ming is not Chinese; he is American. Who is American?",
        optionA: "林安",
        optionB: "高明",
        optionC: "林安和高明",
        optionD: "老师",
        optionPinyin: ["Lín Ān", "Gāo Míng", "Lín Ān hé Gāo Míng", "lǎoshī"],
        correctAnswer: AnswerOption.B,
        explanation: "The second clause states 高明不是中国人，他是美国人.",
      },
      {
        section: QuestionSection.READING,
        questionText: "一杯茶十块，两个苹果四块。一共多少钱？",
        pinyin: "Yì bēi chá shí kuài, liǎng ge píngguǒ sì kuài. Yígòng duōshao qián?",
        englishTranslation:
          "One cup of tea is 10 kuai, and two apples are 4 kuai. How much in total?",
        optionA: "十块",
        optionB: "十二块",
        optionC: "十四块",
        optionD: "十六块",
        optionPinyin: ["shí kuài", "shí'èr kuài", "shísì kuài", "shíliù kuài"],
        correctAnswer: AnswerOption.C,
        explanation: "10 (十) + 4 (四) = 14 (十四块).",
      },
      {
        section: QuestionSection.READING,
        questionText: "今天星期五，明天我们去喝茶。他们哪天去喝茶？",
        pinyin: "Jīntiān Xīngqīwǔ, míngtiān wǒmen qù hē chá. Tāmen nǎ tiān qù hē chá?",
        englishTranslation: "Today is Friday; tomorrow we are going to drink tea.",
        optionA: "星期四",
        optionB: "星期五",
        optionC: "星期六",
        optionD: "星期天",
        optionPinyin: ["Xīngqīsì", "Xīngqīwǔ", "Xīngqīliù", "Xīngqītiān"],
        correctAnswer: AnswerOption.C,
        explanation: "If today is Friday (星期五), tomorrow (明天) is Saturday (星期六).",
      },
      {
        section: QuestionSection.READING,
        questionText: "“对不起！” 下面哪个回答最合适？",
        pinyin: "“Duìbuqǐ!” Xiàmiàn nǎge huídá zuì héshì?",
        englishTranslation: "Which reply best responds to 'I am sorry!'?",
        optionA: "不客气！",
        optionB: "没关系！",
        optionC: "你好！",
        optionD: "再见！",
        optionPinyin: ["Bú kèqi!", "Méi guānxi!", "Nǐ hǎo!", "Zàijiàn!"],
        correctAnswer: AnswerOption.B,
        explanation:
          "没关系 (méi guānxi, 'it doesn't matter / no problem') is the natural reply to 对不起 (sorry), while 不客气 responds to 谢谢.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "选择正确的量词：我想喝一（  ）茶。",
        pinyin: "Xuǎnzé zhèngquè de liàngcí: Wǒ xiǎng hē yì (  ) chá.",
        englishTranslation: "I want to drink a (measure word) of tea.",
        optionA: "个",
        optionB: "口",
        optionC: "杯",
        optionD: "岁",
        optionPinyin: ["gè", "kǒu", "bēi", "suì"],
        correctAnswer: AnswerOption.C,
        explanation: "杯 (bēi) is the measure word for cups or glasses of drinks like tea or water.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "“十月八号” 是哪一天？",
        pinyin: "“Shí yuè bā hào” shì nǎ yì tiān?",
        englishTranslation: "Which date is 十月八号?",
        optionA: "August 10",
        optionB: "October 8",
        optionC: "October 18",
        optionD: "November 8",
        correctAnswer: AnswerOption.B,
        explanation: "Chinese dates put month first: 十月 (October) 八号 (8th).",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "怎么说 “2:00”？",
        pinyin: "Zěnme shuō “2:00”?",
        englishTranslation: "How do you say '2:00' in Mandarin?",
        optionA: "二点",
        optionB: "两点",
        optionC: "二号",
        optionD: "两号",
        optionPinyin: ["èr diǎn", "liǎng diǎn", "èr hào", "liǎng hào"],
        correctAnswer: AnswerOption.B,
        explanation: "Clock time always uses 两点 (liǎng diǎn) for 2:00, never 二点.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "哪句问句语序最自然？",
        pinyin: "Nǎ jù wènjù yǔxù zuì zìrán?",
        englishTranslation: "Which question has the most natural Mandarin word order?",
        optionA: "你叫什么名字？",
        optionB: "什么名字你叫？",
        optionC: "你什么叫名字？",
        optionD: "名字你叫什么？",
        optionPinyin: [
          "Nǐ jiào shénme míngzi?",
          "Shénme míngzi nǐ jiào?",
          "Nǐ shénme jiào míngzi?",
          "Míngzi nǐ jiào shénme?",
        ],
        correctAnswer: AnswerOption.A,
        explanation:
          "Mandarin question words stay in the same position as the answer: 你叫 + 什么名字？",
      },
    ]),
  },
  {
    slug: "hsk-1-unit-2-checkpoint",
    title: "HSK 1 Unit 2 Checkpoint · Lessons 5–8",
    description:
      "5-minute workbook checkpoint covering family, locations, neighborhood shopping, and learned skills with 会 & 能.",
    unitNumber: 2,
    lessonRange: "Lessons 5–8",
    endLessonNumber: 8,
    categorySlug: "hsk-1-2",
    hskLevel: 1,
    examType: ExamType.READING_QUIZ,
    price: 0,
    duration: 5,
    allowPinyinToggle: true,
    subjects: ["Listening", "Reading", "Vocabulary", "Grammar"],
    questions: withResolvedAudio([
      {
        section: QuestionSection.LISTENING,
        audioText: "我家有三口人。",
        questionText: "听录音，说话人家里有几口人？",
        pinyin: "Tīng lùyīn, shuōhuàrén jiālǐ yǒu jǐ kǒu rén?",
        englishTranslation: "There are three people in my family.",
        optionA: "两口人",
        optionB: "三口人",
        optionC: "四口人",
        optionD: "五口人",
        optionPinyin: ["liǎng kǒu rén", "sān kǒu rén", "sì kǒu rén", "wǔ kǒu rén"],
        correctAnswer: AnswerOption.B,
        explanation: "三口人 (sān kǒu rén) means three family members.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "商店在学校前面。",
        questionText: "听录音，商店在哪儿？",
        pinyin: "Tīng lùyīn, shāngdiàn zài nǎr?",
        englishTranslation: "The shop is in front of the school.",
        optionA: "在学校后面",
        optionB: "在学校里面",
        optionC: "在学校前面",
        optionD: "在医院前面",
        optionPinyin: [
          "zài xuéxiào hòumiàn",
          "zài xuéxiào lǐmiàn",
          "zài xuéxiào qiánmiàn",
          "zài yīyuàn qiánmiàn",
        ],
        correctAnswer: AnswerOption.C,
        explanation: "前面 (qiánmiàn) means 'in front of': 在学校前面.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "我想买一点儿水果。",
        questionText: "听录音，说话人想买什么？",
        pinyin: "Tīng lùyīn, shuōhuàrén xiǎng mǎi shénme?",
        englishTranslation: "I want to buy a little fruit.",
        optionA: "买一点儿茶",
        optionB: "买一点儿衣服",
        optionC: "买一点儿水果",
        optionD: "买一点儿米饭",
        optionPinyin: [
          "mǎi yìdiǎnr chá",
          "mǎi yìdiǎnr yīfu",
          "mǎi yìdiǎnr shuǐguǒ",
          "mǎi yìdiǎnr mǐfàn",
        ],
        correctAnswer: AnswerOption.C,
        explanation: "水果 (shuǐguǒ) means fruit.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "我会做中国菜。",
        questionText: "听录音，说话人会做什么？",
        pinyin: "Tīng lùyīn, shuōhuàrén huì zuò shénme?",
        englishTranslation: "I know how to cook Chinese food.",
        optionA: "会写汉字",
        optionB: "会做中国菜",
        optionC: "会开车",
        optionD: "会说英语",
        optionPinyin: [
          "huì xiě Hànzì",
          "huì zuò Zhōngguócài",
          "huì kāichē",
          "huì shuō Yīngyǔ",
        ],
        correctAnswer: AnswerOption.B,
        explanation: "做中国菜 (zuò Zhōngguócài) means to cook Chinese food.",
      },
      {
        section: QuestionSection.READING,
        questionText: "我爸爸是医生，我妈妈是老师。我家里没有猫。谁是医生？",
        pinyin: "Wǒ bàba shì yīshēng, wǒ māma shì lǎoshī. Wǒ jiālǐ méiyǒu māo. Shéi shì yīshēng?",
        englishTranslation:
          "My dad is a doctor and my mom is a teacher. We don't have a cat at home.",
        optionA: "妈妈",
        optionB: "爸爸",
        optionC: "小猫",
        optionD: "朋友",
        optionPinyin: ["māma", "bàba", "xiǎomāo", "péngyou"],
        correctAnswer: AnswerOption.B,
        explanation: "我爸爸是医生 states that Dad is a doctor.",
      },
      {
        section: QuestionSection.READING,
        questionText: "书在桌子上，电脑在桌子下面。电脑在哪儿？",
        pinyin: "Shū zài zhuōzi shàng, diànnǎo zài zhuōzi xiàmiàn. Diànnǎo zài nǎr?",
        englishTranslation:
          "The book is on the table, and the computer is under the table.",
        optionA: "在桌子上",
        optionB: "在椅子上",
        optionC: "在桌子下面",
        optionD: "在商店里",
        optionPinyin: [
          "zài zhuōzi shàng",
          "zài yǐzi shàng",
          "zài zhuōzi xiàmiàn",
          "zài shāngdiàn lǐ",
        ],
        correctAnswer: AnswerOption.C,
        explanation: "电脑在桌子下面 means the computer is under the table.",
      },
      {
        section: QuestionSection.READING,
        questionText: "这件衣服太漂亮了，也不贵！说话人觉得这件衣服怎么样？",
        pinyin: "Zhè jiàn yīfu tài piàoliang le, yě bú guì! Shuōhuàrén juéde zhè jiàn yīfu zěnmeyàng?",
        englishTranslation:
          "This piece of clothing is so pretty, and it's not expensive either!",
        optionA: "很贵",
        optionB: "太小了",
        optionC: "漂亮又不贵",
        optionD: "不好看",
        optionPinyin: ["hěn guì", "tài xiǎo le", "piàoliang yòu bú guì", "bù hǎokàn"],
        correctAnswer: AnswerOption.C,
        explanation: "太漂亮了 (very pretty) + 也不贵 (not expensive either) = pretty and affordable.",
      },
      {
        section: QuestionSection.READING,
        questionText: "大卫会说汉语，也会写汉字，但是不会做中国菜。大卫不会什么？",
        pinyin: "Dàwèi huì shuō Hànyǔ, yě huì xiě Hànzì, dànshì bú huì zuò Zhōngguócài. Dàwèi bú huì shénme?",
        englishTranslation:
          "David can speak Chinese and write characters, but he cannot cook Chinese food.",
        optionA: "说汉语",
        optionB: "写汉字",
        optionC: "做中国菜",
        optionD: "看书",
        optionPinyin: ["shuō Hànyǔ", "xiě Hànzì", "zuò Zhōngguócài", "kànshū"],
        correctAnswer: AnswerOption.C,
        explanation: "但是不会做中国菜 directly states he doesn't know how to cook Chinese food.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "“哪儿 (nǎr)” 和 “那儿 (nàr)” 分别是什么意思？",
        pinyin: "“Nǎr” hé “nàr” fēnbié shì shénme yìsi?",
        englishTranslation: "What do 哪儿 and 那儿 mean respectively?",
        optionA: "there / where",
        optionB: "where / there",
        optionC: "here / there",
        optionD: "who / what",
        correctAnswer: AnswerOption.B,
        explanation: "哪儿 (3rd tone nǎr) means 'where', and 那儿 (4th tone nàr) means 'there'.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "问小孩子年龄，最常用哪个词？",
        pinyin: "Wèn xiǎo háizi niánlíng, zuì chángyòng nǎge cí?",
        englishTranslation: "Which word is most commonly used to ask a young child's age?",
        optionA: "几岁",
        optionB: "几口",
        optionC: "多少块",
        optionD: "几点",
        optionPinyin: ["jǐ suì", "jǐ kǒu", "duōshao kuài", "jǐ diǎn"],
        correctAnswer: AnswerOption.A,
        explanation: "几岁 (jǐ suì, 'how many years old') is used for asking children's ages.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "否定 “我有猫”，应该怎么说？",
        pinyin: "Fǒudìng “Wǒ yǒu māo”, yīnggāi zěnme shuō?",
        englishTranslation: "How do you negate 'I have a cat' (我有猫)?",
        optionA: "我不有猫。",
        optionB: "我没有猫。",
        optionC: "我没了猫。",
        optionD: "我不猫。",
        optionPinyin: ["Wǒ bù yǒu māo.", "Wǒ méiyǒu māo.", "Wǒ méi le māo.", "Wǒ bù māo."],
        correctAnswer: AnswerOption.B,
        explanation: "The verb 有 (have) is always negated with 没 / 没有 — never 不有.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "表示通过学习掌握的技能（比如说汉语），用哪个词？",
        pinyin: "Biǎoshì tōngguò xuéxí zhǎngwò de jìnéng, yòng nǎge cí?",
        englishTranslation: "Which modal verb expresses a learned skill (like speaking Chinese)?",
        optionA: "在",
        optionB: "会",
        optionC: "有",
        optionD: "太",
        optionPinyin: ["zài", "huì", "yǒu", "tài"],
        correctAnswer: AnswerOption.B,
        explanation: "会 (huì) expresses a skill acquired through learning, such as 会说汉语 or 会写汉字.",
      },
    ]),
  },
  {
    slug: "hsk-1-unit-3-checkpoint",
    title: "HSK 1 Unit 3 Checkpoint · Lessons 9–12",
    description:
      "5-minute workbook checkpoint covering ongoing 在…呢 actions, weather forecasts, transport, and completed 了 vs. 没.",
    unitNumber: 3,
    lessonRange: "Lessons 9–12",
    endLessonNumber: 12,
    categorySlug: "hsk-1-2",
    hskLevel: 1,
    examType: ExamType.READING_QUIZ,
    price: 0,
    duration: 5,
    allowPinyinToggle: true,
    subjects: ["Listening", "Reading", "Vocabulary", "Grammar"],
    questions: withResolvedAudio([
      {
        section: QuestionSection.LISTENING,
        audioText: "爸爸在看电视。",
        questionText: "听录音，爸爸在做什么？",
        pinyin: "Tīng lùyīn, bàba zài zuò shénme?",
        englishTranslation: "Dad is watching TV.",
        optionA: "在看书",
        optionB: "在工作",
        optionC: "在看电视",
        optionD: "在睡觉",
        optionPinyin: ["zài kànshū", "zài gōngzuò", "zài kàn diànshì", "zài shuìjiào"],
        correctAnswer: AnswerOption.C,
        explanation: "看电视 (kàn diànshì) means watching television.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "明天会下雨。",
        questionText: "听录音，明天天气怎么样？",
        pinyin: "Tīng lùyīn, míngtiān tiānqì zěnmeyàng?",
        englishTranslation: "It will rain tomorrow.",
        optionA: "会下雨",
        optionB: "很热",
        optionC: "不下雨",
        optionD: "天气很好",
        optionPinyin: ["huì xiàyǔ", "hěn rè", "bú xiàyǔ", "tiānqì hěn hǎo"],
        correctAnswer: AnswerOption.A,
        explanation: "会下雨 (huì xiàyǔ) means 'it will / is likely to rain'.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "火车站在医院旁边。",
        questionText: "听录音，火车站在哪儿？",
        pinyin: "Tīng lùyīn, huǒchēzhàn zài nǎr?",
        englishTranslation: "The train station is next to the hospital.",
        optionA: "在学校旁边",
        optionB: "在医院旁边",
        optionC: "在商店后面",
        optionD: "在飞机旁边",
        optionPinyin: [
          "zài xuéxiào pángbiān",
          "zài yīyuàn pángbiān",
          "zài shāngdiàn hòumiàn",
          "zài fēijī pángbiān",
        ],
        correctAnswer: AnswerOption.B,
        explanation: "在医院旁边 means 'next to the hospital'.",
      },
      {
        section: QuestionSection.LISTENING,
        audioText: "我已经吃药了。",
        questionText: "听录音，说话人已经做了什么？",
        pinyin: "Tīng lùyīn, shuōhuàrén yǐjīng zuò le shénme?",
        englishTranslation: "I have already taken medicine.",
        optionA: "已经回家了",
        optionB: "已经吃饭了",
        optionC: "已经吃药了",
        optionD: "已经睡觉了",
        optionPinyin: [
          "yǐjīng huíjiā le",
          "yǐjīng chīfàn le",
          "yǐjīng chī yào le",
          "yǐjīng shuìjiào le",
        ],
        correctAnswer: AnswerOption.C,
        explanation: "吃药 (chī yào) means to take medicine, and 已经…了 means already completed.",
      },
      {
        section: QuestionSection.READING,
        questionText: "林安下午在学校看书，晚上回家休息。林安晚上做什么？",
        pinyin: "Lín Ān xiàwǔ zài xuéxiào kànshū, wǎnshang huíjiā xiūxi. Lín Ān wǎnshang zuò shénme?",
        englishTranslation:
          "Lin An reads at school in the afternoon and goes home to rest in the evening.",
        optionA: "去商店",
        optionB: "在学校工作",
        optionC: "回家休息",
        optionD: "坐飞机",
        optionPinyin: ["qù shāngdiàn", "zài xuéxiào gōngzuò", "huíjiā xiūxi", "zuò fēijī"],
        correctAnswer: AnswerOption.C,
        explanation: "晚上回家休息 states that Lin An goes home to rest in the evening.",
      },
      {
        section: QuestionSection.READING,
        questionText: "今天很冷，外面风很大，多穿一点儿衣服。今天天气怎么样？",
        pinyin: "Jīntiān hěn lěng, wàimiàn fēng hěn dà, duō chuān yìdiǎnr yīfu. Jīntiān tiānqì zěnmeyàng?",
        englishTranslation:
          "Today is very cold and windy outside; put on a bit more clothing.",
        optionA: "很热",
        optionB: "很冷，风很大",
        optionC: "下大雨",
        optionD: "不冷",
        optionPinyin: ["hěn rè", "hěn lěng, fēng hěn dà", "xià dàyǔ", "bù lěng"],
        correctAnswer: AnswerOption.B,
        explanation: "今天很冷，外面风很大 describes cold and windy weather.",
      },
      {
        section: QuestionSection.READING,
        questionText: "我们坐出租车去火车站，二十分钟到。他们怎么去火车站？",
        pinyin: "Wǒmen zuò chūzūchē qù huǒchēzhàn, èrshí fēnzhōng dào. Tāmen zěnme qù huǒchēzhàn?",
        englishTranslation:
          "We are taking a taxi to the train station; it takes 20 minutes.",
        optionA: "走路去",
        optionB: "坐飞机去",
        optionC: "坐出租车去",
        optionD: "自己开车去",
        optionPinyin: ["zǒulù qù", "zuò fēijī qù", "zuò chūzūchē qù", "zìjǐ kāichē qù"],
        correctAnswer: AnswerOption.C,
        explanation: "坐出租车去 means 'go by taxi'.",
      },
      {
        section: QuestionSection.READING,
        questionText: "昨天我生病了，去医院了，没去学校。昨天说话人去学校了吗？",
        pinyin: "Zuótiān wǒ shēngbìng le, qù yīyuàn le, méi qù xuéxiào. Zuótiān shuōhuàrén qù xuéxiào le ma?",
        englishTranslation:
          "Yesterday I got sick, went to the hospital, and didn't go to school.",
        optionA: "去学校了",
        optionB: "没去学校",
        optionC: "去火车站了",
        optionD: "去商店了",
        optionPinyin: ["qù xuéxiào le", "méi qù xuéxiào", "qù huǒchēzhàn le", "qù shāngdiàn le"],
        correctAnswer: AnswerOption.B,
        explanation: "没去学校 explicitly says the speaker did not go to school yesterday.",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "作为乘客乘出租车或飞机，应该用哪个动词？",
        pinyin: "Zuòwéi chéngkè chéng chūzūchē huò fēijī, yīnggāi yòng nǎge dòngcí?",
        englishTranslation: "When riding as a passenger in a taxi or plane, which verb do you use?",
        optionA: "开",
        optionB: "坐",
        optionC: "穿",
        optionD: "喂",
        optionPinyin: ["kāi", "zuò", "chuān", "wéi"],
        correctAnswer: AnswerOption.B,
        explanation: "Use 坐 (zuò) for riding as a passenger (坐出租车, 坐飞机), and 开 (kāi) for driving (开车).",
      },
      {
        section: QuestionSection.VOCABULARY,
        questionText: "接电话时常用的问候语是哪一个？",
        pinyin: "Jiē diànhuà shí chángyòng de wènhòuyǔ shì nǎ yíge?",
        englishTranslation: "Which greeting is used when answering a phone call?",
        optionA: "喂",
        optionB: "请",
        optionC: "呢",
        optionD: "吧",
        optionPinyin: ["wéi", "qǐng", "ne", "ba"],
        correctAnswer: AnswerOption.A,
        explanation: "喂 (wéi) is used when answering or starting a phone call.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "否定过去发生的动作（“昨天我……去学校”），哪句正确？",
        pinyin: "Fǒudìng guòqù fāshēng de dòngzuò, nǎ jù zhèngquè?",
        englishTranslation: "Which sentence correctly negates a past action?",
        optionA: "昨天我没去学校了。",
        optionB: "昨天我不去学校了。",
        optionC: "昨天我没去学校。",
        optionD: "昨天我去没学校了。",
        optionPinyin: [
          "Zuótiān wǒ méi qù xuéxiào le.",
          "Zuótiān wǒ bú qù xuéxiào le.",
          "Zuótiān wǒ méi qù xuéxiào.",
          "Zuótiān wǒ qù méi xuéxiào le.",
        ],
        correctAnswer: AnswerOption.C,
        explanation: "When negating a past action with 没, always drop 了: 昨天我没去学校.",
      },
      {
        section: QuestionSection.GRAMMAR,
        questionText: "表示“动作正在进行”，哪句用得最对？",
        pinyin: "Biǎoshì “dòngzuò zhèngzài jìnxíng”, nǎ jù yòng de zuì duì?",
        englishTranslation: "Which sentence correctly expresses an action happening right now?",
        optionA: "你在做什么呢？",
        optionB: "你做了什么呢？",
        optionC: "你没做什么呢？",
        optionD: "你明天做什么了？",
        optionPinyin: [
          "Nǐ zài zuò shénme ne?",
          "Nǐ zuò le shénme ne?",
          "Nǐ méi zuò shénme ne?",
          "Nǐ míngtiān zuò shénme le?",
        ],
        correctAnswer: AnswerOption.A,
        explanation: "在 + Verb + 呢 (你在做什么呢？) expresses an ongoing action right now.",
      },
    ]),
  },
  ...[
    ...hsk2CheckpointData,
    ...hsk3CheckpointData,
    ...hsk4CheckpointData,
    ...hsk5CheckpointData,
    ...hsk6CheckpointData,
  ].map((checkpoint) => ({
    ...checkpoint,
    questions: withResolvedAudio(
      checkpoint.questions as RawCheckpointQuestion[],
      `hsk-${checkpoint.hskLevel as HskUnitCheckpoint["hskLevel"]}`,
    ),
  } as HskUnitCheckpoint)),
];

export function getHskCheckpointCategory(hskLevel: HskUnitCheckpoint["hskLevel"]) {
  if (hskLevel >= 5) {
    return { slug: "hsk-5-6", name: "HSK 5–6 Advanced", description: "Advanced Mandarin listening and reading practice.", hskLevel: 5 };
  }
  return hskLevel >= 3
    ? { slug: "hsk-3-4", name: "HSK 3–4 Intermediate", description: "Intermediate HSK exams and practice.", hskLevel: 3 }
    : { slug: "hsk-1-2", name: "HSK 1–2 Foundations", description: "Beginner HSK mock exams and drills covering everyday Mandarin, tones, and core 300 words.", hskLevel: 1 };
}

export function findHskUnitCheckpointBySlug(
  slug: string,
): HskUnitCheckpoint | undefined {
  return hskUnitCheckpoints.find((cp) => cp.slug === slug);
}

export function getHskUnitCheckpointForLesson(
  trackId: string | undefined,
  lessonNumber: number,
): HskUnitCheckpoint | null {
  return (
    hskUnitCheckpoints.find((cp) => `hsk-${cp.hskLevel}` === trackId && cp.endLessonNumber === lessonNumber) ?? null
  );
}
