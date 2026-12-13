type Caption = { zh: string; pinyin: string; en: string };

export type LessonIllustration = {
  src: string;
  alt: string;
  captions: Caption[];
  dimensions?: readonly [width: number, height: number];
};

function example(src: string, alt: string, zh: string, pinyin: string, en: string, dimensions?: LessonIllustration["dimensions"]): LessonIllustration {
  return { src, alt, captions: [{ zh, pinyin, en }], dimensions };
}

const square = [640, 640] as const;

export const elementaryIllustrations: Partial<Record<string, LessonIllustration>> = {
  "your-first-hello": example("first-greeting.webp", "Two classmates greet each other outside a classroom.", "你好！", "Nǐ hǎo!", "Hello!"),
  "where-are-you-from": example("first-greeting.webp", "Two people meet for the first time outside a classroom.", "你是哪国人？", "Nǐ shì nǎ guó rén?", "What country are you from?"),
  "whats-your-name": example("name-introduction-friend.webp", "A learner points to his name badge as he introduces himself to a classmate.", "我姓王。我叫王明。", "Wǒ xìng Wáng. Wǒ jiào Wáng Míng.", "My surname is Wang. My name is Wang Ming."),
  "do-you-study-chinese": example("course/hsk-3/study.webp", "Two learners study together from an open book.", "你学习汉语吗？", "Nǐ xuéxí Hànyǔ ma?", "Do you study Chinese?", square),
  "meet-the-family": example("family-of-four.webp", "Two parents sit with their two children.", "我家有四口人。", "Wǒ jiā yǒu sì kǒu rén.", "There are four people in my family."),
  "at-the-fruit-market": example("near-and-far-apples.webp", "A customer points to apples at a market stall.", "我想买两斤苹果。", "Wǒ xiǎng mǎi liǎng jīn píngguǒ.", "I’d like to buy two jin of apples."),
  "finding-your-way": example("shop-in-front-of-school.webp", "A small shop stands in front of a school.", "学校前面有一个商店。", "Xuéxiào qiánmian yǒu yí gè shāngdiàn.", "There is a shop in front of the school."),
  "calendar-club": example("meetup-time.webp", "A flip calendar sits next to a clock.", "今天几号？", "Jīntiān jǐ hào?", "What’s the date today?"),
  "todays-schedule": example("meetup-time.webp", "An analog clock shows two o’clock.", "我下午两点学习。", "Wǒ xiàwǔ liǎng diǎn xuéxí.", "I study at two in the afternoon."),
  "weekend-plans": example("course/hsk-3/nature.webp", "Two friends sit near the water on a sunny day.", "这个星期天你去不去公园？", "Zhège xīngqītiān nǐ qù bu qù gōngyuán?", "Are you going to the park this Sunday?", square),
  "lunch-on-campus": example("course/hsk-2/dining.webp", "Two people are seated for a meal while another brings food.", "我中午在食堂吃饭。", "Wǒ zhōngwǔ zài shítáng chīfàn.", "I eat in the cafeteria at noon.", square),
  "tea-or-coffee": example("tea-and-coffee.webp", "A cup of tea sits next to a cup of coffee.", "你要茶还是咖啡？", "Nǐ yào chá háishi kāfēi?", "Would you like tea or coffee?"),
  "a-new-apartment": example("course/hsk-2/transit.webp", "A station stands beside other buildings in the neighborhood.", "我家离车站很近。", "Wǒ jiā lí chēzhàn hěn jìn.", "My home is very close to the station.", square),
  "new-sweater": example("course/hsk-3/shopping.webp", "Two shoppers hold up tops, one coral and one green.", "我买了一件绿色的衣服。", "Wǒ mǎi le yí jiàn lǜsè de yīfu.", "I bought a green top.", square),
  "student-jobs": example("teacher-and-student.webp", "A teacher leads a lesson while a student listens.", "我会教汉语。", "Wǒ huì jiāo Hànyǔ.", "I can teach Chinese."),
  "picking-a-gift": example("course/hsk-2/gifts.webp", "Two people are seated at a table with a gift box between them.", "我想送他一件礼物。", "Wǒ xiǎng sòng tā yí jiàn lǐwù.", "I’d like to give him a gift.", square),
  "speaking-and-listening": example("course/hsk-3/understanding.webp", "One learner explains a map while the other listens.", "我口语和听力都很好。", "Wǒ kǒuyǔ hé tīnglì dōu hěn hǎo.", "My speaking and listening are both good.", square),
  "four-hours-online": example("listening/hsk4-18-study-with-fewer-alerts.webp", "An open laptop sits on a study desk.", "我上了四个小时的网。", "Wǒ shàng le sì ge xiǎoshí de wǎng.", "I spent four hours online.", [1024, 1024]),
  "fixing-the-heater": example("heater-repair.webp", "A technician has finished repairing the radiator.", "暖气修好了！", "Nuǎnqì xiū hǎo le!", "The heater is fixed!"),
  "food-delivery": example("food-at-the-door.webp", "A courier hands a bag of food to someone at their front door.", "快餐可以送到家里。", "Kuàicān kěyǐ sòng dào jiālǐ.", "Fast food can be delivered to your home."),
  "put-it-on-the-table": example("bag-on-the-table.webp", "A person sets a grocery bag down on a table.", "我把袋子放在桌子上了。", "Wǒ bǎ dàizi fàng zài zhuōzi shàng le.", "I put the bag on the table."),
  "the-red-bicycle": example("red-bicycle.webp", "A red bicycle stands next to a green bicycle.", "我的自行车是红色的。", "Wǒ de zìxíngchē shì hóngsè de.", "My bicycle is the red one."),
  "winter-is-here": example("course/hsk-2/weather.webp", "People in winter coats stand beside a window with snow outside.", "天气变冷了。", "Tiānqì biàn lěng le.", "The weather has turned cold.", square),
  "a-parcel-from-home": example("parcel-from-home.webp", "Someone opens a parcel and finds a wrapped gift inside.", "妈妈给我寄来了礼物。", "Māma gěi wǒ jì lái le lǐwù.", "My mom sent me a gift."),
  "lost-in-conversation": example("course/hsk-3/understanding.webp", "One person explains something to another at a table.", "虽然我听不懂，但是我想再听一遍。", "Suīrán wǒ tīngbudǒng, dànshì wǒ xiǎng zài tīng yí biàn.", "Although I don’t understand, I’d like to hear it again.", square),
  "holidays-are-coming": example("listening/festival-afternoon.webp", "A courtyard is decorated with red lanterns for a festival.", "节日快到了！", "Jiérì kuài dào le!", "The holiday is coming soon!", [1536, 768]),
  "right-in-the-middle": example("two-actions.webp", "Someone talks on the phone while watching television.", "我一边打电话，一边看电视。", "Wǒ yìbiān dǎ diànhuà, yìbiān kàn diànshì.", "I talk on the phone while watching TV."),
  "the-great-wall": example("great-wall.webp", "An open book illustrates the Great Wall, which stretches across the mountains behind it.", "我通过这本书了解了长城。", "Wǒ tōngguò zhè běn shū liǎojiě le Chángchéng.", "I learned about the Great Wall through this book."),
  "a-great-evening": example("course/hsk-2/singing.webp", "A singer performs with a microphone.", "她唱歌唱得很好。", "Tā chànggē chàng de hěn hǎo.", "She sings very well.", square),
  "looking-back": example("teacher-and-student.webp", "A teacher holds a book while leading a class.", "我当过老师。", "Wǒ dāngguo lǎoshī.", "I’ve worked as a teacher."),
};

