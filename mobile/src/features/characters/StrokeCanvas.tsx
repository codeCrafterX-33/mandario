import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Text as SvgText, Circle, ClipPath, Defs, G, Path, Polyline } from "react-native-svg";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedProps,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { gradeStroke, strokeMotion, type Point } from "./strokeMatch";
import { FONTS, HEADER_TARGET, PAPER_THEME } from "@/theme/tokens";
import { buildXray, inspectXray, type XrayControl, type XraySelection } from "../../../../lib/character-xray";
import { StrokeXrayLayer } from "./StrokeXrayLayer";

export type StrokeData = { strokes: string[]; medians: Point[][]; radStrokes?: number[] };
type Props = {
  data?: StrokeData;
  reference?: string;
  mode: "watch" | "trace" | "write";
  onComplete: (assisted: boolean) => void;
  onPaper: () => void;
  onDrawing: (drawing: boolean) => void;
  caption?: React.ReactNode;
};
const Brush = Animated.createAnimatedComponent(Path);
const Tip = Animated.createAnimatedComponent(Circle);

function Reveal({
  outline,
  points,
  paused,
  single,
  finish,
}: {
  outline: string;
  points: Point[];
  paused: boolean;
  single: boolean;
  finish: () => void;
}) {
  const id = "ink" + useId().replace(/[^a-z0-9]/gi, "");
  const { path, start, length, distances, duration } = useMemo(() => strokeMotion(points), [points]);
  const clock = useSharedValue(0);
  const callback = useRef(finish);
  callback.current = finish;
  const advance = React.useCallback(() => callback.current(), []);
  useEffect(() => {
    if (paused) return;
    const total = duration + (single ? 250 : 370);
    clock.value = withTiming(
      total,
      { duration: Math.max(1, total - clock.value), easing: Easing.linear },
      (done) => {
        if (done) runOnJS(advance)();
      },
    );
    return () => cancelAnimation(clock);
  }, [clock, duration, paused, single, advance]);
  const frame = useDerivedValue(() => {
    const d = ((length + 100) * (1 - Math.cos(Math.PI * Math.min(1, clock.value / duration)))) / 2 - 100;
    let i = 1;
    let visible = d < 0 ? "M" + start[0] + " " + start[1] : path;
    while (i < points.length - 1 && distances[i] < d) {
      visible += " L" + points[i][0] + " " + points[i][1];
      i++;
    }
    const t = d < 0 ? (d + 100) / 100 : (d - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
    const from = d < 0 ? start : points[i - 1];
    const to = d < 0 ? points[0] : points[i];
    const x = from[0] + t * (to[0] - from[0]);
    const y = from[1] + t * (to[1] - from[1]);
    return { d: visible + " L" + x + " " + y, cx: d < 0 ? points[0][0] : x, cy: d < 0 ? points[0][1] : y };
  });
  const brush = useAnimatedProps(() => ({ d: frame.value.d }));
  const tip = useAnimatedProps(() => ({
    cx: frame.value.cx,
    cy: frame.value.cy,
    r: clock.value >= duration ? 0 : 18,
  }));
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={outline} />
        </ClipPath>
      </Defs>
      <Brush
        clipPath={`url(#${id})`}
        fill="none"
        stroke={single ? "#b25a35" : "#204b4b"}
        strokeWidth={200}
        strokeLinecap="round"
        strokeLinejoin="round"
        animatedProps={brush}
      />
      <Tip animatedProps={tip} fill="#b25a35" />
    </>
  );
}

