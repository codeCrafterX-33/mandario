import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { ArrowLeft, ArrowRight, Hand, Play } from "lucide-react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  cancelAnimation,
  measure,
  runOnJS,
  runOnUI,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type EntryAnimationsValues,
  type ExitAnimationsValues,
  type FrameInfo,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, Line, LinearGradient, Pattern, Rect, Stop } from "react-native-svg";
import { useIsFocused } from "@react-navigation/native";
import { BookOverview, coverArt, volumeCaption } from "./BookOverview";
import { assetUrl } from "@/api/client";
import {
  advanceShelf, bookPose, faceMatrix, mod, selectShelfBook, shelfCoverBounds, shelfDistance, shelfReveal, shelfWindow,
  smoothstep, type ShelfDimensions,
} from "./shelfMath";

export type ShelfBookItem = {
  slug: string;
  number: number;
  unitNumber: number;
  title: string;
  chinese: string;
  pinyin: string;
  minutes?: number;
  subtitle?: string;
  goals?: readonly string[];
  wordCount?: number;
  questionCount?: number;
  volume?: boolean;
  totalLessons?: number;
  stepCount?: number;
  color?: "coral" | "blue" | "jade" | "amber";
};

type Props = {
  lessons: ShelfBookItem[];
  initialSlug?: string;
  lastStudiedSlug?: string;
  topBadge?: string;
  brandZh?: string;
  liveBadge?: string;
  notebooks?: boolean;
  volumes?: boolean;
  progress?: Record<string, string[]>;
  onSelectLesson: (slug: string) => void;
};


const COVER = "#eae3de";
const INK = "#175a67";
const SHEET = "#f4f2ed";
const SPINES = { blue: INK, coral: "#7e3328", jade: "#205242", amber: "#7c4c17" };
const CAPTION_EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const CAPTION_TIMING = { duration: 650, easing: CAPTION_EASE };

function SwipeHint({ reduced }: { reduced: boolean }) {
  const offset = useSharedValue(0);
  const hand = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  useEffect(() => {
    offset.value = 0;
    if (reduced) return;
    const easing = Easing.bezier(.42, 0, .58, 1);
    offset.value = withRepeat(withSequence(
      withTiming(-28, { duration: 350, easing }),
      withTiming(28, { duration: 700, easing }),
      withTiming(0, { duration: 350, easing }),
    ), 3);
    return () => cancelAnimation(offset);
  }, [offset, reduced]);
  return (
    <View style={styles.hint} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={hand}><Hand size={23} color="#fff8ec" /></Animated.View>
      <Text style={styles.hintText}>Swipe left or right</Text>
    </View>
  );
}

function Caption({ label, style, direction, reduced }: {
  label: string;
  style: React.ComponentProps<typeof Text>["style"];
  direction: SharedValue<number>;
  reduced: boolean;
}) {
  const enter = ({ targetHeight }: EntryAnimationsValues) => {
    "worklet";
    return {
      initialValues: { transform: [{ translateY: targetHeight * 1.05 * direction.value }] },
      animations: { transform: [{ translateY: withTiming(0, CAPTION_TIMING) }] },
    };
  };
  const exit = ({ currentHeight }: ExitAnimationsValues) => {
    "worklet";
    return {
      initialValues: { transform: [{ translateY: 0 }] },
      animations: { transform: [{ translateY: withTiming(-currentHeight * 1.05 * direction.value, CAPTION_TIMING) }] },
    };
  };
  return (
    <View style={styles.captionMask} collapsable={false}>
      <Animated.Text key={label} entering={reduced ? undefined : enter} exiting={reduced ? undefined : exit} style={style}>
        {label}
      </Animated.Text>
    </View>
  );
}

const HIDDEN_FACE = { zIndex: 0, opacity: 0, transform: [{ scale: 0 }] };

// The two books trading accessibility focus should not repaint the image
// and SVG gradient when they cross halfway through a turn.
const CoverArt = React.memo(function CoverArt() {
  return (
    <View pointerEvents="none" style={styles.coverArt}>
      <ExpoImage source={{ uri: assetUrl(coverArt) }} contentFit="cover" contentPosition="bottom" style={StyleSheet.absoluteFill} />
      <Svg height={42} width="100%" style={styles.artGradient}>
        <Defs>
          <LinearGradient id="coverFade" x2="0" y2="1">
            <Stop offset="0" stopColor={COVER} />
            <Stop offset="1" stopColor={COVER} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#coverFade)" />
      </Svg>
    </View>
  );
});