export const hsk1GrammarIllustrations: Partial<Record<string, LessonIllustration>> = {
  "hsk1-l1-g-polite": example("teacher-and-student.webp", "A teacher stands at the front of a classroom beside a seated student.", "老师，您好！", "Lǎoshī, nín hǎo!", "Hello, teacher!"),
  "hsk1-l2-g-ma-ne": example("name-introduction-friend.webp", "Two classmates are talking as one points to his name badge.", "你是哪国人？", "Nǐ shì nǎ guó rén?", "What country are you from?"),
  "hsk1-l3-g-ji-duoshao": example("tea-and-coffee.webp", "Tea and coffee are served in separate cups.", "一杯茶多少钱？", "Yì bēi chá duōshao qián?", "How much is a cup of tea?"),
  "hsk1-l4-g2": example("course/hsk-2/classroom.webp", "Two learners sit at a table with a calendar on the wall behind them.", "今天星期几？", "Jīntiān xīngqī jǐ?", "What day of the week is it today?", square),
  "hsk1-l5-g1": example("course/hsk-2/animals.webp", "A cat and a dog sit next to each other.", "我家有猫，也有狗。", "Wǒ jiā yǒu māo, yě yǒu gǒu.", "My family has a cat and a dog.", square),
  "hsk1-l6-g2": example("shop-in-front-of-school.webp", "A shop is directly in front of a school.", "学校前面有一个商店。", "Xuéxiào qiánmian yǒu yí gè shāngdiàn.", "There is a shop in front of the school."),
  "hsk1-l7-g2": example("course/hsk-2/watermelon.webp", "A slice of watermelon is displayed beside a whole one.", "我想买一点儿西瓜。", "Wǒ xiǎng mǎi yìdiǎnr xīguā.", "I’d like to buy some watermelon.", square),
  "hsk1-l8-g2": example("course/hsk-3/study.webp", "Two learners look at characters in an open book.", "这个字怎么读？", "Zhège zì zěnme dú?", "How do you read this character?", square),
  "hsk1-l9-g1": example("writing-characters.webp", "A learner is writing in an open notebook.", "他在写字呢。", "Tā zài xiězì ne.", "He’s writing right now."),
  "hsk1-l10-g3": example("course/hsk-2/weather.webp", "Two people wear thick coats on a snowy day.", "外面很冷，多穿一点儿。", "Wàimian hěn lěng, duō chuān yìdiǎnr.", "It’s cold outside. Wear an extra layer.", square),
  "hsk1-l11-g3": example("shop-in-front-of-school.webp", "The school is behind the small shop.", "学校在商店后面。", "Xuéxiào zài shāngdiàn hòumian.", "The school is behind the shop."),
  "hsk1-l12-g3": example("phone-call.webp", "A man speaks into his phone.", "喂，你听见了吗？", "Wéi, nǐ tīngjian le ma?", "Hello, did you hear me?"),
};

