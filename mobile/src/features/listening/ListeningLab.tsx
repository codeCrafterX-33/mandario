import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Check, PanelLeftClose, PanelLeftOpen } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing, FadeInUp, LinearTransition, runOnJS,
  useAnimatedReaction, useAnimatedScrollHandler, useReducedMotion, useSharedValue,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { assetUrl } from "@/api/client";
import type { MobileListeningResponse } from "@/api/types";
import { StudioHeader } from "@/components/StudioHeader";
import { FONTS, LISTENING_THEME as lab, RADII, SPACING } from "@/theme/tokens";

type Episode = MobileListeningResponse["episodes"][number];
type Props = {
  active?: Episode;
  tracks: string[];
  episodes: Episode[];
  attempts?: MobileListeningResponse["attempts"];
  select: (selection: { track: string; id?: string }) => void;
  recording: boolean;
  children: ReactNode;
};

// The 680px layout and 216px cassettes follow the phone rules in listening.css.
const phoneWidth = 680;
const tapeWidth = 216;
const tapeStep = tapeWidth + SPACING.md;
export const bookSerif = Platform.OS === "ios" ? "Georgia" : "serif";

function PagePaper({ wide }: { wide: boolean }) {
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden>
    {wide && <Image source={{ uri: assetUrl("/images/mandario/hsk-1-coffee-poster.webp") }}
      style={StyleSheet.absoluteFill} contentFit="cover" />}
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="paper" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#eee3cf" stopOpacity={0.91} />
          <Stop offset="0.6" stopColor="#e5d5bd" stopOpacity={0.87} />
          <Stop offset="1" stopColor="#eee2cc" stopOpacity={0.92} />
        </LinearGradient>
        <RadialGradient id="rim" cx="5%" cy="10%" rx="67%" ry="64%">
          <Stop offset="0" stopColor="#6f492a" stopOpacity={0.18} />
          <Stop offset="1" stopColor="#6f492a" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="foot" cx="95%" cy="75%" rx="65%" ry="51%">
          <Stop offset="0" stopColor="#5e4228" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#5e4228" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#paper)" />
      <Rect width="100%" height="100%" fill="url(#rim)" />
      <Rect width="100%" height="100%" fill="url(#foot)" />
    </Svg>
  </View>;
}

function Completion({ dark = false, gold = false }: { dark?: boolean; gold?: boolean }) {
  return <View style={[s.badge, dark && s.darkBadge, gold && s.goldBorder]}>
    <Check size={13} color={dark ? lab.ivory : lab.jade} />
    <Text style={[s.badgeText, dark && s.lightText]}>Completed</Text>
  </View>;
}

function Scene({ episode, wide, width, complete }: {
  episode: Episode; wide: boolean; width: number; complete: boolean;
}) {
  const size = wide ? Math.max(42.4, Math.min(80, width * 0.055)) : Math.max(32, Math.min(48, width * 0.08));
  const art = !!episode.imageUrl && <Image key={episode.id} source={{ uri: assetUrl(episode.imageUrl) }}
    style={wide ? s.artWide : StyleSheet.absoluteFill} contentFit="cover"
    contentPosition={episode.imagePosition === "right top" ? { left: "100%", top: "0%" } : "top"} />;
  return <View style={[s.scene, wide ? s.sceneWide : { minHeight: Math.max(352, width) }]}>
    {!wide && art}
    {!wide && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg height="100%" width="100%">
        <Defs>
          <LinearGradient id="legibility" x1="0%" y1="100%" x2="0%" y2="0%">
            <Stop offset="0" stopColor={lab.night} stopOpacity={0.98} />
            <Stop offset="0.27" stopColor={lab.night} stopOpacity={0.75} />
            <Stop offset="0.65" stopColor={lab.night} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#legibility)" />
      </Svg>
    </View>}
    <View style={wide ? s.copyWide : s.copy}>
      {complete && <Completion dark gold />}
      <Text accessibilityRole="header" style={[s.title, { fontSize: size, lineHeight: Math.ceil(size * 1.08) }]}>
        {episode.title}
      </Text>
      <Text style={s.caption}>{episode.lessonLabel ?? episode.setting ?? "Everyday conversations"}</Text>
    </View>
    {wide && art}
  </View>;
}

