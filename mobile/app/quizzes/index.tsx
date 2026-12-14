import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, ChevronDown, Clock3, ListChecks } from "lucide-react-native";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileQuizzesResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type HskCheckpoint = MobileQuizzesResponse["checkpoints"][number];
type ElementaryCheckpoint = NonNullable<MobileQuizzesResponse["elementaryCheckpoints"]>[number];
type Checkpoint = HskCheckpoint | ElementaryCheckpoint;
type Drill = MobileQuizzesResponse["skillDrills"][number];

// Short catalog titles for the published booklets. New quizzes use their API copy.
const booklets: Record<string, [string, string]> = {
  "hsk-1-unit-1-checkpoint": ["Greetings & café orders", "hsk-2/coffee"],
  "hsk-1-unit-2-checkpoint": ["Family & shopping", "hsk-2/market"],
  "hsk-1-unit-3-checkpoint": ["Weather & transport", "hsk-2/weather"],
  "hsk-2-unit-1-checkpoint": ["Routines & study plans", "hsk-2/classroom"],
  "hsk-2-unit-2-checkpoint": ["Directions & travel", "hsk-2/transit"],
  "hsk-2-unit-3-checkpoint": ["Reasons & contrasts", "hsk-2/opinion"],
  "hsk-3-unit-1-checkpoint": ["Meeting & welcoming guests", "hsk-3/meeting"],
  "hsk-3-unit-2-checkpoint": ["Health & comparisons", "hsk-3/wellness"],
  "hsk-3-unit-3-checkpoint": ["Journeys & celebrations", "hsk-3/journey"],
  "hsk-4-unit-1-checkpoint": ["Work & first impressions", "hsk-3/hosting"],
  "hsk-4-unit-2-checkpoint": ["Everyday choices & health", "hsk-2/running"],
  "hsk-4-unit-3-checkpoint": ["Resilience & reading", "hsk-3/study"],
  "hsk-4-unit-4-checkpoint": ["Culture & growing up", "hsk-3/courtyard"],
  "hsk-4-unit-5-checkpoint": ["Nature & technology", "hsk-3/nature"],
  "hsk-5-unit-1-checkpoint": ["Evidence & decisions", "hsk-3/solving"],
  "hsk-5-unit-2-checkpoint": ["Learning & feedback", "hsk-3/practice"],
  "hsk-5-unit-3-checkpoint": ["Customers & value", "hsk-3/shopping"],
  "hsk-5-unit-4-checkpoint": ["Health & habits", "hsk-2/health"],
  "hsk-5-unit-5-checkpoint": ["Culture & creativity", "hsk-2/dancing"],
  "hsk-5-unit-6-checkpoint": ["Cities & journeys", "hsk-2/ferry"],
  "hsk-5-unit-7-checkpoint": ["Land, energy & change", "hsk-3/seasons"],
  "hsk-5-unit-8-checkpoint": ["Relationships & values", "hsk-3/neighbors"],
  "hsk-5-unit-9-checkpoint": ["Sources & arguments", "hsk-2/suggestion"],
  "hsk-6-unit-1-checkpoint": ["Evidence & public debate", "hsk-2/opinion"],
  "hsk-6-unit-2-checkpoint": ["Work & accountability", "hsk-3/meeting"],
  "hsk-6-unit-3-checkpoint": ["Markets & resources", "hsk-2/market"],
  "hsk-6-unit-4-checkpoint": ["Science & method", "hsk-3/solving"],
  "hsk-6-unit-5-checkpoint": ["Land & infrastructure", "hsk-2/transit"],
  "hsk-6-unit-6-checkpoint": ["Health & social support", "hsk-3/wellness"],
  "hsk-6-unit-7-checkpoint": ["Culture & history", "hsk-3/courtyard"],
  "hsk-6-unit-8-checkpoint": ["Media & language", "hsk-3/understanding"],
  "hsk-6-unit-9-checkpoint": ["Renewal & negotiation", "hsk-2/together"],
  "hsk-6-unit-10-checkpoint": ["Comprehension & summary", "hsk-3/study"],
};

const courses = {
  hsk: { title: "Mandario HSK 1–6", chinese: "实用汉语", art: "hsk-3/neighbors" },
  "elementary-1": { title: "Elementary Comprehensive I", chinese: "发展汉语", art: "hsk-2/classroom" },
} as const;
type Course = keyof typeof courses;

