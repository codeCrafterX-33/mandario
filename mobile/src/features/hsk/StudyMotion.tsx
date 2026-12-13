import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

const steam = [
  "M1340 770 C1320 745 1356 726 1338 696 C1328 678 1336 662 1347 650",
  "M1370 768 C1393 740 1354 720 1373 692 C1383 677 1382 661 1374 649",
  "M1355 768 C1340 748 1370 729 1356 708 C1347 695 1354 680 1360 672",
];

function Detail({
  clock,
  index,
  kind,
}: {
  clock: SharedValue<number>;
  index: number;
  kind: "steam" | "petal" | "mote" | "cloud";
}) {
  const petal = kind === "petal";
  const vapor = kind === "steam";
  const style = useAnimatedStyle(() => {
    if (kind === "cloud")
      return {
        transform: [
          {
            translateX: 1.3 - 10.5 * Math.cos((clock.value * Math.PI) / 12000),
          },
        ],
      };
    const t = vapor
      ? ((clock.value + 1700 * index) % 3800) / 3800
      : ((clock.value + 3000 * index) % 9000) / 9000;
    const x = petal ? t : (1 - Math.cos(t * Math.PI)) / 2;
    return {
      opacity: interpolate(
        t,
        petal
          ? [0, 0.15, 0.8, 1]
          : vapor
            ? [0, 0.3, 0.65, 1]
            : [0, 0.35, 0.7, 1],
        [
          0,
          petal ? 0.65 : vapor ? 0.72 : 0.6,
          vapor ? 0.5 : petal ? 0.45 : 0.25,
          0,
        ],
      ),
      transform: [
        { translateX: x * (petal ? -58 : vapor ? 4 : 18) },
        { translateY: petal ? 195 * x : vapor ? 2 - 19 * x : 8 - 32 * x },
        { rotate: (petal ? 110 * x : 0) + "deg" },
      ],
    };
  });
  if (vapor || kind === "cloud")
    return (
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg width="100%" height="100%" viewBox="0 0 1536 1024">
          <Path
            fill={vapor ? "none" : "#f9f4e9"}
            stroke={vapor ? "#95745e" : "none"}
            strokeWidth={7 - index}
            strokeLinecap="round"
            d={
              vapor
                ? steam[index]
                : "M945 190 C928 190 927 171 944 168 C945 150 970 146 982 159 C996 147 1016 156 1017 169 C1041 164 1050 189 1028 192 Z"
            }
          />
        </Svg>
      </Animated.View>
    );
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: petal ? 9 : 4,
          height: petal ? 6 : 4,
          borderRadius: 4,
          backgroundColor: petal ? "#dba8a6" : "#fff4d6",
          left: `${(petal ? [82, 89, 76] : [53, 74, 87])[index]}%`,
          top: `${(petal ? [10, 18, 6] : [25, 37, 22])[index]}%`,
        },
        style,
      ]}
    />
  );
}
export function StudyMotion({
  level,
  playing,
}: {
  level: number;
  playing: boolean;
}) {
  const clock = useSharedValue(0);
  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    clock.value += timeSincePreviousFrame ?? 0;
  }, false);
  useEffect(() => {
    frame.setActive(playing);
    return () => frame.setActive(false);
  }, [playing, frame]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {level === 2 && <Detail kind="cloud" clock={clock} index={0} />}
      {[0, 1, 2].map((index) => (
        <React.Fragment key={index}>
          <Detail kind="mote" clock={clock} index={index} />
          {(level === 2 || level === 4) && (
            <Detail
              kind={level === 2 ? "steam" : "petal"}
              clock={clock}
              index={index}
            />
          )}
        </React.Fragment>
      ))}
    </View>
  );
}
