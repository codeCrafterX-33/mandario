import { HanziText } from "./HanziText";
import type { RubySegment } from "@/lib/hsk-paper";

export function QuestionOptionText({ text, pinyin, segments }: { text: string; pinyin?: string; segments?: RubySegment[] }) {
  if (segments) return <HanziText segments={segments} />;
  if (!pinyin) return <>{text}</>;
  return <ruby lang="zh-CN" className="pt-3 text-2xl leading-loose [ruby-position:over]">
    {text}<rp> (</rp><rt className="text-center text-sm font-normal leading-normal text-zinc-500">{pinyin}</rt><rp>)</rp>
  </ruby>;
}
