import { pinyin as pinyinPro } from "pinyin-pro";
import type { LessonWord } from "./chinese-course";

export const PINYIN_PREF_KEY = "mandario:show-pinyin:v1";

export type MandarinTone = 1 | 2 | 3 | 4 | 5;

const TONE_1_CHARS = new Set(["ā", "ē", "ī", "ō", "ū", "ǖ", "Ā", "Ē", "Ī", "Ō", "Ū", "Ǖ"]);
const TONE_2_CHARS = new Set(["á", "é", "í", "ó", "ú", "ǘ", "Á", "É", "Í", "Ó", "Ú", "Ǘ"]);
const TONE_3_CHARS = new Set(["ǎ", "ě", "ǐ", "ǒ", "ǔ", "ǚ", "Ǎ", "Ě", "Ǐ", "Ǒ", "Ǔ", "Ǚ"]);
const TONE_4_CHARS = new Set(["à", "è", "ì", "ò", "ù", "ǜ", "À", "È", "Ì", "Ò", "Ù", "Ǜ"]);

const DIACRITIC_TO_BASE: Record<string, { base: string; tone: MandarinTone }> = {
  ā: { base: "a", tone: 1 }, á: { base: "a", tone: 2 }, ǎ: { base: "a", tone: 3 }, à: { base: "a", tone: 4 },
  ē: { base: "e", tone: 1 }, é: { base: "e", tone: 2 }, ě: { base: "e", tone: 3 }, è: { base: "e", tone: 4 },
  ī: { base: "i", tone: 1 }, í: { base: "i", tone: 2 }, ǐ: { base: "i", tone: 3 }, ì: { base: "i", tone: 4 },
  ō: { base: "o", tone: 1 }, ó: { base: "o", tone: 2 }, ǒ: { base: "o", tone: 3 }, ò: { base: "o", tone: 4 },
  ū: { base: "u", tone: 1 }, ú: { base: "u", tone: 2 }, ǔ: { base: "u", tone: 3 }, ù: { base: "u", tone: 4 },
  ǖ: { base: "v", tone: 1 }, ǘ: { base: "v", tone: 2 }, ǚ: { base: "v", tone: 3 }, ǜ: { base: "v", tone: 4 },
  ü: { base: "v", tone: 5 },
};

export function detectPinyinTone(syllable: string): MandarinTone {
  for (const ch of syllable) {
    if (TONE_1_CHARS.has(ch)) return 1;
    if (TONE_2_CHARS.has(ch)) return 2;
    if (TONE_3_CHARS.has(ch)) return 3;
    if (TONE_4_CHARS.has(ch)) return 4;
  }
  const numMatch = syllable.match(/([1-5])$/);
  if (numMatch) {
    return Number(numMatch[1]) as MandarinTone;
  }
  return 5;
}

export type PinyinRenderToken = {
  text: string;
  tone: MandarinTone | null;
};