export function StrokeCanvas({
  data = { strokes: [], medians: [] },
  reference,
  mode,
  onComplete,
  onPaper,
  onDrawing,
  caption,
}: Props) {
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(0);
  const [play, setPlay] = useState<"idle" | "playing" | "paused" | "step" | "played">("idle");
  const [notice, setNotice] = useState("");
  const [line, setLine] = useState<Point[]>([]);
  const size = useRef(0);
  const ink = useRef<Point[]>([]);
  const helped = useRef(false);
  const total = data.strokes.length;
  const free = total === 0;
  const [marks, setMarks] = useState<Point[][]>([]);
  const [revealed, setRevealed] = useState(false);
  const watch = mode === "watch";
  const xray = useMemo(() => buildXray(mode, data), [mode, data]);
  const [selection, setSelection] = useState<XraySelection | null>(null);
  const { frame, controls: [guideToggle, ...options], steps } = inspectXray(xray, play, selection);
  const done = !free && count === total;
  const single = play === "step";
  const running = play === "playing" || play === "paused";
  const active = single ? next : count;
  const point = (x: number, y: number): Point => [
    (((x / size.current) * 280 - 21) * 1024) / 238,
    900 - (((y / size.current) * 280 - 21) * 1024) / 238,
  ];
  const clearInk = () => {
    ink.current = [];
    setLine([]);
    onDrawing(false);
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => !frame && !watch && !done && !single,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent: e }) => {
      onDrawing(true);
      ink.current = [point(e.locationX, e.locationY)];
    },
    onPanResponderMove: ({ nativeEvent: e }) => {
      ink.current.push(point(e.locationX, e.locationY));
      setLine([...ink.current]);
    },
    onPanResponderTerminate: clearInk,
    onPanResponderRelease: ({ nativeEvent: e }) => {
      ink.current.push(point(e.locationX, e.locationY));
      if (free) {
        setMarks([...marks, ink.current]);
      } else if (count < total) {
        const result = gradeStroke(ink.current, data.medians[count], {
          index: count, trace: mode === "trace", medians: data.medians,
        });
        if (result.matched) {
          setCount(count + 1);
          setNotice("");
          if (count + 1 === total && mode === "write") onComplete(helped.current);
        } else {
          helped.current = true;
          setNotice(result.backwards
            ? "Right shape. Try that stroke in the other direction."
            : "Try stroke " + (count + 1) + " again.");
        }
      }
      clearInk();
    },
  });
  function button(label: string, press: () => void, disabled = false) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={press}
        style={[s.button, disabled && { opacity: 0.5 }]}
      >
        <Text style={s.action}>{label}</Text>
      </Pressable>
    );
  }
  function inspectionButton(control: XrayControl, disclosure = false) {
    return (
      <Pressable
        key={control.label}
        accessibilityRole="button"
        accessibilityLabel={control.label}
        accessibilityState={{ selected: control.pressed, disabled: control.disabled,
          ...(disclosure && { expanded: control.pressed }) }}
        disabled={control.disabled}
        onPress={() => { if (!ink.current.length) setSelection(control.next); }}
        style={({ pressed }) => [
          s.button, control.pressed && s.selected,
          (pressed || control.disabled) && { opacity: 0.6 },
        ]}
      >
        <Text style={[s.action, control.pressed && s.selectedAction]}>
          {disclosure ? control.label.replace("X-ray", "X‑ray") : control.label}
        </Text>
      </Pressable>
    );
  }
  return (
    <>
      <View
        style={s.grid}
        onLayout={(e) => {
          size.current = e.nativeEvent.layout.width;
        }}
        accessibilityLabel={frame ? "Stroke order guide" : "Character writing grid"}
        {...(frame ? {} : responder.panHandlers)}
      >
        <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 280 280">
          <Path d="M0 0L280 280M280 0L0 280M140 0V280M0 140H280" stroke="#dfdbce" strokeDasharray="4 5" />
          {free && (mode !== "write" || revealed) && (
            <SvgText x="140" y="209" textAnchor="middle" fontSize={190} fill="#8a8778">
              {reference}
            </SvgText>
          )}
          {frame && <StrokeXrayLayer frame={frame} />}
          {!frame && <G transform="translate(21 21) scale(0.232421875 -0.232421875) translate(0 -900)">
            {mode !== "write" && data.strokes.map((d, i) => <Path key={i} d={d} fill="#8a8778" />)}
            {data.strokes.slice(0, count).map((d, i) => (
              <Path key={"done" + i} d={d} fill="#204b4b" />
            ))}
            {(single || running) && (
              <Reveal
                key={active}
                points={data.medians[active]}
                outline={data.strokes[active]}
                single={single}
                paused={play === "paused"}
                finish={() => {
                  if (single) {
                    if (watch) setNext(next + 1);
                    setPlay("idle");
                  } else {
                    setCount(count + 1);
                    if (count + 1 === total) setPlay("played");
                  }
                }}
              />
            )}
            {marks.map((mark, i) => (
              <Polyline
                key={i}
                points={mark.map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke="#9b452f"
                strokeWidth={26}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {line.length > 1 && (
              <Polyline
                points={line.map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke="#9b452f"
                strokeWidth={30}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </G>}
        </Svg>
      </View>
      {mode !== "write" && caption}
      {free ? (
        <View style={s.row}>
          {mode === "write" && !revealed && button("Reveal reference", () => setRevealed(true))}
          {!watch && button("Clear grid", () => setMarks([]))}
        </View>
      ) : (
        <>
          {guideToggle && <View style={s.row}>{inspectionButton(guideToggle, true)}</View>}
          <Text style={s.status} accessibilityLiveRegion="polite">
            {frame?.status || notice ||
              (watch
                ? "Watch the whole character or examine one stroke at a time."
                : done
                  ? mode === "trace"
                    ? "Trace complete. Try the character from memory next."
                    : "Character complete."
                  : `Stroke ${count + 1} of ${total}. ${mode === "trace" ? "Follow the outline." : "Write from memory."}`)}
          </Text>
          <View style={s.row}>
            {options.map(control => inspectionButton(control))}
            {steps.length > 0 && <View style={s.row}>{steps.map(control => inspectionButton(control))}</View>}
            {frame ? null : watch ? (
              <>
                {button(
                  play === "paused" ? "Resume" : running ? "Pause" : done ? "Replay strokes" : "Play strokes",
                  () => {
                    if (!running) {
                      setCount(0);
                      setNext(0);
                      setNotice("");
                    }
                    setPlay(play === "playing" ? "paused" : "playing");
                  },
                  single,
                )}
                {button(
                  next === total ? "Repeat first stroke" : "Show stroke " + (next + 1),
                  () => {
                    setNotice(`Stroke ${(next % total) + 1} of ${total}.`);
                    setCount(0);
                    setNext(next % total);
                    setPlay("step");
                  },
                  running || single,
                )}
              </>
            ) : (
              <>
                {!done &&
                  button(
                    "Hint: show next stroke",
                    () => {
                      helped.current = true;
                      setNext(count);
                      setPlay("step");
                      setNotice("Follow the highlighted direction.");
                    },
                    single,
                  )}
                {button(done ? "Write again" : "Clear grid", () => {
                  setCount(0);
                  setPlay("idle");
                  setNotice("");
                  clearInk();
                })}
                {!done && button("Practise on paper instead", onPaper)}
              </>
            )}
          </View>
        </>
      )}
    </>
  );
}

const s = StyleSheet.create({
  grid: {
    width: "96%",
    aspectRatio: 1,
    alignSelf: "center",
    backgroundColor: "#fcf8ee",
    borderWidth: 1,
    borderColor: "#aaa290",
    borderRadius: 6,
    overflow: "hidden",
  },
  status: { color: "#635f54", fontFamily: FONTS.outfit, fontSize: 15, textAlign: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: "100%" },
  button: {
    padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#d8cfbf",
    maxWidth: "100%", minHeight: HEADER_TARGET, justifyContent: "center",
  },
  selected: { backgroundColor: PAPER_THEME.jade[700], borderColor: PAPER_THEME.jade[700] },
  selectedAction: { color: PAPER_THEME.cardSolid },
  action: { fontFamily: FONTS.outfitSemiBold, color: "#224e41", fontSize: 15 },
});
