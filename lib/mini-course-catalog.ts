import internationalStudents from "../content/course/mini-courses/chinese-for-international-students.json";
import listeningBootcamp from "../content/course/mini-courses/chinese-listening-bootcamp.json";
import idioms from "../content/course/mini-courses/chinese-idioms.json";
import nativeSpeaker from "../content/course/mini-courses/think-like-a-native-speaker.json";
import chineseWithoutTranslation from "../content/course/mini-courses/chinese-without-translation.json";
import manyUsesOfLe from "../content/course/mini-courses/the-many-uses-of-le.json";
import chineseHomophones from "../content/course/mini-courses/chinese-homophones.json";
import survivalChinese from "../content/course/mini-courses/survival-chinese.json";
import internetSlang from "../content/course/mini-courses/chinese-internet-slang.json";
import everydayExpressions from "../content/course/mini-courses/everyday-chinese-expressions.json";
import coloursDescriptions from "../content/course/mini-courses/colours-and-descriptions.json";
import chineseRadicals from "../content/course/mini-courses/chinese-radicals.json";
import askingForDirections from "../content/course/mini-courses/asking-for-directions.json";
import familyRelationships from "../content/course/mini-courses/family-and-relationships.json";
import sentenceStructure from "../content/course/mini-courses/chinese-sentence-structure.json";
import orderingFood from "../content/course/mini-courses/ordering-food.json";
import moneyAndShopping from "../content/course/mini-courses/money-and-shopping.json";
import measureWords from "../content/course/mini-courses/measure-words.json";
import timeAndDates from "../content/course/mini-courses/time-and-dates.json";
import masteringPinyin from "../content/course/mini-courses/mastering-pinyin.json";
import chineseNumbers from "../content/course/mini-courses/chinese-numbers.json";
import chineseTones from "../content/course/mini-courses/chinese-tones.json";

export const numbersCourse = {
  id: "chinese-numbers",
  title: "Chinese Numbers",
  description: "Count from zero into the thousands and practise with everyday Mandarin audio.",
  intro: "Count from zero into the thousands, then use Mandarin numbers for prices, dates, and more. Hear the examples and try two questions in each chapter.",
  tip: "Say each number aloud after you hear it. Try counting a few things around you in Mandarin.",
  review: "Try saying a price, a date, or the time in Mandarin.",
  audioRoot: "/mini-courses/chinese-numbers",
  chapters: chineseNumbers,
};

export const tonesCourse = {
  id: "chinese-tones",
  title: "Chinese Tones",
  description: "Hear how pitch changes meaning, from individual syllables to everyday phrases.",
  intro: "Trace the pitch of each syllable, hear words side by side and practise how tones change in conversation.",
  tip: "Move your finger along each pitch line as you speak. Then look away and try the same sound again.",
  review: "Try saying hello and ordering a cup of tea. Listen for the changes in your voice.",
  audioRoot: null,
  chapters: chineseTones,
};

export const pinyinCourse = {
  id: "mastering-pinyin",
  title: "Mastering Pinyin",
  description: "Learn to read Mandarin sounds, hear tricky contrasts and put syllables together.",
  intro: "Start with a single syllable and work up to whole words. Use your lips, tongue and breath to hear what makes similar sounds different.",
  tip: "Read each example aloud before you play it. Then hide the pinyin and try again from memory.",
  review: "Try reading the pinyin on a menu or a street sign before you look at the characters.",
  audioRoot: "/mini-courses/mastering-pinyin",
  pendingEntries: ["air-02"],
  chapters: masteringPinyin,
};

export const timeAndDatesCourse = {
  id: "time-and-dates",
  title: "Time and Dates",
  description: "Tell the time, share your birthday and make plans in Mandarin.",
  intro: "Tell the time, read dates, and make plans in Mandarin.",
  tip: "Look at the clock and say the time in Mandarin. Now imagine a friend asks when you’re free tomorrow.",
  review: "Try inviting a friend to meet this weekend. Give the day, time of day and hour in that order.",
  audioRoot: "/mini-courses/time-and-dates",
  pendingEntries: [
    "clock-02", "clock-04", "weekdays-04", "weekdays-08", "weekdays-09", "weekdays-10", "weekdays-11", "weekdays-12", "weekdays-13",
    "birthdays-02", "birthdays-03", "birthdays-04", "meetings-06",
  ],
  chapters: timeAndDates,
};