const BookFaces = React.memo(function BookFaces({ lesson, dims, copies, radius, index, position, stamp, lastStudied, active, onPress }: {
  lesson: ShelfBookItem;
  dims: ShelfDimensions;
  copies: number;
  radius: number;
  index: number;
  position: SharedValue<number>;
  stamp: string;
  lastStudied: boolean;
  active: boolean;
  onPress: (index: number) => void;
}) {
  // A stable null prevents Reanimated from waking downstream style worklets
  // for offstage books. Only the two turning covers need shading or a matrix.
  const pose = useDerivedValue(() => {
    const distance = shelfDistance(index, position.value, copies);
    return Math.abs(distance) > radius ? null : bookPose(distance, dims);
  });
  const turning = useDerivedValue(() => {
    const p = pose.value;
    return p && p.open > 0.0001 ? p : null;
  });
  const spine = useAnimatedStyle(() => {
    const p = pose.value;
    if (!p || p.open >= 0.9999) return HIDDEN_FACE;
    // Closed spines are parallel and never overlap. Don't re-sort every
    // sibling at each quarter-step; depth order matters only during a turn.
    return { zIndex: p.open === 0 ? 1 : p.layer * 2, opacity: 1, transform: [{ matrix: faceMatrix(p, dims, false) }] };
  });
  const cover = useAnimatedStyle(() => {
    const p = turning.value;
    if (!p) return HIDDEN_FACE;
    return { zIndex: p.layer * 2 + 1, opacity: 1, transform: [{ matrix: faceMatrix(p, dims, true) }] };
  });
  const spineShade = useAnimatedStyle(() => ({ opacity: (turning.value?.open ?? 0) * 0.52 }));
  const coverShade = useAnimatedStyle(() => ({ opacity: (1 - (turning.value?.open ?? 0)) * 0.48 }));
  const press = () => onPress(index);

  return (
    <>
      <Animated.View style={[styles.face, { width: dims.spine, height: dims.height }, spine]}>
        <Pressable accessible={!active} accessibilityRole="button" accessibilityLabel={lesson.title} onPress={press} style={[styles.spine, { backgroundColor: SPINES[lesson.color ?? "blue"] }]}>
          <Text style={styles.spineNumber}>{lesson.number}</Text>
          <Text style={styles.spineTitle}>{Array.from(lesson.chinese).join("\n")}</Text>
          <Text style={styles.spineBadge}>{lesson.volume ? "HSK" : "U"}{lesson.unitNumber}</Text>
          <Animated.View pointerEvents="none" style={[styles.shade, spineShade]} />
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.face, { width: dims.depth, height: dims.height }, cover]}>
        <Pressable accessible={active} accessibilityRole="button"
          accessibilityLabel={`Preview ${lesson.title}${active && lastStudied ? ", Last studied" : ""}`}
          onPress={press} style={styles.cover}>
          {lastStudied && (
            <Text accessible={false} numberOfLines={1} adjustsFontSizeToFit style={styles.lastStudied}>LAST STUDIED</Text>
          )}
          <Text style={styles.coverKicker}>{lesson.volume ? "HSK" : "MANDARIO"} · VOL {lesson.number}</Text>
          <Text style={[styles.coverChinese, { fontSize: Math.min(28, dims.depth * 0.13) }]}>{lesson.chinese}</Text>
          <Text style={styles.coverPinyin}>{lesson.pinyin}</Text>
          <Text style={styles.coverTitle}>{lesson.title}</Text>
          {stamp ? <Text style={styles.stamp}>{stamp}</Text> : null}
          <CoverArt />
          <Animated.View pointerEvents="none" style={[styles.shade, coverShade]} />
        </Pressable>
      </Animated.View>
    </>
  );
});

type HintPhase = "waiting" | "visible" | "done";

