import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming,
  type FrameInfo, type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import type { MobileVocabularyItem } from "@/api/types";
import { FONTS, SPACING } from "@/theme/tokens";
import {
  carouselDrag, carouselPalette, carouselPose, carouselRadius, carouselStep, carouselWindow, wrappedOffset,
} from "../../../../lib/vocabulary-carousel";

type Props = {
  edgeWidth?: number;
  items: MobileVocabularyItem[];
  activeIndex: number;
  revealed: boolean;
  showPinyin: boolean;
  reduced: boolean;
  onFlip: () => void;
  onMove: (by: number) => void;
};

export function VocabularyFlashcardCarousel({
  edgeWidth, items, activeIndex, revealed, showPinyin, reduced, onFlip, onMove,
}: Props) {
  const { width } = useWindowDimensions();
  const narrow = width <= 640;
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const stageWidth = measuredWidth || edgeWidth || width - 2 * SPACING.xl - 2;
  const cardWidth = narrow ? Math.min(stageWidth * 0.82, 356) : Math.min(stageWidth * 0.7, 420);
  const minHeight = narrow ? Math.max(192, Math.min(280, width * 0.62)) : Math.max(290, Math.min(330, width * 0.29));
  const radius = carouselRadius(stageWidth, narrow);
  const count = items.length;
  const cards = useMemo(() => carouselWindow(items, activeIndex), [items, activeIndex]);
  const collection = items[0]?.id + ":" + items.at(-1)?.id + ":" + count;
  const previous = useRef({ collection, activeIndex });
  const position = useSharedValue(activeIndex);
  const target = useSharedValue(activeIndex);
  const dragging = useSharedValue(false);
  const touchDown = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    if (reduced || previous.current.collection !== collection ||
      Math.abs(wrappedOffset(activeIndex - previous.current.activeIndex, count)) > 1) {
      position.set(activeIndex);
    }
    previous.current = { collection, activeIndex };
    dragging.set(false);
    target.set(activeIndex);
  }, [activeIndex, collection, count, dragging, position, reduced, target]);

  const ticker = useFrameCallback(useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    "worklet";
    const from = position.get();
    const to = target.get();
    if (from === to) return;
    position.set(carouselStep(from, to, count, Math.min(50, timeSincePreviousFrame ?? 1000 / 60) / 1000, dragging.get()));
  }, [count, dragging, position, target]), false);
  useFocusEffect(useCallback(() => {
    ticker.setActive(!reduced && count > 1);
    return () => ticker.setActive(false);
  }, [count, reduced, ticker]));

  const gesture = useMemo(() => {
    // A single nonmoving hit surface separates dragging from activating a card.
    const tap = Gesture.Tap().maxDistance(7).onEnd(({ x }, success) => {
      if (!success) return;
      const gap = (stageWidth - cardWidth) / 2;
      if (x < gap || x > stageWidth - gap) {
        // At two cards the web window only has a left neighbor.
        if (count > 2 || (count === 2 && x < gap)) runOnJS(onMove)(x < gap ? -1 : 1);
      } else {
        runOnJS(onFlip)();
      }
    });
    if (count < 2) return tap;
    const pan = Gesture.Pan()
      .maxPointers(1)
      .activeOffsetX([-7, 7])
      .failOffsetY([-9, 9])
      .onBegin(({ absoluteX, absoluteY }) => {
        // iOS resets translationX at activation. Count the whole short swipe.
        touchDown.set({ x: absoluteX, y: absoluteY });
      })
      .onUpdate(({ absoluteX }) => {
        if (reduced) return;
        dragging.set(true);
        target.set(activeIndex + carouselDrag(absoluteX - touchDown.get().x, stageWidth));
      })
      .onEnd(({ absoluteX, absoluteY, velocityX }, success) => {
        const start = touchDown.get();
        const dx = absoluteX - start.x;
        const distance = Math.abs(dx);
        const horizontal = distance > Math.abs(absoluteY - start.y);
        const flick = distance >= 12 && Math.sign(dx) * velocityX >= 350;
        dragging.set(false);
        target.set(activeIndex);
        if (success && horizontal && (distance >= 24 || flick)) {
          const direction = dx < 0 ? 1 : -1;
          if (!reduced) target.set(activeIndex + direction);
          runOnJS(onMove)(direction);
        }
      });
    return Gesture.Exclusive(pan, tap);
  }, [activeIndex, cardWidth, count, dragging, onFlip, onMove, reduced, stageWidth, target, touchDown]);

  return (
    <GestureDetector gesture={gesture}>
      <View testID="vocabulary-carousel-stage" style={[styles.stage, !edgeWidth && styles.insetStage, { minHeight }]}
        onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
        {cards.map(({ index, item }) => {
          const selected = index === activeIndex;
          const distance = wrappedOffset(index - activeIndex, count);
          return <Card key={item.id} item={item} index={index} count={count} position={position} radius={radius}
            narrow={narrow} width={cardWidth} viewport={width} selected={selected} revealed={selected && revealed}
            showPinyin={showPinyin} reduced={reduced} visible={Math.abs(distance) < 2.55}
            activate={selected ? onFlip : () => onMove(distance)} />;
        })}
      </View>
    </GestureDetector>
  );
}

