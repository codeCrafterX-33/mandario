import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { CourseTrackSummary } from "@/api/types";
import { FONTS } from "@/theme/tokens";
import { BOOK_FLOAT_MS, BOOK_NAVIGATE_MS, BOOK_TURN_MS } from "../../../../lib/course-chooser-motion";
import { courseChooserTracks } from "./courseRoutes";

type BookId = typeof courseChooserTracks[number];
type Book = {
  title: string; chinese: string; edition: string; badge: string; scope: string;
  description: string; cta: string; ready?: number; total?: number;
};

const colors = {
  "elementary-1": ["#215b63", "#164148", "#102e33"],
  hsk: ["#a63a2b", "#7d291d", "#591c13"],
};

function Cover({ id, book, opening, animate }: {
  id: BookId; book: Book; opening: boolean; animate: boolean;
}) {
  const float = useSharedValue(0);
  const turn = useSharedValue(0);
  useEffect(() => {
    if (animate && !opening) {
      float.value = withRepeat(withTiming(1, { duration: BOOK_FLOAT_MS / 2, easing: Easing.bezier(.42, 0, .58, 1) }), -1, true);
    }
    return () => {
      cancelAnimation(float);
      float.value = 0;
    };
  }, [float, animate, opening]);
  useEffect(() => {
    turn.value = opening && animate
      ? withTiming(1, { duration: BOOK_TURN_MS, easing: Easing.bezier(.22, 1, .36, 1) })
      : 0;
    return () => cancelAnimation(turn);
  }, [animate, opening, turn]);

  const motion = useAnimatedStyle(() => {
    const lift = animate ? (id === "hsk" ? 1 - float.value : float.value) * (1 - turn.value) : 0;
    return { transform: [
      { perspective: 1400 },
      { translateX: 30 * turn.value },
      { rotateY: `${-10 + 3 * lift + 22 * turn.value}deg` },
      { rotateX: `${2 + lift}deg` },
      { translateY: -7 * lift },
    ] };
  });
  const hinge = useAnimatedStyle(() => ({
    transform: [{ perspective: 1400 }, { rotateY: `${-145 * turn.value}deg` }],
  }));
  const [light, middle, shade] = colors[id];
  return (
    <View style={s.stage} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.floor} />
      <Animated.View style={[s.book, motion]}>
        <View style={[s.spine, { backgroundColor: shade }]} />
        <View style={s.pages} />
        <View style={[s.page, s.inside]}>
          <Text style={s.fine}>学而时习之</Text>
          <Text style={s.insideTitle}>{book.title}</Text>
          <Text style={s.fine}>Your next chapter awaits.</Text>
        </View>
        <Animated.View style={[s.page, s.cover, { backgroundColor: middle }, hinge]}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="bookTone" x1="20%" y1="0%" x2="80%" y2="100%">
                <Stop offset="0" stopColor={light} />
                <Stop offset="0.56" stopColor={middle} />
                <Stop offset="1" stopColor={shade} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#bookTone)" />
          </Svg>
          <View style={s.frame} />
          <View style={s.row}>
            <Text style={s.edition}>{book.edition}</Text>
            {id === "hsk" && <Text style={s.version}>2.0</Text>}
          </View>
          <View>
            <Text style={s.zh} numberOfLines={2} adjustsFontSizeToFit>{book.chinese}</Text>
            <Text style={s.name} numberOfLines={2} adjustsFontSizeToFit>{book.title}</Text>
          </View>
          <View style={[s.row, s.foot]}>
            <Text style={s.meta}>{book.scope}</Text>
            {book.ready != null && <Text style={s.meta}>{book.ready} / {book.total} LIVE</Text>}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function CourseChooser({ tracks }: { tracks?: CourseTrackSummary[] }) {
  const router = useRouter();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const [opening, setOpening] = useState<BookId>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!focused) setOpening(undefined);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [focused]);

  function choose(id: BookId) {
    if (!focused || timer.current !== null || opening) return;
    const navigate = () => router.push(id === "hsk"
      ? { pathname: "/learn/levels", params: { from: "library" } }
      : { pathname: "/learn/books", params: { track: id, from: "library" } });
    if (reduced) return navigate();
    setOpening(id);
    timer.current = setTimeout(navigate, BOOK_NAVIGATE_MS);
  }

  const elementary = tracks?.find(({ id }) => id === "elementary-1");
  const hsk = tracks?.filter(({ id }) => /^hsk-[1-6]$/.test(id));
  const books: Record<BookId, Book> = {
    "elementary-1": {
      title: elementary?.title ?? "Elementary Comprehensive I",
      chinese: elementary?.chineseTitle ?? "发展汉语 · 初级综合",
      edition: "MANDARIO · VOL 1",
      badge: elementary?.badge ?? "ELEMENTARY COMPREHENSIVE I",
      description: elementary?.subtitle ?? "30-lesson structured pathway from first tones to everyday fluency",
      cta: "Open bookshelf",
      ready: elementary?.lessonCount,
      total: elementary?.totalLessons ?? elementary?.lessonCount,
      scope: `${elementary?.units.length ?? 6} UNITS`,
    },
    hsk: {
      title: "Mandario HSK",
      chinese: "实用汉语 · HSK 1–6",
      edition: "HSK 1–6",
      badge: "MANDARIO HSK 2.0 SERIES",
      description: "Build your Mandarin from HSK 1 to HSK 6 with structured lessons, vocabulary, and listening practice.",
      cta: "Browse HSK 1–6 levels",
      ready: hsk?.reduce((count, item) => count + item.lessonCount, 0),
      total: hsk?.reduce((count, item) => count + (item.totalLessons ?? item.lessonCount), 0),
      scope: "6 LEVELS",
    },
  };
  return (
    <View style={s.grid}>
      {courseChooserTracks.map(id => {
        const book = books[id];
        const action = id === "elementary-1" ? `Open ${book.title} bookshelf` : book.cta;
        const count = book.ready != null ? `${book.ready} of ${book.total} lessons ready` : undefined;
        return (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={count ? `${action}, ${count}` : action}
            accessibilityState={{ busy: opening === id, disabled: !!opening }} disabled={!!opening}
            onPress={() => choose(id)} style={({ pressed }) => [s.card, pressed && s.pressed]}>
            <Cover id={id} book={book} opening={opening === id} animate={focused && !reduced} />
            <View style={s.row}>
              <Text style={s.badge}>{book.badge}</Text>
              {count && <Text style={s.count}>{count}</Text>}
            </View>
            <Text style={s.title}>{book.title}</Text>
            <Text style={s.body}>{book.description}</Text>
            <View style={s.cta}><Text style={s.ctaText}>{book.cta} →</Text></View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { gap: 22 },
  card: {
    paddingTop: 26, paddingHorizontal: 20, paddingBottom: 22, gap: 10,
    borderWidth: 1, borderColor: "#d5cbb9", borderRadius: 26, backgroundColor: "rgba(255,252,245,.88)",
    shadowColor: "#302518", shadowOpacity: .08, shadowRadius: 19, shadowOffset: { width: 0, height: 16 },
  },
  pressed: { borderColor: "#a69982" },
  stage: { height: 276, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  floor: { position: "absolute", bottom: 12, width: 170, height: 18, borderRadius: 99, backgroundColor: "#241f1814" },
  book: { width: 184, height: 244, shadowColor: "#201810", shadowOpacity: .22, shadowOffset: { width: 9, height: 14 }, shadowRadius: 13 },
  page: { ...StyleSheet.absoluteFillObject, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  spine: { position: "absolute", top: 2, bottom: 2, left: -4, width: 8, borderRadius: 4 },
  pages: { position: "absolute", top: 5, bottom: 5, right: -4, width: 9, borderWidth: 1, borderColor: "#d8c8a8", backgroundColor: "#f6efe0", borderRadius: 3 },
  inside: { gap: 18, padding: 24, justifyContent: "center", backgroundColor: "#fff7e5", borderLeftWidth: 4, borderLeftColor: "#d8c8a8" },
  fine: { color: "#70583a", fontSize: 11, textAlign: "center" },
  insideTitle: { color: "#70583a", fontSize: 18, textAlign: "center", fontFamily: "Georgia" },
  cover: { justifyContent: "space-between", paddingLeft: 24, paddingTop: 20, paddingBottom: 18, paddingRight: 18, overflow: "hidden", backfaceVisibility: "hidden", transformOrigin: "left center" },
  frame: { position: "absolute", top: 10, right: 10, bottom: 10, left: 16, borderWidth: 1, borderColor: "#faeccc40", borderRadius: 4 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  edition: { color: "#faecccd9", fontFamily: FONTS.outfitBold, fontSize: 9, letterSpacing: 1.44 },
  version: { color: "#591c13", backgroundColor: "#f6dfac", fontFamily: FONTS.outfitBold, fontSize: 9, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: "hidden" },
  zh: { color: "#fffaf0", fontWeight: "700", fontSize: 24, lineHeight: 30 },
  name: { color: "#faeccce6", marginTop: 6, fontSize: 13, fontFamily: "Georgia" },
  foot: { borderTopWidth: 1, borderTopColor: "#faeccc38", paddingTop: 8 },
  meta: { color: "#faecccd9", fontFamily: FONTS.outfitBold, fontSize: 10 },
  badge: { fontFamily: FONTS.outfitBold, fontSize: 11, letterSpacing: 1.1, color: "#665e50", textTransform: "uppercase" },
  count: { backgroundColor: "#efe6d4", color: "#3d352a", fontFamily: FONTS.outfitBold, fontSize: 11, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, overflow: "hidden" },
  title: { fontFamily: "Georgia", color: "#241f18", fontSize: 24 },
  body: { fontFamily: FONTS.outfit, color: "#5d5547", fontSize: 14, lineHeight: 22 },
  cta: { minHeight: 44, paddingVertical: 13, paddingHorizontal: 18, marginTop: 18, backgroundColor: "#28261f", borderRadius: 99, justifyContent: "center" },
  ctaText: { color: "#fffaf0", fontFamily: FONTS.outfitBold, fontSize: 14, textAlign: "center" },
});