export const measureWordsCourse = {
  id: "measure-words",
  title: "Measure Words",
  description: "Choose the right measure words for books, drinks, clothing, people and more.",
  intro: "Count a stack of books, order tea and ask how many guests are coming. Learn which measure words fit each situation.",
  tip: "Look around you and pick three things to count. Say the number, the measure word, then the thing.",
  review: "Try ordering two drinks and asking for three tickets in Mandarin.",
  audioRoot: "/mini-courses/measure-words",
  pendingEntries: [
    "classifier-basics-03",
    "classifier-basics-04",
    "classifier-basics-05",
    "books-and-sheets-03",
    "books-and-sheets-04",
    "books-and-sheets-05",
    "containers-02",
    "containers-03",
    "containers-04",
    "clothing-01",
    "clothing-02",
    "clothing-03",
    "clothing-04",
    "clothing-05",
    "animals-and-guests-02",
    "animals-and-guests-03",
    "animals-and-guests-04",
    "animals-and-guests-05",
    "point-and-ask-02",
    "point-and-ask-03",
    "point-and-ask-04",
    "point-and-ask-05"
  ],
  pendingPractice: ["classifier-basics", "clothing"],
  chapters: measureWords,
};

export const moneyAndShoppingCourse = {
  id: "money-and-shopping",
  title: "Money and Shopping",
  description: "Ask prices, compare items, read discounts and pay in Mandarin.",
  intro: "Ask how much something costs, choose the right size and work out what you owe at the till.",
  tip: "Pick two items in a shop or on a menu. Say each price, then tell me which one is cheaper.",
  review: "Try asking for a price, checking a discount and paying in Mandarin.",
  audioRoot: "/mini-courses/money-and-shopping",
  pendingEntries: [
    "shop-prices-03",
    "shop-prices-04",
    "shop-compare-04",
    "shop-compare-05",
    "shop-quantities-03",
    "shop-quantities-05",
    "shop-discounts-02",
    "shop-discounts-03",
    "shop-discounts-04",
    "shop-discounts-05",
    "shop-payment-03",
    "shop-payment-04",
    "shop-payment-05"
  ],
  chapters: moneyAndShopping,
};

export const orderingFoodCourse = {
  id: "ordering-food",
  title: "Ordering Food",
  description: "Read a menu, order food and drinks, ask about ingredients and pay.",
  intro: "Follow a meal from the menu to the bill. Practise saying what you want and checking what’s in it.",
  tip: "Pick a dish and a drink. Say how many servings you want before you practise the whole order.",
  review: "Try ordering a meal, asking about an ingredient and asking for the bill.",
  audioRoot: "/mini-courses/ordering-food",
  pendingEntries: [
    "food-menu-05",
    "food-order-02",
    "food-order-03",
    "food-order-04",
    "food-order-05",
    "food-drinks-05",
    "food-taste-05",
    "food-ingredients-02",
    "food-ingredients-03",
    "food-ingredients-04",
    "food-ingredients-05",
    "food-bill-03",
    "food-bill-04",
    "food-bill-05"
  ],
  chapters: orderingFood,
};