type CardProps = Pick<Props, "showPinyin" | "reduced" | "revealed"> & {
  item: MobileVocabularyItem;
  index: number;
  count: number;
  radius: number;
  position: SharedValue<number>;
  narrow: boolean;
  width: number;
  viewport: number;
  selected: boolean;
  visible: boolean;
  activate: () => void;
};

function Card({ item, index, count, radius, position, narrow, width, viewport, selected, visible, revealed,
  showPinyin, reduced, activate }: CardProps) {
  const flip = useSharedValue(0);
  useEffect(() => {
    const angle = revealed ? 180 : 0;
    flip.set(reduced || !selected ? angle : withTiming(angle, { duration: 280, easing: Easing.bezier(0, 0, 0.58, 1) }));
  }, [flip, reduced, revealed, selected]);

  const placement = useAnimatedStyle(() => {
    const offset = wrappedOffset(index - position.get(), count);
    const { x, z, radians, scale, opacity, zIndex } = carouselPose(offset, radius, narrow);
    // RN has no translateZ. Project the web stage's centered 1350px camera
    // after translateX(x) translateZ(z) rotateY(-angle) scale(scale).
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return { opacity, zIndex, transform: [{ matrix: [
      cos * scale, 0, sin * scale, -sin * scale / 1350,
      0, scale, 0, 0,
      -sin, 0, cos, -cos / 1350,
      x, 0, z, 1 - z / 1350,
    ] }] };
  });
  const front = useAnimatedStyle(() => ({
    transform: [{ perspective: 1350 }, { rotateY: flip.get() + "deg" }],
    opacity: flip.get() < 90 ? 1 : 0,
  }));
  const back = useAnimatedStyle(() => ({
    transform: [{ perspective: 1350 }, { rotateY: flip.get() - 180 + "deg" }],
    opacity: flip.get() >= 90 ? 1 : 0,
  }));
  const palette = carouselPalette(item.hskLevel);
  const accent = { color: palette.accent };
  const size = Math.min(Math.max(57.6, Math.min(96, viewport * 0.12)),
    Math.max(32, (width - 34) * 0.97 / Math.max(3, Array.from(item.hanzi).length)));
  const face = [styles.face, { backgroundColor: palette.start, minHeight: width / (narrow ? 1.5 : 1.55) }];
  return (
    <Animated.View style={[{ width }, !selected && styles.neighbor, placement]}>
      <View accessible={visible} accessibilityRole="button" accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? "yes" : "no-hide-descendants"}
        accessibilityLabel={item.hanzi + (showPinyin ? ", " + item.pinyin : "") +
          (revealed ? ", " + item.english + ", hide meaning" : selected ? ", reveal meaning" : ", select flashcard")}
        accessibilityState={{ selected, expanded: revealed }}
        onAccessibilityTap={activate} accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={({ nativeEvent }) => { if (nativeEvent.actionName === "activate") activate(); }}>
        <Animated.View style={[...face, revealed && styles.overlay, front]}>
          <Paper level={item.hskLevel} />
          <View style={styles.labels}>
            <Text style={styles.label}>MANDARIO · HSK {item.hskLevel}</Text>
            <Text style={[styles.label, styles.detail]}>{item.partOfSpeech ?? "VOCABULARY"}</Text>
          </View>
          <View style={styles.word}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.hanzi, { fontSize: size }]}>{item.hanzi}</Text>
            {showPinyin && <Text style={[styles.pinyin, accent]}>{item.pinyin}</Text>}
          </View>
          <View style={[styles.labels, styles.divider]}>
            <Text style={styles.label}>Recall the meaning</Text>
            <Text style={[styles.label, styles.detail]}>{selected ? "Activate to reveal" : "Choose this card"}</Text>
          </View>
        </Animated.View>
        {selected && <Animated.View style={[...face, !revealed && styles.overlay, back]}>
          <Paper level={item.hskLevel} />
          <View style={styles.labels}>
            <Text style={styles.label}>Meaning</Text>
            <Text style={[styles.label, styles.detail]}>HSK {item.hskLevel}</Text>
          </View>
          <View>
            <Text style={styles.english}>{item.english}</Text>
            {item.exampleHanzi && <View style={[styles.divider, styles.example]}>
              <Text style={styles.exampleText}>{item.exampleHanzi}</Text>
              {showPinyin && item.examplePinyin && <Text style={[styles.examplePinyin, accent]}>{item.examplePinyin}</Text>}
              {!!item.exampleEnglish && <Text style={styles.translation}>{item.exampleEnglish}</Text>}
            </View>}
          </View>
          <View style={[styles.labels, styles.divider]}>
            <Text style={styles.label}>{item.hanzi}</Text>
            <Text style={[styles.label, styles.detail]}>Activate to return</Text>
          </View>
        </Animated.View>}
      </View>
    </Animated.View>
  );
}

