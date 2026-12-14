"use client";

import { Suspense, use, useEffect, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, ChevronDown, Headphones } from "lucide-react";
import { ExamType } from "@/generated/prisma/enums";
import type { quizCatalog } from "@/lib/quiz-catalog";
import { booklets, elementaryPlates } from "./booklets";
import { PendingQuizCounts, PendingWorkbook, PendingWorkbookDetails } from "./QuizLoading";
import "./quizzes-desk.css";

type Catalog = ReturnType<typeof quizCatalog>;
type CatalogSource = Catalog | Promise<Catalog>;
export type CheckpointCardData = Catalog["checkpoints"][number];
export type SkillDrillCardData = Catalog["skillDrills"][number];
type ElementaryQuiz = Catalog["elementaryCheckpoints"][number];
type ElementaryUnit = Pick<ElementaryQuiz, "title" | "lessonRange" | "description"> & { unitNumber: number };
type DeskProps = {
  catalog: CatalogSource;
  initialLevel?: number;
  initialTrack?: string;
  elementaryUnits: ElementaryUnit[];
};
type Filter = "all" | number;

const levelNames = ["", "一级", "二级", "三级", "四级", "五级", "六级"];

function useCatalog(catalog: CatalogSource) {
  return "then" in catalog ? use(catalog) : catalog;
}

function checkpointDetails(quiz: CheckpointCardData | ElementaryQuiz) {
  const { duration, questionCount, subjects } = quiz;
  const timing = `${questionCount} ${questionCount === 1 ? "question" : "questions"} in ${duration} min per checkpoint`;
  return subjects.length ? `${timing}. ${subjects.join(", ")}.` : timing;
}

function countLabel(count: number, singular: string) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

function QuizCounts({ catalog, elementary }: { catalog: CatalogSource; elementary: boolean }) {
  const { checkpoints, elementaryCheckpoints, skillDrills } = useCatalog(catalog);
  if (elementary) {
    return <> · {elementaryCheckpoints.length ? countLabel(elementaryCheckpoints.length, "checkpoint") : "Lesson review only"}</>;
  }
  return (
    <>
      {checkpoints.length > 0 && <> · {countLabel(checkpoints.length, "checkpoint")}</>}
      {skillDrills.length > 0 && <> · {countLabel(skillDrills.length, "skill drill")}</>}
    </>
  );
}

function CoursePicker({ catalog, elementaryUnits }: DeskProps) {
  const courses = [
    {
      track: "hsk", title: "Mandario HSK", chinese: "实用汉语", illustration: "hsk-3/neighbors",
      details: "HSK 1–6",
    },
    {
      track: "elementary-1", title: "Elementary Comprehensive I", chinese: "发展汉语", illustration: "hsk-2/classroom",
      details: countLabel(elementaryUnits.length, "textbook unit"),
    },
  ];
  return (
    <>
      <header className="qdesk-cover">
        <div>
          <h1>Focused Chinese Quizzes</h1>
          <p>Choose the course you’re studying.</p>
        </div>
      </header>
      <nav className="qdesk-workbook qdesk-courses" aria-label="Choose a quiz course">
        {courses.map(({ track, title, chinese, illustration, details }) => (
          <Link key={track} href={`/quizzes?track=${track}`} className="qdesk-course" prefetch={false}>
            <Image
              src={`/images/mandario/course/${illustration}.webp`}
              alt=""
              width={640}
              height={640}
              sizes="(max-width: 46rem) 26vw, 320px"
              priority
            />
            <div className="qdesk-course-name">
              <h2><span className="qdesk-seal" lang="zh-Hans" aria-hidden>{chinese}</span>{title}</h2>
              <p>
                {details}
                <Suspense fallback={<PendingQuizCounts elementary={track === "elementary-1"} />}>
                  <QuizCounts catalog={catalog} elementary={track === "elementary-1"} />
                </Suspense>
              </p>
            </div>
            <span className="qdesk-open">Open workbook <ArrowRight size={18} aria-hidden /></span>
          </Link>
        ))}
      </nav>
    </>
  );
}

type WorkbookProps = { elementary: boolean; catalog: CatalogSource };