export const sentenceStructureCourse = {
  id: "chinese-sentence-structure",
  title: "Chinese Sentence Structure",
  description: "Build statements, negatives and questions with everyday Mandarin word order.",
  intro: "Start with a short statement. Then add a time or place, say what didn’t happen and ask a question.",
  tip: "Say who is doing the action. Add the time and place before you say what they are doing.",
  review: "Try saying what you did yesterday, where you did it and one question about tomorrow.",
  audioRoot: "/mini-courses/chinese-sentence-structure",
  pendingEntries: [
    "sentence-order-02",
    "sentence-order-03",
    "sentence-order-04",
    "sentence-predicates-02",
    "sentence-predicates-03",
    "sentence-predicates-04",
    "sentence-time-02",
    "sentence-time-03",
    "sentence-time-04",
    "sentence-place-02",
    "sentence-place-03",
    "sentence-place-04",
    "sentence-negatives-02",
    "sentence-negatives-03",
    "sentence-negatives-04",
    "sentence-yes-no-02",
    "sentence-yes-no-03",
    "sentence-yes-no-04",
    "sentence-question-words-03",
    "sentence-question-words-04"
  ],
  chapters: sentenceStructure,
};

export const familyRelationshipsCourse = {
  id: "family-and-relationships",
  title: "Family and Relationships",
  description: "Talk about your household, name relatives and introduce people in Mandarin.",
  intro: "Start with the people in your household, then introduce family and friends using a photo.",
  tip: "Think of a family photo. Name two people in it and say how you know them.",
  review: "Choose a photo and introduce three people in it, then ask a friend to do the same.",
  audioRoot: "/mini-courses/family-and-relationships",
  pendingEntries: [
    "family-siblings-05",
    "family-grandparents-03",
    "family-grandparents-04",
    "family-grandparents-05",
    "family-introductions-03",
    "family-introductions-04",
    "family-introductions-05"
  ],
  chapters: familyRelationships,
};

export const askingForDirectionsCourse = {
  id: "asking-for-directions",
  title: "Asking for Directions",
  description: "Find destinations, follow route instructions and choose transport.",
  intro: "Ask where you need to go, follow a route and check how far it is in Mandarin.",
  tip: "Think of a route from your home to a nearby shop. Try saying when to turn and how far to walk.",
  review: "Practise asking for the nearest metro station and giving directions back to your home.",
  audioRoot: "/mini-courses/asking-for-directions",
  pendingEntries: [
    "directions-places-04",
    "directions-places-05",
    "directions-location-04",
    "directions-location-05",
    "directions-turns-02",
    "directions-turns-03",
    "directions-turns-04",
    "directions-turns-05",
    "directions-distance-04",
    "directions-distance-05",
    "directions-transport-04",
    "directions-transport-05"
  ],
  chapters: askingForDirections,
};

export const chineseRadicalsCourse = {
  id: "chinese-radicals",
  title: "Chinese Radicals",
  description: "Recognise eight common radicals and use them to read unfamiliar characters.",
  intro: "Look inside simplified characters for clues to meaning. Learn where eight common radicals appear and how they can change shape.",
  tip: "Cover the English meaning and look at the character. Find the radical, then guess a broad category.",
  review: "Pick three characters in a lesson. Identify a shared radical and compare what the characters mean.",
  audioRoot: "/mini-courses/chinese-radicals",
  pendingEntries: ["radical-people-04", "radical-water-03", "radical-water-04", "radical-mouth-04", "radical-animals-03", "radical-animals-04", "radical-heart-03", "radical-heart-04", "radical-wood-02", "radical-wood-03", "radical-wood-04", "radical-speech-02", "radical-family-02", "radical-family-03", "radical-family-04"],
  chapters: chineseRadicals,
};

export const coloursDescriptionsCourse = {
  id: "colours-and-descriptions",
  title: "Colours and Descriptions",
  description: "Describe colour, size and shape, then compare and choose everyday items.",
  intro: "Find words for the things around you. Describe what they look like and tell someone which one you want.",
  tip: "Pick two objects you can see. Say their colours and compare their sizes.",
  review: "Describe something without naming it. Ask a friend to guess which object it is.",
  audioRoot: "/mini-courses/colours-and-descriptions",
  pendingEntries: ["colours-basic-04", "colours-basic-05", "colours-size-03", "colours-size-05", "colours-shape-01", "colours-shape-02", "colours-shape-03", "colours-shape-04", "colours-compare-04", "colours-compare-05", "colours-choose-03", "colours-choose-04"],
  pendingPractice: ["colours-shape"],
  chapters: coloursDescriptions,
};