export const hsk2Illustrations: Partial<Record<string, LessonIllustration>> = {
  "hsk2-routines-and-rest": example("course/hsk-3/study.webp", "Two learners study together from an open book.", "我每天都学习汉语。", "Wǒ měitiān dōu xuéxí Hànyǔ.", "I study Chinese every day.", square),
  "hsk2-hobbies-together": example("course/hsk-2/together.webp", "Two friends jog side by side.", "我们一起跑步吧。", "Wǒmen yìqǐ pǎobù ba.", "Let’s go running together.", square),
  "hsk2-people-in-our-lives": example("phone-call.webp", "A person speaks on the phone.", "我给姐姐打电话。", "Wǒ gěi jiějie dǎ diànhuà.", "I call my older sister."),
  "hsk2-ready-for-class": example("course/hsk-2/classroom.webp", "Learners sit together at a classroom desk.", "我们先上课，再做作业。", "Wǒmen xiān shàngkè, zài zuò zuòyè.", "Let’s go to class first, then do our homework.", square),
  "hsk2-across-town": example("course/hsk-2/transit.webp", "A train station and an office building stand near one another.", "公司离火车站很近。", "Gōngsī lí huǒchēzhàn hěn jìn.", "The office is close to the train station.", square),
  "hsk2-a-weekend-away": example("course/hsk-2/hotel.webp", "A traveller enters a hotel room with a suitcase.", "我住过这家宾馆。", "Wǒ zhùguo zhè jiā bīnguǎn.", "I’ve stayed at this hotel before.", square),
  "hsk2-choosing-at-the-market": example("course/hsk-2/market.webp", "A shopper compares two pieces of clothing at a market stall.", "这件衣服比那件便宜。", "Zhè jiàn yīfu bǐ nà jiàn piányi.", "This piece of clothing is cheaper than that one.", square),
  "hsk2-a-table-for-friends": example("course/hsk-2/watermelon.webp", "A red slice sits beside a whole watermelon.", "我想再吃一块西瓜。", "Wǒ xiǎng zài chī yí kuài xīguā.", "I’d like another slice of watermelon.", square),
  "hsk2-feeling-better": example("course/hsk-2/health.webp", "A friend checks on a learner resting with water and medicine.", "因为我生病了，所以想休息。", "Yīnwèi wǒ shēngbìng le, suǒyǐ xiǎng xiūxi.", "I want to rest because I’m sick.", square),
  "hsk2-changing-skies": example("course/hsk-2/weather.webp", "Friends in warm clothes watch snow through a window.", "虽然下雪，但是不冷。", "Suīrán xiàxuě, dànshì bù lěng.", "Although it’s snowing, it isn’t cold.", square),
  "hsk2-gifts-and-messages": example("course/hsk-2/gifts.webp", "Friends exchange a wrapped gift beside a watch and a phone.", "我找到手机了。", "Wǒ zhǎodào shǒujī le.", "I found my phone.", square),
  "hsk2-tell-your-story": example("finished-work.webp", "A learner closes his book with the completed work beside him.", "我已经看完了。", "Wǒ yǐjīng kànwán le.", "I’ve already finished reading."),
};