function Episodes({ active, episodes, completed, select, recording, reduced, wide, inset }: {
  active: Episode; episodes: Episode[]; completed: Set<string>; select: Props["select"];
  recording: boolean; reduced: boolean; wide: boolean; inset: number;
}) {
  const strip = useRef<ScrollView>(null);
  const index = episodes.findIndex(item => item.id === active.id);
  useEffect(() => {
    if (!wide) strip.current?.scrollTo({ x: index * tapeStep, animated: false });
  }, [wide, active.id, index]);
  const cards = episodes.map((item, i) => {
    const selected = item.id === active.id;
    const done = completed.has(item.id);
    const lesson = item.lessonLabel?.match(/^Lesson \d+/)?.[0] ?? "Everyday conversation";
    return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected, disabled: recording }}
      accessibilityLabel={`${i + 1}. ${item.title}, ${lesson}${done ? ", Completed" : ""}`}
      disabled={recording} onPress={() => { if (!selected) select({ track: item.trackId, id: item.id }); }}
      style={({ pressed }) => [
        s.episode, !wide && s.tape, selected && s.current, (pressed || recording) && s.dim,
        pressed && !reduced && !wide && s.depress,
      ]}>
      {!wide && <View style={s.window} accessibilityElementsHidden>
        <View style={s.reel} /><View style={s.reel} />
      </View>}
      <Text style={s.meta}>Episode {i + 1} · {lesson}</Text>
      <Text style={[s.episodeTitle, selected && s.currentTitle]}>{item.title}</Text>
      {done && <Completion dark={selected} />}
    </Pressable>;
  });
  return <View style={[s.nav, wide && s.navWide]}>
    <View style={[s.navHeading, !wide && s.navHeadingCompact, !wide && { marginHorizontal: inset + SPACING.md + 1 }]}>
      <Text accessibilityRole="header" style={[s.navTitle, wide && s.navTitleWide]}>Episodes</Text>
      {completed.size > 0 && <Text style={s.count}>{completed.size}/{episodes.length} done</Text>}
    </View>
    {wide ? <View style={s.list}>{cards}</View> :
      <ScrollView ref={strip} accessibilityLabel="Listening episodes" horizontal
        showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}
        snapToInterval={tapeStep} snapToAlignment="start" decelerationRate="fast"
        contentOffset={{ x: index * tapeStep, y: 0 }}>
        {cards}
      </ScrollView>}
  </View>;
}

