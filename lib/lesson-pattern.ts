// Shared by the web and native Pattern Playground. A slot's suffix is a
// visual cue next to its selector, never part of the substituted value.
type SentencePattern = {
  slots: Array<{ id: string; options: Array<{ zh: string; pinyin: string; en: string }> }>;
  zhTemplate: string;
  pinyinTemplate: string;
  enTemplate: string;
};

export function renderPatternSentence(
  pattern: SentencePattern,
  selections: Record<string, number>,
): { chinese: string; pinyin: string; english: string } {
  let chinese = pattern.zhTemplate;
  let pinyin = pattern.pinyinTemplate;
  let english = pattern.enTemplate;

  for (const slot of pattern.slots) {
    const rawIndex = selections[slot.id] ?? 0;
    const index =
      Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < slot.options.length
        ? rawIndex
        : 0;
    const option = slot.options[index];
    const token = `{${slot.id}}`;
    chinese = chinese.replaceAll(token, option.zh);
    pinyin = pinyin.replaceAll(token, option.pinyin);
    english = english.replaceAll(token, option.en);
  }

  return {
    chinese: chinese.trim(),
    pinyin: pinyin.replace(/\s+([.?])/g, '$1').trim(),
    english: english.replace(/\s+/g, ' ').replace(/\s+([.?])/g, '$1').trim(),
  };
}
