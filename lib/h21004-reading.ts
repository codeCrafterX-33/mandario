import type { RubySegment } from "./hsk-paper";

// Transcribed from H21004 pages 7–12. This contains question presentation only, never answers.
const ruby = (line: string): RubySegment[] => line.split("|").map(piece => {
  const [text, pinyin] = piece.split("~");
  return pinyin ? { text, pinyin } : { text };
});

const prompts: Record<number, string> = {
  36: "不好意思，~Bù hǎo yìsi|我~wǒ|还没~hái méi|学会~xuéhuì|游泳~yóuyǒng|呢。~ne",
  37: "太好了！~Tài hǎo le|男朋友~Nánpéngyou|要~yào|和~hé|我~wǒ|一起~yìqǐ|去~qù|旅游~lǚyóu|了。~le",
  38: "外面的~Wàimiàn de|雪~xuě|真大，~zhēn dà|我们~wǒmen|出去~chūqù|玩儿~wánr|吧？~ba",
  39: "喂，~Wèi|不要~bú yào|看~kàn|报纸~bàozhǐ|了，~le|开始~kāishǐ|工作~gōngzuò|吧。~ba",
  40: "你~Nǐ|说~shuō|什么？~shénme|对不起，~Duìbuqǐ|我~wǒ|没~méi|听懂。~tīng dǒng",
  41: "别~Bié|说话，~shuōhuà|听听~tīngting|她~tā|怎么~zěnme|（　）|这个~zhège|题。~tí",
  42: "你好，~Nǐ hǎo|这个~zhège|篮球~lánqiú|卖~mài|三~sān|（　）。",
  43: "喝~Hē|（　）|前，~qián|先~xiān|吃~chī|个~ge|鸡蛋~jīdàn|吧。~ba",
  44: "你~Nǐ|知道~zhīdào|吗？~ma|一年~Yì nián|有~yǒu|8700|多个~duō ge|（　）。",
  45: "女：|你~Nǐ|（　）|买的~mǎi de|车~chē|是~shì|什么~shénme|颜色的？~yánsè de|\n男：|黑色的。~Hēisè de",
  46: "唱歌~Chànggē|是~shì|一件~yí jiàn|让~ràng|人~rén|高兴的~gāoxìng de|事情，~shìqing|每年~měi nián|生日~shēngrì|我~wǒ|都会~dōu huì|和~hé|朋友们~péngyoumen|去~qù|唱歌。~chànggē",
  47: "你看，~Nǐ kàn|这就是~zhè jiù shì|我家的~wǒ jiā de|猫，~māo|眼睛~yǎnjing|漂亮~piàoliang|不？~bu|它是~Tā shì|我妹~wǒ mèi|送给~sòng gěi|我们的。~wǒmen de",
  48: "中国人~Zhōngguórén|喜欢~xǐhuan|说~shuō|“好好学习，~hǎohao xuéxí|天天向上”，~tiāntian xiàngshàng|意思是~yìsi shì|希望~xīwàng|孩子们~háizimen|从小~cóng xiǎo|爱学习，~ài xuéxí|多学~duō xué|东西。~dōngxi",
  49: "你~Nǐ|去过~qùguo|“一元店”~yì yuán diàn|吗？~ma|在~Zài|这样的~zhèyàng de|商店里，~shāngdiàn li|一块钱~yí kuài qián|就可以~jiù kěyǐ|买~mǎi|一件~yí jiàn|东西。~dōngxi",
  50: "水果中，~Shuǐguǒ zhōng|我~wǒ|最爱~zuì ài|吃~chī|苹果~píngguǒ|和~hé|西瓜。~xīguā|我~Wǒ|每天~měi tiān|都要~dōu yào|吃~chī|一个~yí ge|苹果，~píngguǒ|医生说，~yīshēng shuō|多吃~duō chī|苹果~píngguǒ|对~duì|身体~shēntǐ|好。~hǎo",
  51: "怎么~Zěnme|这么快？~zhème kuài|有~Yǒu|意思~yìsi|吗？~ma",
  52: "你~Nǐ|觉得~juéde|红色的~hóngsè de|和~hé|白色的~báisè de|哪个~nǎge|好？~hǎo",
  53: "好，~Hǎo|再见，~zàijiàn|到了~dàole|给~gěi|我~wǒ|来个~lái ge|电话。~diànhuà",
  54: "可以，~Kěyǐ|您~nín|住~zhù|哪儿？~nǎr",
  55: "星期日，~Xīngqīrì|她~tā|和~hé|丈夫~zhàngfu|在~zài|饭店~fàndiàn|吃~chī|晚饭。~wǎnfàn",
  56: "那个~Nàge|医生~yīshēng|没~méi|告诉~gàosu|我~wǒ|他的~tā de|名字。~míngzi",
  57: "晴天，~Qíngtiān|但是~dànshì|很冷，~hěn lěng|你~nǐ|出门~chū mén|多穿~duō chuān|点儿。~diǎnr",
  58: "火车站~Huǒchēzhàn|离~lí|这儿~zhèr|很远。~hěn yuǎn",
  59: "慢走，~Màn zǒu|欢迎~huānyíng|您~nín|下次~xià cì|再来。~zài lái",
  60: "请~Qǐng|你~nǐ|读~dú|一下~yíxià|这~zhè|几个~jǐ ge|汉字。~Hànzì",
};
const statements: Record<number, string> = {
  46: "我~Wǒ|爱~ài|唱歌。~chànggē",
  47: "猫~Māo|是~shì|弟弟~dìdi|家的。~jiā de",
  48: "中国人~Zhōngguórén|希望~xīwàng|孩子~háizi|多~duō|学习。~xuéxí",
  49: "“一元店”的~Yì yuán diàn de|东西~dōngxi|很贵。~hěn guì",
  50: "我~Wǒ|觉得~juéde|西瓜~xīguā|很好吃。~hěn hǎochī",
};
const bank = ["新~xīn", "百~bǎi", "小时~xiǎoshí", "回答~huídá", "贵~guì", "牛奶~niúnǎi"];
const responses51 = [
  "那~Nà|本~běn|书~shū|我~wǒ|已经~yǐjīng|看完~kàn wán|了。~le",
  "船~Chuán|快开~kuài kāi|了，~le|你~nǐ|回去~huíqu|吧。~ba",
  "我~Wǒ|想~xiǎng|买~mǎi|500|斤~jīn|大米，~dàmǐ|你们~nǐmen|能~néng|帮~bāng|我~wǒ|送~sòng|一下~yíxià|吗？~ma",
  "这~Zhè|两件~liǎng jiàn|我~wǒ|都~dōu|喜欢。~xǐhuan",
  "他~Tā|在~zài|哪儿~nǎr|呢？~ne|你~Nǐ|看见~kànjiàn|他~tā|了~le|吗？~ma",
  "服务员，~Fúwùyuán|我~wǒ|想要~xiǎng yào|杯~bēi|热水，~rè shuǐ|谢谢~xièxie|你。~nǐ",
];
const responses56 = [
  "就~Jiù|知道~zhīdào|他~tā|姓~xìng|张。~Zhāng",
  "没关系，~Méi guānxi|你们~nǐmen|坐~zuò|出租车~chūzūchē|去~qù|吧。~ba",
  "好的，~Hǎo de|谢谢~xièxie|你们。~nǐmen",
  "哥，~Gē|明天~míngtiān|天气~tiānqì|怎么样？~zěnmeyàng|是~Shì|阴天？~yīntiān",
  "同学们，~Tóngxuémen|今天~jīntiān|我们~wǒmen|开始~kāishǐ|学习~xuéxí|第五~dì-wǔ|课。~kè",
];

export function h21004ReadingPresentation(number: number) {
  if (!prompts[number]) return null;
  return {
    body: ruby(prompts[number]),
    ...(statements[number] ? { statement: ruby(statements[number]) } : {}),
    ...(number >= 41 && number <= 45 ? { optionRuby: bank.map(ruby) } : number >= 51 ? { optionRuby: (number <= 55 ? responses51 : responses56).map(ruby) } : {}),
  };
}
