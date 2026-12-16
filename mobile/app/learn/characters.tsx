import AsyncStorage from "@react-native-async-storage/async-storage";
import { StudyMenu } from "@/components/StudyMenu";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { usePreviousPage } from "@/components/usePreviousPage";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Share,
  useWindowDimensions,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ArrowRight, BookOpen, Check, ChevronDown, Download, Printer, Square, Volume2 } from "lucide-react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileCharactersResponse, MobileLessonResponse } from "@/api/types";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { drillHref, drillWorksheetHref, parseDrill, resolveDrill, type CharacterDrill } from "../../../lib/character-drill";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StrokeCanvas, type StrokeData } from "@/features/characters/StrokeCanvas";
import { CharacterScriptComparison } from "@/features/characters/CharacterScriptComparison";
import { SyllableBreakdown, useCharacterPinyin } from "@/features/characters/SyllableBreakdown";
import { practiceRecording, verifiedRadical, type PracticeRecording } from "../../../lib/character-board-info";
import { characterRecording } from "../../../lib/character-audio";
import { searchCharacterLab } from "../../../lib/character-lab-search";
import { CHARACTER_LAB_GUIDE_PATH, CHARACTER_LAB_GUIDE_TITLE } from "../../../lib/character-lab-guide";
import { strokeGifHref, worksheetHref, worksheetLocalDay } from "../../../lib/worksheet-input";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { recordPractice } from "@/features/home/practice";
import { HEADER_TARGET, FONTS, PAPER_THEME } from "@/theme/tokens";

type Entry = MobileCharactersResponse["catalogue"][number];
type Progress = Record<string, { nextReviewAt: number }>;
type Outcome = "unaided" | "assisted" | "missed" | "ungraded";
type Attempt = {
  operationId: string;
  characterId: string;
  outcome: Exclude<Outcome, "ungraded">;
  practisedAt: number;
};
const labels = {
  unaided: "Written unaided",
  assisted: "Written with help",
  missed: "Review later",
  ungraded: "Not scored",
};
const modes = { watch: "Watch", trace: "Trace", write: "From memory" };
type Mode = keyof typeof modes;
const instructions = {
  watch: "Watch where each stroke starts, which way it moves, and what comes next.",
  trace: "Follow the guide with your finger or stylus. Take your time with each stroke.",
  write: "Use the meaning and pinyin to recall the character. The outline is hidden.",
};
const endpoint = "/api/learn/characters/progress";

