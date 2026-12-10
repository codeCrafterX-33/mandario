import type { ChineseLesson } from "@/lib/chinese-course-types";
import type { LessonIllustration } from "./revision-illustrated-examples";

type Caption = LessonIllustration["captions"][number];
type PatternScene = [alt: string, zh: string, pinyin: string, en: string, source?: string];

const hsk4Scenes: PatternScene[] = [
  ["A friend holds an umbrella over another in heavy rain.", "即使下雨，他也会来接我。", "Jíshǐ xiàyǔ, tā yě huì lái jiē wǒ.", "Even if it rains, he’ll still come to meet me."],
  ["Two friends with umbrellas arrive at a library in the rain.", "尽管雨下得很大，我们的见面却没有取消。", "Jǐnguǎn yǔ xià de hěn dà, wǒmen de jiànmiàn què méiyǒu qǔxiāo.", "Although it was raining heavily, we still met as planned."],
  ["A job applicant introduces herself to a manager.", "不管经理问什么，我们都认真回答。", "Bùguǎn jīnglǐ wèn shénme, wǒmen dōu rènzhēn huídá.", "Whatever the manager asks, we answer thoughtfully."],
  ["An office worker turns in surprise and sees a colleague at her desk.", "我以为她出差了，原来她还在办公室。", "Wǒ yǐwéi tā chūchāi le, yuánlái tā hái zài bàngōngshì.", "I thought she was away on business, but it turns out she’s still in the office."],
  ["Two friends compare a long jade shirt and a shorter coral shirt.", "对我来说，买衬衫时合身最重要，尤其是袖子的长度。", "Duì wǒ láishuō, mǎi chènshān shí héshēn zuì zhòngyào, yóuqí shì xiùzi de chángdù.", "Fit matters most to me when buying a shirt, especially the sleeve length.", "course/hsk-3/shopping.webp"],
  ["Two customers taste tea in a small tea shop.", "在价格差不多的情况下，我会选这家小店的茶。", "Zài jiàgé chàbuduō de qíngkuàng xià, wǒ huì xuǎn zhè jiā xiǎodiàn de chá.", "If the prices are about the same, I’d choose the tea from this small shop."],
  ["Someone offers warm water to a person resting with a cough.", "要是一直咳嗽，就先喝点儿温水，休息一下。", "Yàoshi yìzhí késou, jiù xiān hē diǎnr wēnshuǐ, xiūxi yíxià.", "If you keep coughing, have some warm water and get some rest."],
  ["A passerby stops to notice a flowering tree on a city street.", "只要停下来看看，就能发现身边的美。", "Zhǐyào tíng xiàlai kànkan, jiù néng fāxiàn shēnbiān de měi.", "If you stop and look, you can find beauty around you."],
  ["A runner practises on a track as the sun comes out.", "通过每天练习，我获得了参加比赛的机会。", "Tōngguò měitiān liànxí, wǒ huòdé le cānjiā bǐsài de jīhuì.", "By practising every day, I earned the chance to compete."],
  ["Two friends share a quiet evening meal.", "在我看来，幸福可以很简单，比如和朋友一起吃饭。", "Zài wǒ kànlái, xìngfú kěyǐ hěn jiǎndān, bǐrú hé péngyou yìqǐ chīfàn.", "To me, happiness can be simple, like sharing a meal with friends."],
  ["A traveller reads beside a train window.", "无论在哪里，我都会抽时间读书。", "Wúlùn zài nǎlǐ, wǒ dōu huì chōu shíjiān dúshū.", "Wherever I am, I make time to read."],
  ["Two friends talk through a map at a study table.", "对于不熟悉的话题，问题再难，多交流也能进步。", "Duìyú bù shúxī de huàtí, wèntí zài nán, duō jiāoliú yě néng jìnbù.", "With an unfamiliar topic, talking it through helps you improve, however hard the questions are.", "course/hsk-3/understanding.webp"],
  ["Tea is poured near a traditional opera performance.", "随着了解的加深，我越来越喜欢这些传统表演。", "Suízhe liǎojiě de jiāshēn, wǒ yuèláiyuè xǐhuan zhèxiē chuántǒng biǎoyǎn.", "The more I learn about these traditional performances, the more I like them."],
  ["Neighbours pick up litter together in a park.", "既然大家都常来这个公园，我们就一起把它打扫干净。", "Jìrán dàjiā dōu cháng lái zhège gōngyuán, wǒmen jiù yìqǐ bǎ tā dǎsǎo gānjìng.", "Since we all use this park often, let’s clean it up together."],
  ["A teacher guides a child through an exercise at a desk.", "学习时千万别急，大约十分钟就能做完这道题。", "Xuéxí shí qiānwàn bié jí, dàyuē shí fēnzhōng jiù néng zuòwán zhè dào tí.", "Don’t rush when you study. You can finish this problem in about ten minutes."],
  ["A neighbour helps carry groceries up the stairs.", "拿帮邻居提东西来说，一件小事也能让人觉得温暖。", "Ná bāng línjū tí dōngxi láishuō, yí jiàn xiǎoshì yě néng ràng rén juéde wēnnuǎn.", "Take carrying things for a neighbour. Even a small gesture can make someone feel cared for."],
  ["A gardener tends flowering plants under a cloudy sky.", "虽然天阴，她仍然按时去照顾花。", "Suīrán tiān yīn, tā réngrán ànshí qù zhàogù huā.", "Although it’s cloudy, she still goes to tend the flowers on schedule."],
  ["A student sits at a laptop next to a printer.", "先打开文件，接着打印需要的材料。", "Xiān dǎkāi wénjiàn, jiēzhe dǎyìn xūyào de cáiliào.", "First open the file, then print the materials you need."],
  ["Steaming buns sit in a bamboo basket.", "这些包子谁尝了都说香，关键在于馅儿新鲜。", "Zhèxiē bāozi shéi cháng le dōu shuō xiāng, guānjiàn zàiyú xiànr xīnxiān.", "Everyone who tries these buns says they taste great. The key is the fresh filling."],
  ["A traveller photographs a mountain view through a train window.", "我一看到窗外的山，就拿起了相机。", "Wǒ yí kàndào chuāngwài de shān, jiù náqǐ le xiàngjī.", "As soon as I saw the mountains outside the window, I picked up my camera."],
];

