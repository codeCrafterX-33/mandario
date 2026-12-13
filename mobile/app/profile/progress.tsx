import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileBootstrapResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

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
      <Text accessibilityRole="header" style={styles.title}>HSK {level} readiness by skill</Text>
      {!mockCount ? (
        <>
          <Text style={styles.body}>Complete an HSK {level} mock to see how you did in each skill.</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push({
            pathname: "/hsk-exams/[category]", params: { category: "level-" + level },
          })}><Text style={styles.link}>Browse HSK {level} mocks →</Text></Pressable>
        </>
      ) : (
        <>
          <Text style={styles.body}>Based on your {mockCount} most recent completed {mockCount === 1 ? "mock" : "mocks"}.</Text>
          {skills.map(({ skill, correct, total, history }) => {
            const listening = skill === "LISTENING";
            const name = listening ? "Listening" : "Reading";
            const visible = expanded === skill;
            return <View key={skill} style={styles.card}>
              <Text style={styles.title}>{name}</Text>
              <Text style={styles.body}>{total
                ? Math.round(100 * correct / total) + "% · " + correct + " of " + total + " correct"
                : "No questions in these mocks."}</Text>
              {history.length > 0 && <Pressable accessibilityRole="button"
                accessibilityLabel={name + " accuracy by mock"} accessibilityState={{ expanded: visible }}
                onPress={() => setExpanded(visible ? undefined : skill)}>
                <Text style={styles.body}>Accuracy by mock {visible ? "−" : "+"}</Text>
              </Pressable>}
              {visible && history.map(point => (
                <Pressable key={point.id} accessibilityRole="link"
                  onPress={() => router.push({ pathname: "/results/[attemptId]", params: { attemptId: point.id } })}>
                  <Text style={styles.link}>{point.title} · {point.percent}% →</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="link" onPress={() => listening
                ? router.push({ pathname: "/learn/hsk/listening", params: { track: practice.track } })
                : rehearse(practice.readingActivity)}>
                <Text style={styles.link}>Practise {listening ? "listening" : "reading"} →</Text>
              </Pressable>
            </View>;
          })}
          <View style={styles.card}>
            <Text style={styles.title}>Writing</Text>
            <Text style={styles.body}>{writing.reviewed + writing.pending + writing.unanswered
              ? writing.reviewed + " reviewed · " + writing.pending + " to review · " + writing.unanswered + " left blank"
              : "These mocks have no writing responses to review."}</Text>
            <Pressable accessibilityRole="link" onPress={() => next
              ? router.push({ pathname: "/results/[attemptId]", params: { attemptId: next[1], question: next[2] } })
              : rehearse(practice.writingActivity)}>
              <Text style={styles.link}>{next ? "Review your next response" : "Practise writing"} →</Text>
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
      <StudioHeader eyebrow="EXAM HISTORY" title="Learning Progress" />
      <ScrollView contentContainerStyle={styles.content}>
        {userId && (overview.isLoading ? <ScreenSkeleton variant="line" label="Loading your course progress" />
          : overview.isError || lessons == null ? <Pressable accessibilityRole="button" onPress={() => void overview.refetch()}>
            <Text style={styles.body}>Couldn’t load course progress. Try again</Text>
          </Pressable> : <Text style={styles.title}>{lessons} {lessons === 1 ? "lesson" : "lessons"} completed</Text>)}
        <Text accessibilityRole="header" style={styles.title}>HSK level</Text>
        <View style={styles.filters}>
          {["all", "1", "2", "3", "4", "5", "6"].map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === level }} style={[styles.pill, value === level && styles.selected]} onPress={() => { setPage(1); setLevel(value); }}>
              <Text style={styles.label}>{value === "all" ? "All HSK" : `HSK ${value}`}</Text>
            </Pressable>
          ))}
        </View>
        {data?.readiness && <SkillReport key={data.readiness.level} report={data.readiness} />}
        <Text accessibilityRole="header" style={styles.title}>Quiz &amp; exam history</Text>
        {data?.summary && <Text style={styles.body}>{data.summary.completed} completed · {data.summary.active} active · {data.summary.expired} expired</Text>}
        <View style={styles.filters}>
          {statuses.map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === status }} style={[styles.pill, value === status && styles.selected]} onPress={() => { setPage(1); setStatus(value); }}>
              <Text style={styles.label}>{value}</Text>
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
              <Text style={styles.title}>{attempt.exam.title}</Text>
              <Text style={styles.body}>{finished
                ? attempt.score + "%" + (attempt.correctCount == null ? "" : " · " + attempt.correctCount + " correct")
                : active ? "Deadline: " + attempt.expiresAt.slice(0, 16).replace("T", " ") + " UTC" : "Time ended · Results pending"}</Text>
              <Text style={styles.link}>{finished ? "View results" : active ? "Resume" : "Finalize results"} →</Text>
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
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  report: { backgroundColor: "#f2ecde", borderRadius: RADII.lg, padding: SPACING.md, gap: SPACING.md },
  link: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, paddingVertical: SPACING.sm },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  pill: { borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 8 },
  selected: { backgroundColor: PAPER_THEME.jade[100] },
  label: { color: PAPER_THEME.ink, fontFamily: FONTS.outfit, textTransform: "capitalize" },
  card: { padding: SPACING.lg, borderWidth: 1, borderColor: PAPER_THEME.border, borderRadius: RADII.lg, backgroundColor: PAPER_THEME.cardSolid, gap: 6 },
  title: { fontFamily: FONTS.serif, fontSize: 25, color: PAPER_THEME.ink },
  body: { fontFamily: FONTS.outfit, color: PAPER_THEME.muted },
});
