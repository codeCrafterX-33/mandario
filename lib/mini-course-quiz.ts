import { chapterAudio, miniCourses } from "./mini-course-catalog";

export const FINAL_QUIZ = "final-quiz";
export const PASS_SCORE = 12;
const reading: Record<string, string[]> = {
  "chinese-numbers": [
    "digits|Which character means zero?|零|六|九|零 marks zero, including skipped places in larger numbers.",
    "digits|Which character comes after 八?|九|七|十|The count goes 七, 八, 九, 十.",
    "tens|How do you write 16?|十六|六十|六|For 11 through 19, put the ones digit after 十.",
    "tens|Which number is 八十六?|86|68|806|八十 gives eight tens and 六 adds six.",
    "tens|Which expression means 29?|二十九|九十二|二九|二十 gives two tens and 九 adds nine.",
    "hundreds|Which reading gives 305?|三百零五|三百五十|三百五十五|Use 零 to bridge the missing tens place.",
    "hundreds|Which number is 两百?|200|20|2|两 before 百 means two hundreds.",
    "thousands|Which number is 三千零七?|3007|3070|3700|三千 is three thousand. 零 bridges the empty hundreds and tens places.",
    "thousands|How do you write 2,040?|两千零四十|两千四百|两千零四|两千 is two thousand. 四十 adds forty after the missing hundreds place.",
    "everyday|Which expression gives a price of 62 yuan?|六十二元|六十二号|六十二分|元 marks the amount as a price in yuan.",
    "everyday|Which phrase orders two cups of tea?|两杯茶|二十杯茶|十二杯茶|杯 counts cupfuls. Use 两 before the classifier.",
  ],
  "chinese-tones": [
    "four-tones|Which tone stays high and level?|First|Second|Fourth|The first tone holds a steady high pitch.",
    "four-tones|Which tone mark appears in mǎ?|Third|First|Fourth|A caron marks the third tone.",
    "level-rising|What does the pitch do in the second tone?|Rises|Stays level|Falls sharply|The second tone rises from the middle of the voice range.",
    "level-rising|Which syllable has a rising tone?|táng|tāng|tàng|The acute accent marks a rising tone.",
    "low|In a phrase, what does a third tone often sound like before a fourth tone?|Low|High and level|Sharply rising|Before a fourth tone, a third tone usually stays low without its final rise.",
    "low|Which syllable carries a third-tone mark?|mǐ|mī|mì|The mark on ǐ indicates the third tone.",
    "falling|Which syllable has a falling tone?|mài|mǎi|māi|The grave accent marks a falling fourth tone.",
    "falling|Which pair differs only in tone?|mǎi and mài|shí and sì|bā and pà|Both use the same initial and final. Their pitch patterns differ.",
    "neutral|Which syllable is usually lighter in 妈妈?|The second|The first|Both equally|The repeated syllable usually loses its full tone and becomes shorter.",
    "changes|How does the first of two adjacent third tones usually sound?|Rising|Falling sharply|High and level|The first third tone rises before the second one.",
    "changes|How is 不 usually pronounced before a fourth tone?|bú|bū|bǔ|Before a fourth tone, 不 takes a rising second tone.",
  ],
  "mastering-pinyin": [
    "syllables|In mā, which letter is the initial?|m|a|ā|An initial is the opening consonant. Here the final is a.",
    "air|Which initial releases a stronger puff of air?|p|b|m|The p releases more air than b.",
    "air|Which pair contrasts aspiration?|d and t|m and n|l and r|The tongue starts in a similar position for d and t. The t releases more air.",
    "front|Which initial is made with a narrow steady stream of air?|x|q|j|The x is a fricative, so air flows continuously through a narrow opening.",
    "tongue|Which spelling starts with a retroflex initial?|zhī|zī|jī|The digraph zh represents a single retroflex initial.",
    "glides|Which spelling starts with a y glide?|yào|wào|ào|In yào, the y signals the glide at the start of the final.",
    "nasals|Which ending uses the back of the tongue?|ng|n|i|For ng, the back of the tongue rises. For n, the tip rises.",
    "nasals|Which final do you hear at the end of jìn?|in|ing|ian|Jìn ends in n. Jìng would end in ng.",
    "rounded|Which vowel does 去 use after q?|ü|Plain u|i|After q, the spelling u represents the front rounded vowel ü.",
    "rounded|What happens to the dots of ü after j, q and x?|They are omitted|They stay visible|They become a tone mark|The spelling already tells you the vowel must be ü after these initials.",
    "words|Where does the tone mark go in hǎo?|On a|On o|On h|When the final contains a, the tone mark goes on it.",
  ],
  "time-and-dates": [
    "clock|Which phrase means 4:30?|四点半|四点十分|半点四|四点 gives the hour and 半 adds half an hour.",
    "clock|Which phrase says how long something takes?|十分钟|十点|十号|分钟 measures a duration. 点 marks a time of day.",
    "weekdays|Today is Saturday. What day is 明天?|星期天|星期一|星期五|Sunday follows Saturday. 星期天 is one of the names for Sunday.",
    "weekdays|Which word means the weekend?|周末|昨天|上午|周末 refers to the weekend.",
    "calendar|Which order is used in a full Mandarin date?|Year, month, day|Month, day, year|Day, month, year|Dates go from the largest unit to the smallest.",
    "calendar|Which date is June 8?|六月八号|八月六号|六月十八号|六月 gives the sixth month and 八号 gives the eighth day.",
    "calendar|How do you read 2026 in a year?|二零二六年|两千零二十六年|二月二十六日|Read the digits separately when saying a year.",
    "birthdays|Which question asks for a birthday date?|你的生日是几月几号？|你几点见面？|今天星期几？|几月 asks which month and 几号 asks which day.",
    "birthdays|Which phrase wishes someone a happy birthday?|生日快乐|明天见|早上好|生日 names the occasion and 快乐 expresses the wish.",
    "meetings|Which phrase means tomorrow at noon?|明天中午|今天中午|明天晚上|明天 means tomorrow and 中午 points to midday.",
    "meetings|Which sentence arranges a meeting at 3 pm today?|我们今天下午三点见。|我们明天下午三点见。|我们今天上午三点见。|The date and time go before 见. 今天 means today and 下午 means afternoon.",
  ],
  "measure-words": [
    "classifier-basics|Which phrase counts three people?|三个人|人三个|三张人|Place 个 between 三 and 人.",
    "classifier-basics|What comes between the number and noun in 两个人?|个|两|人|个 is the measure word. 两 gives the number.",
    "books-and-sheets|How do you ask for three tickets?|三张票|三本票|三杯票|Tickets use 张, the classifier for many flat items.",
    "books-and-sheets|Which phrase means two books?|两本书|两张书|两件书|Use 本 for bound volumes.",
    "containers|How do you order two bowls of rice?|两碗饭|两杯饭|两瓶饭|碗 measures a bowlful of food.",
    "containers|Someone wants three bottles of water. What do you order?|三瓶水|三杯水|三碗水|瓶 measures bottles and 水 is water.",
    "clothing|Which phrase means two shirts?|两件衬衫|两条衬衫|两双衬衫|Shirts and other tops usually take 件.",
    "clothing|How do you count three pairs of shoes?|三双鞋|三条鞋|三件鞋|双 counts pairs worn together, including shoes.",
    "animals-and-guests|Which phrase counts two cats?|两只猫|两位猫|两张猫|Use 只 for cats and many other animals.",
    "point-and-ask|Which expression asks how many books?|几本书|那本书|几张书|几 asks for a number and 本 counts books.",
    "point-and-ask|Which phrase points to that table?|那张桌子|这张桌子|那本桌子|那 means that. Tables use 张.",
  ],
  "money-and-shopping": [
    "shop-prices|Which phrase gives a price of 58 yuan?|五十八块|八十五块|五十八件|块 comes after the amount in spoken prices.",
    "shop-prices|Which question asks how much that item costs?|那个多少钱？|那个多大？|那个在哪儿？|那个 points to that item and 多少钱 asks its price.",
    "shop-compare|这件比那件贵。 Which item costs more?|This one|That one|They cost the same|The item before 比 is being compared with the one after it.",
    "shop-compare|Which question politely asks whether the price can come down?|能便宜一点吗？|一共多少钱？|可以用现金吗？|便宜一点 means a little cheaper.",
    "shop-quantities|How do you say three pairs of trousers?|三条裤子|三件裤子|三双裤子|条 counts trousers.",
    "shop-quantities|Which question asks for a smaller one?|有小一点的吗？|有大一点的吗？|有两件吗？|小一点 asks for something a little smaller.",
    "shop-discounts|An item was ¥120. What is the price at 五折?|¥60|¥50|¥70|五折 means paying half of the original price.",
    "shop-discounts|What does 九折 mean?|Pay 90%|Pay 9%|Take 90% off|The number before 折 gives the fraction of the original price you pay.",
    "shop-discounts|Which deal is cheaper for the same item?|七折|九折|八折|七折 means paying 70%, the lowest share of the original price here.",
    "shop-payment|Which phrase means pay by scanning a code?|扫码付款|用现金付款|找钱|扫码 means scan a code and 付款 means pay.",
    "shop-payment|Which question asks for the total for several items?|一共多少钱？|这件多少钱？|能便宜一点吗？|一共 means altogether.",
  ],
  "ordering-food": [
    "food-menu|Which phrase asks to see a menu?|我想看菜单。|麻烦买单。|我想喝水。|看菜单 means look at the menu.",
    "food-menu|Which item is cooked rice?|米饭|饺子|面条|米饭 is cooked rice. 饺子 are dumplings and 面条 are noodles.",
    "food-order|How do you order two servings of dumplings?|我要两份饺子。|我要一份饺子。|我要两杯茶。|两份 counts two servings of a dish.",
    "food-order|Which phrase means I’d like a bowl of rice?|我要一碗米饭。|我要一份面条。|我要一杯水。|一碗米饭 is a bowl of cooked rice.",
    "food-drinks|How do you ask for three cups of coffee?|三杯咖啡|三杯茶|两杯咖啡|三杯 gives three cups and 咖啡 names the drink.",
    "food-drinks|Which drink is chilled water?|冰水|热茶|牛奶|冰 comes before 水 to specify chilled water.",
    "food-taste|Which question asks whether a dish is spicy?|这道菜辣吗？|这道菜多少钱？|这是什么菜？|辣 means spicy.",
    "food-taste|How would you praise the taste of a bowl of noodles?|好吃！|好喝！|太贵了！|Use 好吃 for food and 好喝 for drinks.",
    "food-ingredients|Which phrase asks the cook to leave out eggs?|请不要放鸡蛋。|请给我一份鸡蛋。|我不喝茶。|不要放 asks the cook to leave an ingredient out.",
    "food-ingredients|Someone says 我不吃肉. What do they avoid?|Meat|Rice|Chilli peppers|肉 means meat.",
    "food-bill|You’re ready to pay. What should you say?|麻烦买单。|可以看菜单吗？|我要一碗面条。|买单 asks to settle the bill.",
  ],
  "chinese-sentence-structure": [
    "sentence-order|Which sentence means I read books?|我看书|我书看|书我看书|In the basic pattern, 我 comes first, 看 is the verb and 书 is its object.",
    "sentence-order|What is the object in 他喝水?|水|他|喝|水 is what he drinks.",
    "sentence-predicates|Which sentence identifies her as a student?|她是学生|她很高兴|她有学生|是 connects the subject to the identity 学生.",
    "sentence-time|Which sentence puts the time before the verb?|她今天学习|她学习今天|她学习在学校|今天 locates the action in time and precedes 学习.",
    "sentence-time|Which answer also means I’m going to school tomorrow?|明天我去学校|昨天我去学校|我今天去学校|明天 can come before the subject or before the verb.",
    "sentence-place|Which sentence says I drink tea at school?|我在学校喝茶|喝茶我在学校喝茶|我在家喝茶|在学校 goes before the action 喝茶.",
    "sentence-negatives|Which sentence means I didn’t go yesterday?|我昨天没去|我明天不去|我昨天去了|Use 没 before 去 to negate a past event.",
    "sentence-negatives|Which sentence means he doesn’t have tea?|他没有茶|他不喝茶|他喝茶吗|没有 negates possession. 不喝 says he does not drink it.",
    "sentence-yes-no|Which is a yes-or-no question?|她是老师吗？|她是谁？|她是老师。|The sentence-final particle 吗 makes a yes-or-no question.",
    "sentence-yes-no|Which option uses verb repetition?|你看不看书？|你看书吗？|你看什么书？|看不看 repeats the verb around 不.",
    "sentence-question-words|Replace 茶 with a question word in 你喝茶 to ask what someone drinks.|你喝什么？|什么喝茶？|你在哪里？|Leave the verb in place and put 什么 where the object goes.",
  ],
  "family-and-relationships": [
    "family-household|Which question asks how many people are in someone’s family?|你家有几口人？|这是谁？|你有妹妹吗？|几口人 asks for the number of people in the household.",
    "family-household|你家有四口人。 How many people are in the household?|Four|Three|Five|四 means four and 口 counts members of the household.",
    "family-siblings|Which word names your older sister?|姐姐|妹妹|哥哥|姐姐 is an older sister. 妹妹 is a younger sister.",
    "family-siblings|Your brother is younger than you. What do you call him?|弟弟|哥哥|儿子|弟弟 names a younger brother.",
    "family-grandparents|Who is 爷爷 in the terms taught here?|Father’s father|Mother’s father|Father’s mother|爷爷 usually refers to the father’s father.",
    "family-grandparents|How do you introduce your mother’s mother?|这是我外婆。|这是我外公。|这是我爷爷。|外婆 is the mother’s mother in the terms taught here.",
    "family-partners|What does 她有一个儿子 mean?|She has a son.|She has a daughter.|She has a younger brother.|儿子 means son.",
    "family-partners|Which phrase says they have two children?|他们有两个孩子。|他们有一个女儿。|他们有两个弟弟。|两个 is two and 孩子 means children.",
    "family-introductions|How do you ask who someone is in a photo?|这是谁？|你家有几口人？|这是我哥哥。|谁 asks who. 这 refers to the person you are pointing to.",
    "family-introductions|Which sentence introduces a friend?|这是我的朋友。|这是我妈妈。|这是我爷爷。|朋友 means friend.",
    "family-introductions|Which phrase means my older sister?|我姐姐|我妹妹|我哥哥|Use 我 before a close family relationship. 姐姐 means older sister.",
  ],
  "asking-for-directions": [
    "directions-places|How do you ask where the hospital is?|医院在哪里？|银行在哪里？|附近有银行吗？|医院 names the hospital, and 在哪里 asks where it is.",
    "directions-places|Which question asks whether a bank is nearby?|附近有银行吗？|医院在哪里？|怎么去火车站？|附近 means nearby and 银行 is a bank.",
    "directions-location|银行在医院对面。 Where is the bank?|Across from the hospital|Beside the hospital|Inside the hospital|对面 means across from the reference point.",
    "directions-location|Which expression means to the left of the bank?|银行左边|银行右边|银行对面|左边 indicates the left side.",
    "directions-turns|Which instruction says keep going straight?|一直走|往左拐|往右拐|一直 means continuing without changing direction.",
    "directions-turns|到路口往右拐。 What should you do first?|Reach the intersection|Turn left|Turn right immediately|到路口 gives the first action, then 往右拐 gives the turn.",
    "directions-distance|Which word tells you that a destination is nearby?|近|远|公里|近 means near, and 远 means far.",
    "directions-distance|The walk takes ten minutes. Which reply fits?|十分钟|十公里|十点|分钟 measures duration. 公里 measures distance.",
    "directions-transport|How do you ask how to get to the railway station?|怎么去火车站？|银行在哪里？|要走多久？|怎么去 asks how to get to a destination.",
    "directions-transport|Which phrase suggests taking a taxi?|坐出租车|坐地铁|一直走|出租车 means taxi and 坐 can mean take a vehicle.",
    "directions-transport|Which phrase gives the airport as your destination?|到机场|到医院|到银行|机场 means airport, and 到 indicates the destination.",
  ],
  "chinese-radicals": [
    "radical-people|Which character has the person radical?|住|河|狗|亻 is at the left of 住.",
    "radical-water|Which meaning is suggested by 氵 in 海?|Water|Speech|People|The three-dot radical is associated with water.",
    "radical-mouth|Which pair shares the mouth radical?|吃 and 喝|河 and 海|猫 and 狗|Both 吃 and 喝 have 口 on the left.",
    "radical-animals|Which character has the same radical as 猫?|狗|忙|你|Both 猫 and 狗 use 犭.",
    "radical-heart|Where is the heart component in 想?|At the bottom|At the left|At the right|心 is at the bottom of 想.",
    "radical-heart|Which character uses the left-side heart form?|怕|喊|汗|怕 starts with 忄, the left-side form of the heart radical.",
    "radical-wood|Which character contains two copies of 木?|林|森|树|林 consists of two 木 shapes. 森 has three.",
    "radical-speech|The left of 请 is 讠. What category does it suggest?|Language|Water|Animals|讠 is the simplified speech radical.",
    "radical-family|Which character shares the radical in 妈?|姐|叫|住|女 appears at the left of both characters.",
    "radical-people|What can a radical usually tell you by itself?|A possible meaning category|The exact pronunciation|The whole definition|A radical can narrow down the meaning. Check the whole character.",
    "radical-speech|Which statement describes the parts of 说?|讠 is a meaning clue|讠 gives the exact pronunciation|兑 is the speech radical|讠 points to language. 兑 is the other component.",
  ],
  "colours-and-descriptions": [
    "colours-basic|Which colour is 白色?|White|Black|Red|白 means white.",
    "colours-basic|How do you say a black bag?|黑色的包|红色的包|白色的包|黑色 describes the colour of 包.",
    "colours-size|Which request asks for something slightly bigger?|大一点|小一点|短一点|大 means big and 一点 means a little.",
    "colours-size|Which phrase describes a short skirt?|一条短裙|一条长裙|一条红裙|短 describes length. 红 describes colour.",
    "colours-shape|Which shape has three sides?|三角形|正方形|圆形|三角形 means triangle.",
    "colours-shape|Which phrase describes a round table?|圆形的桌子|正方形的桌子|圆形的包|圆形 describes the shape and 桌子 names the object.",
    "colours-compare|这件比那件大。 Which item is bigger?|This one|That one|Both are the same size|The item before 比 has more of the quality described after the comparison.",
    "colours-compare|How do you say these two are equally big?|这两个一样大|这个比那个大|我要白色的|一样大 expresses equal size.",
    "colours-compare|Which phrase means even taller?|更高|一样高|更短|更 means more or even more, and 高 means tall.",
    "colours-choose|Which phrase means a small white bag?|白色的小包|黑色的小包|白色的大包|白色 gives colour and 小 gives size.",
    "colours-choose|The bags are already in front of you. What means I want the white one?|我要白色的|我要红色的|我要黑色的|When the item is clear, 白色的 stands for the white item.",
  ],
  "everyday-chinese-expressions": [
    "expressions-greet|You greet a guest in a formal setting. What fits?|您好|再见|没关系|您好 uses the respectful form 您.",
    "expressions-greet|You are leaving and will meet tomorrow. What fits?|明天见|你好|当然|明天见 tells them you will see them tomorrow.",
    "expressions-thanks|A classmate helps carry your books. What fits?|谢谢|对不起|你好|谢谢 expresses gratitude.",
    "expressions-thanks|A friend thanks you for helping. What fits?|不客气|不好意思|真的吗？|不客气 is a common reply to thanks.",
    "expressions-sorry|You accidentally step on someone’s foot. What fits?|对不起|太好了|没问题|对不起 apologises for what happened.",
    "expressions-sorry|Which phrase often softens a small interruption?|不好意思|明天见|当然|不好意思 can introduce a small apology.",
    "expressions-request|You want to ask a stranger where the station is. How can you start?|请问|再见|没关系|请问 politely introduces your question.",
    "expressions-request|How do you ask someone to wait briefly?|请稍等|不客气|太谢谢你了|稍等 asks the listener to wait a moment.",
    "expressions-agree|A friend suggests meeting at three. Which reply accepts the plan?|行|真的吗？|对不起|行 means the proposal works for you.",
    "expressions-agree|Someone asks whether they may sit here. Which reply gives permission?|可以|谢谢|再见|可以 can give permission.",
    "expressions-react|Which phrase expresses surprise and checks if news is true?|真的吗？|太好了|请稍等|真的吗 asks whether what you heard is true.",
  ],
};
const listening: Record<string, string[]> = {
  "chinese-numbers": ["digits", "tens", "hundreds", "thousands"],
  "chinese-tones": ["four-tones", "level-rising", "low", "neutral"],
  "mastering-pinyin": ["air", "front", "nasals", "rounded"],
  "time-and-dates": ["clock", "weekdays", "calendar", "meetings"],
  "measure-words": ["books-and-sheets", "containers", "animals-and-guests", "point-and-ask"],
  "money-and-shopping": ["shop-prices", "shop-compare", "shop-discounts", "shop-payment"],
  "ordering-food": ["food-menu", "food-drinks", "food-taste", "food-bill"],
  "chinese-sentence-structure": ["sentence-predicates", "sentence-time", "sentence-place", "sentence-question-words"],
  "family-and-relationships": ["family-household", "family-siblings", "family-grandparents", "family-introductions"],
  "asking-for-directions": ["directions-places", "directions-location", "directions-distance", "directions-transport"],
  "chinese-radicals": ["radical-people", "radical-water", "radical-heart", "radical-speech"],
  "colours-and-descriptions": ["colours-basic", "colours-size", "colours-compare", "colours-choose"],
  "everyday-chinese-expressions": ["expressions-greet", "expressions-thanks", "expressions-sorry", "expressions-react"],
};

