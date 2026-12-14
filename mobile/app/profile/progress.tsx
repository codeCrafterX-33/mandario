import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileBootstrapResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type History = {
  page: number;
  pages: number;
  summary?: { completed: number; active: number; expired: number };
  readiness?: {
    level: number;
    mockCount: number;
    practice: { track: string; lessonSlug: string; readingActivity?: string; writingActivity?: string };
    skills: Array<{
      skill: "LISTENING" | "READING"; correct: number; total: number;
      history: Array<{ id: string; title: string; percent: number }>;
    }>;
    writing: { reviewed: number; pending: number; unanswered: number; nextWriting: string | null };
  };
  attempts: Array<{
    id: string;
    status: string;
    expiresAt: string;
    score: number;
    correctCount?: number;
    exam: { slug: string; title: string; hskLevel: number | null };
  }>;
};
const statuses = ["all", "completed", "active", "expired"];

function SkillReport({ report }: { report: NonNullable<History["readiness"]> }) {
  const router = useRouter();
  const { practice, level, mockCount, skills, writing } = report;
  const [expanded, setExpanded] = useState<string>();
  // Only route known result anchors from the web report, never arbitrary URLs.
  const next = /^\/results\/([A-Za-z0-9_-]+)\?question=(\d+)(?:#question-\d+)?$/.exec(writing.nextWriting ?? "");
  const rehearse = (activity?: string) => router.push({
    pathname: "/learn/[slug]", params: { slug: practice.lessonSlug, activity },
  });

  return (
    <View style={styles.report}>
      <Text accessibilityRole="header" style={styles.title}>HSK {level} readiness</Text>
      {!mockCount ? (
        <>
          <Text style={styles.body}>Complete an HSK {level} mock to see how you did in each skill.</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push({
            pathname: "/hsk-exams/[category]", params: { category: "level-" + level },
          })}><Text style={styles.link}>Browse HSK {level} mocks</Text></Pressable>
        </>
      ) : (
        <>
          <Text style={styles.body}>Your last {mockCount === 1 ? "completed mock" : mockCount + " completed mocks"}</Text>
          {skills.map(({ skill, correct, total, history }) => {
            const listening = skill === "LISTENING";
            const name = listening ? "Listening" : "Reading";
            const visible = expanded === skill;
            const percent = total ? Math.round(100 * correct / total) : null;
            return <View key={skill} style={styles.skill}>
              <View style={styles.row}>
                <Text style={styles.name}>{name}</Text>
                {percent !== null && <Text style={styles.score}>{percent}%</Text>}
              </View>
              {percent !== null && <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>}
              <Text style={styles.body}>{total ? correct + " of " + total + " correct" : "No questions in these mocks."}</Text>
              <View style={styles.row}>
                {history.length > 0 && <Pressable accessibilityRole="button"
                  accessibilityLabel={name + " accuracy by mock"} accessibilityState={{ expanded: visible }}
                  onPress={() => setExpanded(visible ? undefined : skill)}>
                  <Text style={styles.link}>{visible ? "Hide scores" : "Scores by mock"}</Text>
                </Pressable>}
                <Pressable accessibilityRole="link" onPress={() => listening
                  ? router.push({ pathname: "/learn/hsk/listening", params: { track: practice.track } })
                  : rehearse(practice.readingActivity)}>
                  <Text style={styles.link}>Practise {listening ? "listening" : "reading"}</Text>
                </Pressable>
              </View>
              {visible && history.map(point => (
                <Pressable key={point.id} accessibilityRole="link"
                  onPress={() => router.push({ pathname: "/results/[attemptId]", params: { attemptId: point.id } })}>
                  <Text style={styles.link}>{point.title} · {point.percent}%</Text>
                </Pressable>
              ))}
            </View>;
          })}
          <View style={styles.skill}>
            <Text style={styles.name}>Writing</Text>
            <Text style={styles.body}>{writing.reviewed + writing.pending + writing.unanswered
              ? writing.reviewed + " reviewed · " + writing.pending + " to review · " + writing.unanswered + " left blank"
              : "No writing responses to review."}</Text>
            <Pressable accessibilityRole="link" onPress={() => next
              ? router.push({ pathname: "/results/[attemptId]", params: { attemptId: next[1], question: next[2] } })
              : rehearse(practice.writingActivity)}>
              <Text style={styles.link}>{next ? "Review your next response" : "Practise writing"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

function ProgressScreen() {
  const { status: initialStatus, level: initialLevel, page: initialPage } = useLocalSearchParams<{ status?: string; level?: string; page?: string }>();
  const [status, setStatus] = useState(statuses.includes(initialStatus ?? "") ? initialStatus! : "all");
  const [level, setLevel] = useState(initialLevel && /^[1-6]$/.test(initialLevel) ? initialLevel : "all");
  const [page, setPage] = useState(initialPage && /^[1-9]\d*$/.test(initialPage) ? Number(initialPage) : 1);
  const { userId, getToken } = useMandarioAuth();
  const router = useRouter();
  const overview = useQuery({
    queryKey: ["mobile-bootstrap"],
    enabled: Boolean(userId),
    queryFn: async () => apiFetch<MobileBootstrapResponse>("/api/mobile/bootstrap", { token: await getToken() }),
  });
  const lessons = overview.data?.authenticated && !overview.data.previewMode
    ? overview.data.stats.completedLessons : undefined;
  const history = useQuery({
    queryKey: ["mobile-exam-history", userId, status, level, page],
    enabled: Boolean(userId),
    queryFn: async () => apiFetch<History>(
      `/api/mobile/profile/progress?status=${status}&level=${level}&page=${page}`,
      { token: await getToken() },
    ),
  });
  const data = history.data;

  return (
    <View style={styles.root}>
      <Image source={require("../../assets/learn-study-painting.webp")} accessible={false}
        contentFit="cover" contentPosition={{ left: "12%" }} style={[StyleSheet.absoluteFill, styles.painting]} />
      <StudioHeader transparent title="Learning Progress" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Text accessibilityRole="header" style={styles.title}>HSK level</Text>
          {userId && (overview.isLoading ? <ScreenSkeleton variant="line" label="Loading your course progress" />
          : overview.isError || lessons == null ? <Pressable accessibilityRole="button" onPress={() => void overview.refetch()}>
            <Text style={styles.body}>Couldn’t load course progress. Try again</Text>
          </Pressable> : <Text style={styles.body}>{lessons} {lessons === 1 ? "lesson" : "lessons"} completed</Text>)}
        </View>
        <View style={styles.levels}>
          {["all", "1", "2", "3", "4", "5", "6"].map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityLabel={value === "all" ? "All HSK" : `HSK ${value}`} accessibilityState={{ selected: value === level }} style={[styles.level, value === level && styles.selected]} onPress={() => { setPage(1); setLevel(value); }}>
              <Text style={[styles.label, value === level && styles.active]}>{value === "all" ? "All" : value}</Text>
            </Pressable>
          ))}
        </View>
        {data?.readiness && <SkillReport key={data.readiness.level} report={data.readiness} />}
        <Text accessibilityRole="header" style={styles.title}>Quiz &amp; exam history</Text>
        {data?.summary && <Text style={styles.body}>{data.summary.completed} completed · {data.summary.active} active · {data.summary.expired} expired</Text>}
        <View style={styles.filters}>
          {statuses.map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === status }} style={[styles.pill, value === status && styles.selected]} onPress={() => { setPage(1); setStatus(value); }}>
              <Text style={[styles.label, value === status && styles.active]}>{value}</Text>
            </Pressable>
          ))}
          {(status !== "all" || level !== "all") && <Pressable accessibilityRole="button"
            onPress={() => { setPage(1); setLevel("all"); setStatus("all"); }}>
            <Text style={styles.link}>Clear filters</Text>
          </Pressable>}
        </View>
        {history.isLoading && <ScreenSkeleton variant="list" label="Loading exam history" />}
        {history.isError && <Pressable accessibilityRole="button" onPress={() => void history.refetch()}><Text style={styles.body}>Couldn’t load exam history. Try again</Text></Pressable>}
        {!userId && <Text style={styles.body}>Sign in to view your exam history.</Text>}
        {data?.attempts.length === 0 && <Text style={styles.body}>No attempts match these filters.</Text>}
        {data?.attempts.map((attempt) => {
          const finished = attempt.status !== "IN_PROGRESS";
          const active = !finished && new Date(attempt.expiresAt).getTime() > Date.now();
          return (
            <Pressable key={attempt.id} style={styles.card} accessibilityRole="button" onPress={() => router.push(
              finished ? { pathname: "/results/[attemptId]", params: { attemptId: attempt.id } }
              : { pathname: "/exam/[slug]/attempt", params: { slug: attempt.exam.slug, attemptId: attempt.id } },
            )}>
              <Text style={styles.name}>{attempt.exam.title}</Text>
              <Text style={styles.body}>{finished
                ? attempt.score + "%" + (attempt.correctCount == null ? "" : " · " + attempt.correctCount + " correct")
                : active ? "Deadline: " + attempt.expiresAt.slice(0, 16).replace("T", " ") + " UTC" : "Time ended · Results pending"}</Text>
              <Text style={styles.action}>{finished ? "View results" : active ? "Resume" : "Finalize results"}</Text>
            </Pressable>
          );
        })}
        {data && data.pages > 1 && (
          <View style={styles.filters}>
            <Pressable style={styles.pill} disabled={data.page <= 1} accessibilityRole="button" onPress={() => setPage(data.page - 1)}><Text style={styles.body}>Previous</Text></Pressable>
            <Text style={styles.body}>Page {data.page} of {data.pages}</Text>
            <Pressable style={styles.pill} disabled={data.page >= data.pages} accessibilityRole="button" onPress={() => setPage(data.page + 1)}><Text style={styles.body}>Next</Text></Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
export default withLearningAccess(ProgressScreen);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  painting: { opacity: 0.28, pointerEvents: "none" },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: HEADER_TARGET, maxWidth: 640, width: "100%", alignSelf: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: SPACING.sm },
  report: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.lg, padding: SPACING.lg, paddingBottom: SPACING.xs, gap: SPACING.xs },
  skill: { borderTopWidth: 1, borderColor: PAPER_THEME.border, paddingTop: SPACING.md, marginTop: SPACING.sm, gap: SPACING.xs },
  track: { height: SPACING.sm, borderRadius: RADII.pill, backgroundColor: PAPER_THEME.border, overflow: "hidden", marginVertical: SPACING.xs },
  fill: { height: "100%", backgroundColor: PAPER_THEME.jade[600], borderRadius: RADII.pill },
  score: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, fontSize: 20, fontVariant: ["tabular-nums"] },
  levels: { flexDirection: "row", flexWrap: "wrap", backgroundColor: PAPER_THEME.card, borderRadius: RADII.md },
  level: { flexGrow: 1, minWidth: 44, minHeight: HEADER_TARGET, justifyContent: "center", alignItems: "center", borderRadius: RADII.md },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs, alignItems: "center", justifyContent: "space-between" },
  pill: { flexGrow: 1, minHeight: HEADER_TARGET, alignItems: "center", justifyContent: "center", backgroundColor: PAPER_THEME.card, borderRadius: RADII.md, paddingHorizontal: SPACING.sm },
  selected: { backgroundColor: PAPER_THEME.jade[700] },
  label: { color: PAPER_THEME.ink, fontFamily: FONTS.outfitSemiBold, fontSize: 15, textTransform: "capitalize" },
  active: { color: PAPER_THEME.cardSolid },
  card: { padding: SPACING.lg, borderRadius: RADII.md, backgroundColor: PAPER_THEME.cardSolid, gap: SPACING.sm },
  title: { fontFamily: FONTS.serif, fontSize: 30, color: PAPER_THEME.ink },
  name: { fontFamily: FONTS.outfitSemiBold, fontSize: 18, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, fontSize: 15, lineHeight: 21, color: PAPER_THEME.muted },
  link: { minHeight: HEADER_TARGET, paddingVertical: SPACING.md, color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, fontSize: 15 },
  action: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, fontSize: 15 },
});