export const everydayExpressionsCourse = {
  id: "everyday-chinese-expressions",
  title: "Everyday Chinese Expressions",
  description: "Greet people, thank them, make polite requests and react naturally in conversation.",
  intro: "Practise short expressions you can use from the start of a conversation to the goodbye.",
  tip: "Say each expression as if someone were in front of you. Try saying it to a friend, then to a stranger.",
  review: "Try a short exchange with a greeting, a polite request and a thank-you.",
  audioRoot: "/mini-courses/everyday-chinese-expressions",
  pendingEntries: ["expressions-greet-04", "expressions-thanks-03", "expressions-sorry-02", "expressions-request-04", "expressions-request-05", "expressions-agree-04", "expressions-react-03", "expressions-react-04"],
  chapters: everydayExpressions,
};

export const internetSlangCourse = {
  id: "chinese-internet-slang",
  title: "Chinese Internet Slang",
  description: "Decode laughter, number slang and pinyin initials in Chinese chats.",
  intro: "Read short chat reactions and decide when familiar internet shorthand fits the conversation.",
  tip: "Before you interpret a string of digits as slang, look at what the person was replying to.",
  review: "Pick one abbreviation and explain its meaning, the tone it conveys and who might recognise it.",
  audioRoot: "/mini-courses/chinese-internet-slang",
  pendingEntries: ["slang-laughter-01", "slang-laughter-03", "slang-praise-02", "slang-numbers-02", "slang-numbers-03", "slang-initials-01", "slang-initials-02"],
  chapters: internetSlang,
};

export const survivalChineseCourse = {
  id: "survival-chinese",
  title: "Survival Chinese",
  description: "Handle essential travel exchanges, ask for clarification and get help in Mandarin.",
  intro: "Practise from the airport to your hotel. Learn short phrases you can say or show on your phone.",
  tip: "Read a phrase aloud first. Then practise showing it on your phone as a backup.",
  review: "Rehearse asking a taxi driver to go to your hotel and asking reception to speak more slowly.",
  audioRoot: "/mini-courses/survival-chinese",
  pendingEntries: ["survival-airport-04", "survival-taxi-03", "survival-taxi-04", "survival-hotel-02", "survival-hotel-03", "survival-hotel-04", "survival-transport-04", "survival-transport-05", "survival-food-03", "survival-food-04", "survival-clarify-02", "survival-clarify-03", "survival-clarify-04", "survival-health-03", "survival-health-04", "survival-health-05", "survival-urgent-03", "survival-urgent-04"],
  chapters: survivalChinese,
};

export const chineseHomophonesCourse = {
  id: "chinese-homophones",
  title: "Chinese Homophones",
  description: "Use context for identical sounds and hear contrasts in Mandarin initials and tones.",
  intro: "Listen for the sound first. When two words sound the same, use the rest of the phrase to work out the meaning.",
  tip: "Compare 在 and 再 aloud. Then say each in a full sentence and notice what gives its meaning away.",
  review: "Write two short phrases that share one sound but have different meanings.",
  audioRoot: "/mini-courses/chinese-homophones",
  pendingEntries: ["homophones-zai-03", "homophones-zai-04", "homophones-zuo-03", "homophones-zuo-04", "homophones-shu-03", "homophones-shu-04", "homophones-zhu-02", "homophones-zhu-03", "homophones-zhu-04"],
  chapters: chineseHomophones,
};

export const manyUsesOfLeCourse = {
  id: "the-many-uses-of-le",
  title: "The Many Uses of 了",
  description: "Use 了 to report events, announce changes and talk about durations.",
  intro: "Read five situations where the position of 了 changes what a listener understands.",
  tip: "Find the verb first. Then check whether 了 follows the verb or comes at the end of the sentence.",
  review: "Try telling a friend what you did yesterday, what you haven’t done yet and what’s about to happen.",
  audioRoot: "/mini-courses/the-many-uses-of-le",
  pendingEntries: ["particle-le-event-03", "particle-le-event-04", "particle-le-change-02", "particle-le-change-03", "particle-le-negative-02", "particle-le-negative-03", "particle-le-negative-04", "particle-le-soon-02", "particle-le-soon-03", "particle-le-soon-04", "particle-le-duration-02", "particle-le-duration-03", "particle-le-duration-04"],
  chapters: manyUsesOfLe,
};