function WorkbookDetails({ elementary, catalog }: WorkbookProps) {
  const { elementaryCheckpoints, checkpoints } = useCatalog(catalog);
  if (elementary && !elementaryCheckpoints.length) {
    return <p>Quizzes aren’t available yet. You can still review each unit’s lessons.</p>;
  }
  const details = sharedDetails(elementary ? elementaryCheckpoints : checkpoints);
  return details ? <p>{details}</p> : null;
}

function WorkbookHeader({ elementary, catalog }: WorkbookProps) {
  return (
    <>
      <nav className="qdesk-browse" aria-label="Course navigation">
        <Link href="/quizzes" prefetch={false}><ArrowLeft size={16} aria-hidden /> All quiz courses</Link>
        <Link href={elementary ? "/learn?track=elementary-1" : "/learn?track=hsk"} prefetch={false}>
          <BookOpen size={18} aria-hidden /> {elementary ? "Textbook shelf" : "HSK bookshelves"}
        </Link>
      </nav>
      <header className="qdesk-cover">
        <div>
          <h1>{elementary ? "Elementary Comprehensive I" : "Mandario HSK quizzes"}</h1>
          <Suspense fallback={<PendingWorkbookDetails />}>
            <WorkbookDetails elementary={elementary} catalog={catalog} />
          </Suspense>
        </div>
      </header>
    </>
  );
}

