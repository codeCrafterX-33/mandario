import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  type EntryAnimationsValues,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image as ExpoImage } from "expo-image";
import { assetUrl } from "@/api/client";
import type { ShelfBookItem } from "./BookShelfHero";

const ink = "#175a67",
  sheet = "#f4f2ed",
  muted = "#5a6a6d";
export const coverArt = "/images/mandario/learn-study-painting.webp";

export function volumeCaption(book: ShelfBookItem) {
  return book.stepCount == null
    ? `LEVEL ${book.number}`
    : `LEVEL ${book.number} · ${book.stepCount} OF ${book.totalLessons ?? book.stepCount} LESSONS AVAILABLE`;
}

function reveal(index: number) {
  return (values: EntryAnimationsValues) => {
    "worklet";
    return {
      initialValues: { transform: [{ translateY: values.targetHeight * 1.1 }] },
      animations: {
        transform: [
          {
            translateY: withDelay(
              520 + index * 70,
              withTiming(0, {
                duration: 820,
                easing: Easing.bezier(0.2, 0.8, 0.2, 1),
              }),
            ),
          },
        ],
      },
    };
  };
}

export function BookOverview({
  book,
  brand,
  done,
  reduced,
  close,
  open,
}: {
  book: ShelfBookItem;
  brand?: string;
  done: number;
  reduced: boolean;
  close: () => void;
  open: () => void;
}) {
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const k = Math.min(width * 0.72, 300) / 474;
  const unavailable = book.volume && !book.stepCount;
  const action = book.volume
    ? unavailable
      ? book.stepCount == null ? "LESSON COUNT UNAVAILABLE" : "COMING SOON"
      : `OPEN HSK ${book.number} BOOKSHELF →`
    : done && done === book.stepCount
      ? "REVIEW LESSON / 复习课文 →"
      : done
        ? "CONTINUE LESSON / 继续学习 →"
        : "OPEN LESSON / 开始学习 →";
  const lines = [
    <Text key="sub" style={s.label}>
      {book.pinyin.toUpperCase()} / {book.chinese}
    </Text>,
    <Text key="title" accessibilityRole="header" style={s.title}>
      {book.title}
    </Text>,
    <Text key="meta" style={[s.label, { color: muted }]}>
      {book.volume
        ? volumeCaption(book)
        : `UNIT ${book.unitNumber} / LESSON ${book.number} / ${book.minutes} MIN / ${done}/${book.stepCount} STAMPS`}
    </Text>,
    <Text key="body" style={s.body}>
      {book.subtitle}
      {book.wordCount && book.stepCount && book.questionCount != null
        ? ` You’ll master ${book.wordCount} key words, ${book.stepCount} interactive activities, and ${book.questionCount} situational checks.`
        : ""}
    </Text>,
    book.goals?.length ? (
      <View key="goals">
        {book.goals.map((goal) => (
          <View key={goal} style={{ flexDirection: "row" }}>
            <Text style={[s.goal, { width: 18 }]}> •</Text>
            <Text style={[s.goal, { flex: 1 }]}>{goal}</Text>
          </View>
        ))}
      </View>
    ) : null,
    <Pressable
      key="open"
      accessibilityRole="button"
      disabled={unavailable}
      onPress={open}
      style={s.open}
    >
      <Text style={[s.label, { color: sheet }]}>{action}</Text>
    </Pressable>,
  ];
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingTop: top,
          paddingBottom: bottom + 48,
          paddingHorizontal: 22,
        }}
      >
        <View style={s.brand}>
          <Text style={s.chinese}>{brand}</Text>
          <Text style={s.name}>MANDARIO</Text>
        </View>
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[s.poster, { width: 474 * k, height: 900 * k }]}
        >
          <View
            style={{
              position: "absolute",
              inset: 14 * k,
              borderRadius: 4 * k,
              borderWidth: 2 * k,
              borderColor: ink,
            }}
          />
          <ExpoImage
            source={{ uri: assetUrl(coverArt) }}
            contentFit="cover"
            contentPosition="bottom"
            style={{
              position: "absolute",
              left: 14 * k,
              top: 520 * k,
              width: 446 * k,
              height: 366 * k,
            }}
          />
          <Text
            allowFontScaling={false}
            style={[
              s.label,
              { top: 74 * k, fontSize: 16 * k, letterSpacing: 4 * k },
            ]}
          >
            MANDARIO · VOL {book.number}
          </Text>
          <View
            style={{
              position: "absolute",
              left: 40 * k,
              width: 394 * k,
              top: 155 * k,
              height: 340 * k,
              justifyContent: "center",
              gap: 16 * k,
            }}
          >
            <Text
              allowFontScaling={false}
              adjustsFontSizeToFit
              numberOfLines={2}
              style={[s.copy, { fontSize: 52 * k, lineHeight: 63 * k }]}
            >
              {book.chinese}
            </Text>
            <Text
              allowFontScaling={false}
              adjustsFontSizeToFit
              numberOfLines={2}
              style={{
                color: "#2a707c",
                textAlign: "center",
                fontSize: 22 * k,
                lineHeight: 30 * k,
              }}
            >
              {book.pinyin}
            </Text>
            <Text
              allowFontScaling={false}
              adjustsFontSizeToFit
              numberOfLines={3}
              style={[s.copy, { fontSize: 28 * k, lineHeight: 35 * k }]}
            >
              {book.title}
            </Text>
          </View>
        </View>
        <View style={{ gap: 16 }}>
          {lines.map(
            (line, i) =>
              line && (
                <View key={line.key} style={{ overflow: "hidden" }}>
                  <Animated.View entering={reduced ? undefined : reveal(i)}>
                    {line}
                  </Animated.View>
                </View>
              ),
          )}
        </View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={close}
        style={[s.close, { top: top + 12 }]}
      >
        <Text style={s.label}>CLOSE / 关闭</Text>
      </Pressable>
    </>
  );
}
const s = StyleSheet.create({
  close: {
    position: "absolute",
    left: 14,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#175a67d9",
    backgroundColor: sheet,
  },
  brand: {
    height: 140,
    paddingTop: 64,
    paddingBottom: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  chinese: {
    fontFamily: "Georgia",
    fontWeight: "700",
    fontSize: 21,
    letterSpacing: 1.05,
    color: ink,
  },
  name: { color: ink, fontSize: 9, fontWeight: "600", letterSpacing: 2.7 },
  poster: {
    alignSelf: "center",
    marginTop: 16,
    marginBottom: 24,
    alignItems: "center",
    backgroundColor: "#eae3de",
    borderRadius: 5,
    shadowColor: ink,
    shadowOpacity: 0.16,
    shadowRadius: 44,
    shadowOffset: { width: 0, height: 24 },
    elevation: 6,
  },
  copy: { color: ink, textAlign: "center", fontFamily: "Georgia" },
  label: { fontSize: 10.5, fontWeight: "600", letterSpacing: 0.95, color: ink },
  title: {
    fontFamily: "Georgia",
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -0.95,
    color: "#141414",
  },
  body: {
    fontFamily: "Georgia",
    fontSize: 17,
    lineHeight: 26.35,
    color: "#141414",
  },
  goal: { fontSize: 14, lineHeight: 24.5, color: muted },
  open: {
    alignSelf: "flex-start",
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 22,
    justifyContent: "center",
    backgroundColor: ink,
  },
});