export const chineseWithoutTranslationCourse = {
  id: "chinese-without-translation",
  title: "Chinese Without Translation",
  description: "Connect Mandarin directly to people, objects and actions in illustrated scenes.",
  intro: "Look closely at each picture and match what you see to Mandarin. You can turn off English meanings at the top to practise making the connection directly.",
  tip: "Before you look at the options, try naming one thing you see in Mandarin.",
  review: "Look around you and say one thing, one colour and one action in Mandarin.",
  audioRoot: "/mini-courses/chinese-without-translation",
  pendingEntries: ["picture-drinks-03", "picture-drinks-04", "picture-colours-01", "picture-colours-02", "picture-colours-04", "picture-position-02", "picture-position-03", "picture-actions-01", "picture-actions-02", "picture-actions-03", "picture-actions-04"],
  pendingPractice: ["picture-actions"],
  chapters: chineseWithoutTranslation,
};

export const nativeSpeakerCourse = {
  id: "think-like-a-native-speaker",
  title: "Think Like a Native Speaker",
  description: "Choose conversational Mandarin that fits the person and the situation.",
  intro: "Practise asking for help, responding to apologies, making plans and keeping a conversation going.",
  tip: "Picture who you are talking to. Try the same request with a friend and with someone you’ve just met.",
  review: "Imagine you missed a direction someone gave you. Ask them to repeat it, then thank them.",
  audioRoot: "/mini-courses/think-like-a-native-speaker",
  pendingEntries: ["register-requests-02", "register-requests-03", "register-requests-04", "register-agree-02", "register-agree-04", "register-decline-01", "register-decline-02", "register-decline-03", "register-decline-04", "register-repair-02", "register-repair-03", "register-repair-04"],
  pendingPractice: ["register-decline"],
  chapters: nativeSpeaker,
};

export const chineseIdiomsCourse = {
  id: "chinese-idioms",
  title: "Chinese Idioms (成语)",
  description: "Learn four Mandarin idioms through illustrated stories and everyday situations.",
  intro: "Read the story behind each idiom and practise using it in a new situation.",
  tip: "Recall the picture first. Then say when you might use the idiom in your own life.",
  review: "Choose one idiom and explain how its picture relates to a situation you’ve experienced.",
  audioRoot: "/mini-courses/chinese-idioms",
  pendingEntries: ["idiom-snake-01", "idiom-snake-03", "idiom-rabbit-01", "idiom-rabbit-03", "idiom-frog-01", "idiom-frog-03", "idiom-sheep-01", "idiom-sheep-03"],
  chapters: idioms,
};

export const listeningBootcampCourse = {
  id: "chinese-listening-bootcamp",
  title: "Chinese Listening Bootcamp",
  description: "Build from short calls and notices to natural-speed stories and interviews.",
  intro: "Start with the gist, then replay for one detail at a time. Try 0.8× when you need it and work back up to normal speed.",
  tip: "Before pressing play, decide what you’re listening for. Try catching who, when or why before opening the transcript.",
  review: "Replay the longest passage at normal speed and give a one-sentence summary before checking the transcript.",
  audioRoot: "/mini-courses/chinese-listening-bootcamp",
  pendingEntries: ["bootcamp-phone-04", "bootcamp-hours-03", "bootcamp-route-03", "bootcamp-story-03", "bootcamp-interview-03"],
  chapters: listeningBootcamp,
};

