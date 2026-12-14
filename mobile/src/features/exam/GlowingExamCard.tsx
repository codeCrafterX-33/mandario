import React, { useEffect, useId, useRef, useState } from "react";
import { AppState, Image, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useIsFocused } from "@react-navigation/native";
import { PAPER_THEME, SPACING } from "@/theme/tokens";
import { currentExamLotus, forgetExamLotus, lotusAsset, warmExamLotus } from "./examLotus";
import { lotusFrame } from "./examLotusFrame.generated";

// Keep the smaller hero. Both full-screen PNGs are lossless decodes of the
// corresponding web artwork, for UIKit's native static image path.
export const examLandscape = require("../../../assets/exam-intro-landscape.webp");
const landscape = require("../../../assets/exam-intro-landscape-native.png");
const FIRST_FRAME = -1;

// Leave a band of the lotus visible below the fixed header without taking
// space from the actions on short displays or at larger Dynamic Type sizes.
export function useExamEntryTopSpace() {
  const { width, height, fontScale = 1 } = useWindowDimensions();
  const compact = height < 740 || width > height || fontScale > 1.2;
  return compact ? SPACING.xxxl : SPACING.xxxl + SPACING.xxl;
}

// Control Center may obscure a screen without changing its navigation focus.
// Keep the current pixels until a replacement native view actually loads.
function usePaintingLayers(attempt: boolean) {
  const focused = useIsFocused();
  const sequence = useRef(0);
  // The first frame rides in the JS bundle. Use the existing atomic layer
  // swap on every mount, not just the first visit or an iOS interruption.
  const [layers, setLayers] = useState(() => attempt ? [0] : [FIRST_FRAME, 0]);
  useEffect(() => {
    if (!focused || Platform.OS !== "ios") return;
    let obscured = AppState.currentState === "inactive" || AppState.currentState === "background";
    const sub = AppState.addEventListener("change", state => {
      if (state === "inactive" || state === "background") obscured = true;
      if (state !== "active" || !obscured) return;
      obscured = false;
      const next = ++sequence.current;
      setLayers(([current]) => [current, next]);
    });
    return () => sub.remove();
  }, [focused]);

  const finish = (id: number, loaded: boolean) => setLayers(current =>
    current[1] === id ? [loaded ? id : current[0]] : current);
  return { layers, finish };
}

// Position the image view itself instead of offsetting a mask inside it.
// The outer frame clips the right edge in portrait; landscape stays centered.
export const ExamPainting = React.memo(function ExamPainting({ attempt = false }: { attempt?: boolean }) {
  const { width, height } = useWindowDimensions();
  const [lotus, setLotus] = useState(currentExamLotus);
  useEffect(() => {
    if (attempt || lotus) return;
    let mounted = true;
    void warmExamLotus().then(source => { if (mounted) setLotus(source); });
    return () => { mounted = false; };
  }, [attempt, lotus]);
  const art = Image.resolveAssetSource(attempt ? landscape : lotusAsset);
  const coverWidth = height > width ? Math.max(width, height * art.width / art.height) : width;
  const { layers, finish } = usePaintingLayers(attempt);
  return (
    <View testID={attempt ? "exam-attempt-painting" : "exam-overview-painting"} pointerEvents="none" accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.clip]}>
      {layers.map((id, index) => {
        const source = attempt ? landscape : id === FIRST_FRAME ? lotusFrame : lotus;
        return source ? <Image key={id} source={source} resizeMode="cover" fadeDuration={0} accessible={false}
          testID={id === FIRST_FRAME ? "exam-lotus-first-frame" : undefined}
          style={[s.backdrop, { width: coverWidth, opacity: index ? 0 : attempt ? 0.7 : 0.78 }]}
          onLoad={index ? () => finish(id, true) : undefined}
          onError={index ? () => {
            if (!attempt) forgetExamLotus(source);
            finish(id, false);
          } : undefined} /> : null;
      })}
      <View style={[StyleSheet.absoluteFill, attempt ? s.timedPineWash : s.wash]} />
    </View>
  );
});

// Match components/exam/GlowingExamCard's default gradient, without animating
// the exam preflight or introducing a second press target around its controls.
const rim = ["#FF3D77", "#FFB1CE", "#FF9D3C"];
const radius = 40;

export function GlowingExamCard({ children, testID = "exam-overview-card" }: React.PropsWithChildren<{ testID?: string }>) {
  const id = "exam" + useId().replace(/[^a-z0-9]/gi, "");
  return (
    <View style={s.card} testID={testID}>
      <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, s.surface]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0" stopColor={rim[0]} />
              <Stop offset="0.45" stopColor={rim[1]} />
              <Stop offset="1" stopColor={rim[2]} />
            </LinearGradient>
          </Defs>
          {/* Half the stroke is outside the viewport, leaving a 3pt rim. */}
          <Rect width="100%" height="100%" rx={radius} stroke={`url(#${id})`} strokeWidth={6} fill="#1A1A1C" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

function paperWash(midpointAlpha: string) {
  const paper = PAPER_THEME.bg;
  return "linear-gradient(180deg, " + paper + "bd 0%, " + paper + "bd 15%, " + paper + midpointAlpha + " 42%, " + paper + "bd 100%)";
}

const s = StyleSheet.create({
  clip: { overflow: "hidden" },
  backdrop: { position: "absolute", left: 0, top: 0, height: "100%" },
  // The lotus keeps the original 74% paper wash thinning to 8%.
  wash: { experimental_backgroundImage: paperWash("14") },
  // The web phone layout uses 70% pine ink through 22% paper. Soften the
  // band under the clock and question count, not the painted lower corners.
  timedPineWash: {
    experimental_backgroundImage: `linear-gradient(180deg, ${PAPER_THEME.bg}70 0%, ${PAPER_THEME.bg}bd 10%, ${PAPER_THEME.bg}bd 21%, ${PAPER_THEME.bg}38 34%, ${PAPER_THEME.bg}38 100%)`,
  },
  card: {
    backgroundColor: "#1A1A1C", borderRadius: radius, padding: SPACING.xxl, gap: SPACING.lg,
    shadowColor: rim[0], shadowOpacity: 0.32, shadowRadius: SPACING.xl, shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  surface: { borderRadius: radius, overflow: "hidden" },
});
