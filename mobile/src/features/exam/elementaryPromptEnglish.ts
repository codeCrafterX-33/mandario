// Reviewed prompt-only projection. Do not import course authoring data into the
// app: it includes listening scripts, choices, explanations and answer keys.
// The key matches publish-unit-checkpoints. The learner API exposes only the
// 1-based question ID, so verify the section and exact stem before use.
const prompts: Record<string, readonly [fingerprint: number, english: string]> = {
  "elementary-1-unit-1-checkpoint:q01": [0x10926328, "Who is the classmate thanking?"],
  "elementary-1-unit-1-checkpoint:q02": [0xa7117a64, "What is the speaker’s nationality?"],
  "elementary-1-unit-1-checkpoint:q03": [0x24c049e8, "What does the speaker say is very good?"],
  "elementary-1-unit-1-checkpoint:q04": [0xf1a48fb6, "Who is American?"],
  "elementary-1-unit-1-checkpoint:q05": [0xbb1086fc, "Who is the student?"],
  "elementary-1-unit-1-checkpoint:q06": [0xe27bdd62, "How many people are in the speaker’s family?"],
  "elementary-1-unit-1-checkpoint:q07": [0xb7fcb3c4, "Teacher: “Please sit down!” Student: “___, teacher!”"],
  "elementary-1-unit-1-checkpoint:q08": [0x50c79de6, "My surname is Chen. I’m called Chen Ming. Chen Ming is my ___."],
  "elementary-1-unit-1-checkpoint:q09": [0x6d0cc373, "Teacher, please ___ the character for “good.”"],
  "elementary-1-unit-1-checkpoint:q10": [0x03467426, "Mr. Li is British. ___ Mr. Chen? What nationality is he?"],
  "elementary-1-unit-1-checkpoint:q11": [0x86866250, "Fill ___ in the sentence “I know that British teacher.”"],
  "elementary-1-unit-1-checkpoint:q12": [0x88ada6c8, "There are four of us: Mum, Dad, my older brother and me. I have an older brother, ___ an older sister."],
  "elementary-1-unit-2-checkpoint:q01": [0x8c712e62, "How much does one jin cost?"],
  "elementary-1-unit-2-checkpoint:q02": [0xc2bcde9c, "Which day is she asking about?"],
  "elementary-1-unit-2-checkpoint:q03": [0x5c68caa1, "Where do they plan to go hiking?"],
  "elementary-1-unit-2-checkpoint:q04": [0xc2b0534b, "Which place is across from the bookshop?"],
  "elementary-1-unit-2-checkpoint:q05": [0xf03413af, "When is Teacher Li’s birthday?"],
  "elementary-1-unit-2-checkpoint:q06": [0x44dd70d3, "When does the teacher ask the students to arrive?"],
  "elementary-1-unit-2-checkpoint:q07": [0xd56481a4, "This apple costs ten yuan. Those two cost five in total. This apple is too ___!"],
  "elementary-1-unit-2-checkpoint:q08": [0x5112eef7, "I’d like to buy a Chinese book. Excuse me, where’s the ___?"],
  "elementary-1-unit-2-checkpoint:q09": [0x99627163, "Hiking is a bit tiring. Let’s stop walking, sit down and ___ for a moment."],
  "elementary-1-unit-2-checkpoint:q10": [0xdb43019d, "There’s a bookshop next to the school. Inside, ___ lots of Chinese books."],
  "elementary-1-unit-2-checkpoint:q11": [0x178573df, "First I’ll go to the supermarket to buy fruit, ___ I’ll go to the bank to find Mum."],
  "elementary-1-unit-2-checkpoint:q12": [0x8855db7c, "Fill ___ to ask whether this apple is sweet."],
  "elementary-1-unit-3-checkpoint:q01": [0x91e5fa3e, "When does the speaker say she will call?"],
  "elementary-1-unit-3-checkpoint:q02": [0x35e644a4, "What drinks does she offer the guest?"],
  "elementary-1-unit-3-checkpoint:q03": [0xc2ae40e9, "When does the speaker intend to go and have a look?"],
  "elementary-1-unit-3-checkpoint:q04": [0x005b4132, "Where does the speaker eat dumplings?"],
  "elementary-1-unit-3-checkpoint:q05": [0x61c279f0, "How many minutes does it take to walk from home to school now?"],
  "elementary-1-unit-3-checkpoint:q06": [0x8aab107d, "What does Li do on Saturday morning?"],
  "elementary-1-unit-3-checkpoint:q07": [0x7b7c2f20, "I’d like to call my new classmate. Please give me his mobile ___."],
  "elementary-1-unit-3-checkpoint:q08": [0x3a195cc7, "This room costs 900 yuan a month. That’s one month’s ___."],
  "elementary-1-unit-3-checkpoint:q09": [0x1c020c39, "I’d like to buy this sweater with my bank card. Can I ___ here?"],
  "elementary-1-unit-3-checkpoint:q10": [0x013318a8, "Would you like noodles ___ dumplings for lunch?"],
  "elementary-1-unit-3-checkpoint:q11": [0x3b3c0c5d, "I bought a white sweater yesterday. Today I bought one ___."],
  "elementary-1-unit-3-checkpoint:q12": [0x361f7317, "After a month of Chinese classes, I know lots of dish names. Now I ___ order food in Chinese."],
  "elementary-1-unit-4-checkpoint:q01": [0xbdb8eadf, "What does he especially enjoy doing?"],
  "elementary-1-unit-4-checkpoint:q02": [0xaf8833f2, "What did the speaker do after waiting twenty minutes?"],
  "elementary-1-unit-4-checkpoint:q03": [0xbd4f7341, "What does the delivery person want to know after arriving?"],
  "elementary-1-unit-4-checkpoint:q04": [0x00d0161f, "What does Wen still do slowly?"],
  "elementary-1-unit-4-checkpoint:q05": [0x9d7880d9, "Why is the repair technician coming back tomorrow?"],
  "elementary-1-unit-4-checkpoint:q06": [0x799b4f74, "Who received the tea?"],
  "elementary-1-unit-4-checkpoint:q07": [0x6b14dd56, "To improve my ___, I close my eyes and play a Chinese conversation every day."],
  "elementary-1-unit-4-checkpoint:q08": [0x74861a03, "I don’t know this character. I’d like to ___ it on my phone."],
  "elementary-1-unit-4-checkpoint:q09": [0x8b18a860, "The door is locked. I searched my bag for ages but couldn’t find the ___ to open it."],
  "elementary-1-unit-4-checkpoint:q10": [0x00acce55, "I started my homework at three and finished at four. I spent ___ on my homework."],
  "elementary-1-unit-4-checkpoint:q11": [0x4056b0ae, "Fill ___: I called him twice from outside the door, but he had headphones on and didn’t hear a thing."],
  "elementary-1-unit-4-checkpoint:q12": [0xa2605695, "Our classroom is spacious ___ clean. Everyone likes studying here."],
  "elementary-1-unit-5-checkpoint:q01": [0x56f50894, "When does the speaker plan to eat the washed fruit?"],
  "elementary-1-unit-5-checkpoint:q02": [0xe0fb2790, "Where does the speaker remember parking the bicycle?"],
  "elementary-1-unit-5-checkpoint:q03": [0xd4990c92, "From what the speaker has heard, when will it snow?"],
  "elementary-1-unit-5-checkpoint:q04": [0x3b3d269b, "When will the younger sister call Lin?"],
  "elementary-1-unit-5-checkpoint:q05": [0xf62c3553, "Who needs Dad to help translate?"],
  "elementary-1-unit-5-checkpoint:q06": [0xc9bacc65, "Which bicycle belongs to Lin?"],
  "elementary-1-unit-5-checkpoint:q07": [0xc85e0bd8, "There’s a ___ on the shelf. You can look up unfamiliar characters in it."],
  "elementary-1-unit-5-checkpoint:q08": [0x4a0ddd9d, "Will it snow tomorrow? Let’s listen to the ___ before we decide whether to go hiking."],
  "elementary-1-unit-5-checkpoint:q09": [0x1353aea1, "This ___ has a picture of my hometown on one side. Write the address on the other side and you can mail it."],
  "elementary-1-unit-5-checkpoint:q10": [0xf80c1885, "Fill ___ in this request: Before you go out, put the passport on the table into your bag."],
  "elementary-1-unit-5-checkpoint:q11": [0x7b98466d, "I’m waiting outside the classroom. Please carry the box out ___ and hand it to me."],
  "elementary-1-unit-5-checkpoint:q12": [0x997cb4b6, "When the teacher speaks slowly, I ___ understand. When he speaks too fast, I can’t."],
  "elementary-1-unit-6-checkpoint:q01": [0x640623ae, "According to the speaker, when is it cheaper to book?"],
  "elementary-1-unit-6-checkpoint:q02": [0x28bb93ff, "What did the speaker do a little earlier?"],
  "elementary-1-unit-6-checkpoint:q03": [0xdbbf8eca, "How long did they spend at the museum today?"],
  "elementary-1-unit-6-checkpoint:q04": [0xb1593981, "When did Yu stop feeling nervous?"],
  "elementary-1-unit-6-checkpoint:q05": [0x30baed60, "Which experience is the speaker planning for the next visit?"],
  "elementary-1-unit-6-checkpoint:q06": [0x2f140258, "Under the original plan, where will An spend the holiday now?"],
  "elementary-1-unit-6-checkpoint:q07": [0x28e4e12a, "At the museum, the ___ showed us three galleries and told us about its history."],
  "elementary-1-unit-6-checkpoint:q08": [0x04a8c37f, "I write down new words the teacher explains. After class I review these ___."],
  "elementary-1-unit-6-checkpoint:q09": [0x46e45bdc, "The show is over. The student on stage hears the ___ and smiles."],
  "elementary-1-unit-6-checkpoint:q10": [0x93816cea, "The game has started. Xiaogang is watching it ___ messaging a friend."],
  "elementary-1-unit-6-checkpoint:q11": [0x443a09e0, "Fill ___ in the sentence about how clearly today’s host spoke. Everyone understood."],
  "elementary-1-unit-6-checkpoint:q12": [0xc7073302, "Fill ___: I work at a bank now. I taught at a primary school for two years."],
};

// FNV-1a over UTF-16, for content drift only. Do not infer from the visible
// question index: a changed or reordered older snapshot gets no English hint.
function fingerprint(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

export function checkpointEnglish(slug: string, item: { id: number; section: string; question: string }) {
  const prompt = prompts[slug + ":q" + String(item.id).padStart(2, "0")];
  return prompt && prompt[0] === fingerprint(item.section + ":" + item.question) ? prompt[1] : undefined;
}
