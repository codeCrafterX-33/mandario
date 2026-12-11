"use client";

import Link from "next/link";
import type { CourseResume } from "@/lib/course-resume";
import type { StudyAction } from "@/lib/study-next-action";
import { ContinueLearning } from "./ContinueLearning";
import { Headphones } from "lucide-react";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { ChineseLesson, hskTrackIds } from "@/lib/chinese-course";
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

type HskVolume = { id: (typeof hskTrackIds)[number]; ready: number; total: number };

export function HskLevelsLanding({ volumes, resume, nextAction }: { volumes: HskVolume[]; resume: CourseResume | null; nextAction: StudyAction }) {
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
      "Compare near-synonyms, read longer texts, and choose words that suit the context.",
      "coral",
      [
        "2,500 cumulative words & 词语辨析 synonym comparisons",
        "Long-form reading, essays, and formal register",
        "Listen for the details that support a point of view",
      ],
    ),
    makeVolumeBook(
      6,
      "hsk-vol-6",
      "实用汉语 六级",
      "HSK 6 · 5,000+ words",
      "Mandario HSK 6",
      "Interpret advanced texts, recognize an author’s stance, and practise summarizing.",
      "blue",
      [
        "5,000+ words & advanced literary/news comprehension",
        "Read and summarize an account in your own words",
        "Distinguish evidence, inference, and opinion",
      ],
    ),
  ];

  const volumeMeta: Record<string, ShelfVolumeMeta> = Object.fromEntries(volumes.map(({ id, ready, total }) => {
    const level = id.slice(-1);
    return [`hsk-vol-${level}`, {
      href: ready ? `/learn?track=${id}` : undefined,
      ctaLabel: ready ? `OPEN HSK ${level} BOOKSHELF →` : "COMING SOON",
      badgeText: ready ? `${ready}/${total} LESSONS` : "COMING SOON",
      spineTag: `HSK${level}`,
      captionMeta: `LEVEL ${level} · ${ready} OF ${total} LESSONS AVAILABLE`,
      previewLabel: "PREVIEW LEVEL / 预览",
      isSoon: ready === 0,
    }];
  }));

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
          <Link href="/learn/placement" className="lib-back-link">Find my HSK level</Link>
          <Link
            href="/learn?track=elementary-1"
            prefetch={false}
            className="lib-switch-link"
          >
            Switch to Elementary Comprehensive I →
          </Link>
        </div>
      </div>

      <ContinueLearning nextAction={nextAction} dark track="hsk" />
      <BookShelfHero
        lastStudiedSlug={resume ? `hsk-vol-${resume.trackId.slice(-1)}` : undefined}
        key="shelf-hsk-series-dark"
        theme="dark"
        lessons={hskVolumeBooks}
        volumeMeta={volumeMeta}
        topBadge="MANDARIO HSK SERIES"
        brandZh="实用汉语 · HSK 1–6"
        liveBadge={`${volumes.reduce((count, volume) => count + volume.ready, 0)} LESSONS AVAILABLE`}
      />

      <div className="lib-dark-footer">
        <Link href="/learn/hsk/listening" prefetch={false} className="lib-listening-banner lib-listening-banner-dark">
          <span className="lib-listening-icon" aria-hidden="true">
            <Headphones size={22} />
          </span>
          <div className="lib-listening-copy">
            <span className="lib-listening-eyebrow">HSK 1–6</span>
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