export function miniCourseQuiz(courseId: string) {
  const course = miniCourses.find(c => c.id === courseId);
  if (!course || !reading[courseId]) return null;
  const questions = reading[courseId].map((row, id) => {
    const [chapter, prompt, answer, distractorA, distractorB, feedback] = row.split("|");
    return { id, chapter, prompt, answer, options: [answer, distractorA, distractorB], audio: null as string | null, feedback };
  });
  for (const chapterId of listening[courseId]) {
    const chapter = course.chapters.find(ch => ch.id === chapterId)!;
    const question = chapter.questions[1];
    const audio = courseId === "chinese-tones"
      ? `/mini-courses/final-quiz/chinese-tones/${chapterId}.mp3`
      : chapterAudio(course, chapter).practice;
    questions.push({ id: questions.length, chapter: chapter.id, prompt: question.prompt,
      answer: question.answer, options: question.options, feedback: question.feedback, audio });
  }
  return { course, questions };
}

export type QuizQuestion = Pick<NonNullable<ReturnType<typeof miniCourseQuiz>>["questions"][number], "id" | "prompt" | "options" | "audio">;
export type QuizResult = { score: number; attempts: number; best: number; completedSteps: string[];
  review: { id: number; answer: string; feedback: string; chapter: string; title: string }[] };