const Paper = React.memo(function Paper({ level }: { level: number }) {
  const { start, end, accent, glow } = carouselPalette(level);
  const id = useId().replace(/[^a-z0-9]/gi, "");
  return <View pointerEvents="none" style={styles.overlay}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id + "ink"} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor={start} /><Stop offset="1" stopColor={end} />
        </LinearGradient>
        <RadialGradient id={id + "glow"} cx="86%" cy="16%" rx="56%" ry="84%">
          <Stop offset="0" stopColor={accent} stopOpacity={glow} /><Stop offset="1" stopColor={accent} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={id + "sheen"} cx="50%" cy="50%" rx="29%" ry="44%">
          <Stop offset="0" stopColor="#fff" stopOpacity={0.2} /><Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={"url(#" + id + "ink)"} />
      <Rect width="100%" height="100%" fill={"url(#" + id + "glow)"} />
      <Rect width="100%" height="100%" fill={"url(#" + id + "sheen)"} />
    </Svg>
  </View>;
});

const styles = StyleSheet.create({
  stage: { backgroundColor: "#070707", alignItems: "center", justifyContent: "center", overflow: "hidden",
    paddingVertical: 14 },
  insetStage: { borderTopLeftRadius: 17, borderTopRightRadius: 17 },
  neighbor: { position: "absolute" },
  overlay: { ...StyleSheet.absoluteFillObject },
  face: { borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", overflow: "hidden",
    backfaceVisibility: "hidden", justifyContent: "space-between", gap: 10, padding: SPACING.lg },
  labels: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACING.md },
  label: { flexShrink: 1, fontFamily: FONTS.monoBold, fontSize: 9, letterSpacing: 0.7, textTransform: "uppercase", color: "#fff" },
  detail: { color: "rgba(255,255,255,0.76)", textAlign: "right" },
  word: { alignItems: "center", gap: SPACING.sm },
  hanzi: { color: "#fff", fontWeight: "800", textAlign: "center" },
  pinyin: { textAlign: "center", fontFamily: FONTS.outfitBold, fontSize: 16, letterSpacing: 0.6 },
  divider: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)", paddingTop: 9 },
  english: { fontFamily: FONTS.outfitBold, textAlign: "center", color: "#fff", fontSize: 20 },
  example: { gap: 4, marginTop: 10 },
  exampleText: { textAlign: "center", color: "#fff", fontSize: 16, fontWeight: "800" },
  examplePinyin: { textAlign: "center", fontSize: 13, fontFamily: FONTS.outfitBold },
  translation: { textAlign: "center", color: "rgba(255,255,255,0.86)", fontFamily: FONTS.outfit, fontSize: 13 },
});