function makeIllustration(lesson: ChineseLesson, alt: string, caption: Caption, source?: string): LessonIllustration {
  return {
    src: source ?? `revision/${lesson.trackId}/${String(lesson.number).padStart(2, "0")}.webp`,
    alt,
    captions: [caption],
    dimensions: source ? [640, 640] : [256, 256],
  };
}

export function upperLevelPatternIllustration(lesson: ChineseLesson): LessonIllustration | undefined {
  if (lesson.trackId !== "hsk-4") return;
  const scene = hsk4Scenes[lesson.number - 1];
  if (!scene) return;
  const [alt, zh, pinyin, en, source] = scene;
  return makeIllustration(lesson, alt, { zh, pinyin, en }, source);
}

const hsk5Scenes = [
  "A reader checks a newspaper beside a bus-route diagram.",
  "A student fills in an appointment form at a school reception desk.",
  "A reviewer studies his notes with two clocks showing different times.",
  "An attendant directs a queue at the entrance to a crowded hall.",
  "A supervisor hands a laptop to an intern.",
  "A presenter points to a worked example during a talk.",
  "A teacher encourages a student to try another answer.",
  "A proofreader plans time for reviewing marked-up pages.",
  "A repair technician discusses a quote and shows the customer two parts.",
  "A person moves a device away from a glass of water.",
  "A shopkeeper checks the time while speaking to a courier.",
  "Two customers compare different headphones in a shop.",
  "A tired worker pauses at her desk in the afternoon.",
  "A person keeps his balance as he steps onto a low platform.",
  "Two friends talk over a meal with fresh ingredients on the table.",
  "A concerned woman talks about her feelings with a friend.",
  "Three visitors look at ceramics in a small community exhibition.",
  "Friends watch a performer on a theatre stage.",
  "Two people examine a tote bag made with a traditional weaving technique.",
  "A writer watches an artisan repair an umbrella at a stall.",
  "Two travellers check their tickets beside a train.",
  "A wheelchair user approaches a staffed desk near an accessible entrance.",
  "A worker inspects a wet road behind a temporary barrier.",
  "A man adjusts an arrow sign at a junction.",
  "A sandbank curves around the mouth of a river.",
  "Two people make a stand from reclaimed cardboard.",
  "A weather observer checks a rain gauge.",
  "A person reaches for the light switch in an empty room.",
  "Two friends recall an earlier encounter near a doorway.",
  "A colleague explains a schedule correction on his phone.",
  "Three people discuss using a room and look at its floor plan.",
  "A traveller reaches for his phone to contact a friend.",
  "A reader studies an article with drawings of public benches.",
  "A presenter refers to a drawing of the old entrance.",
  "A student calls her teacher after finding a form is missing.",
  "Three volunteers review a paper sign-in form.",
];