// Review stays available for these textbook units on pre-checkpoint servers.
// These labels and ranges are checked against the public course manifest.
// Never construct a quiz link or question count from this list.
const textbook = [
  { unitNumber: 1, title: "First Words & Sounds", lessonRange: "Lessons 1–5", art: "hsk-3/meeting" },
  { unitNumber: 2, title: "City Life & Plans", lessonRange: "Lessons 6–10", art: "hsk-2/transit" },
  { unitNumber: 3, title: "Campus & Daily Routines", lessonRange: "Lessons 11–15", art: "hsk-2/dining" },
  { unitNumber: 4, title: "Stories & Results", lessonRange: "Lessons 16–20", art: "hsk-2/gifts" },
  { unitNumber: 5, title: "Actions & Comparisons", lessonRange: "Lessons 21–25", art: "hsk-2/weather" },
  { unitNumber: 6, title: "Experiences & Fluency", lessonRange: "Lessons 26–30", art: "hsk-3/journey" },
];

function countLabel(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function CourseChooser({ data, pending }: { data?: MobileQuizzesResponse; pending: boolean }) {
  const router = useRouter();
  const { width, fontScale = 1 } = useWindowDimensions();
  const stacked = width / fontScale < 360;
  const elementaryCount = data?.elementaryCheckpoints?.length ?? 0;
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>Choose the course you’re studying.</Text>
      {(["hsk", "elementary-1"] as const).map(track => {
        const { title, art, chinese } = courses[track];
        const summary = track === "hsk"
          ? data && [countLabel(data.checkpoints.length, "checkpoint"),
              countLabel(data.skillDrills.length, "skill drill")].join(" · ")
          : data && (elementaryCount ? countLabel(elementaryCount, "checkpoint") : "Review lessons by unit");
        return (
          <Pressable
            key={track}
            accessibilityRole="link"
            accessibilityLabel={`${title}. Open workbook`}
            accessibilityHint={summary}
            style={({ pressed }) => [styles.card, !stacked && styles.intro, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: "/quizzes", params: { track } })}
          >
            <Image accessible={false} style={styles.art} source={{ uri: assetUrl(`/images/mandario/course/${art}.webp`) }} />
            <View style={[styles.courseCopy, !stacked && styles.copy]}>
              <Text style={styles.unit}>{chinese}</Text>
              <Text style={styles.title}>{title}</Text>
              {summary ? <Text style={styles.meta}>{summary}</Text> : pending && (
                <View testID="quiz-count-loading" pointerEvents="none" accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants" style={{ justifyContent: "center", minHeight: SPACING.xl * fontScale }}>
                  <SkeletonBar w={track === "hsk" ? "85%" : "48%"} h={SPACING.md * fontScale} />
                </View>
              )}
              <View style={styles.open}>
                <Text style={styles.topicLabel}>Open workbook</Text>
                <ArrowRight size={SPACING.lg} color={PAPER_THEME.jade[700]} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}

// The route and its illustrations are known. Wait for publication data before
// exposing any level filters, lessons, quiz starts or progress to accessibility.
function WorkbookSkeleton({ course, level }: { course: Course; level?: string }) {
  const { width, fontScale = 1 } = useWindowDimensions();
  const compact = width / fontScale < 360;
  const hsk = course === "hsk";
  const requested = level && /^[1-6]$/.test(level) ? level : "1";
  return (
    <View accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }}
      accessibilityLabel="Loading quizzes" accessibilityLiveRegion="polite" pointerEvents="none">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.pendingRows}>
        {hsk && (
          <>
            <View style={[styles.tabs, styles.pendingTabs]}>
              <SkeletonBar w="38%" h={SPACING.md * fontScale} />
              <SkeletonBar w="28%" h={SPACING.md * fontScale} />
            </View>
            <View style={styles.filters} testID="quiz-levels-loading">
              {[0, 1, 2, 3, 4, 5, 6].map(i => (
                <View key={i} style={[styles.filter, styles.pendingFilter,
                  { flexBasis: (HEADER_TARGET + (i ? SPACING.md : SPACING.xxl)) * fontScale }]}>
                  <SkeletonBar w="68%" h={SPACING.sm * fontScale} />
                </View>
              ))}
            </View>
          </>
        )}
        <View style={styles.pendingSubjects}><SkeletonBar w="72%" h={SPACING.md * fontScale} /></View>
        {[1, 2, 3].map(unit => {
          const art = hsk ? booklets[`hsk-${requested}-unit-${unit}-checkpoint`]?.[1] : textbook[unit - 1]?.art;
          return (
            <View key={unit} style={styles.card} testID="quiz-unit-loading">
              <View style={styles.intro}>
                <View style={[styles.copy, styles.courseCopy]}>
                  <SkeletonBar w="46%" h={SPACING.sm * fontScale} />
                  <SkeletonBar w={unit === 2 ? "74%" : "92%"} h={SPACING.xxl * fontScale} />
                  <SkeletonBar w="38%" h={SPACING.md * fontScale} />
                </View>
                {art && !compact && (
                  <Image accessible={false} style={styles.art} source={{ uri: assetUrl(`/images/mandario/course/${art}.webp`) }} />
                )}
              </View>
              <View style={styles.summary}>
                <SkeletonBar w="30%" /><SkeletonBar w="16%" /><SkeletonBar w="20%" />
              </View>
              <View style={[styles.actions, compact && styles.stacked]}>
                <View style={styles.pendingAction}><SkeletonBar w="60%" /></View>
                <View style={styles.pendingAction}><SkeletonBar w="46%" /></View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function QuizDetails({ quiz }: { quiz: Checkpoint | Drill }) {
  return (
    <View style={styles.details}>
      <View style={styles.fact}>
        <ListChecks size={SPACING.lg} color={PAPER_THEME.muted} />
        <Text style={styles.meta}>
          {quiz.questionCount} {quiz.questionCount === 1 ? "question" : "questions"}
        </Text>
      </View>
      <View style={styles.fact}>
        <Clock3 size={SPACING.lg} color={PAPER_THEME.muted} />
        <Text style={styles.meta}>{quiz.duration} min</Text>
      </View>
    </View>
  );
}

type WorkbookRow = {
  title: string;
  art?: string;
  lessonRange: string;
  unitNumber: number;
  quiz?: Checkpoint;
};

function CheckpointCard({ row, showSubjects }: { row: WorkbookRow; showSubjects: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const { width, fontScale = 1 } = useWindowDimensions();
  const compact = width / fontScale < 360;
  const { title, art, lessonRange, unitNumber, quiz } = row;
  const level = quiz && "hskLevel" in quiz ? quiz.hskLevel : null;
  const unit = `${level ? `HSK ${level}` : "Elementary I"} · Unit ${unitNumber}`;
  const start = () => { if (quiz) router.push(`/exam/${quiz.slug}` as never); };
  const intro = (
    <>
      <View style={styles.copy}>
        <Text style={styles.unit}>{unit}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.meta}>{lessonRange}</Text>
      </View>
      {art && !compact && (
        <Image accessible={false} style={styles.art} source={{ uri: assetUrl(`/images/mandario/course/${art}.webp`) }} />
      )}
    </>
  );

  return (
    <View style={styles.card}>
      {quiz ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${unit}, ${title}, ${lessonRange}. ${quiz.questionCount} questions, ${quiz.duration} minutes. Open checkpoint`}
          style={({ pressed }) => [styles.intro, pressed && styles.pressed]}
          onPress={start}
        >
          {intro}
        </Pressable>
      ) : <View style={styles.intro}>{intro}</View>}
      {quiz && <View style={styles.summary}>
        <QuizDetails quiz={quiz} />
        {!!quiz.description && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`Topics for ${unit}`}
            onPress={() => setExpanded((value) => !value)}
            style={({ pressed }) => [styles.topics, pressed && styles.pressed]}
          >
            <Text style={styles.topicLabel}>Topics</Text>
            <ChevronDown size={SPACING.lg} color={PAPER_THEME.jade[700]} style={expanded && styles.up} />
          </Pressable>
        )}
      </View>}
      {quiz && showSubjects && quiz.subjects.length > 0 && (
        <Text style={styles.meta}>{quiz.subjects.join(" · ")}</Text>
      )}
      {quiz && expanded && <Text style={styles.description}>{quiz.description}</Text>}
      <View style={[styles.actions, compact && styles.stacked]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Review lessons for ${unit}`}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() =>
            router.push({
              pathname: "/(tabs)/learn",
              params: { track: level ? `hsk-${level}` : "elementary-1", unit: String(unitNumber) },
            })
          }
        >
          <BookOpen size={SPACING.lg} color={PAPER_THEME.ink} />
          <Text style={styles.buttonText}>Review lessons</Text>
        </Pressable>
        {quiz && <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Start quiz for ${unit}`}
          style={({ pressed }) => [styles.button, styles.start, pressed && styles.pressed]}
          onPress={start}
        >
          <Text style={[styles.buttonText, styles.white]}>Start quiz</Text>
          <ArrowRight size={SPACING.lg} color={PAPER_THEME.cardSolid} />
        </Pressable>}
      </View>
    </View>
  );
}

export default function QuizzesScreen() {
  const { track, level } = useLocalSearchParams<{ track?: string; level?: string }>();
  // Existing links from an HSK course open its level directly.
  const course: Course | undefined = track === "elementary-1" ? track
    : track === "hsk" || (typeof level === "string" && /^[1-6]$/.test(level)) ? "hsk" : undefined;
  return <QuizCatalog key={`${course}:${level}`} course={course} level={level} />;
}

function QuizCatalog({ course, level }: { course?: Course; level?: string }) {
  const router = useRouter();
  const [manualLevel, setManualLevel] = useState<number | null>();
  const [section, setSection] = useState<"Unit checkpoints" | "Skill drills">();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["mobile-quizzes"],
    queryFn: () => apiFetch<MobileQuizzesResponse>("/api/mobile/quizzes"),
  });

  const hsk = course === "hsk";
  const levels = hsk ? [...new Set(data?.checkpoints.map((cp) => cp.hskLevel))].sort((a, b) => a - b) : [];
  const requested = manualLevel === undefined ? Number(level) : manualLevel;
  const levelFilter = requested && levels.includes(requested) ? requested : null;
  const drills = hsk ? data?.skillDrills ?? [] : [];
  const showDrills = drills.length > 0 && (!levels.length || section === "Skill drills");
  const elementary = data?.elementaryCheckpoints ?? [];
  const rows: WorkbookRow[] = hsk
    ? (data?.checkpoints ?? []).filter(cp => levelFilter === null || cp.hskLevel === levelFilter).map(quiz => {
        const [title, art] = booklets[quiz.slug] ?? [quiz.title];
        return { quiz, title, art, unitNumber: quiz.unitNumber, lessonRange: quiz.lessonRange };
      })
    : textbook.map(unit => {
        const quiz = elementary.find(cp => cp.unitNumber === unit.unitNumber);
        return { ...unit, quiz, lessonRange: quiz?.lessonRange ?? unit.lessonRange };
      });
  const subjects = rows[0]?.quiz?.subjects.join(" · ");
  const sharedSubjects = !!subjects && rows.every(row => row.quiz?.subjects.join(" · ") === subjects);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {!course && (
        <Image source={require("../../assets/learn-study-painting.webp")} accessible={false}
          contentFit="cover" contentPosition={{ left: "12%" }} style={[StyleSheet.absoluteFill, styles.painting]} />
      )}
      <StudioHeader transparent={!course} eyebrow={course && "Quizzes"} title={course ? courses[course].title : "Quizzes"} />
      {levels.length > 0 && drills.length > 0 && (
        <View style={styles.tabs} accessibilityRole="tablist">
          {(["Unit checkpoints", "Skill drills"] as const).map((label) => {
            const active = showDrills === (label === "Skill drills");
            return (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setSection(label)}
                style={({ pressed }) => [styles.tab, active && styles.selectedTab, pressed && styles.pressed]}
              >
                <Text style={[styles.tabText, active && styles.selectedText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ScrollView key={showDrills ? "drills" : "units"} contentContainerStyle={styles.content}>
        {!course && <CourseChooser data={data} pending={isPending} />}
        {isError && !data ? (
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={() => void refetch()}>
            <Text style={styles.title}>Couldn’t load quizzes. Try again</Text>
          </Pressable>
        ) : !course ? null : isPending ? (
          <WorkbookSkeleton course={course} level={level} />
        ) : showDrills ? (
          drills.map((d) => (
            <Pressable
              key={d.id}
              accessibilityRole="button"
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              onPress={() => router.push(`/exam/${d.slug}` as never)}
            >
              <Text style={styles.unit}>
                {d.categoryName} · {d.isFree ? "Free" : "Included"}
              </Text>
              <Text style={styles.title}>{d.title}</Text>
              <QuizDetails quiz={d} />
              <View style={[styles.button, styles.start]}>
                <Text style={[styles.buttonText, styles.white]}>Start drill</Text>
                <ArrowRight size={SPACING.lg} color={PAPER_THEME.cardSolid} />
              </View>
            </Pressable>
          ))
        ) : !rows.length ? (
          <Text style={styles.meta}>No quizzes are available yet.</Text>
        ) : (
          <>
            {hsk && <View style={styles.filters}>
              {[null, ...levels].map((lvl) => {
                const active = lvl === levelFilter;
                return (
                  <Pressable
                    key={String(lvl)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.filter,
                      active && styles.activeFilter,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setManualLevel(lvl)}
                  >
                    <Text style={[styles.buttonText, active && styles.white]}>
                      {lvl === null ? "All HSK" : `HSK ${lvl}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>}
            {!hsk && elementary.length < rows.length && (
              <Text style={styles.description}>
                {elementary.length ? "Some checkpoints aren’t available yet." : "Elementary checkpoints aren’t available yet."}
                {" "}You can still review the lessons in each unit.
              </Text>
            )}
            {sharedSubjects ? <Text style={styles.subjects}>{subjects}</Text> : null}
            {rows.map(row => (
              <CheckpointCard key={row.quiz?.id ?? row.unitNumber} row={row} showSubjects={!sharedSubjects} />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  painting: { opacity: 0.28, pointerEvents: "none" },
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: HEADER_TARGET,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: PAPER_THEME.border,
    paddingHorizontal: SPACING.lg,
  },
  tab: {
    flex: 1,
    minHeight: HEADER_TARGET,
    paddingVertical: SPACING.md,
    justifyContent: "center",
    borderBottomWidth: 2,
    borderColor: "transparent",
  },
  selectedTab: { borderColor: PAPER_THEME.vermilion[500] },
  tabText: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, textAlign: "center", color: PAPER_THEME.muted },
  selectedText: { color: PAPER_THEME.vermilion[600] },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  filter: {
    flexGrow: 1,
    minHeight: HEADER_TARGET,
    paddingHorizontal: SPACING.sm,
    justifyContent: "center",
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
  },
  activeFilter: { backgroundColor: PAPER_THEME.ink },
  subjects: { textAlign: "center", fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  card: {
    padding: SPACING.lg,
    gap: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    backgroundColor: PAPER_THEME.cardSolid,
  },
  intro: { flexDirection: "row", gap: SPACING.md, alignItems: "center" },
  copy: { flex: 1, gap: SPACING.xs },
  courseCopy: { gap: SPACING.sm },
  open: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  pendingRows: { gap: SPACING.lg },
  pendingTabs: {
    minHeight: HEADER_TARGET,
    marginTop: -SPACING.lg,
    marginHorizontal: -SPACING.lg,
    alignItems: "center",
    justifyContent: "space-around",
  },
  pendingFilter: { alignItems: "center", maxWidth: "100%" },
  pendingSubjects: { alignItems: "center", justifyContent: "center", minHeight: SPACING.lg },
  pendingAction: { flexGrow: 1, minHeight: HEADER_TARGET, alignItems: "center", justifyContent: "center" },

  art: { width: HEADER_TARGET * 2, aspectRatio: 1, borderRadius: RADII.md },
  unit: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    textTransform: "uppercase",
    color: PAPER_THEME.vermilion[600],
  },
  title: { fontFamily: FONTS.serif, fontSize: 28, color: PAPER_THEME.ink },
  meta: { flexShrink: 1, fontFamily: FONTS.outfit, fontSize: 15, color: PAPER_THEME.muted },
  summary: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: -SPACING.sm,
    minHeight: HEADER_TARGET,
  },
  topics: { flexDirection: "row", alignItems: "center", gap: SPACING.xs, minHeight: HEADER_TARGET },
  topicLabel: { flexShrink: 1, fontFamily: FONTS.outfitMedium, fontSize: 15, color: PAPER_THEME.jade[700] },
  up: { transform: [{ rotate: "180deg" }] },
  description: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 22, color: PAPER_THEME.muted },
  details: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.lg, flexShrink: 1 },
  fact: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  actions: {
    flexDirection: "row",
    gap: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderColor: PAPER_THEME.border,
  },
  stacked: { flexDirection: "column-reverse" },
  button: {
    flexGrow: 1,
    flexDirection: "row",
    minHeight: HEADER_TARGET,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  buttonText: {
    flexShrink: 1,
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 15,
    color: PAPER_THEME.ink,
    textAlign: "center",
  },
  start: { backgroundColor: PAPER_THEME.vermilion[500], borderRadius: RADII.pill },
  white: { color: PAPER_THEME.cardSolid },
  pressed: { opacity: 0.7 },
});
