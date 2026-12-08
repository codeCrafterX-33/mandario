"use client";

import Link from "next/link";
import type { CourseResume } from "@/lib/course-resume";
import { ContinueLearning } from "./ContinueLearning";
import { Headphones } from "lucide-react";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { ChineseLesson, CourseTrack } from "@/lib/chinese-course";
import { BookShelfHero, type ShelfVolumeMeta } from "./BookShelfHero";
import "./course-library.css";

function makeVolumeBook(
  level: number,
  slug: string,
  chinese: string,
  pinyin: string,
  title: string,
  subtitle: string,
  color: ChineseLesson["color"],
  goals: string[],
): ChineseLesson {
  return {
    trackId: "hsk-1",
    slug,
    number: level,
    unitNumber: level,
    title,
    chinese,
    pinyin,
    subtitle,
    minutes: 20,
    color,
    defaultPinyin: true,
    goals,
    phonetics: {
      mode: "tones",
      items: [],
      tipTitle: "",
      tipBody: "",
    },
    words: [],
    dialogue: [],
    steps: [],
    questions: [],
  };
}

export function HskLevelsLanding({ hsk1Track, hsk2Track, hsk3Track, hsk4Track, resume = null }: { resume?: CourseResume | null; hsk1Track: CourseTrack; hsk2Track: CourseTrack; hsk3Track: CourseTrack; hsk4Track?: CourseTrack }) {
  const hsk1Total = hsk1Track.units.reduce(
    (sum, unit) => sum + unit.lessons.length,
    0,
  );
  const hsk1Ready = hsk1Track.lessons.length;

  const hskVolumeBooks: ChineseLesson[] = [
    makeVolumeBook(
      1,
      "hsk-vol-1",
      "实用汉语 一级",
      "HSK 1 · 150 words",
      "Mandario HSK 1",
      "Greetings, numbers, clock times, family, neighborhood spots, and daily essentials.",
      "coral",
      [
        "150 core HSK 1 words across 12 real-world missions",
        "Studio-clear native Mandarin audio with 4-tone pronunciation labs",
        "Interactive stroke practice, sentence builders & checkpoints",
      ],
    ),
    makeVolumeBook(
      2,
      "hsk-vol-2",
      "实用汉语 二级",
      "HSK 2 · 300 words",
      "Mandario HSK 2",
      "Everyday comparisons, travel plans, health, hobbies, and natural compound sentences.",
      "jade",
      [
        "300 cumulative HSK 2 words & everyday comparisons",
        "Travel, shopping, health, and weekend conversations",
        "All 12 lessons ready, with listening, writing and unit checkpoints",
      ],
    ),
    makeVolumeBook(
      3,
      "hsk-vol-3",
      "实用汉语 三级",
      "HSK 3 · 600 words",
      "Mandario HSK 3",
      "Intermediate conversation, 把/被 structures, directional complements, and work life.",
      "blue",
      [
        "600 cumulative HSK 3 words & intermediate grammar",
        "把 / 被 sentences and directional complements",
        "All 12 lessons ready, with listening, writing, and unit checkpoints",
      ],
    ),
    makeVolumeBook(
      4,
      "hsk-vol-4",
      "实用汉语 四级",
      "HSK 4 · 1,200 words",
      "Mandario HSK 4",
      "Fluent opinions, idiomatic connectors, workplace discussions, and longer reading.",
      "amber",
      [
        "1,200 cumulative words & idiomatic connectors",
        "Workplace, culture, and opinion discussions",
        "All 20 lessons live across 5 units (600 official HSK 4 words)",
      ],
    ),
    makeVolumeBook(
      5,
      "hsk-vol-5",
      "实用汉语 五级",
      "HSK 5 · 2,500 words",
      "Mandario HSK 5",
      "Near-synonym nuances (词语辨析), cultural essays, news reading, and formal expression.",
      "coral",
      [
        "2,500 cumulative words & 词语辨析 synonym comparisons",
        "Long-form reading, essays, and formal register",
        "Queued in the HSK 1–6 expansion",
      ],
    ),
    makeVolumeBook(
      6,
      "hsk-vol-6",
      "实用汉语 六级",
      "HSK 6 · 5,000+ words",
      "Mandario HSK 6",
      "Advanced academic reading, formal style mastery, and HSK 6 缩写 summary practice.",
      "blue",
      [
        "5,000+ words & advanced literary/news comprehension",
        "Timed 缩写 (read-and-summarize) writing studio",
        "Queued in the HSK 1–6 expansion",
      ],
    ),
  ];

  const volumeMeta: Record<string, ShelfVolumeMeta> = {
    "hsk-vol-1": {
      href: "/learn?track=hsk-1",
      ctaLabel: "OPEN HSK 1 BOOKSHELF →",
      badgeText: `${hsk1Ready}/${hsk1Total} LIVE`,
      spineTag: "HSK1",
      captionMeta: `LEVEL 1 · 150 WORDS · ${hsk1Ready} OF ${hsk1Total} LESSONS LIVE`,
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: false,
    },
    "hsk-vol-2": {
      href: "/learn?track=hsk-2",
      ctaLabel: "OPEN HSK 2 BOOKSHELF →",
      badgeText: `${hsk2Track.lessons.length}/12 LIVE`,
      spineTag: "HSK2",
      captionMeta: `LEVEL 2 · 300-WORD PATHWAY · ${hsk2Track.lessons.length} LESSONS LIVE`,
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: false,
    },
    "hsk-vol-3": {
      href: "/learn?track=hsk-3",
      ctaLabel: "OPEN HSK 3 BOOKSHELF →",
      badgeText: `${hsk3Track.lessons.length}/12 LIVE`,
      spineTag: "HSK3",
      captionMeta: `LEVEL 3 · 600-WORD PATHWAY · ${hsk3Track.lessons.length} LESSONS LIVE`,
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: false,
    },
    "hsk-vol-4": {
      href: "/learn?track=hsk-4",
      ctaLabel: "OPEN HSK 4 BOOKSHELF →",
      badgeText: `${hsk4Track?.lessons.length ?? 4}/20 LIVE`,
      spineTag: "HSK4",
      captionMeta: `LEVEL 4 · 1,200-WORD PATHWAY · ${hsk4Track?.lessons.length ?? 4} LESSONS LIVE`,
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: false,
    },
    "hsk-vol-5": {
      ctaLabel: "NOT AVAILABLE",
      badgeText: "NOT AVAILABLE",
      spineTag: "HSK5",
      captionMeta: "LEVEL 5 · 2,500 WORDS · NOT AVAILABLE",
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: true,
    },
    "hsk-vol-6": {
      ctaLabel: "NOT AVAILABLE",
      badgeText: "NOT AVAILABLE",
      spineTag: "HSK6",
      captionMeta: "LEVEL 6 · 5,000+ WORDS · NOT AVAILABLE",
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: true,
    },
  };

  return (
    <div className="learn-page">
      <div className="lib-track-topbar lib-track-topbar-dark">
        <div
          className="lib-track-topbar-inner"
          role="navigation"
          aria-label="Course library navigation"
        >
          <Link href="/learn" prefetch={false} className="lib-back-link">
            ← All Course Books
          </Link>
          <Link
            href="/learn?track=elementary-1"
            prefetch={false}
            className="lib-switch-link"
          >
            Switch to Elementary Comprehensive I →
          </Link>
        </div>
      </div>

      <ContinueLearning resume={resume} dark />
      <BookShelfHero
        lastStudiedSlug={resume ? `hsk-vol-${resume.trackId.slice(-1)}` : undefined}
        key="shelf-hsk-series-dark"
        theme="dark"
        lessons={hskVolumeBooks}
        volumeMeta={volumeMeta}
        topBadge="MANDARIO HSK SERIES"
        brandZh="实用汉语 · HSK 1–6"
        liveBadge={`HSK 1 · ${hsk1Ready}/${hsk1Total} LIVE | HSK 2 · ${hsk2Track.lessons.length}/12 LIVE | HSK 3 · ${hsk3Track.lessons.length}/12 LIVE | HSK 4 · ${hsk4Track?.lessons.length ?? 4}/20 LIVE`}
      />

      <div className="lib-dark-footer">
        <Link href="/learn/hsk/listening" prefetch={false} className="lib-listening-banner lib-listening-banner-dark">
          <span className="lib-listening-icon" aria-hidden="true">
            <Headphones size={22} />
          </span>
          <div className="lib-listening-copy">
            <span className="lib-listening-eyebrow">HSK 1–4</span>
            <strong>HSK Listening Lab</strong>
            <p>
              Train your ear with real-world Mandarin conversations, guided line replays,
              transcript review, and Speaking Studio role-play.
            </p>
          </div>
          <span className="lib-listening-cta">Open Listening Lab →</span>
        </Link>
        <aside className="lib-tip lib-tip-dark">
          <LaoshiMascot mood="tip" size="xs" />
          <div>
            <strong>Begin with HSK 1:</strong> Select <strong>HSK 1</strong> on
            the shelf above to start building real-world Mandarin with
            native-speed audio, tone training, and interactive stroke practice.
          </div>
        </aside>
      </div>
    </div>
  );
}
