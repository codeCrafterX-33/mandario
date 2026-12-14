import {deviceWeb} from "@/api/deviceWeb";
import { StudyMotion } from "@/features/hsk/StudyMotion";
import { ExamIntro } from "@/features/hsk/ExamIntro";
import { orderUnitBooklets } from "../../../lib/quiz-booklet-order";
import { warmExamLotus } from "@/features/exam/examLotus";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { usePreviousPage } from "@/components/usePreviousPage";
import { FixedStudyHeader } from "@/components/FixedStudyHeader";
import { useTabScrollInsets } from "@/components/tabClearance";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React, { useEffect, useState } from "react";
import {
  AppState,
  type AppStateStatus,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useIsFocused } from "@react-navigation/native";
import { useReducedMotion } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileExamsResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { HskDepthExplorer } from "@/features/hsk/HskDepthExplorer";
import { HEADER_TARGET, FONTS, NOVU_THEME, RADII, SPACING } from "@/theme/tokens";

export default function ExamsScreen() {
  const { width } = useWindowDimensions();
  const tabInsets = useTabScrollInsets();
  const router = useRouter();
  const { getToken, userId } = useMandarioAuth();

  const reducedMotion = useReducedMotion();
  const { category, level } = useLocalSearchParams<{
    category?: string;
    level?: string;
  }>();
  const levelRoute = /^level-([1-6])$/.exec(category ?? "")?.[1];
  const requested = levelRoute ?? level;
  const initialLevel =
    requested && /^[1-6]$/.test(requested) ? Number(requested) : null;
  const [selectedLevel, setSelectedLevel] = useState<number | null>(
    initialLevel,
  );

  const [paused, setPaused] = useState(false);
  const focused = useIsFocused();
  const previous = usePreviousPage(
    selectedLevel ? `HSK ${selectedLevel}` : "HSK Exams",
  );
  const scroll = React.useRef<ScrollView>(null);
  const levels = React.useRef(0);
  const catalog = React.useRef(0);
  const story = React.useRef(0);
  const [count, setCount] = useState(6);
  const [all, setAll] = useState(false);
  const jump = (y: number) =>
    scroll.current?.scrollTo({ y, animated: !reducedMotion });
  const scene = selectedLevel
    ? [
        "",
        "hsk-1-coffee",
        "",
        "hsk-3-library",
        "hsk-4-garden",
        "hsk-5-calligraphy",
        "",
      ][selectedLevel]
    : "mandario-hsk-orbit";
  useEffect(() => {
    setCount(6);
    setPaused(false);
    setSelectedLevel(initialLevel);
    setAll(false);
  }, [category, initialLevel]);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-exams", userId],
    queryFn: async () => {
      const token = await getToken();
      return apiFetch<MobileExamsResponse>("/api/mobile/exams", { token });
    },
  });

  const wasFocused = React.useRef(focused);
  useEffect(() => {
    if (focused && !wasFocused.current) void refetch();
    wasFocused.current = focused;
  }, [focused, refetch]);
  const exams = (data?.categories ?? [])
    .filter((c) => !category || levelRoute || c.slug === category)
    .flatMap((c) => c.exams)
    .filter((e) => !selectedLevel || e.hskLevel === selectedLevel)
    .sort((a, b) => a.price - b.price || a.title.localeCompare(b.title));
  const papers = exams.filter((e) => e.examType === "HSK_MOCK");
  const quizzes = orderUnitBooklets(exams.filter((e) => e.examType !== "HSK_MOCK"));
  const archive =
    papers.length > 0 && papers.every((e) => e.paper?.edition === "HSK 2.0");
  const readingOnly =
    selectedLevel &&
    selectedLevel >= 3 &&
    papers.length > 0 &&
    papers.every(
      (e) =>
        e.subjects.length === 2 &&
        e.subjects.includes("Listening") &&
        e.subjects.includes("Reading"),
    );
  const directory = !!(selectedLevel || category || all);
  useEffect(() => {
    if (directory) void warmExamLotus();
  }, [directory]);
  const link = (label: string, action: () => void) => (
    <Pressable
      accessibilityRole="button"
      key={label}
      onPress={action}
      style={{ minHeight: 44, justifyContent: "center" }}
    >
      <Text style={styles.examTitle}>{label}</Text>
    </Pressable>
  );
  function card(exam: (typeof exams)[number]) {
    const active = data?.activeAttemptsByExamId?.[exam.id];
    const progress =
      data?.progressByExamId?.[exam.id] ??
      (active
        ? { status: "active" as const, attemptId: active.attemptId }
        : undefined);
    const scope = exam.paper
      ? [exam.paper.edition, exam.paper.scope].filter(Boolean).join(" · ")
      : exam.subjects.join(" · ");
    const completed = progress?.status === "completed";
    const cue = completed
      ? "Review results"
      : progress?.status === "active"
        ? "Resume exam"
        : exam.examType === "HSK_MOCK"
          ? "Open exam"
          : "Open quiz";
    return (
      <Pressable
        key={exam.id}
        accessibilityRole="button"
        style={styles.examCard}
        onPress={() => {
          if (completed)
            router.push({
              pathname: "/results/[attemptId]",
              params: { attemptId: progress.attemptId },
            });
          else if (progress)
            router.push({
              pathname: "/exam/[slug]/attempt",
              params: { slug: exam.slug, attemptId: progress.attemptId },
            });
          else
            router.push({
              pathname: "/exam/[slug]",
              params: { slug: exam.slug },
            });
        }}
      >
        <View pointerEvents="none" style={styles.frame} />
        <View pointerEvents="none" style={styles.binding}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={{ height: 3, width: 8, backgroundColor: "#8c8069" }}
            />
          ))}
        </View>
        <Text style={styles.seal}>汉</Text>
        <View style={styles.row}>
          <Text style={styles.examLevel}>
            HSK {exam.hskLevel ?? "General"} · {exam.subjects[0]}
          </Text>
          <Text
            style={[
              styles.examLevel,
              exam.price === 0 && {
                color: "#375439",
                backgroundColor: "#e7ead8",
                borderColor: "#687d61",
              },
            ]}
          >
            {exam.price === 0 ? "Free" : "Included"}
          </Text>
        </View>
        <Text style={styles.paperTitle}>{exam.title}</Text>
        <Text style={[styles.examMeta, { marginRight: 36 }]}>{scope}</Text>
        {progress && (
          <Text style={styles.examLevel}>
            {completed
              ? `Completed · ${progress.score}%`
              : progress.status === "active"
                ? "In progress"
                : "Time ended"}
          </Text>
        )}
        <View
          style={[
            styles.row,
            {
              borderTopWidth: 1,
              borderColor: "#bbaa8c",
              paddingTop: 10,
              marginTop: "auto",
            },
          ]}
        >
          <Text style={styles.examMeta}>
            {exam.duration} MIN · {exam.questionCount} QUESTIONS
          </Text>
          <Text
            style={{
              fontFamily: FONTS.archivoBold,
              fontSize: 13,
              color: "#ab3526",
            }}
          >
            {cue} →
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FixedStudyHeader topPadding={SPACING.lg} painting="novu">
        {selectedLevel || category ? (
          <Pressable accessibilityRole="button" style={styles.headerBack}
            onPress={category ? previous.goBack : () => router.replace("/(tabs)/exams")}>
            <Text style={styles.examTitle}><Text style={styles.backArrow}>←</Text> {category ? previous.label : "All HSK levels"}</Text>
          </Pressable>
        ) : (
            <Pressable accessibilityRole="link" accessibilityLabel="Mandario home"
              style={styles.brand} onPress={() => router.push("/(tabs)")}>
              <Text style={styles.wordmark} numberOfLines={1} adjustsFontSizeToFit>MANDARI</Text>
              <View style={styles.wordmarkDot} />
            </Pressable>
          )}
      </FixedStudyHeader>
      <ScrollView
        {...tabInsets}
        ref={scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {selectedLevel ? (
          <View>
            <>
              <Text style={styles.eyebrow}>
                MANDARIO / {archive ? "HSK 2.0" : "EXAM STUDIO"} /{" "}
                {selectedLevel}
              </Text>
              <Text style={styles.levelTitle}>HSK {selectedLevel}</Text>
              <Text style={styles.tier}>
                {
                  [
                    "",
                    "Foundation",
                    "Elementary",
                    "Intermediate",
                    "Upper intermediate",
                    "Advanced",
                    "Mastery",
                  ][selectedLevel]
                }
              </Text>
              <Text style={styles.description}>
                {selectedLevel === 6
                  ? "Choose your next exam. Practice with a timer, save your progress, and review your results."
                  : "A little practice. A little progress.\nFind your next Mandarin challenge below."}
              </Text>
            </>
          </View>
        ) : null}
        <View
          style={
            selectedLevel
              ? selectedLevel === 6
                ? { height: 0 }
                : {
                    marginHorizontal: -SPACING.xl,
                    width,
                    height:
                      width *
                      (selectedLevel === 2
                        ? 2 / 3
                        : selectedLevel === 1 || selectedLevel === 3
                          ? 0.63
                          : 9 / 16),
                    marginTop: 62,
                    overflow: "hidden",
                  }
              : styles.heroBox
          }
        >
          {selectedLevel !== 6 && (
            <Image
              style={styles.heroVideo}
              source={{
                uri: assetUrl(
                  "/images/mandario/" +
                    (!selectedLevel
                      ? "hsk-hero.png"
                      : selectedLevel === 2
                        ? "hsk-2-study-scene.webp"
                        : scene + "-poster.webp"),
                ),
              }}
              contentFit="cover"
            />
          )}
          {!!scene && !reducedMotion && (
            <HeaderVideo
              key={scene}
              paused={paused}
              uri={assetUrl(
                selectedLevel
                  ? "/videos/" + scene + "-loop.mp4"
                  : deviceWeb?.video || process.env.EXPO_PUBLIC_MANDARIO_HSK_VIDEO_URL ||
                      "/videos/mandario-hsk-orbit.mp4?v=3",
              )}
            />
          )}

          {selectedLevel && selectedLevel !== 6 && !reducedMotion && (
            <>
              <StudyMotion level={selectedLevel} playing={focused && !paused} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  paused
                    ? "Play background animation"
                    : "Pause background animation"
                }
                style={{
                  position: "absolute",
                  right: 20,
                  bottom: 6,
                  padding: 12,
                  backgroundColor: "#faf7f2eb",
                  borderRadius: 24,
                }}
                onPress={() => setPaused(!paused)}
              >
                <Text style={{ fontFamily: FONTS.mono, fontSize: 10 }}>
                  {paused ? "▷ Play motion" : "Ⅱ Pause motion"}
                </Text>
              </Pressable>
            </>
          )}
          {!selectedLevel && (
            <View style={styles.heroScrim}>
              {!category && <Text style={styles.kicker}>HSK 2.0 ⟶</Text>}
              <ExamIntro choose={() => jump(levels.current)} />
            </View>
          )}
        </View>
        {!selectedLevel && (
          <>
            <Pressable
              accessibilityRole="button"
              style={{
                alignSelf: "center",
                padding: 14,
                backgroundColor: "#101010",
                borderRadius: 6,
              }}
              onPress={() => jump(story.current)}
            >
              <Text style={styles.kicker}>SWITCH VIEW</Text>
            </Pressable>
            <View
              onLayout={(e) => (story.current = e.nativeEvent.layout.y)}
              style={{ gap: 16 }}
            >
              <Image
                source={{ uri: assetUrl("/images/mandario/hsk-story.png") }}
                style={{ height: 310, marginHorizontal: -SPACING.xl }}
                contentFit="cover"
              />
              <Text style={styles.examMeta}>1 /</Text>
              <Text style={styles.heading}>
                TIMED MOCKS, BUT{"\n"}BUILT FOR{"\n"}FLUENCY
              </Text>
              <Text style={styles.body}>
                The <Text style={styles.red}>HSK 2.0</Text> archive includes
                full papers for levels 1 and 2. Levels 3–6 cover listening and
                reading only, without writing.
              </Text>
              <Text style={styles.number}>2 /</Text>
              <Text style={styles.heading}>REVIEW YOUR{"\n"}ANSWERS</Text>
              <Text style={styles.body}>
                Check your <Text style={styles.red}>practice score</Text> for
                each section and revisit the questions you missed.
              </Text>
            </View>
            <View
              onLayout={(e) => (levels.current = e.nativeEvent.layout.y)}
              style={{ gap: 22, marginHorizontal: -SPACING.xl }}
            >
              <View style={{ paddingHorizontal: 16, gap: 12 }}>
                <Text style={styles.number}>3 /</Text>
                <Text style={styles.heading}>HSK{"\n"}LEVELS</Text>
              </View>
              <HskDepthExplorer
                initialLevel={1}
                onOpen={(n) =>
                  router.push({
                    pathname: "/hsk-exams/[category]",
                    params: { category: "level-" + n },
                  })
                }
              />
            </View>
          </>
        )}
        {directory && (
          <View
            style={styles.categoryList}
            onLayout={(e) => (catalog.current = e.nativeEvent.layout.y)}
          >
            {!!selectedLevel && (
              <Image
                source={{
                  uri: assetUrl(
                    "/images/mandario/" +
                      (selectedLevel === 2
                        ? "exam-intro"
                        : "hsk-" + selectedLevel + "-catalog") +
                      "-landscape.webp",
                  ),
                }}
                style={{ ...StyleSheet.absoluteFillObject, opacity: 0.22 }}
                contentFit="cover"
              />
            )}
            {isError ? (
              link(
                "The exam catalog couldn’t load. Try again",
                () => void refetch(),
              )
            ) : isLoading ? (
              <ScreenSkeleton variant="cards" label="Loading exam catalog" />
            ) : (
              <>
                <Text style={styles.categoryTitle}>
                  {readingOnly
                    ? "Listening and reading practice"
                    : "HSK practice papers"}{" "}
                  ({papers.length})
                </Text>
                {papers.slice(0, count).map(card)}
                {!papers.length ? (
                  <LaoshiMessage message="There are no practice papers available yet. Try a paper from another level." />
                ) : (
                  <Text style={[styles.examMeta, { textAlign: "center" }]}>
                    Showing {Math.min(count, papers.length)} of {papers.length}{" "}
                    exams
                  </Text>
                )}
                {count < papers.length &&
                  link("Show more exams ↓", () => setCount(count + 6))}
                {count > 6 &&
                  link("Show fewer exams ↑", () => {
                    setCount(6);
                    jump(catalog.current);
                  })}
                <Text style={styles.categoryTitle}>
                  Skill quizzes ({quizzes.length})
                </Text>
                {quizzes.map(card)}
                {!quizzes.length && (
                  <LaoshiMessage message="There are no skill quizzes yet. Try the flashcards below to practise vocabulary for this level." />
                )}
                {!!selectedLevel && (
                  <>
                    <Text style={styles.categoryTitle}>Flashcards</Text>
                    <Pressable
                      style={styles.examCard}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/(tabs)/vocabulary",
                          params: { level: String(selectedLevel) },
                        })
                      }
                    >
                      <Text style={styles.examLevel}>
                        HSK {selectedLevel} / VOCABULARY
                      </Text>
                      <Text style={styles.categoryTitle}>
                        Build your word memory.
                      </Text>
                      <Text style={styles.body}>
                        Hanzi, pinyin, pronunciation and recall practice for
                        this level.
                      </Text>
                      <Text style={styles.examTitle}>Study flashcards →</Text>
                    </Pressable>
                  </>
                )}
              </>
            )}
          </View>
        )}
        {selectedLevel ? (
          <View style={styles.row}>
            {link("Show all exams", () => {
              setAll(true);
              setSelectedLevel(null);
              jump(0);
            })}
            {link("All HSK levels", () => router.replace("/(tabs)/exams"))}
            {link("Your exam progress ↗︎", () => router.push("/(tabs)/profile"))}
          </View>
        ) : (
          <View style={{ gap: 4, paddingVertical: 28 }}>
            <Text style={styles.categoryTitle}>
              WE LISTEN, WE READ,{"\n"}WE PRACTICE. WE PASS.
            </Text>
            <Text style={styles.examMeta}>Mandario HSK Exam Studio</Text>
            <Text style={styles.heading}>
              STUDY{"\n"}WITH{"\n"}US
            </Text>
            {link("All HSK Exams ↗︎", () =>
              category ? router.replace("/(tabs)/exams") : jump(0),
            )}
            {link("Free HSK 1 Mock ↗︎", () =>
              router.push("/exam/free-hsk-1-mock"),
            )}
            {link("Skill Quizzes ↗︎", () => router.push("/quizzes"))}
            {link("Vocabulary Studio ↗︎", () =>
              router.push("/(tabs)/vocabulary"),
            )}
            {link("Learner Profile ↗︎", () => router.push("/(tabs)/profile"))}
            {link("Mandario Home ↗︎", () => router.push("/(tabs)"))}
            <Text style={styles.examMeta}>
              © 2026 • MANDARIO LABS CRAFTED FOR HSK 1–6 LEARNERS
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { alignSelf: "flex-start", maxWidth: "100%", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 2 },
  wordmark: { color: NOVU_THEME.ink, fontFamily: FONTS.archivoBlack, fontSize: 18, letterSpacing: 2, flexShrink: 1 },
  wordmarkDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: NOVU_THEME.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 4,
  },
  heading: {
    fontFamily: FONTS.archivoBlack,
    fontSize: 33,
    lineHeight: 32,
    letterSpacing: -1,
    color: "#101010",
  },
  number: { fontFamily: FONTS.mono, fontSize: 12, marginTop: 44 },
  body: {
    fontFamily: FONTS.archivo,
    fontSize: 15,
    lineHeight: 20,
    color: "#514e49",
  },
  red: { fontFamily: FONTS.archivoBold, color: "#e44747" },
  root: {
    flex: 1,
    backgroundColor: NOVU_THEME.bg,
  },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.xl,
  },
  heroBox: {
    minHeight: 210,
    borderRadius: RADII.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: NOVU_THEME.line,
    backgroundColor: "#141210",
  },
  heroVideo: {
    ...StyleSheet.absoluteFillObject,
  },
  heroScrim: {
    flex: 1,
    justifyContent: "flex-end",
    padding: SPACING.xl,
    backgroundColor: "rgba(11, 11, 11, 0.38)",
    gap: 4,
  },
  kicker: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 1.8,
    color: "#e9e6e1",
  },
  eyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1.4,
    color: "#726f69",
    marginTop: 62,
  },
  levelTitle: {
    fontFamily: FONTS.archivoBold,
    fontSize: 80,
    letterSpacing: -5,
    color: "#101010",
    marginVertical: 10,
  },
  tier: { fontFamily: FONTS.archivo, fontSize: 20, color: "#101010" },
  description: {
    fontFamily: FONTS.archivo,
    fontSize: 15,
    lineHeight: 25,
    color: "#716d67",
    marginTop: 16,
  },
  categoryList: {
    gap: 26,
    paddingVertical: 50,
    marginHorizontal: -SPACING.xl,
    paddingHorizontal: 20,
    backgroundColor: "#f4eddd",
  },
  frame: {
    position: "absolute",
    left: 28,
    right: 10,
    top: 10,
    bottom: 10,
    borderWidth: 1,
    borderColor: "#c4b59c",
    borderRadius: 5,
  },
  binding: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 19,
    borderRightWidth: 1,
    borderColor: "#bbaa8c",
    backgroundColor: "#e1d5be",
    justifyContent: "space-around",
    alignItems: "center",
  },
  seal: {
    position: "absolute",
    right: 19,
    top: 78,
    fontSize: 23,
    color: "#c83e2b",
    borderWidth: 1.5,
    borderColor: "#c83e2b",
    padding: 3,
    transform: [{ rotate: "-7deg" }],
  },
  paperTitle: {
    fontFamily: FONTS.archivoBold,
    fontSize: 18,
    marginTop: 10,
    marginRight: 36,
  },
  categoryTitle: {
    fontFamily: FONTS.archivo,
    fontSize: 26,
    letterSpacing: -1,
    color: "#101010",
  },
  examCard: {
    gap: 10,
    minHeight: 190,
    backgroundColor: "#f5ebd9",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#bbaa8c",
    paddingTop: 20,
    paddingLeft: 37,
    paddingRight: 20,
    paddingBottom: 18,
    shadowColor: "#806842",
    shadowOffset: { width: 3, height: 5 },
    shadowOpacity: 0.34,
    shadowRadius: 1,
  },
  examLevel: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    color: "#584b38",
    padding: 5,
    borderWidth: 1,
    borderColor: "#bbaa8c",
  },
  headerBack: { minHeight: HEADER_TARGET, minWidth: HEADER_TARGET, justifyContent: "center" },
  backArrow: { fontSize: 22 },
  examTitle: {
    fontFamily: FONTS.archivoSemiBold,
    fontSize: 15,
    color: NOVU_THEME.ink,
  },
  examMeta: {
    fontFamily: FONTS.outfit,
    fontSize: 12,
    color: NOVU_THEME.mute,
  },
});

function HeaderVideo({ uri, paused }: { uri: string; paused: boolean }) {
  const focused = useIsFocused();
  const [ready, setReady] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
  });
  useEffect(() => {
    if (!focused || paused) {
      player.pause();
      return;
    }
    // iOS pauses the player in the background without changing tab focus.
    const syncPlayback = (state: AppStateStatus | null) => {
      if (state == null || state === "active") player.play();
      else player.pause();
    };
    const subscription = AppState.addEventListener("change", syncPlayback);
    syncPlayback(AppState.currentState);
    return () => subscription.remove();
  }, [focused, paused, player]);
  return (
    <VideoView
      player={player}
      onFirstFrameRender={() => setReady(true)}
      style={[styles.heroVideo, { opacity: ready ? 1 : 0 }]}
      contentFit="cover"
      nativeControls={false}
    />
  );
}