export const hsk3Illustrations: Partial<Record<string, LessonIllustration>> = {
  "hsk3-a-plan-worth-making": example("course/hsk-3/packing.webp", "Two friends check a bag and map before a day in the hills.", "我们已经准备好地图了。", "Wǒmen yǐjīng zhǔnbèi hǎo dìtú le.", "We’ve already got the map ready.", square),
  "hsk3-meet-me-by-the-library": example("course/hsk-3/meeting.webp", "Two friends meet outside a library beside a city street.", "我们先在图书馆门口见面，然后一起进去。", "Wǒmen xiān zài túshūguǎn ménkǒu jiànmiàn, ránhòu yìqǐ jìnqu.", "We’ll meet at the library entrance first, then go in together.", square),
  "hsk3-a-table-that-welcomes": example("course/hsk-3/hosting.webp", "A host welcomes a friend to a table set with bowls and chopsticks.", "桌上放着两个碗。", "Zhuō shàng fàngzhe liǎng ge wǎn.", "Two bowls are set on the table.", square),
  "hsk3-make-time-for-what-you-love": example("course/hsk-3/practice.webp", "Two friends practise music and drawing at a shared table.", "我一边听音乐一边画画。", "Wǒ yìbiān tīng yīnyuè yìbiān huàhuà.", "I draw while listening to music.", square),
  "hsk3-feel-better-day-by-day": example("course/hsk-3/wellness.webp", "Two friends stretch gently beside a park path.", "我们在公园运动了二十分钟。", "Wǒmen zài gōngyuán yùndòng le èrshí fēnzhōng.", "We exercised in the park for twenty minutes.", square),
  "hsk3-solve-a-small-problem": example("course/hsk-3/solving.webp", "Two friends look for a key near an open bag and a notebook.", "钥匙在本子旁边，我找到了。", "Yàoshi zài běnzi pángbiān, wǒ zhǎodào le.", "The key is beside the notebook. I found it.", square),
  "hsk3-choose-something-that-fits": example("course/hsk-3/shopping.webp", "Two shoppers compare a long jade shirt with a shorter coral shirt.", "这件衬衫跟那件不一样长。", "Zhè jiàn chènshān gēn nà jiàn bù yíyàng cháng.", "This shirt is a different length from that one.", square),
  "hsk3-share-a-neighborhood-story": example("course/hsk-3/courtyard.webp", "Two neighbours share tea in a leafy courtyard.", "你想听故事，就来坐一会儿吧。", "Nǐ xiǎng tīng gùshi, jiù lái zuò yíhuìr ba.", "If you’d like to hear a story, come sit for a while.", square),
  "hsk3-a-journey-in-your-own-words": example("course/hsk-3/journey.webp", "Two friends check a map while packing a suitcase.", "我把地图放在行李箱里。", "Wǒ bǎ dìtú fàng zài xínglǐxiāng lǐ.", "I put the map in the suitcase.", square),
  "hsk3-remember-a-day-together": example("course/hsk-3/celebration.webp", "Friends share a cake, fruit and wrapped gifts at a courtyard gathering.", "她不但准备了蛋糕，而且带来了礼物。", "Tā búdàn zhǔnbèi le dàngāo, érqiě dàilái le lǐwù.", "She prepared a cake and also brought gifts.", square),
  "hsk3-learning-that-travels": example("course/hsk-3/study.webp", "Two friends work with books and notebooks at a quiet table.", "我的词典被弟弟拿走了。", "Wǒ de cídiǎn bèi dìdi názǒu le.", "My younger brother took my dictionary.", square),
  "hsk3-tell-the-whole-story": example("course/hsk-3/nature.webp", "Two friends look out over a quiet river in a park.", "为了身体健康，我每天都去公园散步。", "Wèile shēntǐ jiànkāng, wǒ měitiān dōu qù gōngyuán sànbù.", "To stay healthy, I go for a walk in the park every day.", square),
};

