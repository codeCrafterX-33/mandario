import React from "react";
import { AppState, StyleSheet } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import {
  useAnimatedProps, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import Animated from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import glyphPoints from "./glyphPoints.json";
import { homeParticleScene, HOME_SCRUB_SECONDS, projectHomeParticle, type HomeParticleScene } from "./lithoMotion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const colors = ["#c47a52", "#ce946e", "#d9b892"];
const strokeWidths = [0.8, 1.13, 1.47];
const opacity = [0.34, 0.51, 0.72];

const seeds = Array.from({ length: glyphPoints[0].length / 2 }, (_, i) => {
  const frac = (x: number) => x - Math.floor(x);
  const theta = frac(i * 0.61803398875) * 2 * Math.PI;
  const radius = 0.3 + 0.7 * frac(i * 0.754877666);
  return [radius * Math.cos(theta), radius * Math.sin(theta), (frac(i * 0.56984029) - 0.5) * 0.45,
    0.25 + 0.75 * frac(i * 0.452361)] as const;
});
const dust = Array.from({length: 60}, (_, i) => {
  const frac = (x: number) => x - Math.floor(x);
  return [frac(i * .618033988 + .23), frac(i * .754877666 + .51)] as const;
});

function BackgroundDust({ scene }: { scene: SharedValue<HomeParticleScene> }) {
  const props = useAnimatedProps(() => {
    const f = scene.value;
    let d = "";
    for (let i = 0; i < dust.length; ++i) {
      const [x, y] = dust[i];
      const drift = i / 7 + f.elapsed / 2;
      const px = x * f.width + (f.reduced ? 0 : Math.sin(drift) * 5);
      const py = y * f.height + (f.reduced ? 0 : Math.cos(drift) * 5);
      d += `M${Math.round(px * 10) / 10} ${Math.round(py * 10) / 10}h.1`;
    }
    return { d, strokeOpacity: f.reduced ? 0.09 : 0.12 + Math.sin(f.elapsed * 0.6) * .035 };
  });
  return <AnimatedPath animatedProps={props} fill="none" stroke="#d9b892" strokeWidth={1} strokeLinecap="round" />;
}

function GlyphLayer({ layer, scene }: { layer: number; scene: SharedValue<HomeParticleScene> }) {
  const props = useAnimatedProps(() => {
    const f = scene.value;
    const from = glyphPoints[f.stage], to = glyphPoints[f.stage + 1];
    let d = "";
    for (let i = layer; i < seeds.length; i += colors.length) {
      const [x, y] = projectHomeParticle(f, from[i * 2], from[i * 2 + 1], to[i * 2], to[i * 2 + 1], seeds[i]);
      d += `M${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}h.1`;
    }
    const shimmer = f.reduced ? 0 : 0.08 * Math.sin(f.elapsed * 0.6 + layer * 1.9);
    return { d, strokeOpacity: (opacity[layer] + shimmer) * (1 - f.wave * 0.3) };
  });
  return <AnimatedPath animatedProps={props} fill="none" stroke={colors[layer]} strokeWidth={strokeWidths[layer]} strokeLinecap="round" />;
}

export function LithoParticleGlyph({ scroll, width, height, range, maxScroll, forcedReduced }: {
  scroll: SharedValue<number>; width: number; height: number; range: number; maxScroll: number;
  forcedReduced?: boolean;
}) {
  const reducedAtStartup = useReducedMotion();
  const reduced = forcedReduced ?? reducedAtStartup;
  const focused = useIsFocused();
  const [appState, setAppState] = React.useState(AppState.currentState);
  const elapsed = useSharedValue(0);
  const currentScroll = useSharedValue(0);
  const previousFrame = useSharedValue(-1);
  const ticker = useFrameCallback(({ timestamp }) => {
    const last = previousFrame.value;
    if (last < 0) {
      previousFrame.value = timestamp;
      return;
    }
    if (timestamp - last < 1000 / 30 - 1) return;
    const seconds = Math.min(0.1, (timestamp - last) / 1000);
    previousFrame.value = timestamp;
    elapsed.value += seconds;
    const destination = Math.max(0, Math.min(maxScroll, scroll.value));
    const delta = destination - currentScroll.value;
    currentScroll.value = Math.abs(delta) < 0.25 ? destination
      : currentScroll.value + delta * (1 - Math.exp(-5 * seconds / HOME_SCRUB_SECONDS));
  }, false);
  const active = focused && !reduced && (appState == null || appState === "active");

  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", setAppState);
    return () => subscription.remove();
  }, []);

  React.useEffect(() => {
    ticker.setActive(active);
    return () => {
      ticker.setActive(false);
      previousFrame.value = -1;
    };
  }, [active, ticker, previousFrame]);

  const scene = useDerivedValue(() => homeParticleScene({
    scroll: currentScroll.value, elapsed: elapsed.value, width, height, range, maxScroll, reduced,
  }));
  return (
    <Animated.View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
        <BackgroundDust scene={scene} />
        {colors.map((color, layer) => <GlyphLayer key={color} layer={layer} scene={scene} />)}
      </Svg>
    </Animated.View>
  );
}