export function splitPinyinTokens(pinyin: string): PinyinRenderToken[] {
  const parts = pinyin.match(/[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+|[^A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+/g);
  if (!parts) return [{ text: pinyin, tone: null }];
  return parts.map((text) => {
    if (/^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+$/.test(text)) {
      return { text, tone: detectPinyinTone(text) };
    }
    return { text, tone: null };
  });
}

function stripToneMarks(text: string): string {
  let out = "";
  for (const ch of text.toLowerCase().replace(/u:/g, "v")) {
    const mapped = DIACRITIC_TO_BASE[ch];
    out += mapped ? mapped.base : ch;
  }
  return out.replace(/[1-5]/g, "").replace(/[^a-z]/g, "");
}

function splitConcatenatedPinyinToken(token: string): string[] {
  if (/[1-5]$/.test(token)) return [token];
  const parts = token.match(
    /(?:zh|ch|sh|[bpmfdtnlgkhjqxzcsryw])?[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+(?:ng|n(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|r(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]))?/gi,
  );
  return parts && parts.join("") === token ? parts : [token];
}

function toNumberedPinyin(text: string): string {
  const words = text
    .toLowerCase()
    .replace(/u:/g, "v")
    .replace(/ü/g, "v")
    .split(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ0-9]+/)
    .filter(Boolean)
    .flatMap(splitConcatenatedPinyinToken);

  return words
    .map((token) => {
      if (/[1-5]$/.test(token)) return token;
      let tone: MandarinTone = 5;
      let base = "";
      for (const ch of token) {
        const mapped = DIACRITIC_TO_BASE[ch];
        if (mapped) {
          base += mapped.base;
          if (mapped.tone !== 5) tone = mapped.tone;
        } else {
          base += ch;
        }
      }
      return `${base}${tone}`;
    })
    .join("");
}

export function checkPinyinTyping(
  userInput: string,
  targetPinyin: string,
  acceptedVariants: string[] = [],
): { ok: boolean; exactTones: boolean } {
  const cleanUser = userInput.trim();
  if (!cleanUser) return { ok: false, exactTones: false };

  // Handle slash variants (e.g. "gè / ge") and optional acceptedPinyin sandhi forms.
  const variants = [targetPinyin, ...acceptedVariants]
    .flatMap((v) => v.split("/"))
    .map((v) => v.trim())
    .filter(Boolean);
  const userBase = stripToneMarks(cleanUser);
  const userHasTones =
    /[1-5]/.test(cleanUser) ||
    [...cleanUser].some((ch) => Boolean(DIACRITIC_TO_BASE[ch.toLowerCase()]));
  const userNumbered = toNumberedPinyin(cleanUser);

  let matchedBaseOnly = false;
  let sawBaseMatch = false;

  for (const variant of variants) {
    const targetBase = stripToneMarks(variant);
    if (!targetBase || userBase !== targetBase) continue;
    sawBaseMatch = true;
    const targetNumbered = toNumberedPinyin(variant);
    if (!userHasTones) {
      matchedBaseOnly = true;
      continue;
    }
    if (userNumbered === targetNumbered) {
      return { ok: true, exactTones: true };
    }
  }

  if (matchedBaseOnly) {
    return { ok: true, exactTones: false };
  }
  if (sawBaseMatch) {
    // Same letters, wrong tone numbers/marks
    return { ok: false, exactTones: false };
  }

  return { ok: false, exactTones: false };
}

const CORE_GLOSSARY: LessonWord[] = [
  {"hanzi": "眼睛", "pinyin": "yǎn jing", "pos": "n.", "meaning": "eyes", "hint": "Keep 睛 distinct from 晴, which describes weather."},
  {"hanzi": "因为", "pinyin": "yīn wèi", "pos": "conj.", "meaning": "because", "hint": "Introduce the reason first."},
  {"hanzi": "为什么", "pinyin": "wèi shén me", "pos": "pron.", "meaning": "why", "hint": "A neutral question about a reason."},
  {"hanzi": "非常", "pinyin": "fēi cháng", "pos": "adv.", "meaning": "very; extremely", "hint": "A stronger degree than 很."},
  {"hanzi": "所以", "pinyin": "suǒ yǐ", "pos": "conj.", "meaning": "so; therefore", "hint": "Introduce the result after the reason."},
  {"hanzi": "说话", "pinyin": "shuō huà", "pos": "v.", "meaning": "speak; talk", "hint": "说话 can name the activity of speaking."},
  {"hanzi": "因为……所以……", "pinyin": "yīn wèi … … suǒ yǐ … …", "pos": "pattern", "meaning": "because…so…", "hint": "Chinese can use both parts together."},
  {"hanzi": "虽然", "pinyin": "suī rán", "pos": "conj.", "meaning": "although", "hint": "Introduce the situation that makes the result surprising."},
  {"hanzi": "但是", "pinyin": "dàn shì", "pos": "conj.", "meaning": "but", "hint": "Introduce a contrasting result."},
  {"hanzi": "可能", "pinyin": "kě néng", "pos": "adv.", "meaning": "possibly; may", "hint": "Place before the predicted action."},
  {"hanzi": "虽然……但是……", "pinyin": "suī rán … … dàn shì … …", "pos": "pattern", "meaning": "although…but…", "hint": "Both parts can appear together naturally in Chinese."},
  {"hanzi": "雨伞", "pinyin": "yǔ sǎn", "pos": "n.", "meaning": "umbrella", "hint": "雨 is rain; 伞 is umbrella."},
  {"hanzi": "一定", "pinyin": "yí dìng", "pos": "adv.", "meaning": "certainly; definitely", "hint": "Compare certainty with possibility expressed by 可能."},
  {"hanzi": "生日", "pinyin": "shēng rì", "pos": "n.", "meaning": "birthday", "hint": "Ask a date with 生日是几月几号."},
  {"hanzi": "手表", "pinyin": "shǒu biǎo", "pos": "n.", "meaning": "wristwatch", "hint": "手 refers to the hand or wrist."},
  {"hanzi": "手机", "pinyin": "shǒu jī", "pos": "n.", "meaning": "mobile phone", "hint": "手表 and 手机 begin with the same character."},
  {"hanzi": "报纸", "pinyin": "bào zhǐ", "pos": "n.", "meaning": "newspaper", "hint": "一张报纸 is a newspaper."},
  {"hanzi": "教室", "pinyin": "jiào shì", "pos": "n.", "meaning": "classroom", "hint": "Use 间 to count rooms."},
  {"hanzi": "铅笔", "pinyin": "qiān bǐ", "pos": "n.", "meaning": "pencil", "hint": "一支铅笔 is a pencil."},
  {"hanzi": "第一", "pinyin": "dì yī", "pos": "ordinal", "meaning": "first", "hint": "第 before the number marks order."},
  {"hanzi": "故事", "pinyin": "gù shì", "pos": "n.", "meaning": "story", "hint": "一个故事 is a story."},
  {"hanzi": "终于", "pinyin": "zhōng yú", "pos": "adv.", "meaning": "finally", "hint": "Express a result reached after waiting or effort."},
  {"hanzi": "第二", "pinyin": "dì èr", "pos": "ordinal", "meaning": "second", "hint": "Use 二 in ordinals, not 两."},
  {"hanzi": "左边", "pinyin": "zuǒ biān", "pos": "n.", "meaning": "left side", "hint": "Choose a clear reference point when describing left and right."},
  {"hanzi": "右边", "pinyin": "yòu biān", "pos": "n.", "meaning": "right side", "hint": "右边 is the opposite of 左边."},
  {"hanzi": "公共汽车", "pinyin": "gōng gòng qì chē", "pos": "n.", "meaning": "bus", "hint": "Use 坐 for travelling by bus."},
  {"hanzi": "公司", "pinyin": "gōng sī", "pos": "n.", "meaning": "company; office", "hint": "A workplace destination: 去公司."},
  {"hanzi": "自行车", "pinyin": "zì xíng chē", "pos": "n.", "meaning": "bicycle", "hint": "自行车 is the vehicle; 骑自行车 means to ride it."},
  {"hanzi": "旅游", "pinyin": "lǚ yóu", "pos": "v.", "meaning": "travel; go sightseeing", "hint": "Use 去旅游 for taking a trip."},
  {"hanzi": "去年", "pinyin": "qù nián", "pos": "n.", "meaning": "last year", "hint": "Put the past time before the action."},
  {"hanzi": "机场", "pinyin": "jī chǎng", "pos": "n.", "meaning": "airport", "hint": "A place for flights, not a railway station."},
  {"hanzi": "宾馆", "pinyin": "bīn guǎn", "pos": "n.", "meaning": "hotel", "hint": "Use 家 as a measure word for a hotel."},
  {"hanzi": "房间", "pinyin": "fáng jiān", "pos": "n.", "meaning": "room", "hint": "A room is a place; a door is 门."},
  {"hanzi": "便宜", "pinyin": "pián yi", "pos": "adj.", "meaning": "inexpensive; cheap", "hint": "The second syllable is usually neutral: piányi."},
  {"hanzi": "公斤", "pinyin": "gōng jīn", "pos": "measure", "meaning": "kilogram", "hint": "A 公斤 is a kilogram; 半公斤 is half a kilogram."},
  {"hanzi": "有点儿", "pinyin": "yǒu diǎn er", "pos": "adv.", "meaning": "a little; somewhat", "hint": "Before an adjective, often describes something less than ideal."},
  {"hanzi": "颜色", "pinyin": "yán sè", "pos": "n.", "meaning": "colour", "hint": "Use 什么颜色 to ask which colour something is."},
  {"hanzi": "服务员", "pinyin": "fú wù yuán", "pos": "n.", "meaning": "waiter; server", "hint": "Address a server politely before your request."},
  {"hanzi": "欢迎", "pinyin": "huān yíng", "pos": "v.", "meaning": "welcome", "hint": "A friendly greeting for guests."},
  {"hanzi": "好吃", "pinyin": "hǎo chī", "pos": "adj.", "meaning": "delicious (food)", "hint": "Use for food; 好喝 describes drinks."},
  {"hanzi": "鸡蛋", "pinyin": "jī dàn", "pos": "n.", "meaning": "egg", "hint": "个 can count eggs."},
  {"hanzi": "牛奶", "pinyin": "niú nǎi", "pos": "n.", "meaning": "milk", "hint": "Use 杯 for a glass or cup of milk."},
  {"hanzi": "面条", "pinyin": "miàn tiáo", "pos": "n.", "meaning": "noodles", "hint": "碗 counts a bowl of noodles."},
  {"hanzi": "羊肉", "pinyin": "yáng ròu", "pos": "n.", "meaning": "lamb; mutton", "hint": "羊 is sheep; 肉 is meat."},
  {"hanzi": "西瓜", "pinyin": "xī guā", "pos": "n.", "meaning": "watermelon", "hint": "块 counts a cut piece."},
  {"hanzi": "咖啡", "pinyin": "kā fēi", "pos": "n.", "meaning": "coffee", "hint": "杯 counts a cup of coffee."},
  {"hanzi": "一下", "pinyin": "yí xià", "pos": "quantity", "meaning": "a little; briefly", "hint": "After a verb, makes a short action or request gentler."},
  {"hanzi": "好喝", "pinyin": "hǎo hē", "pos": "adj.", "meaning": "tasty (drink)", "hint": "Use for drinks rather than solid food."},
  {"hanzi": "除了", "pinyin": "chú le", "pos": "prep.", "meaning": "apart from; except", "hint": "The rest of the sentence tells you whether something is added or excluded."},
  {"hanzi": "以外", "pinyin": "yǐ wài", "pos": "location", "meaning": "outside; beyond", "hint": "Often follows the item introduced by 除了."},
  {"hanzi":"教室","pinyin":"jiàoshì","meaning":"classroom","hint":"The room where a class takes place.","pos":"n."},
  {"hanzi":"铅笔","pinyin":"qiānbǐ","meaning":"pencil","hint":"Use 一支铅笔 to count a pencil.","pos":"n."},
  {"hanzi":"第一","pinyin":"dì yī","meaning":"first","hint":"第 turns a number into an ordinal.","pos":"num."},
  {"hanzi":"早上","pinyin":"zǎoshang","meaning":"morning","hint":"Use for the early part of the day.","pos":"n."},
  {"hanzi":"起床","pinyin":"qǐ chuáng","meaning":"get up","hint":"A separable verb: 起了床 means got up.","pos":"v."},
  {"hanzi":"上班","pinyin":"shàng bān","meaning":"go to work; be at work","hint":"Describe a work routine, rather than a particular job.","pos":"v."},
  {"hanzi":"时间","pinyin":"shí jiān","meaning":"time","hint":"问 有时间吗 to ask whether someone has time.","pos":"n."},
  {"hanzi":"事情","pinyin":"shìqing","meaning":"matter; thing to do","hint":"Not a physical object; that is 东西.","pos":"n."},
  {"hanzi":"跑步","pinyin":"pǎo bù","meaning":"run; go running","hint":"跑步 is an activity; 跑得快 describes how someone runs.","pos":"v."},
  {"hanzi":"游泳","pinyin":"yóu yǒng","meaning":"swim","hint":"A verb-object activity: 游泳游得好 is a natural comment.","pos":"v."},
  {"hanzi":"运动","pinyin":"yùn dòng","meaning":"exercise; sport","hint":"做运动 means to exercise.","pos":"n./v."},
  {"hanzi":"打篮球","pinyin":"dǎ lán qiú","meaning":"play basketball","hint":"Use 打 for ball sports played mainly with the hands.","pos":"v."},
  {"hanzi":"踢足球","pinyin":"tī zú qiú","meaning":"play football","hint":"踢 means to kick.","pos":"v."},
  {"hanzi":"唱歌","pinyin":"chàng gē","meaning":"sing","hint":"Describe ability with 唱歌唱得好.","pos":"v."},
  {"hanzi":"跳舞","pinyin":"tiào wǔ","meaning":"dance","hint":"Describe an activity you enjoy.","pos":"v."},
  {"hanzi":"一起","pinyin":"yì qǐ","meaning":"together","hint":"Place before the activity.","pos":"adv."},
  {"hanzi":"快乐","pinyin":"kuài lè","meaning":"happy; joyful","hint":"Describe a positive feeling, often in greetings.","pos":"adj."},
  {"hanzi":"哥哥","pinyin":"gē ge","meaning":"older brother","hint":"The second syllable is light.","pos":"n."},
  {"hanzi":"弟弟","pinyin":"dì di","meaning":"younger brother","hint":"The second syllable is light.","pos":"n."},
  {"hanzi":"妹妹","pinyin":"mèi mei","meaning":"younger sister","hint":"Use for a sister younger than the person concerned.","pos":"n."},
  {"hanzi":"妻子","pinyin":"qīzi","meaning":"wife","hint":"A relationship noun; 妻子 is neutral and respectful.","pos":"n."},
  {"hanzi":"丈夫","pinyin":"zhàng fu","meaning":"husband","hint":"Do not confuse 丈夫 zhàngfu with 大夫 dàifu.","pos":"n."},
  {"hanzi":"孩子","pinyin":"hái zi","meaning":"child; children","hint":"Context tells you whether there is one child or more.","pos":"n."},
  {"hanzi":"女人","pinyin":"nǚ rén","meaning":"woman","hint":"Often 女 is enough as a modifier; 女人 refers to a person.","pos":"n."},
  {"hanzi":"男人","pinyin":"nán rén","meaning":"man","hint":"Compare 男人 with the modifier 男.","pos":"n."},
  {"hanzi":"介绍","pinyin":"jiè shào","meaning":"introduce","hint":"给你介绍 means introduce to you.","pos":"v."},
  {"hanzi":"大家","pinyin":"dà jiā","meaning":"everyone","hint":"Use to address a group.","pos":"pron."},
  {"hanzi":"开始","pinyin":"kāi shǐ","meaning":"start; begin","hint":"Use for a class, activity, or event beginning.","pos":"v."},
  {"hanzi":"考试","pinyin":"kǎo shì","meaning":"exam; take an exam","hint":"An event you can prepare for.","pos":"n./v."},
  {"hanzi":"问题","pinyin":"wèn tí","meaning":"question; problem","hint":"问一个问题 means ask a question.","pos":"n."},
  {"hanzi":"告诉","pinyin":"gàosu","meaning":"tell","hint":"Put the person being told directly after 告诉.","pos":"v."},
  {"hanzi":"可以","pinyin":"kě yǐ","meaning":"may; can","hint":"Use for permission or an acceptable possibility.","pos":"modal"},
  {"hanzi":"希望","pinyin":"xī wàng","meaning":"hope; wish","hint":"Follow with what you hope will happen.","pos":"v."},
  {"hanzi":"一下","pinyin":"yí xià","meaning":"a little; briefly","hint":"Soften a request such as 问一下.","pos":"complement"},
  { hanzi: "我们", pinyin: "wǒmen", pos: "pron.", meaning: "we, us", hint: "我 + 们 (plural for people)." },
  { hanzi: "你们", pinyin: "nǐmen", pos: "pron.", meaning: "you (plural)", hint: "你 + 们." },
  { hanzi: "他们", pinyin: "tāmen", pos: "pron.", meaning: "they, them", hint: "他 + 们." },
  { hanzi: "我", pinyin: "wǒ", pos: "pron.", meaning: "I, me", hint: "First-person pronoun." },
  { hanzi: "你", pinyin: "nǐ", pos: "pron.", meaning: "you", hint: "Second-person pronoun." },
  { hanzi: "您", pinyin: "nín", pos: "pron.", meaning: "you (respectful)", hint: "Polite form of 你." },
  { hanzi: "他", pinyin: "tā", pos: "pron.", meaning: "he, him", hint: "Pronounced the same as 她 (she)." },
  { hanzi: "她", pinyin: "tā", pos: "pron.", meaning: "she, her", hint: "Uses the 女 (woman) radical." },
  { hanzi: "的", pinyin: "de", pos: "part.", meaning: "possessive / modifier", hint: "我的 = my; 你的 = your." },
  { hanzi: "很", pinyin: "hěn", pos: "adv.", meaning: "very", hint: "Links a subject and an adjective naturally." },
  { hanzi: "也", pinyin: "yě", pos: "adv.", meaning: "also, too", hint: "Placed right before the verb." },
  { hanzi: "都", pinyin: "dōu", pos: "adv.", meaning: "all, both", hint: "Placed before the verb." },
  { hanzi: "中国", pinyin: "Zhōngguó", pos: "n.", meaning: "China", hint: "Literally “middle kingdom”." },
  { hanzi: "英国", pinyin: "Yīngguó", pos: "n.", meaning: "United Kingdom", hint: "英国人 = British person." },
  { hanzi: "学校", pinyin: "xuéxiào", pos: "n.", meaning: "school", hint: "学 (study) + 校 (campus)." },
  { hanzi: "图书馆", pinyin: "túshūguǎn", pos: "n.", meaning: "library", hint: "Place for books (书)." },
  { hanzi: "咖啡馆", pinyin: "kāfēiguǎn", pos: "n.", meaning: "café", hint: "咖啡 (coffee) + 馆 (shop/hall)." },
  { hanzi: "超市", pinyin: "chāoshì", pos: "n.", meaning: "supermarket", hint: "Short for 超级市场." },
  { hanzi: "吃饭", pinyin: "chīfàn", pos: "v.", meaning: "to eat a meal", hint: "吃 (eat) + 饭 (meal/rice)." },
  { hanzi: "认识", pinyin: "rènshi", pos: "v.", meaning: "to know, to meet", hint: "认识你很高兴 = Nice to meet you." },
  { hanzi: "谢谢", pinyin: "xièxie", pos: "v.", meaning: "thank you", hint: "Second syllable is neutral." },
  { hanzi: "请问", pinyin: "qǐngwèn", pos: "v.", meaning: "excuse me, may I ask", hint: "Polite question opener." },
  { hanzi: "请", pinyin: "qǐng", pos: "v.", meaning: "please, to invite", hint: "请进 = please come in." },
  { hanzi: "去", pinyin: "qù", pos: "v.", meaning: "to go", hint: "去 + place + verb." },
  { hanzi: "来", pinyin: "lái", pos: "v.", meaning: "to come", hint: "Opposite of 去." },
  { hanzi: "看", pinyin: "kàn", pos: "v.", meaning: "to look, to read, to watch", hint: "看书 = read; 看风景 = enjoy scenery." },
  { hanzi: "水", pinyin: "shuǐ", pos: "n.", meaning: "water", hint: "3rd tone." },
  { hanzi: "太好了", pinyin: "tài hǎo le", pos: "phrase", meaning: "awesome! / wonderful!", hint: "Expresses warm excitement." },
  { hanzi: "现在", pinyin: "xiànzài", pos: "n.", meaning: "now", hint: "现在几点？ = What time is it now?" },
  { hanzi: "晚上", pinyin: "wǎnshang", pos: "n.", meaning: "evening, night", hint: "明天晚上 = tomorrow evening." },
  { hanzi: "爸爸", pinyin: "bàba", pos: "n.", meaning: "dad", hint: "Second syllable is neutral." },
  { hanzi: "妈妈", pinyin: "māma", pos: "n.", meaning: "mom", hint: "Second syllable is neutral." },
  { hanzi: "姐姐", pinyin: "jiějie", pos: "n.", meaning: "older sister", hint: "Second syllable is neutral." },
  { hanzi: "学生", pinyin: "xuésheng", pos: "n.", meaning: "student", hint: "Second syllable is neutral." },
  { hanzi: "和", pinyin: "hé", pos: "conj.", meaning: "and (for nouns)", hint: "Links nouns like 爸爸和妈妈." },
  { hanzi: "你好", pinyin: "nǐ hǎo", pos: "phrase", meaning: "hello", hint: "Spoken ní hǎo." },
  { hanzi: "您好", pinyin: "nín hǎo", pos: "phrase", meaning: "hello (polite)", hint: "Polite greeting." },
  { hanzi: "不客气", pinyin: "bú kèqi", pos: "phrase", meaning: "you're welcome", hint: "Reply to 谢谢." },
  { hanzi: "对不起", pinyin: "duìbuqǐ", pos: "phrase", meaning: "sorry", hint: "Apology phrase." },
  { hanzi: "没关系", pinyin: "méi guānxi", pos: "phrase", meaning: "it's okay", hint: "Reply to 对不起." },
  { hanzi: "很高兴", pinyin: "hěn gāoxìng", pos: "adj.", meaning: "very glad", hint: "Common in introductions." },
  { hanzi: "高兴", pinyin: "gāoxìng", pos: "adj.", meaning: "happy, glad", hint: "1st + 4th tone." },
  { hanzi: "名字", pinyin: "míngzi", pos: "n.", meaning: "name", hint: "Second syllable is neutral." },
  { hanzi: "什么", pinyin: "shénme", pos: "pron.", meaning: "what", hint: "Question word." },
  { hanzi: "哪国人", pinyin: "nǎ guó rén", pos: "phrase", meaning: "which nationality", hint: "Asks origin." },
  { hanzi: "中国人", pinyin: "Zhōngguó rén", pos: "n.", meaning: "Chinese person", hint: "中国 + 人." },
  { hanzi: "老师", pinyin: "lǎoshī", pos: "n.", meaning: "teacher", hint: "3rd + 1st tone." },
  { hanzi: "朋友", pinyin: "péngyou", pos: "n.", meaning: "friend", hint: "Second syllable is neutral." },
  { hanzi: "米饭", pinyin: "mǐfàn", pos: "n.", meaning: "cooked rice", hint: "3rd + 4th tone." },
  { hanzi: "多少", pinyin: "duōshao", pos: "pron.", meaning: "how many / how much", hint: "Used for prices." },
  { hanzi: "今天", pinyin: "jīntiān", pos: "n.", meaning: "today", hint: "Time word." },
  { hanzi: "明天", pinyin: "míngtiān", pos: "n.", meaning: "tomorrow", hint: "Time word." },
  { hanzi: "林安", pinyin: "Lín Ān", pos: "name", meaning: "Lin An", hint: "Character name." },
  { hanzi: "高明", pinyin: "Gāo Míng", pos: "name", meaning: "Gao Ming", hint: "Character name." },
  { hanzi: "星期", pinyin: "xīngqī", pos: "n.", meaning: "week", hint: "星期一 to 星期六." },
  { hanzi: "昨天", pinyin: "zuótiān", pos: "n.", meaning: "yesterday", hint: "2nd + 1st tone." },
  { hanzi: "时候", pinyin: "shíhou", pos: "n.", meaning: "time, moment", hint: "什么时候 = when." },
  { hanzi: "见面", pinyin: "jiànmiàn", pos: "v.", meaning: "to meet up", hint: "两点见面 = meet at 2:00." },
  { hanzi: "没有", pinyin: "méiyǒu", pos: "v.", meaning: "to not have", hint: "Negates 有." },
  { hanzi: "儿子", pinyin: "érzi", pos: "n.", meaning: "son", hint: "Second syllable is neutral." },
  { hanzi: "女儿", pinyin: "nǚ'ér", pos: "n.", meaning: "daughter", hint: "ü + er." },
  { hanzi: "医生", pinyin: "yīshēng", pos: "n.", meaning: "doctor", hint: "Two 1st tones." },
  { hanzi: "工作", pinyin: "gōngzuò", pos: "v./n.", meaning: "to work; job", hint: "Where do you work?" },
  { hanzi: "商店", pinyin: "shāngdiàn", pos: "n.", meaning: "shop, store", hint: "1st + 4th tone." },
  { hanzi: "医院", pinyin: "yīyuàn", pos: "n.", meaning: "hospital", hint: "1st + 4th tone." },
  { hanzi: "饭馆", pinyin: "fànguǎn", pos: "n.", meaning: "restaurant", hint: "4th + 3rd tone." },
  { hanzi: "桌子", pinyin: "zhuōzi", pos: "n.", meaning: "table, desk", hint: "Second syllable is neutral." },
  { hanzi: "椅子", pinyin: "yǐzi", pos: "n.", meaning: "chair", hint: "Second syllable is neutral." },
  { hanzi: "电脑", pinyin: "diànnǎo", pos: "n.", meaning: "computer", hint: "4th + 3rd tone." },
  { hanzi: "前面", pinyin: "qiánmian", pos: "n.", meaning: "in front", hint: "Follows a noun." },
  { hanzi: "东西", pinyin: "dōngxi", pos: "n.", meaning: "thing, stuff", hint: "1st + neutral tone." },
  { hanzi: "水果", pinyin: "shuǐguǒ", pos: "n.", meaning: "fruit", hint: "Spoken shuíguǒ." },
  { hanzi: "苹果", pinyin: "píngguǒ", pos: "n.", meaning: "apple", hint: "2nd + 3rd tone." },
  { hanzi: "一点儿", pinyin: "yìdiǎnr", pos: "n.", meaning: "a little bit", hint: "Softens requests." },
  { hanzi: "漂亮", pinyin: "piàoliang", pos: "adj.", meaning: "pretty, beautiful", hint: "4th + neutral tone." },
  { hanzi: "衣服", pinyin: "yīfu", pos: "n.", meaning: "clothes", hint: "1st + neutral tone." },
  { hanzi: "喜欢", pinyin: "xǐhuan", pos: "v.", meaning: "to like", hint: "3rd + neutral tone." },
  { hanzi: "汉语", pinyin: "Hànyǔ", pos: "n.", meaning: "Chinese language", hint: "4th + 3rd tone." },
  { hanzi: "汉字", pinyin: "Hànzì", pos: "n.", meaning: "Chinese character", hint: "Two 4th tones." },
  { hanzi: "怎么", pinyin: "zěnme", pos: "pron.", meaning: "how", hint: "Goes before the verb." },
  { hanzi: "学习", pinyin: "xuéxí", pos: "v.", meaning: "to study, learn", hint: "Two 2nd tones." },
  { hanzi: "同学", pinyin: "tóngxué", pos: "n.", meaning: "classmate", hint: "Two 2nd tones." },
  { hanzi: "电影", pinyin: "diànyǐng", pos: "n.", meaning: "movie", hint: "看电影 = watch a movie." },
  { hanzi: "上午", pinyin: "shàngwǔ", pos: "n.", meaning: "morning", hint: "4th + 3rd tone." },
  { hanzi: "中午", pinyin: "zhōngwǔ", pos: "n.", meaning: "noon", hint: "1st + 3rd tone." },
  { hanzi: "下午", pinyin: "xiàwǔ", pos: "n.", meaning: "afternoon", hint: "4th + 3rd tone." },
  { hanzi: "正在", pinyin: "zhèngzài", pos: "adv.", meaning: "in the middle of", hint: "Ongoing action." },
  { hanzi: "睡觉", pinyin: "shuìjiào", pos: "v.", meaning: "to sleep", hint: "Two 4th tones." },
  { hanzi: "打电话", pinyin: "dǎ diànhuà", pos: "v.", meaning: "make a phone call", hint: "给 + Person + 打电话." },
  { hanzi: "电视", pinyin: "diànshì", pos: "n.", meaning: "television", hint: "Two 4th tones." },
  { hanzi: "北京", pinyin: "Běijīng", pos: "n.", meaning: "Beijing", hint: "3rd + 1st tone." },
  { hanzi: "休息", pinyin: "xiūxi", pos: "v.", meaning: "to rest", hint: "1st + neutral tone." },
  { hanzi: "天气", pinyin: "tiānqì", pos: "n.", meaning: "weather", hint: "1st + 4th tone." },
  { hanzi: "怎么样", pinyin: "zěnmeyàng", pos: "pron.", meaning: "how is…?", hint: "Question phrase." },
  { hanzi: "下雨", pinyin: "xiàyǔ", pos: "v.", meaning: "to rain", hint: "4th + 3rd tone." },
  { hanzi: "身体", pinyin: "shēntǐ", pos: "n.", meaning: "body, health", hint: "1st + 3rd tone." },
  { hanzi: "外面", pinyin: "wàimian", pos: "n.", meaning: "outside", hint: "4th + neutral tone." },
  { hanzi: "出租车", pinyin: "chūzūchē", pos: "n.", meaning: "taxi", hint: "All 1st tones." },
  { hanzi: "飞机", pinyin: "fēijī", pos: "n.", meaning: "airplane", hint: "Two 1st tones." },
  { hanzi: "火车站", pinyin: "huǒchēzhàn", pos: "n.", meaning: "train station", hint: "3rd + 1st + 4th." },
  { hanzi: "开车", pinyin: "kāi chē", pos: "v.", meaning: "drive a car", hint: "1st + 1st." },
  { hanzi: "走路", pinyin: "zǒulù", pos: "v.", meaning: "to walk", hint: "3rd + 4th." },
  { hanzi: "分钟", pinyin: "fēnzhōng", pos: "n.", meaning: "minute (duration)", hint: "Two 1st tones." },
  { hanzi: "小时", pinyin: "xiǎoshí", pos: "n.", meaning: "hour (duration)", hint: "Takes 个." },
  { hanzi: "后面", pinyin: "hòumian", pos: "n.", meaning: "behind", hint: "Follows noun." },
  { hanzi: "旁边", pinyin: "pángbiān", pos: "n.", meaning: "beside, next to", hint: "Follows noun." },
  { hanzi: "看见", pinyin: "kànjian", pos: "v.", meaning: "to see", hint: "Result verb." },
  { hanzi: "听见", pinyin: "tīngjian", pos: "v.", meaning: "to hear", hint: "Result verb." },
  { hanzi: "生病", pinyin: "shēngbìng", pos: "v.", meaning: "fall ill", hint: "1st + 4th." },
  { hanzi: "吃药", pinyin: "chī yào", pos: "v.", meaning: "take medicine", hint: "1st + 4th." },
  { hanzi: "回答", pinyin: "huídá", pos: "v.", meaning: "to answer", hint: "Two 2nd tones." },
  { hanzi: "知道", pinyin: "zhīdao", pos: "v.", meaning: "to know", hint: "1st + neutral." },
  { hanzi: "帮助", pinyin: "bāngzhù", pos: "v./n.", meaning: "to help", hint: "1st + 4th." },
  { hanzi: "已经", pinyin: "yǐjīng", pos: "adv.", meaning: "already", hint: "Before verb." },
  { hanzi: "准备", pinyin: "zhǔnbèi", pos: "v.", meaning: "to prepare", hint: "3rd + 4th." },
  { hanzi: "觉得", pinyin: "juéde", pos: "v.", meaning: "to feel, think", hint: "2nd + neutral." },
  { hanzi: "意思", pinyin: "yìsi", pos: "n.", meaning: "meaning", hint: "4th + neutral." },
  { hanzi: "先生", pinyin: "xiānsheng", pos: "n.", meaning: "Mr., sir", hint: "1st + neutral." },
  { hanzi: "小姐", pinyin: "xiǎojiě", pos: "n.", meaning: "Miss, young lady", hint: "Two 3rd tones (spoken xiáojiě)." },
  { hanzi: "杯子", pinyin: "bēizi", pos: "n.", meaning: "cup, glass", hint: "1st + neutral." },
  { hanzi: "饭店", pinyin: "fàndiàn", pos: "n.", meaning: "restaurant, hotel", hint: "Two 4th tones." },
];

export type DialogueToken = {
  text: string;
  word?: LessonWord;
};

export function segmentDialogueTokens(
  chinese: string,
  lessonWords: LessonWord[],
): DialogueToken[] {
  const dict = new Map<string, LessonWord>();
  for (const w of CORE_GLOSSARY) {
    dict.set(w.hanzi, w);
  }
  // Lesson-specific words override core glossary so hints stay contextual
  for (const w of lessonWords) {
    dict.set(w.hanzi, w);
  }

  const maxLen = Math.max(4, ...Array.from(dict.keys()).map((k) => k.length));
  const tokens: DialogueToken[] = [];
  let i = 0;

  while (i < chinese.length) {
    let matched: LessonWord | undefined;
    let matchLen = 0;
    const limit = Math.min(maxLen, chinese.length - i);
    for (let len = limit; len >= 1; len--) {
      const slice = chinese.slice(i, i + len);
      const found = dict.get(slice);
      if (found) {
        matched = found;
        matchLen = len;
        break;
      }
    }
    if (matched && matchLen > 0) {
      tokens.push({ text: chinese.slice(i, i + matchLen), word: matched });
      i += matchLen;
    } else {
      const ch = chinese[i];
      const prev = tokens[tokens.length - 1];
      if (prev && !prev.word) {
        prev.text += ch;
      } else {
        tokens.push({ text: ch });
      }
      i += 1;
    }
  }

  return tokens;
}

export const SAVED_WORDS_KEY = "mandario:saved-words:v1";
export function savedWordsStorageKey(userId?: string | null) {
  return `${SAVED_WORDS_KEY}:${userId ?? "anon"}`;
}

export type SavedWordEntry = {
  hanzi: string;
  pinyin: string;
  meaning: string;
};

export function readSavedWords(raw: string | null): SavedWordEntry[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedWordEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SavedWordEntry).hanzi === "string" &&
        typeof (item as SavedWordEntry).pinyin === "string" &&
        typeof (item as SavedWordEntry).meaning === "string",
    );
  } catch {
    return [];
  }
}