function Button({ label, press, disabled = false }: { label: string; press: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={[s.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={s.white}>{label}</Text>
    </Pressable>
  );
}

function Select({
  label,
  options,
  value,
  choose,
}: {
  label: string;
  options: [string, string][];
  value: string;
  choose: (id: string) => void;
}) {
  const trigger = useRef<View>(null);
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number }>();
  const close = () => setAnchor(undefined);
  useEffect(close, [width, height]);
  const below = height - (anchor?.y ?? 0) - (anchor?.h ?? 0) - insets.bottom - 14;
  const above = (anchor?.y ?? 0) - insets.top - 14;
  const upward = below < Math.min(options.length * 44 + 14, 260) && above > below;
  const selected = options.find(([id]) => id === value)?.[1];
  return (
    <View style={s.stack}>
      <Text style={s.bold}>{label}</Text>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={label + ", " + selected}
        accessibilityState={{ expanded: !!anchor }}
        style={[s.trigger, s.row, anchor && { borderColor: "#9e392b" }]}
        onPress={() => trigger.current?.measureInWindow((x, y, w, h) => setAnchor({ x, y, w, h }))}
      >
        {anchor && <View pointerEvents="none" style={s.focusRing} />}
        <Text style={{ color: "#29271f", fontFamily: FONTS.outfitMedium, fontSize: 13, flex: 1 }}>{selected}</Text>
        <ChevronDown color="#9e392b" size={15} style={{ transform: [{ rotate: anchor ? "180deg" : "0deg" }] }} />
      </Pressable>
      {anchor && (
        <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <View
            accessibilityViewIsModal
            style={[
              s.menu,
              { left: anchor.x, width: anchor.w, maxHeight: Math.min(260, upward ? above : below) },
              upward ? { bottom: height - anchor.y + 8 } : { top: anchor.y + anchor.h + 8 },
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 6 }}
              contentOffset={{ x: 0, y: Math.max(0, options.findIndex(([id]) => id === value) - 4) * 44 }}
            >
              {options.map(([id, title]) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={title}
                  accessibilityState={{ selected: id === value }}
                  style={({ pressed }) => [
                    s.row,
                    {
                      minHeight: 44,
                      borderRadius: 4,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      backgroundColor: pressed || id === value ? "#f4e8d8" : "#fffcf5",
                    },
                  ]}
                  onPress={() => {
                    choose(id);
                    close();
                  }}
                >
                  <Text
                    style={{
                      color: id === value ? "#9e392b" : "#514a3f",
                      fontSize: 13,
                      fontFamily: id === value ? FONTS.outfitSemiBold : FONTS.outfit,
                      flex: 1,
                    }}
                  >
                    {title}
                  </Text>
                  {id === value && <Check size={14} strokeWidth={1.75} color="#9e392b" />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Modal>
      )}
    </View>
  );
}

export default withLearningAccess(CharacterLabScreen);

function CharacterLabScreen() {
  const { userId, getToken } = useMandarioAuth();
  const params = useLocalSearchParams<{ level?: string; lesson?: string; drill?: string }>();
  const requested = parseDrill(params);
  const source = useQuery({
    queryKey: ["mobile-lesson", userId, requested?.lesson],
    enabled: !!requested,
    queryFn: async () => apiFetch<MobileLessonResponse>("/api/mobile/courses/" + encodeURIComponent(requested!.lesson), {
      token: await getToken(),
    }),
    retry: false,
  });
  const catalogue = useQuery({
    queryKey: ["mobile-characters"],
    queryFn: () => apiFetch<MobileCharactersResponse>("/api/mobile/characters"),
  });
  const resolved = resolveDrill(params, source.data?.lesson, source.data?.characterDrills);
  const drill = resolved?.prompts.every(p => catalogue.data?.catalogue.some(c => c.id === p.id)) ? resolved : null;
  const missingLesson = !!source.error && "status" in source.error && source.error.status === 404;
  const waitingForLesson = !!requested && !source.data && !missingLesson;
  const waiting = catalogue.isPending || (waitingForLesson && source.isPending);
  const previous = usePreviousPage("Character Lab");
  const router = useRouter();
  const backLabel = drill ? "Back to lesson" : previous.label;
  const leave = !drill ? previous.goBack : () => {
    if (previous.routeName === "learn/[slug]" && previous.routeSlug === drill.params.lesson) previous.goBack();
    else router.replace({
      pathname: "/learn/[slug]",
      params: {slug: drill.params.lesson, activity: drill.activity, ...(drill.word ? {word: drill.word} : {})},
    });
  };
  return (
    <View style={{ flex: 1, backgroundColor: "#faf7f0" }}>
      <StatusBar style="light" />
      <Image
        source={{ uri: assetUrl("/character-lab/quiet-strokes.webp") }}
        contentPosition={{ left: "84%", top: "60%" }}
        contentFit="cover"
        style={[StyleSheet.absoluteFill, { opacity: 0.4 }]}
      />
      {catalogue.data && !waitingForLesson ? (
        <Lab key={JSON.stringify([userId, params.level, params.lesson, drill?.params.drill])} data={catalogue.data}
          backLabel={backLabel} leave={leave} level={params.level} lesson={params.lesson} drill={drill} invalid={params.drill !== undefined && !drill} />
      ) : (
        <>
          <LabHeader label={backLabel} back={leave} />
          <ScrollView contentContainerStyle={s.content}>
            <Text style={s.kicker}>━━ MANDARIO · WRITING PRACTICE</Text>
            <Text accessibilityRole="header" style={[s.title, { fontSize: 42 }]}>Character Lab</Text>
            {!requested && <>
              <LabGuideLink />
              <WorksheetTool href={worksheetHref()} label="Make a handwriting worksheet" />
            </>}
            {waiting ? requested ? (
              <ScreenSkeleton label="Preparing your writing drill" variant="grid" />
            ) : (
              <>
                <Text style={s.body}>Watch the stroke order, trace the shape, then write it without looking.</Text>
                <ScreenSkeleton label="Loading characters" variant="characters" />
              </>
            ) : (
              <View style={s.panel}>
                <Text accessibilityRole="alert" style={s.text}>Couldn’t load Character Lab.</Text>
                <Button label="Try again" press={() => {
                  if (!catalogue.data) void catalogue.refetch();
                  if (waitingForLesson) void source.refetch();
                }} />
              </View>
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}

function LabGuideLink() {
  const router = useRouter();
  return <Pressable accessibilityRole="link" style={({ pressed }) => [s.guideLink, pressed && { opacity: .7 }]}
    onPress={() => router.push(CHARACTER_LAB_GUIDE_PATH)}>
    <BookOpen aria-hidden size={16} color={green} />
    <Text style={[s.back, { flexShrink: 1 }]}>{CHARACTER_LAB_GUIDE_TITLE}</Text>
  </Pressable>;
}

function GifTool({ characters }: { characters: string }) {
  const href = Platform.OS === "ios" ? strokeGifHref(characters) : worksheetHref({ characters }) + "#stroke-gif";
  return <WorksheetTool href={href} label="Download animated GIF" gif />;
}

function WorksheetTool({ href, label, gif = false }: { href: string; label: string; gif?: boolean }) {
  const router = useRouter();
  const browser = Platform.OS !== "ios";
  const [error, setError] = useState("");
  async function open() {
    setError("");
    try {
      if (!browser) {
        router.push(href as Href);
        return;
      }
      const page = new URL(assetUrl(href));
      if (!gif) page.searchParams.set("day",worksheetLocalDay());
      await Linking.openURL(page.toString());
    } catch {
      setError(gif ? "Couldn’t open the GIF tool. Try again." : "Couldn’t open the worksheet. Try again.");
    }
  }
  return <View style={{ flexShrink: 1, alignItems: "flex-start" }}>
    <Pressable accessibilityRole="link" accessibilityLabel={label} accessibilityHint={browser ? "Opens in a browser" : undefined}
      onPress={() => void open()} style={({ pressed }) => [s.worksheetLink, pressed && { opacity: .82 }]}>
      {gif ? <>
        <Download aria-hidden size={17} color={green} />
        <View style={{ flexShrink: 1 }}>
          <Text style={s.link}>{label}</Text>
          {browser && <Text style={s.small}>Opens in browser</Text>}
        </View>
      </> : <>
        <Printer aria-hidden size={17} color={green} />
        <Text style={[s.link, { flexShrink: 1 }]}>{label}</Text>
      </>}
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={s.body}>{error}</Text> : null}
  </View>;
}

function DrillTools({ drill, mode }: { drill: CharacterDrill; mode: Mode }) {
  const [error, setError] = useState("");
  const start = mode === "write" ? "memory" : "trace";
  async function share() {
    setError("");
    try {
      await Share.share({message: assetUrl(drillHref(drill.params, start))});
    } catch {
      setError("Couldn’t share the drill. Try again.");
    }
  }
  return <View style={[s.row, { flexWrap: "wrap", marginRight: "auto" }]}>
    <WorksheetTool href={drillWorksheetHref(drill.params, start)} label="Print handwriting worksheet" />
    {mode === "watch" && <GifTool characters={drill.prompts.map(prompt=>prompt.id).join("")} />}
    <Pressable accessibilityRole="button" style={s.toolLink} onPress={() => void share()}>
      <Text style={s.back}>Share drill</Text>
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={s.body}>{error}</Text> : null}
  </View>;
}

function LabHeader({ back, locked, label }: { back?: () => void; locked?: boolean; label?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        s.row,
        {
          backgroundColor: "#0e0b07",
          paddingHorizontal: 18,
          paddingBottom: 2,
          paddingTop: insets.top,
          justifyContent: "space-between",
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        disabled={locked}
        style={{ flexShrink: 1, minWidth: HEADER_TARGET, minHeight: HEADER_TARGET, justifyContent: "center" }}
        onPress={back}
      >
        <Text style={s.white}><Text style={{ fontSize: 22 }}>←</Text> {label}</Text>
      </Pressable>
      <StudyMenu color="#fff5e7" />
    </View>
  );
}

function Lab({
  data,
  level: initial,
  lesson,
  drill,
  invalid,
  leave,
  backLabel,
}: {
  data: MobileCharactersResponse;
  drill: CharacterDrill | null;
  invalid: boolean;
  leave: () => void;
  backLabel: string;
  level?: string;
  lesson?: string;
}) {
  const { getToken, userId } = useMandarioAuth();
  const client = useQueryClient();
  const router = useRouter();
  const browseOffset = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const linked = data.catalogue.flatMap((c) => c.lessons).find((l) => l.slug === lesson);
  const levelOrder = data.syllabusOrder ?? data.levelOrder;
  const availableLevels = Object.keys(levelOrder).map(Number);
  const [level, setLevel] = useState(linked?.level ?? (availableLevels.includes(Number(initial)) ? Number(initial) : 1));
  const [scope, setScope] = useState(linked?.slug ?? "");
  const [search, setSearch] = useState("");
  const [strokeFilter, setStrokeFilter] = useState("");
  const [radicalFilter, setRadicalFilter] = useState("");
  const [sort, setSort] = useState("");
  const [audioError, setAudioError] = useState(false);
  const pronunciation = useMandarioAudio();
  const { width, fontScale } = useWindowDimensions();
  const [cardLimit, setCardLimit] = useState(48);
  const byId = useMemo(() => new Map(data.catalogue.map(c => [c.id, c])), [data.catalogue]);
  const [session, setSession] = useState<Entry[]>(() =>
    drill?.prompts.map(prompt => ({...byId.get(prompt.id)!, ...prompt})) ?? []);
  const startingMode = drill?.mode === "memory" ? "write" : drill?.mode;
  const [results, setResults] = useState<Outcome[]>([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>(startingMode ?? "watch");
  const [drawing, setDrawing] = useState(false);
  const [paper, setPaper] = useState(false);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const key = ["character-progress", userId];
  const progress = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async () =>
      (
        await apiFetch<{ progress: Progress }>(endpoint + "?accountId=" + encodeURIComponent(userId!), {
          token: await getToken(),
        })
      ).progress,
  });
  const saved = progress.data ?? {};
  const entries = useMemo(() => (levelOrder[level] ?? []).flatMap(id => {
    const entry = byId.get(id);
    return entry ? [entry] : [];
  }), [byId, levelOrder, level]);
  const lessons = useMemo(() => [...new Map(
    data.catalogue.flatMap(c => c.lessons.filter(l => l.level === level).map(l => [l.slug, l] as const)),
  ).values()].sort((a, b) => a.number - b.number), [data.catalogue, level]);
  const scoped = useMemo(() => scope ? data.catalogue.flatMap(c => {
    if (!c.lessons.some(l => l.slug === scope && l.level === level)) return [];
    return [{ ...c, ...c.lessonSenses?.[scope] }];
  }) : entries, [data.catalogue, entries, level, scope]);
  const strokeCounts = [...new Set(scoped.map(c => c.strokeCount))].sort((a, b) => a - b);
  const radicals = [...new Set(scoped.flatMap(c => c.radical ? [c.radical] : []))].sort();
  const visible = searchCharacterLab(scoped, search, strokeFilter, radicalFilter, sort === "strokes");
  const displayedCount = Math.min(visible.length, cardLimit);
  const fresh = scoped.filter((c) => !saved[c.id]);
  const practised = scoped
    .filter((c) => saved[c.id])
    .sort((a, b) => saved[a.id].nextReviewAt - saved[b.id].nextReviewAt);
  const due = practised.filter((c) => saved[c.id].nextReviewAt <= now);
  const plan = [...due.slice(0, fresh.length ? 4 : 5), ...fresh, ...practised.slice(due.length)].slice(0, 5);
  const current = session[index];
  const boardAudio = mode !== "write" && current ? practiceRecording(current, drill) : undefined;
  const boardRadical = mode !== "write" ? verifiedRadical(current?.radical) : undefined;
  const radicalCaption = boardRadical ? <Text style={s.boardRadical}>Radical <Text style={s.boardGlyph}>{boardRadical}</Text></Text> : null;
  const result = results[index];
  const retries = session.filter((_, i) => results[i] === "missed" || results[i] === "assisted");
  const guide = useQuery({
    queryKey: ["character-strokes", current?.strokeDataUrl],
    enabled: !!current,
    queryFn: async () => {
      const strokes = await apiFetch<StrokeData>(current.strokeDataUrl);
      if (
        !strokes?.strokes?.length ||
        strokes.medians?.length !== strokes.strokes.length ||
        strokes.strokes.some((d) => typeof d !== "string" || !d.trim()) ||
        strokes.medians.some(
          (m) =>
            !Array.isArray(m) ||
            m.length < 2 ||
            m.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)),
        )
      )
        throw Error("Incomplete stroke guide.");
      return strokes;
    },
  });
  // One key per immutable attempt. Save only the grade, never handwriting.
  const prefix = userId ? "mandario:writing:v1:" + encodeURIComponent(userId) + ":" : "";
  const completed = useRef(false);
  const [durable, setDurable] = useState(false);
  const [recovering, setRecovering] = useState(!!userId);
  const [readFailed, setReadFailed] = useState(false);
  const [recheck, setRecheck] = useState(0);
  const save = useMutation({
    mutationFn: async (attempt: Attempt) => {
      if (!userId) throw Error("Sign in again to save your practice.");
      const storageKey = prefix + attempt.operationId;
      const body = { accountId: userId, attempts: [attempt] };
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(body));
        setDurable(true);
      } catch {
        // A successful network receipt still counts when local storage is full.
        setDurable(false);
      }
      const token = await getToken();
      if (!token) throw Error("Sign in again to save your practice.");
      const receipt = await apiFetch<{ acceptedOperationIds: string[]; progress: Progress }>(endpoint, {
        method: "POST",
        token,
        body,
      });
      if (!Array.isArray(receipt?.acceptedOperationIds) || !receipt.acceptedOperationIds.includes(attempt.operationId)) {
        throw Error("Practice not confirmed.");
      }
      if (receipt.progress) client.setQueryData(key, receipt.progress);
      else void client.invalidateQueries({ queryKey: key });
      await AsyncStorage.removeItem(storageKey);
      setDurable(false);
    },
  });
  const replay = save.mutate;
  const loading = !!userId && progress.isPending;
  useEffect(() => {
    if (!userId || loading) return;
    let active = true;
    setRecovering(true);
    setReadFailed(false);
    void (async () => {
      const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(prefix));
      const pending: Attempt[] = [];
      for (const k of keys) {
        const raw = await AsyncStorage.getItem(k);
        if (raw === null) continue;
        const record = JSON.parse(raw);
        const attempt: Attempt = record?.attempts?.[0];
        if (record?.accountId !== userId || record?.attempts?.length !== 1 || !attempt ||
            k !== prefix + attempt.operationId || !/^[A-Za-z0-9_-]{1,128}$/.test(attempt.operationId) ||
            !data.catalogue.some(c => c.id === attempt.characterId) ||
            !["unaided", "assisted", "missed"].includes(attempt.outcome) ||
            !Number.isSafeInteger(attempt.practisedAt) || attempt.practisedAt < 0) {
          throw Error("Invalid saved writing result");
        }
        pending.push(attempt);
      }
      if (!active || !pending.length) return;
      pending.sort((a, b) => a.practisedAt - b.practisedAt);
      replay(pending[0], { onSuccess: () => {
        if (pending.length > 1) setRecheck(n => n + 1);
      }});
    })().catch(() => {
      if (active) setReadFailed(true);
    }).finally(() => {
      if (active) setRecovering(false);
    });
    return () => { active = false; };
  }, [userId, prefix, replay, loading, recheck, data.catalogue]);
  const locked = save.isPending || save.isError;
  const notReady = loading || recovering || readFailed || locked;
  const awaitingProgress = !!drill && !result && notReady;
  function stopPracticeAudio() {
    pronunciation.stop();
    setAudioError(false);
  }

  function open(cards: Entry[], position = 0) {
    stopPracticeAudio();
    if (position === 0) setResults([]);
    setSession(cards);
    setIndex(position);
    completed.current = false;
    setMode(startingMode ?? (cards[position] && saved[cards[position].id] ? "write" : "watch"));
    setPaper(false);
    setDrawing(false);
    save.reset();
    setNow(Date.now());
    if (session.length && cards.length) scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function finish(outcome: Outcome) {
    if (!current || result || mode !== "write" || completed.current) return;
    completed.current = true;
    setResults([...results, outcome]);
    if (outcome === "ungraded") return;
    if (outcome !== "missed") recordPractice(userId, "character:" + current.id);
    if (userId)
      save.mutate({ operationId: randomUUID(), characterId: current.id, outcome, practisedAt: Date.now() });
  }
  const change = (next: Mode) => {
    if (!result && mode !== next) {
      stopPracticeAudio();
      setMode(next);
      setPaper(false);
      setDrawing(false);
    }
  };
  const written = results.filter((r) => r === "unaided").length;
  return (
    <>
      <LabHeader back={session.length && !drill ? () => open([]) : leave}
        label={session.length && !drill ? "Character Lab" : backLabel} locked={!!session.length && !awaitingProgress && locked} />
      <ScrollView
        ref={scroll}
        key={session.length ? "practice" : "browse"}
        onScroll={
          session.length
            ? undefined
            : (event) => {
                browseOffset.current = event.nativeEvent.contentOffset.y;
              }
        }
        scrollEventThrottle={32}
        onContentSizeChange={
          session.length ? undefined : () => scroll.current?.scrollTo({ y: browseOffset.current, animated: false })
        }
        scrollEnabled={!drawing}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        {!session.length && <Text style={s.kicker}>━━ MANDARIO · WRITING PRACTICE</Text>}
        <Text accessibilityRole="header" style={[s.title, { fontSize: session.length ? 30 : 42 }]}>
          {drill?.title ?? "Character Lab"}
        </Text>
        {invalid && <Text accessibilityLiveRegion="polite" style={s.body}>
          This drill is unavailable. Choose a character below or reopen the lesson for a fresh link.
        </Text>}
        {(!session.length || awaitingProgress) && (
          <>
            {readFailed && <>
              <Text accessibilityLiveRegion="polite" style={s.body}>Couldn’t read saved practice on this device.</Text>
              <Button label="Retry loading saved practice" press={() => setRecheck(n => n + 1)} />
            </>}
            {save.isPending && <Text accessibilityLiveRegion="polite" style={s.body}>Syncing your last writing result…</Text>}
            {save.isError && <>
              <Text accessibilityLiveRegion="polite" style={s.body}>Your previous writing result is still on this device.</Text>
              <Button label="Retry saving" press={() => replay(save.variables, { onSuccess: () => setRecheck(n => n + 1) })} />
            </>}
          </>
        )}
        {awaitingProgress ? (
          loading || recovering ? <ScreenSkeleton variant="grid" label="Preparing your writing drill" /> : null
        ) : !session.length ? (
          <>
            <Text style={s.body}>Watch the stroke order, trace the shape, then write it without looking.</Text>
            <LabGuideLink />
            <WorksheetTool href={worksheetHref()} label="Make a handwriting worksheet" />
            <Image
              source={{ uri: assetUrl("/images/mandario/revision/writing-characters.webp") }}
              contentFit="cover"
              contentPosition={{ top: "86%" }}
              style={{ width: "100%", aspectRatio: 5.4, borderRadius: 10 }}
            />
            <View style={s.rule} />
            {loading ? (
              <ScreenSkeleton variant="cards" count={2} label="Loading writing progress" />
            ) : <>
              <View style={[s.panel, { borderTopColor: green, borderTopWidth: 3 }]}>
                <Text style={s.kicker}>YOUR NEXT SESSION</Text>
                <Text style={s.title}>
                  {due.length ? "Review your characters" : fresh.length ? "Learn a few strokes" : "Practise ahead"}
                </Text>
                <Text style={s.body}>
                  {due.length
                    ? "Start with characters due for review, then make room for something new."
                    : fresh.length
                      ? "Learn the shape and stroke order before trying it on a blank grid."
                      : "Nothing is due right now. You can still practise a few characters from this lesson."}
                </Text>
                <Button
                  label={plan.length === 1 ? "Practise this character" : "Start a " + plan.length + "-character session"}
                  disabled={notReady || !plan.length}
                  press={() => open(plan)}
                />
              </View>
              <View style={s.panel}>
                <Text style={s.kicker}>WRITING PROGRESS</Text>
                <Text style={s.title}>Your practice</Text>
                <Text style={s.body}>
                  {progress.isError
                    ? "Couldn’t load writing progress."
                    : userId
                      ? "Writing progress syncs to your account, separate from vocabulary progress."
                      : "Sign in to save your writing progress."}
                </Text>
                {progress.isError && <Button label="Retry" press={() => void progress.refetch()} />}
                <View style={s.row}>
                  {["Due", "New", "Practised"].map((label, i) => (
                    <View key={label} style={[{ flex: 1 }, i > 0 && s.divider]}>
                      <Text style={s.small}>{label}</Text>
                      <Text style={[s.title, { color: green }]}>
                        {progress.isError ? "—" : [due.length, fresh.length, practised.length][i]}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </>}
            <Text style={s.title}>Browse characters</Text>
            <Text style={s.body}>Find a character and choose a card to practise writing it.</Text>
            <Pressable accessibilityRole="link" style={s.toolLink} onPress={() => router.push("/learn/characters/tones")}>
              <Text style={s.back}>Tone contrast</Text>
            </Pressable>
            <View style={s.rule} />
            <Select
              label="HSK level"
              value={String(level)}
              options={availableLevels.map(level => [String(level), `HSK ${level}`])}
              choose={(v) => {
                if (+v !== level) {
                  setLevel(Number(v));
                  setScope("");
                  setStrokeFilter("");
                  setRadicalFilter("");
                  setCardLimit(48);
                }
              }}
            />
            {lessons.length > 0 && <Select
              label="Lesson"
              value={scope}
              options={[
                ["", "All HSK " + level + " characters"],
                ...lessons.map((l) => [l.slug, l.number + ". " + l.title] as [string, string]),
              ]}
              choose={value => { setScope(value); setStrokeFilter(""); setRadicalFilter(""); setCardLimit(48); }}
            />}
            <Select
              label="Stroke count"
              value={strokeFilter}
              options={[["", "Any stroke count"], ...strokeCounts.map(count =>
                [String(count), `${count} ${count === 1 ? "stroke" : "strokes"}`] as [string, string])]}
              choose={value => { setStrokeFilter(value); setCardLimit(48); }}
            />
            <Select label="Radical" value={radicalFilter}
              options={[["", "All radicals"], ...radicals.map(radical => [radical, radical] as [string, string])]}
              choose={value => { setRadicalFilter(value); setCardLimit(48); }}
            />
            <Select label="Sort" value={sort} options={[["", "HSK order"], ["strokes", "Fewest strokes"]]}
              choose={value => { setSort(value); setCardLimit(48); }}
            />
            <Text style={s.bold}>Search characters</Text>
            <TextInput
              style={[s.field, s.text]}
              value={search}
              onChangeText={value => { setSearch(value); setCardLimit(48); }}
              accessibilityLabel="Search characters"
              placeholderTextColor="#635f54"
              placeholder="Hanzi, pinyin, or meaning"
            />
            <Text style={[s.small, s.field]}>
              Showing {displayedCount}
              {displayedCount !== scoped.length && " of " + scoped.length} characters{" "}
              {scope
                ? "in " + lessons.find((l) => l.slug === scope)?.title
                : "in HSK " + level}
              .
            </Text>
            {audioError && <Text style={s.body} accessibilityLiveRegion="polite">
              Mandarin audio is unavailable. Check the speech voices on your device and try again.
            </Text>}
            <View style={s.tiles}>
              {visible.slice(0, cardLimit).map((c) => {
                const sense = c.lessonSenses?.[scope];
                const example = sense?.cardExample ?? data.examples?.[level]?.[c.hanzi] ?? c.vocabularyExample;
                const label = loading || progress.isError || !saved[c.id]
                  ? "Practise"
                  : saved[c.id].nextReviewAt <= now ? "Due for review" : "Practised";
                return (
                  <View key={c.id} style={[s.tile, (width < 360 || fontScale > 1.2) && s.fullTile]}>
                    <View style={s.row}>
                      <View style={s.glyph}>
                        <View style={s.horizontal} />
                        <View style={s.vertical} />
                        <Text style={{ fontSize: 30, color: ink }}>{c.hanzi}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.green}>{c.pinyin}</Text>
                        <Text style={s.bold}>{c.meaning}</Text>
                      </View>
                    </View>
                    {example && (
                      <View style={s.example}>
                        <View style={s.exampleReading}>
                          <Text style={{ fontSize: 18, color: ink }}>{example.hanzi}</Text>
                          <Text style={s.small}>{example.pinyin}</Text>
                        </View>
                        <Text style={s.text}>{example.meaning}</Text>
                      </View>
                    )}
                    <Text style={s.small}>
                      {c.radical ? `Radical: ${c.radical} · ` : ""}{c.strokeCount} {c.strokeCount === 1 ? "stroke" : "strokes"}
                    </Text>
                    <View style={s.cardActions}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${c.hanzi} in Mandarin`}
                        style={s.audioAction} onPress={() => {
                          setAudioError(false);
                          void pronunciation.play({ url: characterRecording(c.hanzi, c.pinyin), text: c.hanzi, onError: () => setAudioError(true) });
                        }}>
                        <Volume2 size={18} color={green} />
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${c.hanzi}, ${c.pinyin}, ${c.meaning}`}
                        disabled={notReady} style={[s.practiceAction, notReady && s.practiceActionDisabled]} onPress={() => open([c])}>
                        <Text style={[s.link, s.practiceLabel]}>{label} {c.hanzi}</Text>
                        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                          <ArrowRight color={PAPER_THEME.cardSolid} size={14} />
                        </View>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            {visible.length === 0 && <Text style={s.body}>No matches. Try a different search or filter.</Text>}
            {visible.length > cardLimit && <Button label="Show more characters" press={() => setCardLimit(limit => limit + 48)} />}
          </>
        ) : current ? (
          <>
            <View style={s.rule} />
            <View style={[s.row, { justifyContent: "flex-end", flexWrap: "wrap" }]}>
              {drill ? <DrillTools drill={drill} mode={mode} />
                : mode !== "write" && <WorksheetTool href={worksheetHref({characters:current.hanzi})} label="Print worksheet" />}
              {!drill && mode === "watch" && <GifTool characters={current.hanzi} />}
              <Text style={s.bold}>
                {index + 1} of {session.length}
              </Text>
              <View style={s.track}>
                <View
                  style={{
                    backgroundColor: green,
                    height: 7,
                    width: `${(results.length / session.length) * 100}%`,
                  }}
                />
              </View>
            </View>
            <View style={s.panel}>
              <Text style={s.kicker}>
                CHARACTER {index + 1} · {current.strokeCount} STROKES
              </Text>
              <Text style={s.title}>{modes[mode]}</Text>
              <View style={[s.tabs, width / fontScale < 280 && { flexDirection: "column" }]}>
                {(Object.keys(modes) as Mode[]).map((m) => (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    accessibilityState={{ selected: m === mode }}
                    disabled={!!result}
                    onPress={() => change(m)}
                    style={[s.tab, m === mode && { backgroundColor: green }]}
                  >
                    <Text style={m === mode ? s.white : s.bold}>{modes[m]}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[s.row, {flexWrap:"wrap"}]}>
                {mode !== "write" && <Text style={{ fontSize: 30, color: ink }}>{current.hanzi}</Text>}
                <Text style={[s.bold, { fontSize: 18, flexShrink: 1 }]}>{current.meaning}</Text>
                {mode === "write" && <Text style={s.green}>{current.pinyin}</Text>}
              </View>
              <Text style={s.body}>{instructions[mode]}</Text>
              {mode !== "write" && <SyllableBreakdown pinyin={current.pinyin} />}
              {mode !== "write" && <CharacterScriptComparison key={current.id} character={current} word={drill?.word} onOpen={stopPracticeAudio} />}
            </View>
            <View style={s.panel} pointerEvents={result ? "none" : "auto"}>
              {mode !== "write" && <BoardReading pinyin={current.pinyin} recording={boardAudio}
                playing={pronunciation.isPlaying} error={audioError}
                onPress={() => {
                  if (!boardAudio) return;
                  if (pronunciation.isPlaying) return stopPracticeAudio();
                  setAudioError(false);
                  void pronunciation.play({url: boardAudio.url, text: "", onError: () => setAudioError(true)});
                }} />}
              {paper || guide.isError ? (
                <>
                  <Text style={s.body}>
                    {paper
                      ? "Paper practice is ungraded."
                      : "Stroke checking is unavailable. You can still practise without a score."}
                  </Text>
                  <StrokeCanvas
                    key={"free" + current.id + mode}
                    caption={radicalCaption}
                    reference={current.hanzi}
                    mode={mode}
                    onDrawing={setDrawing}
                    onPaper={() => setPaper(true)}
                    onComplete={() => finish("ungraded")}
                  />
                  {guide.isError && <Button label="Retry loading strokes" press={() => void guide.refetch()} />}
                </>
              ) : guide.data ? (
                <StrokeCanvas
                  key={current.id + mode}
                  caption={radicalCaption}
                  data={guide.data}
                  mode={mode}
                  onDrawing={setDrawing}
                  onPaper={() => setPaper(true)}
                  onComplete={(assisted) => {
                    if (mode === "write") finish(assisted ? "assisted" : "unaided");
                  }}
                />
              ) : (
                <ScreenSkeleton variant="grid" label="Preparing your writing grid" />
              )}
            </View>
            <View style={s.panel}>
              {result ? (
                <>
                  <Text style={s.title}>{labels[result]}</Text>
                  <Text style={s.body}>
                    {result === "unaided"
                      ? "You wrote it without hints. It’ll come back for review."
                      : result === "assisted"
                        ? "You used a hint or retried a stroke. Try this character again at the end."
                        : result === "missed"
                          ? "This character is ready to retry at the end."
                          : "This practice didn’t count toward writing progress."}
                  </Text>
                  {save.isPending && <Text style={s.body}>Saving…</Text>}
                  {save.isSuccess && <Text style={s.green}>Writing progress saved.</Text>}
                  {save.isError && <>
                    <Text accessibilityLiveRegion="polite" style={s.body}>{durable
                      ? "Saved on this device. Reopening Character Lab will retry the sync."
                      : "Practice isn’t saved yet. Keep this screen open and retry."}</Text>
                    <Button label="Retry saving" press={() => replay(save.variables)} />
                  </>}
                  <Button
                    label={index + 1 < session.length ? "Next character" : "See session results"}
                    disabled={locked}
                    press={() => open(session, index + 1)}
                  />
                </>
              ) : mode === "write" ? (
                <Button
                  label={paper || !guide.data ? "Continue without a score" : "Review this later"}
                  press={() => finish(paper || !guide.data ? "ungraded" : "missed")}
                />
              ) : (
                <Button
                  label={mode === "watch" ? "Continue to tracing" : "Try from memory"}
                  press={() => change(mode === "watch" ? "trace" : "write")}
                />
              )}
            </View>
          </>
        ) : (
          <View style={s.panel}>
            <Text style={s.kicker}>SESSION COMPLETE</Text>
            <Text style={s.title}>{written ? written + " written unaided" : "Writing session finished"}</Text>
            <Text style={s.body}>
              {retries.length
                ? retries.length +
                  (retries.length === 1 ? " character is" : " characters are") +
                  " ready for another try."
                : results.every((r) => r === "ungraded")
                  ? "No scores were recorded for this session."
                  : "No characters need an immediate retry."}
            </Text>
            {session.map((c, i) => (
              <View key={c.id} style={s.row}>
                <Text style={s.title}>{c.hanzi}</Text>
                <Text style={[s.text, { flex: 1 }]}>
                  {c.meaning} · {c.pinyin}
                </Text>
                <Text style={s.link}>{labels[results[i]]}</Text>
              </View>
            ))}
            {retries.length > 0 && (
              <Button label="Retry missed or assisted characters" press={() => open(retries)} />
            )}
            {drill ? <Button label="Back to lesson" press={leave} /> : <Button label="Back to Character Lab" press={() => open([])} />}
          </View>
        )}
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(assetUrl("/character-lab/strokes/NOTICE.txt"))}
        >
          <Text style={s.back}>Stroke data and license</Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

const green = "#234e40",
  ink = "#29261f",
  border = "#d8cfbf",
  white = "#fffcf7";
const s = StyleSheet.create({
  trigger: {
    backgroundColor: "#fffcf5",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#c6b9a4",
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  focusRing: {
    position: "absolute",
    top: -7,
    bottom: -7,
    left: -7,
    right: -7,
    borderRadius: 12,
    borderColor: "#08617b",
    borderWidth: 3,
  },
  menu: {
    position: "absolute",
    backgroundColor: "#fffcf5",
    borderColor: "#cdbda5",
    borderWidth: 1,
    borderRadius: 9,
    shadowColor: "#402e18",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  content: { padding: 18, paddingBottom: 60, gap: 14 },

  stack: { gap: 7 },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  title: { fontFamily: FONTS.serif, fontSize: 28, color: ink, fontWeight: "600" },
  body: { fontFamily: FONTS.outfit, fontSize: 16, lineHeight: 24, color: "#635f54" },
  bold: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: ink },
  text: { fontFamily: FONTS.outfit, fontSize: 15, color: ink },
  green: { fontFamily: FONTS.outfit, fontSize: 15, color: green },
  small: { fontFamily: FONTS.outfit, fontSize: 14, color: "#635f54" },
  white: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: white },
  link: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: green },
  back: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 16,
    color: green,
    textDecorationLine: "underline",
    paddingVertical: 5,
  },
  kicker: { fontFamily: FONTS.outfitBold, fontSize: 11, letterSpacing: 1.6, color: "#a33c24" },
  panel: { backgroundColor: white, borderColor: border, borderWidth: 1, padding: 15, borderRadius: 16, gap: 12 },
  rule: { height: 1, backgroundColor: border, marginVertical: 5 },
  divider: { borderLeftWidth: 1, borderLeftColor: border, paddingLeft: 10 },
  button: {
    alignSelf: "flex-start",
    backgroundColor: green,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  field: { backgroundColor: white, borderRadius: 8, borderWidth: 1, borderColor: "#bfb5a4", padding: 12 },
  tiles: { alignItems: "stretch", flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  tile: {
    width: "48.8%",
    gap: 10,
    padding: 10,
    backgroundColor: white,
    borderRadius: 12,
    borderColor: border,
    borderWidth: 1,
  },
  fullTile: { width: "100%" },
  exampleReading: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 6 },
  cardActions: { marginTop: "auto", flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" },
  audioAction: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  boardReading: {flexDirection: "row", flexWrap:"wrap", alignItems: "center", justifyContent: "center", gap: 8},
  boardPinyin: {fontSize: 19, fontFamily: FONTS.outfitSemiBold, color: green, flexShrink: 1, textAlign: "center"},
  boardNotice: {textAlign: "center"},
  boardRadical: {textAlign: "center", fontSize: 13, color: ink},
  boardGlyph: {fontSize: 19, fontWeight: "600", color: green},
  practiceLabel: { color: PAPER_THEME.cardSolid, flexShrink: 1, textAlign: "center" },
  practiceAction: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center", flexShrink: 1, backgroundColor: PAPER_THEME.vermilion[700], borderRadius: 9, paddingVertical: 10, paddingHorizontal: 12 },
  practiceActionDisabled: { opacity: 0.55 },
  toolLink: { minHeight: HEADER_TARGET, justifyContent: "center", alignSelf: "flex-start", maxWidth: "100%" },
  guideLink: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: HEADER_TARGET, alignSelf: "flex-start" },
  worksheetLink: {
    minHeight: HEADER_TARGET,
    maxWidth: "100%",
    borderWidth: 1,
    borderColor: green,
    borderRadius: 10,
    backgroundColor: white,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  glyph: {
    height: 46,
    width: 46,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#cebea9",
    backgroundColor: "#faf4e9",
    borderRadius: 5,
  },
  horizontal: { position: "absolute", width: "100%", borderTopWidth: 1, borderColor: border },
  vertical: { position: "absolute", height: "100%", borderLeftWidth: 1, borderColor: border },
  example: { borderTopWidth: 1, borderColor: border, paddingTop: 9, gap: 3 },
  track: { width: 58, borderRadius: 5, overflow: "hidden", backgroundColor: "#e4dfd4" },
  tabs: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: border,
    borderRadius: 12,
    backgroundColor: "#f2efe6",
    padding: 3,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 9 },
});

function BoardReading({pinyin, recording, playing, error, onPress}: {
  pinyin: string; recording?: PracticeRecording; playing: boolean; error: boolean; onPress: () => void;
}) {
  const showPinyin = useCharacterPinyin();
  if (!showPinyin && !recording) return null;
  return <View>
    <View style={s.boardReading}>
      {showPinyin && <Text style={s.boardPinyin}>{pinyin}</Text>}
      {recording && <Pressable accessibilityRole="button"
        accessibilityLabel={(playing ? "Stop " : "Hear ") + recording.text + " in Mandarin"}
        style={({pressed}) => [s.audioAction, pressed && {opacity: .65}]} onPress={onPress}>
        {playing ? <Square size={15} color={green} fill={green} /> : <Volume2 size={18} color={green} />}
      </Pressable>}
      {recording?.word && <Text style={s.small}>In {recording.text}</Text>}
    </View>
    {error && <Text accessibilityLiveRegion="polite" style={[s.small,s.boardNotice]}>Couldn’t play the recording. Try again.</Text>}
  </View>;
}