export const internationalStudentsCourse = {
  id: "chinese-for-international-students",
  title: "Chinese for International Students",
  description: "Use Mandarin to check in, settle into a dorm and manage classes on campus.",
  intro: "Practise the questions you might ask in your first week at a university, from finding the registration desk to turning in assignments.",
  tip: "Choose one place you expect to visit on campus. Try asking where it is and when it opens.",
  review: "Practise asking where to check in, which room your class is in and when your assignment is due.",
  audioRoot: "/mini-courses/chinese-for-international-students",
  pendingEntries: ["campus-registration-03", "campus-registration-04", "campus-dorm-02", "campus-dorm-04", "campus-services-04", "campus-class-01", "campus-class-02", "campus-class-04", "campus-coursework-01", "campus-coursework-03", "campus-coursework-04"],
  chapters: internationalStudents,
};

export const miniCourses = [numbersCourse, tonesCourse, pinyinCourse, timeAndDatesCourse, measureWordsCourse, moneyAndShoppingCourse, orderingFoodCourse, sentenceStructureCourse, familyRelationshipsCourse, askingForDirectionsCourse, chineseRadicalsCourse, coloursDescriptionsCourse, everydayExpressionsCourse, internetSlangCourse, survivalChineseCourse, chineseHomophonesCourse, manyUsesOfLeCourse, chineseWithoutTranslationCourse, nativeSpeakerCourse, chineseIdiomsCourse, listeningBootcampCourse, internationalStudentsCourse] as const;
export type MiniCourse = (typeof miniCourses)[number];
export type MiniChapter = MiniCourse["chapters"][number];

export function chapterAudio(course: MiniCourse, chapter: MiniChapter) {
  const root = course.audioRoot;
  const entries = chapter.examples.map((_, index) => {
    const key = `${chapter.id}-${String(index + 1).padStart(2, "0")}`;
    if (!root || ("pendingEntries" in course && course.pendingEntries.includes(key))) return null;
    return `${root}/entries/${key}.mp3`;
  });
  return {
    entries,
    sequence: root && entries.every(Boolean) ? `${root}/${chapter.id}-examples.mp3` : null,
    practice: root && !("pendingPractice" in course && course.pendingPractice.includes(chapter.id))
      ? `${root}/${chapter.id}-practice.mp3` : null,
  };
}

export function findMiniCourse(courseId: string) {
  return miniCourses.find(({ id }) => id === courseId)?.chapters;
}

export function miniCourseProgressSlug(courseId: string) {
  return `mini-courses/${courseId}`;
}

export const miniCourseCategories = {
  Foundations: ["Chinese Numbers", "Chinese Tones", "Mastering Pinyin", "Chinese Radicals"],
  "Daily Life": ["Time and Dates", "Money and Shopping", "Ordering Food", "Family and Relationships", "Asking for Directions", "Colours and Descriptions", "Survival Chinese", "Chinese for International Students"],
  Grammar: ["Measure Words", "Chinese Sentence Structure", "The Many Uses of 了"],
  Listening: ["Chinese Homophones", "Chinese Without Translation", "Chinese Listening Bootcamp"],
  Culture: ["Everyday Chinese Expressions", "Chinese Internet Slang", "Think Like a Native Speaker", "Chinese Idioms (成语)"],
};
export type MiniCourseCategory = keyof typeof miniCourseCategories;
export const categoryNames = Object.keys(miniCourseCategories) as MiniCourseCategory[];

export function courseMastery(ids: readonly string[], saved: Iterable<string> = []) {
  const completed = new Set(saved);
  const stamps = ids.filter(id => completed.has(id));
  return { stamps, mastered: ids.length > 0 && stamps.length === ids.length };
}

export function miniCourseShelf(category: MiniCourseCategory, progress?: Record<string, readonly string[]> | null) {
  const titles = miniCourseCategories[category];
  const courses = miniCourses.map(course => {
    const saved = progress?.[miniCourseProgressSlug(course.id)] ?? [];
    const chapters = courseMastery(course.chapters.map(ch => ch.id), saved);
    return { course, stamps: chapters.stamps, mastered: chapters.mastered && saved.includes("final-quiz") };
  });
  return {
    available: courses.filter(({ course }) => titles.includes(course.title)),
    planned: titles.filter(title => !miniCourses.some(course => course.title === title)),
    masteredCount: courses.filter(item => item.mastered).length,
  };
}