export function toggleSavedWord(
  list: SavedWordEntry[],
  word: SavedWordEntry,
): SavedWordEntry[] {
  if (list.some((item) => item.hanzi === word.hanzi)) {
    return list.filter((item) => item.hanzi !== word.hanzi);
  }
  return [...list, word];
}

export type RubySegment = {
  char: string;
  pinyin: string | null;
  tone: MandarinTone | null;
};

const STANDALONE_PARTICLE_OVERRIDES: Record<string, { pinyin: string; tone: MandarinTone }> = {
  了: { pinyin: "le", tone: 5 },
  的: { pinyin: "de", tone: 5 },
  呢: { pinyin: "ne", tone: 5 },
  吗: { pinyin: "ma", tone: 5 },
  吧: { pinyin: "ba", tone: 5 },
};

const ERHUA_PRECEDERS = new Set([
  "点", "哪", "这", "那", "会", "玩", "块", "事", "花", "画",
  "边", "空", "馆", "味", "劲", "头", "伴", "天", "半", "弯", "阵",
]);
const ER_COMPOUND_FOLLOWERS = new Set(["子", "童", "女", "科", "化", "歌", "媳"]);

function isErhuaSuffix(entries: { origin: string; isZh: boolean }[], idx: number): boolean {
  const entry = entries[idx];
  if (!entry?.isZh || entry.origin !== "儿") return false;
  const prev = entries[idx - 1];
  const next = entries[idx + 1];
  if (!prev?.isZh || !ERHUA_PRECEDERS.has(prev.origin)) return false;
  if (next?.isZh && ER_COMPOUND_FOLLOWERS.has(next.origin)) return false;
  return true;
}

