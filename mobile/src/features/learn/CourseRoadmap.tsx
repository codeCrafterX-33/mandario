import React, { useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { FONTS } from "@/theme/tokens";
import type { CoursePage } from "./coursePage";
import type { LessonTrack } from "./courseRoutes";

type Lesson = CoursePage["lessons"][number];
type Unit = CoursePage["filters"][number]["units"][number];
type PickLesson = (slug: string) => void;

const accent = { coral: "#bd4938", blue: "#246d87", jade: "#2c6e58", amber: "#a6621c" };
const ink = "#28261f", teal = "#175a67", cream = "#fffcf5", paper = "#fffaf0";

function Action({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.action, pressed && s.pressed]}>
      <Text style={s.actionText}>{title}</Text>
    </Pressable>
  );
}

export function CourseStudyTools({ page, track, resumeSlug, courseAction, onLesson }: {
  page: CoursePage; track: LessonTrack; resumeSlug?: string; courseAction?: string; onLesson: PickLesson;
}) {
  const router = useRouter();
  const { width, fontScale = 1 } = useWindowDimensions();
  const wide = width > 650 && fontScale <= 1.2;
  const { lessons, earned, total } = page;
  const resumed = lessons.find(lesson => lesson.slug === resumeSlug);
  const trail = resumed ?? lessons.find(lesson => lesson.done > 0 && lesson.done < lesson.stepCount)
    ?? lessons.find(lesson => lesson.done < lesson.stepCount);
  const action = resumed && (courseAction === "Review lesson" || courseAction === "Start next lesson")
    ? courseAction : "Continue lesson";
  const level = track === "elementary-1" ? null : track.slice(4);
  const cards: { scope: string; title: string; description: string; cta: string; href: Href }[] = [
    {
      scope: "COMPANION · SRS", title: "Vocabulary Studio",
      description: "Drill HSK & textbook words with spaced repetition.", cta: "Open studio →",
      href: { pathname: "/(tabs)/vocabulary", params: { track } },
    },
    {
      scope: "COMPANION · DRILLS", title: "Practice Quizzes",
      description: level ? "Quick listening, reading, and tone checks between chapters."
        : "Review the lessons in each unit and take its checkpoint.", cta: "Take a quiz →",
      href: level ? { pathname: "/quizzes", params: { level } } : { pathname: "/quizzes", params: { track } },
    },
    {
      scope: "YOUR PATH · HSK 1–6", title: "HSK Mock Exams",
      description: "Test your progress on real timed HSK papers after Unit 3 & 6.", cta: "Browse exams →",
      href: level ? { pathname: "/(tabs)/exams", params: { level } } : "/(tabs)/exams",
    },
  ];
  return (
    <>
      {earned > 0 && trail && (
        <View style={[s.trail, wide && s.row]}>
          <View style={wide && s.fill}>
            <Text style={s.eyebrow} accessibilityRole="header">YOUR STUDY TRAIL</Text>
            <Text style={s.summary}>{earned} of {total} stamps collected across {lessons.length} live chapters</Text>
          </View>
          <Action title={`${action} ${trail.number}: ${trail.title} →`} onPress={() => onLesson(trail.slug)} />
        </View>
      )}
      <View style={[s.cards, wide && s.row]} accessibilityLabel="Study tools">
        {cards.map(card => (
          <Pressable key={card.title} accessibilityRole="link" accessibilityLabel={card.title}
            accessibilityHint={card.description} onPress={() => router.push(card.href)}
            style={({ pressed }) => [s.card, wide && s.fill, pressed && s.pressed]}>
            <Text style={[s.eyebrow, { color: teal }]}>{card.scope}</Text>
            <Text style={s.cardTitle}>{card.title}</Text>
            <Text style={s.cardText}>{card.description}</Text>
            <Text style={s.cardCta}>{card.cta}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.links}>
        <Pressable accessibilityRole="link" style={s.link} onPress={() => router.push("/learn/revision")}>
          <Text style={s.linkText}>Lesson revision books →</Text>
        </Pressable>
        <Pressable accessibilityRole="link" style={s.link} onPress={() => router.push("/profile/notes")}>
          <Text style={s.linkText}>My Study Notes →</Text>
        </Pressable>
      </View>
    </>
  );
}

// Only map the destinations the published syllabus emits. Never forward
// arbitrary web URLs from the catalog into Expo Router.
function milestoneRoute(href: string | undefined, track: LessonTrack): Href | undefined {
  if (href === "/vocabulary") return { pathname: "/(tabs)/vocabulary", params: { track } };
  if (href === "/hsk-exams") return "/(tabs)/exams";
  const category = /^\/hsk-exams\/(level-[1-6])$/.exec(href ?? "")?.[1];
  if (category) return { pathname: "/hsk-exams/[category]", params: { category } };
}

function LessonRow({ lesson, color, onLesson, wide }: { lesson: Lesson; color: string; onLesson: PickLesson; wide: boolean }) {
  const status = lesson.done > 0 && lesson.done === lesson.stepCount ? "✓ Done"
    : lesson.done > 0 ? `${lesson.done}/${lesson.stepCount}` : "Play ↗";
  const badge = <Text style={[s.status, { color }]}>{status}</Text>;
  return (
    <Pressable accessibilityRole="link" onPress={() => onLesson(lesson.slug)}
      accessibilityLabel={`Lesson ${lesson.number}: ${lesson.chinese}, ${lesson.title}, ${status}`}
      accessibilityHint={lesson.tags.join(", ")}
      style={({ pressed }) => [s.lesson, pressed && s.pressed]}>
      <View style={[s.number, { backgroundColor: color }]}><Text style={s.numberText}>{lesson.number}</Text></View>
      <View style={[s.fill, s.main]}>
        <View style={s.titles}>
          <Text style={s.chinese}>{lesson.chinese}</Text>
          <Text style={s.english}>{lesson.title}</Text>
        </View>
        {lesson.tags.length > 0 && (
          <View style={s.tags}>{lesson.tags.map((tag, i) => <Text key={i} style={s.tag}>{tag}</Text>)}</View>
        )}
        {!wide && badge}
      </View>
      {wide && badge}
    </Pressable>
  );
}

function UnitCard({ unit, onLesson, track, wide }: { unit: Unit; onLesson: PickLesson; track: LessonTrack; wide: boolean }) {
  const router = useRouter();
  const { milestone } = unit;
  const href = milestoneRoute(milestone?.hskHref, track);
  const color = accent[unit.color] ?? accent.coral;
  return (
    <View style={[s.unit, wide && s.wideUnit]}>
      <View style={[s.unitHead, wide && s.row]}>
        <View style={[s.main, wide && s.fill]}>
          <Text style={s.eyebrow}>UNIT {unit.number}{unit.phase ? ` · ${unit.phase.toUpperCase()}` : ""}</Text>
          <Text style={s.unitTitle} accessibilityRole="header">{unit.title}</Text>
          {!!unit.subtitle && <Text style={s.unitDescription}>{unit.subtitle}</Text>}
        </View>
        <Text style={s.range}>Lessons {unit.first}–{unit.last}</Text>
      </View>
      {unit.lessons.map(lesson => (
        <LessonRow key={lesson.slug} lesson={lesson} color={color} onLesson={onLesson} wide={wide} />
      ))}
      {milestone && (
        <View style={s.milestone}>
          <View style={s.main}>
            <Text style={s.noteTitle}>{milestone.title}</Text>
            <Text style={s.milestoneText}>{milestone.summary}</Text>
          </View>
          {href && milestone.hskLinkLabel && <Action title={milestone.hskLinkLabel} onPress={() => router.push(href)} />}
        </View>
      )}
    </View>
  );
}

export function CourseSyllabus({ page, track, initialUnit, onLesson }: {
  page: CoursePage; track: LessonTrack; initialUnit?: string; onLesson: PickLesson;
}) {
  // The textbook normally groups pairs of units by phase. A workbook link
  // must open the requested five lessons, not the earlier half of the phase.
  const all = page.filters[page.filters.length - 1];
  const splitPhase = page.elementary && page.filters.some(f => f.key !== 0 &&
    f.units.length > 1 && f.units.some(u => String(u.number) === initialUnit));
  const filters = splitPhase ? [...all.units.map(unit => ({
    key: unit.number, units: [unit], label: `Unit ${unit.number} · L${unit.first}–${unit.last}`,
  })), all] : page.filters;
  const { width, fontScale = 1 } = useWindowDimensions();
  const wide = width > 650 && fontScale <= 1.2;
  const [selected, setSelected] = useState(() =>
    filters.find(f => f.units.some(unit => String(unit.number) === initialUnit))?.key
      ?? (page.elementary ? filters[0].key : 0));
  const current = filters.find(f => f.key === selected) ?? filters[filters.length - 1];
  return (
    <View style={s.syllabus}>
      <View>
        <Text style={s.eyebrow}>{page.eyebrow}</Text>
        <Text style={s.heading} accessibilityRole="header">{page.heading}</Text>
        <View style={s.filters} accessibilityRole="tablist" accessibilityLabel={
          page.elementary && !splitPhase ? "Filter syllabus by phase" : "Filter syllabus by unit"
        }>
          {filters.map(f => (
            <Pressable key={f.key} accessibilityRole="tab" accessibilityState={{ selected: f === current }}
              onPress={() => setSelected(f.key)} style={[s.filter, f === current && s.chosen]}>
              <Text style={[s.filterTitle, f === current && s.chosenTitle]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {current.units.map(unit => (
        <UnitCard key={unit.number} unit={unit} track={track} onLesson={onLesson} wide={wide} />
      ))}
      <View style={s.note}>
        <Text style={s.noteTitle}>{page.note.title}</Text>
        <Text style={s.noteBody}>{page.note.body}</Text>
        {!!page.note.coverage && <Text style={s.noteBody}>{page.note.coverage}</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row" },
  fill: { flex: 1, minWidth: 0 },
  main: { gap: 6 },
  eyebrow: { fontFamily: FONTS.archivoBold, fontSize: 11, lineHeight: 16, letterSpacing: 2, color: ink },
  trail: {
    backgroundColor: cream, borderRadius: 20, borderWidth: 1, borderColor: ink, padding: 20, gap: 20,
    marginBottom: 40, boxShadow: "3px 4px 0 #28261f",
  },
  summary: { fontFamily: FONTS.archivoBold, color: ink, fontSize: 18, lineHeight: 24, marginTop: 6 },
  action: { alignSelf: "flex-start", flexShrink: 1, maxWidth: "100%", backgroundColor: ink, borderRadius: 40, paddingVertical: 14, paddingHorizontal: 20, minHeight: 44 },
  actionText: { fontFamily: FONTS.archivoBold, color: paper, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: .78 },
  cards: { gap: 16 },
  card: { gap: 8, borderWidth: 1, borderColor: "#175a6752", borderRadius: 16, backgroundColor: cream, padding: 20 },
  cardTitle: { fontFamily: "Georgia", fontSize: 22, lineHeight: 27, color: teal },
  cardText: { fontFamily: FONTS.archivo, fontSize: 13, lineHeight: 20, color: "#556468" },
  cardCta: { fontFamily: FONTS.archivoBold, color: teal, fontSize: 12, marginTop: "auto", textTransform: "uppercase", letterSpacing: .5 },
  links: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20, marginVertical: 20 },
  link: { justifyContent: "center", minHeight: 44 },
  linkText: { fontFamily: FONTS.archivoBold, color: ink, fontSize: 15, textDecorationLine: "underline" },
  syllabus: { gap: 24, marginTop: 40, marginBottom: 24 },
  heading: { fontFamily: "Georgia", color: ink, fontSize: 34, lineHeight: 40, marginVertical: 12 },
  filters: { flexWrap: "wrap", flexDirection: "row", gap: 8 },
  filter: { minHeight: 44, justifyContent: "center", borderRadius: 99, paddingHorizontal: 14, borderWidth: 1, borderColor: "#175a6773", backgroundColor: cream },
  chosen: { backgroundColor: teal, borderColor: teal },
  filterTitle: { fontFamily: FONTS.archivoBold, color: teal, fontSize: 12 },
  chosenTitle: { color: "#eae3de" },
  unit: { gap: 10, padding: 16, borderRadius: 22, borderColor: "#d5cbb9", borderWidth: 1, backgroundColor: cream },
  wideUnit: { padding: 26 },
  unitHead: { gap: 16, marginBottom: 8, alignItems: "flex-start" },
  unitTitle: { fontFamily: "Georgia", fontSize: 26, color: ink },
  unitDescription: { fontFamily: FONTS.archivo, fontSize: 14, lineHeight: 21, color: "#665e50" },
  range: { fontFamily: FONTS.archivoBold, fontSize: 12, color: ink, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 99, overflow: "hidden", backgroundColor: "#faf5e9", borderWidth: 1, borderColor: "#d5cbb9" },
  lesson: { flexDirection: "row", gap: 12, alignItems: "center", padding: 12, borderRadius: 14, borderWidth: 1, borderColor: ink, backgroundColor: paper },
  number: { minWidth: 36, minHeight: 36, paddingHorizontal: 4, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  numberText: { fontFamily: FONTS.archivoBold, fontSize: 12, color: paper },
  titles: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 10, rowGap: 4 },
  chinese: { fontFamily: FONTS.archivoBold, fontSize: 18, color: ink, maxWidth: "100%" },
  english: { fontFamily: FONTS.archivo, fontSize: 14, color: "#665e50", maxWidth: "100%" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { fontFamily: FONTS.archivo, fontSize: 11, lineHeight: 15, color: "#554e42", paddingVertical: 2, paddingHorizontal: 8, borderRadius: 99, overflow: "hidden", backgroundColor: "#eee7d6", maxWidth: "100%" },
  status: { fontFamily: FONTS.archivoBold, color: ink, fontSize: 12, marginTop: 4 },
  milestone: { marginTop: 6, padding: 18, borderRadius: 16, gap: 16, backgroundColor: "#eee7d6" },
  milestoneText: { fontFamily: FONTS.archivo, fontSize: 13, color: "#554e42", lineHeight: 21 },
  note: { padding: 20, gap: 6, borderRadius: 14, backgroundColor: "#eee7d6", marginTop: 12 },
  noteTitle: { fontFamily: FONTS.archivoBold, fontSize: 15, lineHeight: 23, color: ink },
  noteBody: { fontFamily: FONTS.archivo, fontSize: 15, lineHeight: 25, color: ink },
});
