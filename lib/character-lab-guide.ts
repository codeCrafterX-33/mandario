export const CHARACTER_LAB_GUIDE_PATH = "/learn/characters/guide";
export const CHARACTER_LAB_GUIDE_TITLE = "How to use Character Lab";
export const CHARACTER_LAB_GUIDE_TIP = "Watch the strokes once, trace them, then try from memory.";

type GuideAction =
  | { target: "level"; level: "1" | "3"; label: string }
  | { target: "tones" | "worksheet" | "lessons"; label: string };

type Example = { hanzi: string; pinyin: string; meaning: string; note: string };
type GuideTopic = {
  id: string;
  title: string;
  summary: string;
  example?: Example;
  tips: readonly { title: string; text: string }[];
  action: GuideAction;
};

export const characterLabGuideTopics: readonly GuideTopic[] = [
  {
    id: "stroke-order",
    title: "Stroke order",
    summary: "See where a stroke starts, moves and stops.",
    example: { hanzi: "三", pinyin: "sān", meaning: "three", note: "Draw each line from left to right, starting at the top." },
    tips: [
      { title: "Watch.", text: "Play the model first. Top before bottom and left before right are useful starting rules, but follow the model when they don’t fit." },
      { title: "Inspect.", text: "Open Stroke order X-ray to see numbered starts and directions. Step through one stroke at a time." },
      { title: "Save the animation.", text: "In Watch or a handwriting worksheet, choose Download animated GIF. Set the speed and writing grid. On iPhone, tap Share GIF, then Save to Files." },
      { title: "Trace, then recall.", text: "Trace over the guide. Switch to From memory and use the reading and meaning to write on the blank grid." },
    ],
    action: { target: "level", level: "1", label: "Open HSK 1 characters" },
  },
  {
    id: "radicals",
    title: "Radicals",
    summary: "Use a shared component to narrow your search.",
    example: { hanzi: "河", pinyin: "hé", meaning: "river", note: "The three dots on the left, 氵, are the side form of 水 (water)." },
    tips: [
      { title: "Find a family.", text: "In Browse characters, choose HSK 3 and set Radical to 水. You can still search for 河 or filter by stroke count." },
      { title: "Look for a clue.", text: "A radical is used to group characters. It often hints at meaning, but it doesn’t tell you a character’s exact meaning or pronunciation." },
    ],
    action: { target: "level", level: "3", label: "Open HSK 3 characters" },
  },
  {
    id: "pinyin-tones",
    title: "Pinyin and tones",
    summary: "Break down a syllable and listen for its pitch.",
    example: { hanzi: "好", pinyin: "hǎo", meaning: "good", note: "h is the initial, ao is the final, and the mark on a shows third tone." },
    tips: [
      { title: "Use the reading on the board.", text: "Some characters have more than one reading. In a lesson drill, the displayed pinyin follows that lesson or word. Play the labeled recording when available." },
      { title: "Separate sound from pitch.", text: "In Watch or Trace, Syllable breakdown shows the initial, final and tone when pinyin is on. Try Tone contrast to hear the difference between a high, level first tone and a falling fourth tone." },
    ],
    action: { target: "tones", label: "Try Tone contrast" },
  },
  {
    id: "worksheets",
    title: "Worksheets",
    summary: "Choose your own characters or print the ones on your board.",
    tips: [
      { title: "Build a new sheet.", text: "Use Make a handwriting worksheet on the Lab home to search for or type the characters you want to practise." },
      { title: "Print a set you’re studying.", text: "Print worksheet uses the current character. Print handwriting worksheet in a lesson drill uses that drill’s set." },
      { title: "Practise in ink.", text: "Choose A4 or US Letter and preview the sheet. On iPhone, Share PDF lets you print or save it to Files. Trace the models first, then try the empty squares." },
    ],
    action: { target: "worksheet", label: "Make a handwriting worksheet" },
  },
  {
    id: "sharing",
    title: "Sharing with a tutor",
    summary: "Send a lesson’s practice set, not your progress.",
    tips: [
      { title: "Open a lesson drill.", text: "Choose Practise this lesson’s characters or Write on a word card, then select Share drill. The link includes the practice set, not your answers, notes or progress." },
      { title: "Send the link.", text: "On a phone, choose a share destination. On the web, copy the link if your browser doesn’t open a share menu." },
      { title: "Choose where to practise.", text: "Your tutor can follow the link in a browser and sign in to practise, or tap Open in Mandario on the web page if the app is installed." },
    ],
    action: { target: "lessons", label: "Browse lessons" },
  },
];