export function annotateChineseWithPinyin(text: string, authoredPinyin?: string): RubySegment[] {
  const entries = pinyinPro(text, { type: "all" });
  const zhCount = entries.filter(entry => entry.isZh).length;
  let syllables = authoredPinyin
    ? splitPinyinTokens(authoredPinyin)
        .filter(token => token.tone !== null)
        .flatMap(token => splitConcatenatedPinyinToken(token.text))
    : [];
  if (syllables.length > 0 && syllables.length < zhCount) {
    const expanded = syllables.flatMap(syl =>
      /^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+r$/i.test(syl) && !/^[eēéěè]r$/i.test(syl)
        ? [syl.slice(0, -1), "r"]
        : [syl],
    );
    if (expanded.length === zhCount) {
      syllables = expanded;
    }
  }
  const aligned = syllables.length > 0 && syllables.length === zhCount;
  let syllableIndex = 0;
  return entries.map((entry, idx) => {
    if (entry.isZh && entry.pinyin) {
      if (aligned) {
        const pinyin = syllables[syllableIndex++];
        return { char: entry.origin, pinyin, tone: detectPinyinTone(pinyin) };
      }
      if (isErhuaSuffix(entries, idx)) {
        return { char: entry.origin, pinyin: "r", tone: 5 };
      }
      const isIsolated = !entries[idx - 1]?.isZh && !entries[idx + 1]?.isZh;
      const override = isIsolated ? STANDALONE_PARTICLE_OVERRIDES[entry.origin] : undefined;
      if (override) {
        return {
          char: entry.origin,
          pinyin: override.pinyin,
          tone: override.tone,
        };
      }
      const toneNum = entry.num >= 1 && entry.num <= 4 ? (entry.num as MandarinTone) : 5;
      return {
        char: entry.origin,
        pinyin: entry.pinyin,
        tone: toneNum,
      };
    }
    return {
      char: entry.origin,
      pinyin: null,
      tone: null,
    };
  });
}