const lessonIllustrations: Partial<Record<string, LessonIllustration>> = {
  "hsk1-first-connections": {
    src: "first-greeting.webp",
    alt: "Two people meeting outside a classroom smile and wave to each other.",
    captions: [
      { zh: "你好！认识你很高兴。", pinyin: "Nǐ hǎo! Rènshi nǐ hěn gāoxìng.", en: "Hello! Nice to meet you." },
    ],
  },
  "hsk1-people-and-places": {
    src: "teacher-and-student.webp",
    alt: "A teacher with an open book stands at the front of a classroom while a student listens from his desk.",
    captions: [
      { zh: "他是老师，我是学生。", pinyin: "Tā shì lǎoshī, wǒ shì xuésheng.", en: "He’s the teacher, and I’m a student." },
    ],
  },
  "hsk1-cafe-and-numbers": {
    src: "cafe-measure-words.webp",
    alt: "A cup of tea on the left and a bowl of cooked rice on the right.",
    captions: [
      { zh: "一杯茶", pinyin: "yì bēi chá", en: "a cup of tea" },
      { zh: "一碗米饭", pinyin: "yì wǎn mǐfàn", en: "a bowl of rice" },
    ],
  },
  "hsk1-dates-and-time": {
    src: "meetup-time.webp",
    alt: "A desk calendar sits beside an analog clock showing two o’clock.",
    captions: [
      { zh: "明天两点见。", pinyin: "Míngtiān liǎng diǎn jiàn.", en: "See you tomorrow at two." },
    ],
  },
  "hsk1-family-and-age": {
    src: "family-of-four.webp",
    alt: "Two parents sit together with their two children.",
    captions: [
      { zh: "我家有四口人。", pinyin: "Wǒ jiā yǒu sì kǒu rén.", en: "There are four people in my family." },
    ],
  },
  "hsk1-around-the-neighborhood": {
    src: "desk-position-words.webp",
    alt: "A red book on a wooden desk, a teal backpack under the desk, and a pencil inside the backpack.",
    captions: [
      { zh: "书在桌子上。", pinyin: "Shū zài zhuōzi shàng.", en: "The book is on the desk." },
      { zh: "书包在桌子下。", pinyin: "Shūbāo zài zhuōzi xià.", en: "The backpack is under the desk." },
      { zh: "铅笔在书包里。", pinyin: "Qiānbǐ zài shūbāo lǐ.", en: "The pencil is inside the backpack." },
    ],
  },
  "hsk1-shopping-and-fruit": {
    src: "near-and-far-apples.webp",
    alt: "A shopper points to one apple nearby. A basket of apples sits farther away.",
    captions: [
      { zh: "这个苹果", pinyin: "zhège píngguǒ", en: "this apple" },
      { zh: "那些苹果", pinyin: "nàxiē píngguǒ", en: "those apples" },
    ],
  },
  "hsk1-skills-and-languages": {
    src: "writing-characters.webp",
    alt: "A learner practices writing characters in a grid notebook.",
    captions: [
      { zh: "我会写汉字。", pinyin: "Wǒ huì xiě Hànzì.", en: "I can write Chinese characters." },
    ],
  },
  "hsk1-daily-routine": {
    src: "phone-call.webp",
    alt: "A man is talking on the phone while sitting by a window.",
    captions: [
      { zh: "他正在打电话。", pinyin: "Tā zhèngzài dǎ diànhuà.", en: "He’s on the phone right now." },
    ],
  },
  "hsk1-weather-and-seasons": {
    src: "rainy-day.webp",
    alt: "A person in a warm coat and scarf walks through the rain under an umbrella.",
    captions: [
      { zh: "今天下雨，多穿一点儿。", pinyin: "Jīntiān xiàyǔ, duō chuān yìdiǎnr.", en: "It’s raining today. Wear an extra layer." },
    ],
  },
  "hsk1-getting-around": {
    src: "taxi-to-the-station.webp",
    alt: "A yellow taxi arrives at a station with a passenger train behind it.",
    captions: [
      { zh: "我坐出租车去火车站。", pinyin: "Wǒ zuò chūzūchē qù huǒchēzhàn.", en: "I’m taking a taxi to the train station." },
    ],
  },
  "hsk1-completed-days": {
    src: "finished-work.webp",
    alt: "A learner closes his book after putting down his pen. His worksheet is complete.",
    captions: [
      { zh: "我做完了。", pinyin: "Wǒ zuò wán le.", en: "I’ve finished." },
    ],
  },
};

export function revisionLessonIllustration(slug: string): LessonIllustration | undefined {
  return lessonIllustrations[slug] ?? elementaryIllustrations[slug] ?? hsk2Illustrations[slug] ?? hsk3Illustrations[slug];
}
