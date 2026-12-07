import React, { Fragment } from "react";
import type { RubySegment } from "@/lib/hsk-paper";

export function HanziText({ segments, showPinyin = true }: { segments: RubySegment[]; showPinyin?: boolean }) {
  return <span lang="zh-CN" className="block whitespace-pre-wrap text-xl font-medium leading-[3] sm:text-2xl">
    {segments.map((segment, index) => <Fragment key={index}>{showPinyin && segment.pinyin ? <ruby className="mr-1 whitespace-nowrap [ruby-position:over]">
      {segment.text}<rp> (</rp><rt className="text-center text-xs font-normal text-zinc-500 sm:text-sm">{segment.pinyin}</rt><rp>)</rp>
    </ruby> : <span>{segment.text}</span>}<wbr /></Fragment>)}
  </span>;
}