function LevelIndex({ groups, count, selected, drills }: {
  groups: Map<number, CheckpointCardData[]>;
  count: number;
  selected: Filter;
  drills: number;
}) {
  const [vertical, setVertical] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 56rem)");
    const update = () => setVertical(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const filters: Filter[] = ["all", ...groups.keys()];
  function select(level: Filter, replace = false) {
    const url = new URL(window.location.href);
    url.hash = "";
    // Clearing a legacy ?level=N filter stays in the HSK workbook.
    url.searchParams.set("track", "hsk");
    if (level === "all") url.searchParams.delete("level");
    else url.searchParams.set("level", String(level));

    // Next keeps useSearchParams in sync with native history. The full catalog
    // is already here, so changing a level need not repeat the database query.
    if (url.href !== window.location.href) {
      if (replace) window.history.replaceState(null, "", url);
      else window.history.pushState(null, "", url);
    }
    const panel = document.getElementById("checkpoint-list");
    if (vertical && panel && panel.getBoundingClientRect().top < 64) {
      panel.scrollIntoView({ block: "start" });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const index = filters.indexOf(selected);
    const last = filters.length - 1;
    const targets: Record<string, number> = {
      Home: 0, End: last,
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
    };
    if (vertical) {
      targets.ArrowUp = targets.ArrowLeft;
      targets.ArrowDown = targets.ArrowRight;
    }
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = filters[targets[event.key]];
    document.getElementById(`filter-${next}`)?.focus();
    select(next, true);
  }

  return (
    <nav className="qdesk-index" aria-label="Quiz index">
      <h2>Unit checkpoints</h2>
      {drills > 0 && (
        <a className="qdesk-jump" href="#skill-drills">
          Skill drills ({drills}) <ArrowDown aria-hidden size={16} />
        </a>
      )}
      <div
        role="tablist"
        className="qdesk-levels"
        aria-label="Filter checkpoints by HSK level"
        aria-orientation={vertical ? "vertical" : "horizontal"}
        onKeyDown={onKeyDown}
      >
        {filters.map(level => {
          const label = level === "all" ? "All levels" : `HSK ${level}`;
          const total = level === "all" ? count : groups.get(level)?.length;
          return (
            <button
              key={level}
              id={`filter-${level}`}
              type="button"
              role="tab"
              tabIndex={selected === level ? 0 : -1}
              aria-label={`${label}, ${total} ${total === 1 ? "checkpoint" : "checkpoints"}`}
              aria-selected={selected === level}
              aria-controls="checkpoint-list"
              onClick={() => select(level)}
            >
              {label} <span>{total}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function CheckpointRow({ quiz, showDetails, showUnavailable = false }: {
  quiz: CheckpointCardData | (ElementaryUnit & { checkpoint?: ElementaryQuiz });
  showDetails: boolean;
  showUnavailable?: boolean;
}) {
  const hsk = "hskLevel" in quiz;
  const checkpoint = hsk ? quiz : quiz.checkpoint;
  const [title, illustration] = hsk
    ? booklets[quiz.slug] ?? [quiz.title]
    : [quiz.title, elementaryPlates[quiz.unitNumber]];
  const course = hsk ? `HSK ${quiz.hskLevel}` : "Elementary Comprehensive I";
  const track = hsk ? `hsk-${quiz.hskLevel}` : "elementary-1";
  const label = `${course}, Unit ${quiz.unitNumber}`;
  const description = checkpoint?.description || quiz.description;

  return (
    <li className="qdesk-entry">
      {illustration && (
        <Image
          src={`/images/mandario/course/${illustration}.webp`}
          alt=""
          className="qdesk-plate"
          width={88}
          height={88}
        />
      )}
      <div className="qdesk-topic">
        <h3>{title}</h3>
        <p className="qdesk-range">
          <span>Unit {quiz.unitNumber}</span>
          <span>{quiz.lessonRange}</span>
        </p>
        {showDetails && checkpoint && <p className="qdesk-facts">{checkpointDetails(checkpoint)}</p>}
        {description && (
          <details>
            <summary aria-label={`Topics for ${course} · Unit ${quiz.unitNumber}`}>
              Topics <ChevronDown aria-hidden size={14} />
            </summary>
            <p>{description}</p>
          </details>
        )}
      </div>
      <div className="qdesk-actions">
        <Link
          className="qdesk-review"
          href={`/learn?track=${track}&unit=${quiz.unitNumber}#syllabus`}
          aria-label={`Review lessons for ${label}`}
          prefetch={false}
        >
          Review lessons
        </Link>
        {checkpoint ? (
          <Link className="qdesk-start" href={`/exam/${checkpoint.slug}`} aria-label={`Start quiz for ${label}`} prefetch={false}>
            Start quiz <ArrowRight size={16} aria-hidden />
          </Link>
        ) : showUnavailable && <span className="qdesk-unavailable">Quiz unavailable</span>}
      </div>
    </li>
  );
}

function Drills({ drills, hasIndex }: { drills: SkillDrillCardData[]; hasIndex: boolean }) {
  return (
    <section className="qdesk-section" aria-labelledby="skill-drills" id="quiz-drills">
      <header>
        <h2 id="skill-drills" tabIndex={-1}>Skill drills</h2>
        {hasIndex && <a href="#quiz-index">Back to levels <ArrowUp size={16} aria-hidden /></a>}
      </header>
      <ul>
        {drills.map(drill => {
          const Icon = drill.examType === ExamType.LISTENING_QUIZ ? Headphones : BookOpen;
          return (
            <li className="qdesk-entry" key={drill.id}>
              <Icon aria-hidden className="qdesk-plate" strokeWidth={1.5} size={32} />
              <div className="qdesk-topic">
                <h3>{drill.title}</h3>
                <p className="qdesk-facts">
                  {drill.categoryName} · {drill.duration} min · {drill.questionCount} {drill.questionCount === 1 ? "question" : "questions"} · {drill.isFree ? "Free" : "Included"}
                </p>
              </div>
              <Link className="qdesk-start" href={`/exam/${drill.slug}`} aria-label={`Start drill: ${drill.title}`} prefetch={false}>
                Start drill <ArrowRight size={16} aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function sharedDetails(quizzes: (CheckpointCardData | ElementaryQuiz)[]) {
  const first = quizzes.length ? checkpointDetails(quizzes[0]) : "";
  return first && quizzes.every(quiz => checkpointDetails(quiz) === first) ? first : "";
}

function ElementaryWorkbook({ elementaryUnits, catalog }: DeskProps) {
  const { elementaryCheckpoints } = useCatalog(catalog);
  const available = new Map<number, ElementaryQuiz>(elementaryCheckpoints.map(quiz => [quiz.unitNumber, quiz]));
  const details = sharedDetails(elementaryCheckpoints);
  return (
    <div className="qdesk-workbook qdesk-elementary">
      <div className="qdesk-pages">
        <section className="qdesk-section" aria-labelledby="elementary-units">
          <header>
            <h2 id="elementary-units"><span className="qdesk-seal" lang="zh-Hans" aria-hidden>综合</span> Unit checkpoints</h2>
          </header>
          <ul>
            {elementaryUnits.map(unit => (
              <CheckpointRow
                key={unit.unitNumber}
                quiz={{ ...unit, checkpoint: available.get(unit.unitNumber) }}
                showDetails={!details}
                showUnavailable={available.size > 0}
              />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function HskWorkbook({ catalog, requested, jumpTo }: {
  catalog: CatalogSource;
  requested?: number;
  jumpTo?: string;
}) {
  const { checkpoints, skillDrills } = useCatalog(catalog);
  // A bookmarked fragment can only scroll once the requested section exists.
  useEffect(() => {
    if (jumpTo) document.getElementById(jumpTo)?.scrollIntoView();
  }, [jumpTo]);
  const groups = new Map<number, CheckpointCardData[]>();
  for (const quiz of checkpoints) {
    const group = groups.get(quiz.hskLevel) ?? [];
    group.push(quiz);
    groups.set(quiz.hskLevel, group);
  }
  const selected = requested && groups.has(requested) ? requested : "all";
  const details = sharedDetails(checkpoints);
  const hasIndex = groups.size > 0;

  return (
    <div className="qdesk-workbook" id="quiz-index">
      {hasIndex && (
        <LevelIndex groups={groups} selected={selected} count={checkpoints.length} drills={skillDrills.length} />
      )}
      <div className="qdesk-pages">
        {hasIndex && (
          <div role="tabpanel" id="checkpoint-list" aria-labelledby={`filter-${selected}`}>
            {[...groups].map(([level, entries]) => selected === "all" || selected === level ? (
              <section className="qdesk-section" aria-labelledby={`hsk-${level}`} key={level}>
                <header>
                  <h2 id={`hsk-${level}`}><span className="qdesk-seal" lang="zh-Hans" aria-hidden>{levelNames[level]}</span> HSK {level}</h2>
                </header>
                <ul>
                  {entries.map(quiz => <CheckpointRow key={quiz.id} quiz={quiz} showDetails={!details} />)}
                </ul>
              </section>
            ) : null)}
          </div>
        )}
        {skillDrills.length > 0 && <Drills drills={skillDrills} hasIndex={hasIndex} />}
        {!hasIndex && !skillDrills.length && <p>No quizzes are available yet. Visit the HSK bookshelves to study a lesson.</p>}
      </div>
    </div>
  );
}

function subscribeToFragment(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

export function QuizzesDesk(props: DeskProps) {
  const params = useSearchParams();
  const requested = params ? Number(params.get("level")) : props.initialLevel;
  const track = params ? params.get("track") : props.initialTrack;
  const hasLevel = Number.isInteger(requested) && !!requested && requested >= 1 && requested <= 6;
  // Fragments never reach the server. Old bookmarks can link straight to the
  // drills below the HSK index, even when the initial HTML is the chooser.
  const hash = useSyncExternalStore(subscribeToFragment, () => window.location.hash, () => "");
  const legacyJump = !track && !hasLevel && /^#(skill-drills|quiz-drills|quiz-index|hsk-[1-6])$/.test(hash);
  const elementary = track === "elementary-1";
  const workbook = elementary || track === "hsk" || hasLevel || legacyJump;

  return (
    <main className="qdesk-stage">
      <div className="qdesk-wrap">
        {workbook ? (
          <>
            <WorkbookHeader catalog={props.catalog} elementary={elementary} />
            <Suspense
              key={elementary ? "elementary-1" : "hsk"}
              fallback={<PendingWorkbook elementary={elementary} level={hasLevel ? requested : undefined} />}
            >
              {elementary
                ? <ElementaryWorkbook {...props} />
                : <HskWorkbook catalog={props.catalog} requested={requested} jumpTo={legacyJump ? hash.slice(1) : undefined} />}
            </Suspense>
          </>
        ) : <CoursePicker {...props} />}
      </div>
    </main>
  );
}
