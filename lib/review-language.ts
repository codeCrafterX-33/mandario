import { pinyin } from "pinyin-pro";
import type { ScoredQuestion } from "./exam-scoring";

// In these checkpoints the stored English translates the recording.
const listeningPrompts = new Map([
  ["听录音，选出最合适的意思：", "Listen and choose the closest meaning."],
  ["听录音，高明是谁？", "Listen. Who is Gao Ming?"],
  ["听录音，说话人今天想吃什么、喝什么？", "Listen. What does the speaker want to eat and drink today?"],
  ["听录音，现在几点？", "Listen. What time is it now?"],
]);

const meanings = new Map<string, string>([
  ["说话人的老师", "The speaker’s teacher"], ["说话人的朋友", "The speaker’s friend"],
  ["说话人的同学", "The speaker’s classmate"], ["说话人的医生", "The speaker’s doctor"],
  ["喝水，吃苹果", "Drink water and eat an apple"], ["喝茶，吃米饭", "Drink tea and eat rice"],
  ["喝咖啡，吃面包", "Drink coffee and eat bread"], ["喝茶，吃水果", "Drink tea and eat fruit"],
  ["林安", "Lin An"], ["高明", "Gao Ming"], ["林安和高明", "Lin An and Gao Ming"], ["老师", "Teacher"],
  ["十块", "10 yuan"], ["十二块", "12 yuan"], ["十四块", "14 yuan"], ["十六块", "16 yuan"],
  ["星期四", "Thursday"], ["星期五", "Friday"], ["星期六", "Saturday"], ["星期天", "Sunday"],
  ["不客气！", "You’re welcome!"], ["没关系！", "It’s okay!"], ["你好！", "Hello!"], ["再见！", "Goodbye!"],
  ["个", "General measure word"], ["口", "Mouthful"], ["杯", "Cup"], ["岁", "Years of age"],
  ["两点", "Two o’clock"], ["二号", "The second day of the month"], ["两号", "Two numbers"],
  ["你叫什么名字？", "What’s your name?"], ["知道", "Know"], ["没关系", "It’s okay"],
]);

export function reviewLanguage(q: ScoredQuestion) {
  const reading = (text: string) => /\p{Script=Han}/u.test(text) ? pinyin(text) : "";
  const instruction = q.section === "LISTENING" && listeningPrompts.get(q.question.trim());
  return {
    prompt: instruction && !q.pinyin?.toLowerCase().startsWith("tīng") ? reading(q.question) : q.pinyin || reading(q.question),
    english: instruction || q.englishTranslation,
    recording: instruction && q.englishTranslation !== instruction ? q.englishTranslation : null,
    options: q.options.map((text, index) => ({
      reading: q.presentation?.optionRuby?.[index] ? "" : q.presentation?.optionPinyin?.[index] || reading(text),
      english: meanings.get(text.trim()),
    })),
  };
}