export function BookShelfHero(props: Props) {
  // Resolving the resumed book remounts the wheel, not the hint's lifetime.
  const [hint, setHint] = useState<HintPhase>("waiting");
  useEffect(() => {
    if (hint !== "visible") return;
    const timer = setTimeout(() => setHint("done"), 5500);
    return () => clearTimeout(timer);
  }, [hint]);
  if (!props.lessons.length) return null;
  const initialIndex = Math.max(0, props.lessons.findIndex(item => item.slug === props.initialSlug));
  return <Shelf key={`${props.lessons[0].slug}:${initialIndex}`} {...props} initialIndex={initialIndex} hint={hint} setHint={setHint} />;
}

function Shelf({ lessons, initialIndex, lastStudiedSlug, topBadge, brandZh, liveBadge, notebooks, volumes, progress, onSelectLesson, hint, setHint }: Props & {
  initialIndex: number;
  hint: HintPhase;
  setHint: React.Dispatch<React.SetStateAction<HintPhase>>;
}) {
  const { width, height } = useWindowDimensions();
  const count = lessons.length;
  const compact = width < 768;
  const bookHeight = notebooks
    ? compact ? Math.max(185, Math.min(width * .58, height * .37, 265)) : Math.max(235, Math.min(width * .29, height * .36, 330))
    : compact ? Math.min(width * .61, height * .4) : Math.min(width * .30, height * .44, 370);
  const dims = useMemo(() => ({
    height: bookHeight,
    spine: bookHeight * (notebooks ? 0.112 : 142 / 840),
    depth: bookHeight * (notebooks ? 0.64 : 474 / 900) * (width < 768 ? 1.15 : 1),
    gap: bookHeight * 0.032,
  }), [bookHeight, notebooks, width]);
  const { copies, radius, mounted } = shelfWindow(count, width, dims);

  const position = useSharedValue(initialIndex);
  const target = useSharedValue(initialIndex);
  const anchor = useSharedValue(initialIndex);
  const startX = useSharedValue(0);
  const dragging = useSharedValue(false);
  const suppressClick = useSharedValue(false);
  const direction = useSharedValue(1);
  const [activeCopy, setActiveCopy] = useState(initialIndex);
  const [preview, setPreview] = useState<ShelfBookItem>();
  const previewPhase = useSharedValue<"idle" | "showing" | "closing">("idle");
  const previewOrigin = useSharedValue<ReturnType<typeof shelfCoverBounds> | null>(null);
  const stage = useAnimatedRef<View>();
  const opening = useSharedValue(0);
  const previewEase = Easing.bezier(0.76, 0, 0.18, 1);
  const reduced = useReducedMotion();
  const focused = useIsFocused();

  const hintEligible = compact && count > 1 && focused;
  const nextCheck = useSharedValue(0);
  const revealHint = React.useCallback(() => {
    setHint(current => current === "waiting" ? "visible" : current);
  }, [setHint]);
  // Keep the same UI-thread clock when a new caption or badge renders.
  const ticker = useFrameCallback(React.useCallback(({ timeSincePreviousFrame, timestamp }: FrameInfo) => {
    "worklet";
    // Observe the shelf itself, not the whole page above it. Only measure
    // until the first eligible intersection, on the existing UI-thread tick.
    if (hintEligible && hint === "waiting" && timestamp >= nextCheck.value) {
      nextCheck.value = timestamp + 150;
      const bounds = measure(stage);
      if (bounds && bounds.height > 0) {
        const visibleHeight = Math.min(height, bounds.pageY + bounds.height) - Math.max(0, bounds.pageY);
        if (visibleHeight >= bounds.height * .35) runOnJS(revealHint)();
      }
    }
    if (position.value === target.value) return;
    position.value = advanceShelf(position.value, target.value, timeSincePreviousFrame ?? 16, dragging.value, reduced);
    if (!dragging.value && Math.abs(position.value) > copies * 4) {
      const offset = Math.trunc(position.value / copies) * copies;
      position.value -= offset;
      target.value -= offset;
    }
  }, [hintEligible, hint, nextCheck, stage, height, revealHint, position, target, dragging, reduced, copies]), false);
  useEffect(() => {
    ticker.setActive(focused);
    return () => ticker.setActive(false);
  }, [focused, ticker]);

  useAnimatedReaction(
    () => mod(Math.round(position.value), copies),
    (current, previous) => {
      if (current === previous) return;
      direction.value = target.value >= position.value ? 1 : -1;
      runOnJS(setActiveCopy)(current);
    },
  );

  const pan = useMemo(() => Gesture.Pan()
    .enabled(count > 1)
    .activeOffsetX([-5, 5])
    .failOffsetY([-10, 10])
    .onBegin(({ absoluteX }) => {
      suppressClick.value = false;
      anchor.value = target.value;
      startX.value = absoluteX;
    })
    .onStart(({ absoluteX }) => {
      dragging.value = true;
      // iOS zeroes translationX at activation. Use the whole movement from
      // pointer-down, including the first frame past the 5pt threshold.
      target.value = anchor.value - (absoluteX - startX.value) / (dims.spine + dims.gap);
      // Native Pressable can still fire on release after a short drag.
      // Keep the guard through finalization, until the next pointer down.
      suppressClick.value = true;
    })
    .onUpdate(({ absoluteX }) => {
      target.value = anchor.value - (absoluteX - startX.value) / (dims.spine + dims.gap);
    })
    .onFinalize(() => {
      if (!dragging.value) return;
      target.value = Math.round(target.value);
      dragging.value = false;
    }), [anchor, count, dims, dragging, startX, suppressClick, target]);

  const ringScale = useDerivedValue(() => previewPhase.value !== "idle" ? 0
    : smoothstep(1 - Math.abs(target.value - position.value) * 3));
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: ringScale.value }] }));
  const active = lessons[activeCopy % count];
  const done = progress?.[active.slug]?.length ?? 0;
  const action = !done ? "START" : done === active.stepCount ? "REVIEW" : "CONTINUE";
  const unavailable = volumes && !active.stepCount;
  const tabs = useMemo(() => {
    const units = new Map<number, ShelfBookItem[]>();
    for (const lesson of lessons) {
      const unit = units.get(lesson.unitNumber);
      if (unit) unit.push(lesson);
      else units.set(lesson.unitNumber, [lesson]);
    }
    return Array.from(units, ([unit, books]) => ({
      unit,
      index: lessons.indexOf(books[0]),
      title: volumes ? `HSK ${unit}` : `UNIT ${unit} · L${books[0].number}–${books.at(-1)?.number}`,
    }));
  }, [lessons, volumes]);

  const selectUnit = (index: number) => runOnUI(() => {
    "worklet";
    if (previewPhase.value !== "idle") return;
    target.value = selectShelfBook(target.value, index, count);
  })();
  const step = (delta: number) => runOnUI(() => {
    "worklet";
    if (previewPhase.value !== "idle" || dragging.value || suppressClick.value) return;
    target.value = Math.round(target.value) + delta;
  })();
  const openIndex = React.useCallback((index: number) => {
    const lesson = lessons[index % count];
    if (notebooks) onSelectLesson(lesson.slug);
    else setPreview(lesson);
  }, [lessons, count, notebooks, onSelectLesson]);
  const coverBounds = React.useCallback(() => {
    "worklet";
    const bounds = measure(stage);
    return bounds ? shelfCoverBounds(position.value, dims, bounds) : null;
  }, [dims, position, stage]);
  // Resolve taps where the wheel actually is, not against a possibly stale
  // React caption. Only the button outside the gesture area bypasses drag suppression.
  const pressBook = useMemo(() => runOnUI((index: number | null, inStage = true) => {
    "worklet";
    if (previewPhase.value !== "idle" || dragging.value || (inStage && suppressClick.value)) return;
    const nearest = Math.round(position.value);
    if (index !== null && index !== mod(nearest, copies)) {
      target.value = Math.round(position.value + shelfDistance(index, position.value, copies));
      return;
    }
    target.value = nearest;
    if (!notebooks) {
      previewPhase.value = "showing";
      previewOrigin.value = coverBounds() ?? {
        left: width * .35, right: width * .65, top: height * .25, bottom: height * .75,
      };
      opening.value = 0;
    }
    runOnJS(openIndex)(mod(nearest, copies));
  }), [copies, position, target, dragging, suppressClick, notebooks, openIndex, previewPhase, previewOrigin, coverBounds, opening, width, height]);

  const reveal = useDerivedValue(() => shelfReveal(previewOrigin.value, width, height, opening.value));
  const previewFrame = useAnimatedStyle(() => reveal.value.frame);
  const previewContent = useAnimatedStyle(() => reveal.value.content);
  const show = () => runOnUI(() => {
    "worklet";
    if (previewPhase.value === "showing") {
      opening.value = withTiming(1, { duration: reduced ? 0 : 950, easing: previewEase });
    }
  })();
  const dismiss = () => runOnUI(() => {
    "worklet";
    if (previewPhase.value !== "showing") return;
    previewPhase.value = "closing";
    // A turn may have settled during the preview. Re-read the cover for the
    // return trip, unless reversing the opening in flight.
    if (opening.value === 1) previewOrigin.value = coverBounds() ?? previewOrigin.value;
    opening.value = withTiming(0, { duration: reduced ? 0 : 760, easing: previewEase }, (finished) => {
      if (!finished) return;
      previewPhase.value = "idle";
      runOnJS(setPreview)(undefined);
    });
  })();

  // Short tracks fit in one fixed ring: no mounting, reordering or image
  // loading as the index crosses a seam. Long tracks retain a bounded window.
  const first = mounted === copies ? 0 : activeCopy - Math.floor(mounted / 2);
  const slots = useMemo(() => Array.from({ length: mounted }, (_, i) => mod(first + i, copies)), [first, mounted, copies]);
  const caption = active.pinyin ? `${active.pinyin.toUpperCase()} / ${active.chinese}` : active.chinese;

  return (
    <View style={[styles.hero, volumes && styles.darkHero]}>
      <ExpoImage source={{ uri: assetUrl(coverArt) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, styles.wash, volumes && styles.darkWash]} pointerEvents="none" />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <Pattern id="shelfGrid" width={32} height={32} patternUnits="userSpaceOnUse">
            <Line x1="0" x2="32" y1="0" y2="0" stroke="#175a6714" />
            <Line x1="0" x2="0" y1="0" y2="32" stroke="#175a6714" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shelfGrid)" />
      </Svg>
      <View style={styles.metaRow}>
        <Text style={[styles.labelBox, volumes && styles.darkLabel]}>{topBadge ?? "ELEMENTARY COMPREHENSIVE I"}</Text>
        {liveBadge ? <Text style={[styles.labelBox, volumes && styles.darkLabel]}>{liveBadge}</Text> : null}
      </View>
      <Text style={[styles.brand, volumes && styles.darkTitle]}>{brandZh ?? "发展汉语 · 初级综合"}</Text>
      <Text style={[styles.brandEdition, volumes && styles.darkText]}>MANDARIO TEXTBOOK SHELF</Text>

      <View style={styles.tabs}>
        <Pressable style={[styles.tab, volumes && styles.darkTab]} accessibilityRole="button" onPress={() => selectUnit(0)}>
          <Text style={[styles.controlLabel, volumes && styles.darkText]}>ALL / 全部</Text>
        </Pressable>
        {tabs.map(({ unit, index, title }) => {
          const isActive = unit === active.unitNumber;
          return (
            <Pressable key={unit} accessibilityRole="button" accessibilityState={{ selected: isActive }} style={[styles.tab, volumes && styles.darkTab, isActive && styles.selected]} onPress={() => selectUnit(index)}>
              <Text style={[styles.controlLabel, volumes && styles.darkText, isActive && styles.selectedLabel]}>{title}</Text>
            </Pressable>
          );
        })}
      </View>

      <GestureDetector gesture={pan}>
        <View ref={stage} collapsable={false} style={[styles.stage, { height: dims.height + 84 }]}
          onTouchStart={hint === "done" ? undefined : () => setHint("done")}>
          {slots.map((index) => {
            const lesson = lessons[index % count];
            const stamp = volumes ? (lesson.stepCount == null ? "" : lesson.stepCount === 0 ? "COMING SOON" : `${lesson.stepCount}/${lesson.totalLessons ?? lesson.stepCount} LESSONS`) : notebooks ? "" : lesson.stepCount
              ? `${progress?.[lesson.slug]?.length ?? 0}/${lesson.stepCount} STAMPS`
              : lesson.minutes ? `${lesson.minutes} MIN` : "";
            return <BookFaces key={index} lesson={lesson} dims={dims} copies={copies} radius={radius} index={index} position={position}
              stamp={stamp} lastStudied={lesson.slug === lastStudiedSlug} active={index === mod(activeCopy, copies)} onPress={pressBook} />;
          })}
          <Animated.View style={[styles.ring, { marginLeft: -dims.depth / 2 - 28, marginTop: dims.height * 0.36 - 22 }, ring]}>
            <Pressable style={styles.circle} onPress={() => pressBook(null)} accessibilityRole="button" accessibilityLabel="Preview selected lesson">
              <Play color={INK} size={18} fill={INK} />
            </Pressable>
          </Animated.View>
          {count > 1 && <>
            <Pressable style={[styles.circle, styles.arrow, { left: 6 }]} onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel={volumes ? "Previous HSK level" : "Previous lesson"}>
              <ArrowLeft color={INK} size={18} />
            </Pressable>
            <Pressable style={[styles.circle, styles.arrow, { right: 6 }]} onPress={() => step(1)} accessibilityRole="button" accessibilityLabel={volumes ? "Next HSK level" : "Next lesson"}>
              <ArrowRight color={INK} size={18} />
            </Pressable>
          </>}
          {hintEligible && hint === "visible" && <SwipeHint reduced={reduced} />}
        </View>
      </GestureDetector>
      <View style={styles.captions}>
        <Caption label={active.title} style={[styles.title, volumes && styles.darkTitle]} direction={direction} reduced={reduced} />
        <Caption label={caption} style={[styles.controlLabel, volumes && styles.darkText]} direction={direction} reduced={reduced} />
        <Caption label={volumes ? volumeCaption(active) : `UNIT ${active.unitNumber} · LESSON ${active.number}${active.minutes ? ` · ${active.minutes} MIN` : ""}`} style={[styles.captionMeta, volumes && styles.darkText]} direction={direction} reduced={reduced} />
      </View>
      {!notebooks && (
        <View style={styles.actions}>
          <Pressable style={[styles.cta, volumes && styles.darkTab]} onPress={() => pressBook(null, false)} accessibilityRole="button"><Text style={[styles.controlLabel, volumes && styles.darkText]}>{volumes ? "PREVIEW LEVEL / 预览" : "PREVIEW CHAPTER / 预览"}</Text></Pressable>
          <Pressable style={[styles.cta, styles.selected]} disabled={unavailable} accessibilityState={{ disabled: unavailable }}
            onPress={() => onSelectLesson(active.slug)} accessibilityRole="button">
            <Text style={[styles.controlLabel, styles.selectedLabel]}>
              {volumes ? active.stepCount == null ? "LESSON COUNT UNAVAILABLE" : unavailable ? "COMING SOON" : `OPEN HSK ${active.number} BOOKSHELF →` : `${action} LESSON ${active.number} →`}
            </Text>
          </Pressable>
        </View>
      )}

      <Modal
        visible={Boolean(preview)}
        animationType="none"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={dismiss}
        onShow={show}
      >
        {preview && (
          <Animated.View style={[styles.preview, previewFrame]}>
            <Animated.View style={[StyleSheet.absoluteFill, previewContent]}>
              <BookOverview book={preview} brand={brandZh} reduced={reduced}
                done={progress?.[preview.slug]?.length ?? 0} close={dismiss}
                open={() => {
                  cancelAnimation(opening);
                  previewPhase.value = "idle";
                  setPreview(undefined);
                  onSelectLesson(preview.slug);
                }} />
            </Animated.View>
          </Animated.View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: "#f2eadb", overflow: "hidden", paddingTop: 20, paddingBottom: 36, borderBottomWidth: 1, borderBottomColor: "#175a672e" },
  darkHero: { backgroundColor: "#120f0b", borderBottomColor: "#d9b57444" },
  darkWash: { backgroundColor: "#120f0bec" },
  darkTitle: { color: "#fffaf0" },
  darkText: { color: "#cbb792" },
  darkLabel: { color: "#f6efe0", borderColor: "#d9b57455", backgroundColor: "#fffaf00a" },
  darkTab: { borderColor: "#d9b57455" },
  wash: { backgroundColor: "#f8f4e9b8" },
  metaRow: { paddingHorizontal: 14, flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between", marginBottom: 12 },
  labelBox: { borderWidth: 1, borderColor: INK, color: INK, fontSize: 10, paddingHorizontal: 10, paddingVertical: 4, fontWeight: "600", letterSpacing: 0.9 },
  brand: { fontFamily: "Georgia", color: INK, textAlign: "center", fontSize: 17, fontWeight: "700", letterSpacing: 0.8 },
  brandEdition: { color: INK, textAlign: "center", fontSize: 9, fontWeight: "600", letterSpacing: 2.7, marginTop: 5, marginBottom: 24 },
  tabs: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", paddingHorizontal: 18, marginBottom: 12 },
  tab: { height: 25, borderWidth: 1, borderColor: INK, paddingHorizontal: 11, justifyContent: "center", marginRight: -1, marginBottom: -1 },
  selected: { backgroundColor: INK },
  selectedLabel: { color: SHEET },
  controlLabel: { fontSize: 10, color: INK, fontWeight: "600", letterSpacing: 0.9, textAlign: "center" },
  stage: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  hint: { position: "absolute", bottom: "10%", zIndex: 204, alignSelf: "center", alignItems: "center", gap: 5, paddingHorizontal: 15, paddingVertical: 9, borderWidth: 1, borderColor: "#81725e", borderRadius: 14, backgroundColor: "#211b14" },
  hintText: { color: "#fff8ec", fontWeight: "600", fontSize: 12, lineHeight: 17 },
  face: { position: "absolute", backfaceVisibility: "hidden" },
  spine: { flex: 1, alignItems: "center", justifyContent: "space-between", borderRadius: 3, overflow: "hidden", borderWidth: 1, borderColor: "#0003", paddingVertical: 14 },
  spineNumber: { color: COVER, fontSize: 11, fontWeight: "700" },
  spineTitle: { color: COVER, textAlign: "center", fontFamily: "Georgia", fontSize: 14, lineHeight: 16, maxHeight: "68%" },
  spineBadge: { color: COVER, fontSize: 9, fontWeight: "700", borderColor: "#eae3deb3", borderWidth: 1, borderRadius: 2, paddingVertical: 2, paddingHorizontal: 5 },
  cover: { flex: 1, alignItems: "center", borderRadius: 3, overflow: "hidden", backgroundColor: COVER, borderWidth: 1, borderColor: INK, paddingTop: 11, gap: 4 },
  lastStudied: {
    overflow: "hidden", borderRadius: 999, paddingVertical: 4, paddingHorizontal: 9, maxWidth: "96%",
    color: "#fffaf0", backgroundColor: INK, fontSize: 10, lineHeight: 13, fontWeight: "700", letterSpacing: 0.6,
  },
  coverKicker: { fontSize: 7, color: INK, fontWeight: "700", letterSpacing: 1.1 },
  coverChinese: { color: INK, textAlign: "center", fontFamily: "Georgia", marginTop: 5, paddingHorizontal: 4 },
  coverPinyin: { fontSize: 9, color: "#2a707c", textAlign: "center", paddingHorizontal: 6 },
  coverTitle: { color: INK, fontFamily: "Georgia", fontSize: 11, textAlign: "center", paddingHorizontal: 6 },
  stamp: { color: INK, fontSize: 7, fontWeight: "700", letterSpacing: 0.8, borderWidth: 1, borderColor: "#175a6773", borderRadius: 14, paddingVertical: 3, paddingHorizontal: 8, backgroundColor: "#ffffff73" },
  coverArt: { marginTop: "auto", height: "44%", flexShrink: 1, alignSelf: "stretch" },
  artGradient: { position: "absolute", top: 0, left: 0 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000" },
  ring: { position: "absolute", top: "50%", left: "50%", zIndex: 203 },
  circle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "#175a6759", backgroundColor: "#edebe6d9", alignItems: "center", justifyContent: "center" },
  arrow: { position: "absolute", zIndex: 202 },
  captions: { alignItems: "center", gap: 8, marginTop: 10, paddingHorizontal: 14 },
  captionMask: { overflow: "hidden", alignSelf: "stretch" },
  title: { color: "#141414", fontFamily: "Georgia", fontSize: 24, textAlign: "center" },
  captionMeta: { color: "#5a6a6d", fontSize: 10, fontWeight: "600", letterSpacing: 0.9, textAlign: "center" },
  actions: { flexDirection: "row", justifyContent: "center", gap: 12, flexWrap: "wrap", marginTop: 18, paddingHorizontal: 12 },
  cta: { minHeight: 36, borderColor: INK, borderWidth: 1, paddingHorizontal: 12, justifyContent: "center" },
  preview: { ...StyleSheet.absoluteFillObject, backgroundColor: SHEET, overflow: "hidden" },
});