export function ListeningLab({ active, tracks, episodes, attempts, select, recording, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const pageInset = width <= phoneWidth ? SPACING.md : Math.max(SPACING.lg, Math.min(width * 0.05, 64));
  const safe = Math.max(insets.left ?? 0, insets.right ?? 0);
  const gutter = Math.max(pageInset, safe);
  const shellWidth = Math.min(1120, width - 2 * gutter);
  const wide = width > phoneWidth && shellWidth >= 600 && !(fontScale > 1.3);
  // Only the cassette strip spans the safe viewport. Inset the other panels
  // instead of clipping the horizontal scroll view inside a bordered shell.
  const viewportWidth = width <= phoneWidth ? width - 2 * safe : shellWidth;
  const inset = (viewportWidth - shellWidth) / 2;
  const panel = { marginHorizontal: inset };
  const wrap = !wide && shellWidth - 8 - 2 * (tracks.length - 1) <
    tracks.length * Math.max(44, 24 * (fontScale ?? 1) + 8);
  const [expanded, setExpanded] = useState(true);
  const [floating, setFloating] = useState(false);
  const reduced = useReducedMotion();
  const scroll = useRef<Animated.ScrollView>(null);
  const controlsTop = useRef(0);
  const controlsEnd = useSharedValue(Infinity);
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(event => { offset.set(event.contentOffset.y); });
  useAnimatedReaction(
    () => offset.get() > controlsEnd.get(),
    (visible, wasVisible) => { if (visible !== wasVisible) runOnJS(setFloating)(visible); },
  );
  // The most recent attempt may be an unfinished repeat. Count prior completions
  // of the current edition only, and never count the same episode twice.
  const completed = useMemo(() => {
    const finished = new Set(attempts?.filter(a => a.completedAt).map(a => a.episodeId + ":" + a.contentVersion));
    return new Set(episodes.filter(item => finished.has(item.id + ":" + item.contentVersion)).map(item => item.id));
  }, [attempts, episodes]);

  const Icon = expanded ? PanelLeftClose : PanelLeftOpen;
  const toggle = (docked: boolean) => <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
    onPress={() => {
      setExpanded(!expanded);
      if (docked && !expanded) scroll.current?.scrollTo({ y: controlsTop.current, animated: !reduced });
    }}
    style={({ pressed }) => [s.toggle, docked && s.floating, docked && { bottom: insets.bottom + SPACING.xl, right: gutter }, pressed && s.dim]}>
    <Icon size={docked ? 18 : 17} color={docked ? lab.paper : lab.jade} />
    <Text style={[s.toggleText, docked && s.lightText]}>{expanded ? "Hide episodes" : "Show episodes"}</Text>
  </Pressable>;

  return <View style={s.root}>
    <PagePaper wide={wide} />
    <StudioHeader plain title="Listening Lab" eyebrow={active?.trackId.replace("hsk-", "HSK ") ?? "Mandario HSK"}
      backTarget={{ routeName: "learn/levels", label: "HSK Levels", goBack: () => router.dismissTo("/learn/levels") }} />
    <Animated.ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={16}
      contentContainerStyle={[s.shell, { width: viewportWidth, paddingBottom: insets.bottom + 92 }]}
      showsVerticalScrollIndicator={false}>
      {active && <>
        <View accessibilityLabel="Listening levels" style={[s.tracks, panel, wide && s.tracksWide, wrap && s.wrap]}>
          {tracks.map(track => {
            const level = track.replace("hsk-", "");
            const selected = active.trackId === track;
            return <Pressable key={track} accessibilityRole="button" accessibilityLabel={"HSK " + level}
              accessibilityState={{ selected, disabled: recording }} disabled={recording}
              onPress={() => select({ track })}
              style={({ pressed }) => [s.level, wrap && s.levelWrapped, wide && s.levelWide, selected && s.levelActive, (pressed || recording) && s.dim]}>
              <Text style={[s.prefix, wide && s.levelWideText, selected && s.lightText]}>HSK</Text>
              <Text style={[s.digit, wide && s.levelWideText, selected && s.lightText]}>{level}</Text>
            </Pressable>;
          })}
        </View>
        <View style={panel}><Scene episode={active} width={shellWidth} wide={wide} complete={completed.has(active.id)} /></View>
        <View style={[s.toggleRow, panel, !wide && s.toggleRowCompact]} onLayout={({ nativeEvent: { layout } }) => {
          controlsTop.current = layout.y;
          controlsEnd.set(layout.y + layout.height);
        }}>
          {toggle(false)}
        </View>
      </>}
      <View style={[active && wide && s.workspace, wide && s.columns]}>
        {/* Unmount immediately: an exiting native clone can retain hidden buttons in VoiceOver. */}
        {active && expanded && <Animated.View style={wide && s.sidebar}
          entering={reduced ? undefined : FadeInUp.duration(320).easing(Easing.bezier(0.22, 1, 0.36, 1))}>
          <Episodes active={active} episodes={episodes} completed={completed} select={select}
            recording={recording} wide={wide} reduced={reduced} inset={inset} />
        </Animated.View>}
        <Animated.View style={[s.practice, panel, active && !wide && s.workspace, active && !wide && s.practiceCompact]} layout={reduced ? undefined :
          LinearTransition.duration(320).easing(Easing.bezier(0.22, 1, 0.36, 1))}>
          {children}
        </Animated.View>
      </View>
    </Animated.ScrollView>
    {active && floating && toggle(true)}
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: lab.backdrop },
  shell: { alignSelf: "center", paddingTop: SPACING.xs },
  tracks: { flexDirection: "row", gap: 2, padding: 3, backgroundColor: lab.paper, borderColor: "#c9baa4",
    borderWidth: 1, borderRadius: 14, marginBottom: SPACING.sm },
  tracksWide: { marginBottom: 14, borderWidth: 0, gap: 10, padding: 0, backgroundColor: "transparent", flexWrap: "wrap" },
  wrap: { flexWrap: "wrap" },
  levelWrapped: { minWidth: 44, flexBasis: "30%", flexGrow: 1 },
  level: { flex: 1, minHeight: 48, paddingVertical: SPACING.xs, alignItems: "center", justifyContent: "center",
    borderRadius: RADII.sm, borderWidth: 1, borderColor: "transparent" },
  levelWide: { flex: 0, minWidth: 76, paddingHorizontal: SPACING.lg, minHeight: 44, flexDirection: "row", gap: 4,
    borderRadius: RADII.pill, backgroundColor: lab.paper, borderColor: lab.sageBorder },
  levelActive: { backgroundColor: lab.clay, borderColor: lab.clayBorder, shadowColor: lab.clay, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.24, shadowRadius: 4 },
  prefix: { fontFamily: FONTS.monoBold, color: lab.jade, fontSize: 10, letterSpacing: 0.8 },
  digit: { fontFamily: FONTS.outfitSemiBold, fontSize: 18, color: lab.jade, fontVariant: ["tabular-nums"] },
  levelWideText: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, letterSpacing: 0 },
  lightText: { color: lab.ivory },
  scene: { backgroundColor: lab.night, borderTopLeftRadius: SPACING.xl, borderTopRightRadius: SPACING.xl,
    overflow: "hidden", justifyContent: "flex-end" },
  sceneWide: { flexDirection: "row", alignItems: "center", minHeight: 304 },
  artWide: { width: "50%", aspectRatio: 1, minHeight: 304 },
  copy: { justifyContent: "flex-end", padding: SPACING.xl, paddingTop: 112 },
  copyWide: { flex: 1, padding: SPACING.xxl },
  title: { color: lab.ivory, fontFamily: bookSerif, marginTop: 6 },
  caption: { color: lab.ivory, fontFamily: FONTS.outfit, fontSize: 16, marginTop: 10 },
  toggleRow: { paddingHorizontal: 18, paddingVertical: SPACING.md, backgroundColor: lab.margin, borderColor: lab.rule, borderWidth: 1 },
  toggleRowCompact: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  toggle: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: SPACING.sm,
    backgroundColor: lab.paper, borderRadius: SPACING.sm, borderWidth: 1, borderColor: lab.tapeBorder, paddingHorizontal: 14, paddingVertical: 8 },
  toggleText: { fontSize: 14, fontFamily: FONTS.outfitSemiBold, color: lab.jade, flexShrink: 1 },
  floating: { position: "absolute", paddingHorizontal: 18, paddingVertical: 13, backgroundColor: lab.jade, borderColor: lab.sageBorder,
    borderRadius: RADII.pill, maxWidth: "85%", shadowColor: lab.ink, shadowOpacity: 0.19, shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 } },
  nav: { backgroundColor: lab.margin, paddingTop: SPACING.md, paddingBottom: SPACING.xs, borderBottomWidth: 1, borderColor: lab.rule },
  navWide: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, borderBottomWidth: 0, borderRightWidth: 1, flexGrow: 1 },
  navHeading: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center",
    paddingBottom: 10, marginBottom: 19, borderBottomWidth: 1, borderColor: "#dfd4c0", gap: 8 },
  navHeadingCompact: { paddingBottom: SPACING.sm, marginBottom: SPACING.xs },
  navTitle: { fontFamily: bookSerif, fontSize: 19.2, color: lab.ink },
  navTitleWide: { fontSize: 24 },
  count: { backgroundColor: lab.sage, borderRadius: RADII.pill, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 4,
    fontFamily: FONTS.monoBold, fontSize: 11.5, color: lab.jade },
  strip: { gap: SPACING.md, paddingVertical: SPACING.xs, paddingBottom: SPACING.sm },
  list: { gap: 7 },
  episode: { gap: 4, alignItems: "flex-start", padding: 13, borderRadius: 9 },
  tape: { width: tapeWidth, borderWidth: 1, borderColor: lab.tapeBorder, borderBottomWidth: 4, borderBottomColor: lab.tapeEdge,
    backgroundColor: lab.tape, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.07, shadowRadius: 3, shadowColor: lab.ink },
  current: { backgroundColor: lab.sage, borderColor: lab.jade, borderBottomColor: lab.jade },
  window: { width: "100%", height: 35, marginBottom: 6, paddingHorizontal: 25, borderWidth: 1, borderColor: "#a69981",
    borderRadius: RADII.sm, backgroundColor: lab.spool, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  reel: { width: 21, height: 21, borderRadius: 11, borderWidth: 4, borderColor: lab.backdrop, backgroundColor: lab.spool },
  meta: { fontFamily: FONTS.monoMedium, fontSize: 11, color: lab.muted, letterSpacing: 0.67, textTransform: "uppercase" },
  episodeTitle: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: lab.ink },
  currentTitle: { fontFamily: FONTS.outfitSemiBold, color: lab.jade },
  badge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, borderRadius: RADII.pill, paddingVertical: 3,
    paddingHorizontal: 9, borderWidth: 1, borderColor: "#9ab9a6", backgroundColor: lab.sage, transform: [{ rotate: "-1.5deg" }] },
  badgeText: { fontFamily: FONTS.monoBold, fontSize: 11, textTransform: "uppercase", color: lab.jade, flexShrink: 1 },
  darkBadge: { backgroundColor: lab.jade, borderColor: lab.jade },
  goldBorder: { borderColor: lab.honey },
  dim: { opacity: 0.64 },
  depress: { transform: [{ translateY: 2 }] },
  workspace: { borderColor: lab.rule, borderWidth: 1, borderTopWidth: 0, borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
    backgroundColor: lab.paper, overflow: "hidden" },
  columns: { flexDirection: "row" },
  sidebar: { width: "30%", minWidth: 264, maxWidth: 312 },
  practice: { minWidth: 0, flexGrow: 1, flexShrink: 1, padding: 18 },
  // The practice tabs already supply their own top margin.
  practiceCompact: { padding: SPACING.md, paddingTop: 0 },
});