const hsk6Scenes = [
  "Residents talk beside an accessible lane at a market.",
  "Three researchers compare two charts.",
  "A manager sets up bins for a recycling program.",
  "Committee members look at the weekdays on a calendar.",
  "A hotline worker answers a desk phone.",
  "An evening worker places a note in a handover book.",
  "An auditor compares a receipt with an invoice.",
  "A manager shows a progress board to community members.",
  "Three people review a budget at a table.",
  "Two people negotiate an inspection date over an agreement.",
  "Students gather around a vendor with a few small packages.",
  "A storekeeper sorts parts into separate bins.",
  "A field researcher measures conditions by the water.",
  "A technician restarts a device that displays a fault symbol.",
  "Three people review a chart with three bars.",
  "A technician tests a device connected to two routers.",
  "Residents study a plan while looking out over a riverbank.",
  "A worker clears debris from a school drainage channel.",
  "Shoppers return to a commercial street in spring.",
  "Two facilities workers inspect pipes and discuss maintenance.",
  "An employee explains a public notice to a group of visitors.",
  "A dispatcher listens to passengers at a transport counter.",
  "Two adults help a child put on a backpack.",
  "An interviewer takes notes in a busy plaza during the day.",
  "A curator examines a ceramic bowl beside old photographs.",
  "A curator discusses objects on display without individual labels.",
  "Two readers compare passages in open books.",
  "A student listens and takes notes while an older man recalls a story.",
  "A reader studies a newspaper article about storefronts.",
  "Two readers react differently to the same review.",
  "A manager makes a case for keeping an assisted service desk.",
  "A reader examines a notice beside a closed storefront.",
  "A worker introduces a check-in tablet beside a staffed desk.",
  "Two groups negotiate from opposite sides of a table.",
  "Two analysts review a line chart trending upward.",
  "A note-taker records requests from several speakers.",
  "Residents look at historic market photographs in a reading room.",
  "Two researchers discuss charts that show different relationships between trends.",
  "A clerk helps one applicant at a counter while another registers by phone.",
  "A dispatcher records how many passengers are waiting for a shuttle.",
];

const hsk6ShortCaptions: Partial<Record<string, Caption>> = {
  "hsk6-reconstructing-a-chronology": {
    zh: "阅览室开放后，居民第一次看到了整理好的市场照片。",
    pinyin: "Yuèlǎnshì kāifàng hòu, jūmín dì yī cì kàndào le zhěnglǐ hǎo de shìchǎng zhàopiàn.",
    en: "After the reading room opened, residents saw the curated market photographs for the first time.",
  },
  "hsk6-keeping-an-authors-stance": {
    zh: "作者支持继续试用线上登记，也主张保留人工窗口。",
    pinyin: "Zuòzhě zhīchí jìxù shìyòng xiànshàng dēngjì, yě zhǔzhāng bǎoliú réngōng chuāngkǒu.",
    en: "The author supports continuing the online registration trial and keeping a staffed counter.",
  },
  "hsk6-integrated-hsk6-review": {
    zh: "车站后来发现，现场候车者不在原来的统计里。",
    pinyin: "Chēzhàn hòulái fāxiàn, xiànchǎng hòuchē zhě bú zài yuánlái de tǒngjì lǐ.",
    en: "The station later discovered that passengers waiting in person were missing from the original count.",
  },
};

export function upperLevelGrammarIllustration(lesson: ChineseLesson, example: Caption): LessonIllustration | undefined {
  const scene = lesson.trackId === "hsk-5" ? hsk5Scenes[lesson.number - 1]
    : lesson.trackId === "hsk-6" ? hsk6Scenes[lesson.number - 1] : undefined;
  if (!scene) return;
  return makeIllustration(lesson, scene, hsk6ShortCaptions[lesson.slug] ?? example);
}
