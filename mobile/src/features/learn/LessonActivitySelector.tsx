import { useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown } from "lucide-react-native";
import type { LessonStep } from "@/api/types";

export function LessonActivitySelector({ steps, currentIndex, stamps, onSelect, chapterMode = false }: {
  steps: Pick<LessonStep, "id" | "title">[];
  chapterMode?: boolean;
  currentIndex?: number;
  stamps: string[];
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const close = () => setOpen(false);
  const section = chapterMode ? "Chapter" : "Activity";
  const position = (i: number) => `${section} ${i + 1} of ${steps.length}`;
  const current = currentIndex === undefined ? undefined : steps[currentIndex];
  const count = currentIndex === undefined ? "" : position(currentIndex);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={current ? `${count} · ${current.title}` : "Loading activities"}
        accessibilityHint={chapterMode ? "Choose a chapter" : "Choose a lesson activity"}
        accessibilityState={{ expanded: open, disabled: !current }}
        disabled={!current}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.trigger, pressed && s.triggerPressed]}
      >
        <Text style={s.triggerTitle}>
          {current ? <><Text style={s.count}>{count}  ·  </Text>{current.title}</> : "Loading activities…"}
        </Text>
        <ChevronDown size={20} color={paper} />
      </Pressable>
      {open && (
        <Modal visible transparent statusBarTranslucent animationType={reduced ? "none" : "fade"} onRequestClose={close}>
          <View style={[s.overlay, { paddingTop: insets.top + 12 }]}>
            <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={close}
              style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 12), paddingHorizontal: Math.max(insets.left, insets.right, 12) }]}
            >
              <View style={s.header}>
                <Text accessibilityRole="header" style={s.heading}>{chapterMode ? "Chapters" : "Lesson activities"}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close activities" onPress={close} style={s.close}>
                  <Text style={s.closeLabel}>Close</Text>
                </Pressable>
              </View>
              <ScrollView ref={list} style={s.list} contentContainerStyle={s.items} keyboardShouldPersistTaps="handled">
                {steps.map((item, i) => {
                  const selected = i === currentIndex;
                  const earned = stamps.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      accessibilityState={{ selected }}
                      accessibilityValue={{ text: position(i) + (earned ? ", stamp collected" : "") }}
                      onLayout={selected ? ({ nativeEvent: { layout } }) => {
                        list.current?.scrollTo({ y: Math.max(0, layout.y - layout.height), animated: false });
                      } : undefined}
                      onPress={() => {
                        close();
                        if (!selected) onSelect(item.id);
                      }}
                      style={({ pressed }) => [s.item, pressed && s.pressed, selected && s.current]}
                    >
                      <View style={[s.number, selected && s.currentNumber]}>
                        <Text style={[s.index, selected && s.currentIndex]}>{i + 1}</Text>
                      </View>
                      <Text style={[s.title, selected && s.currentTitle]}>{item.title}</Text>
                      {earned && <Check size={20} strokeWidth={2.5} color="#21674f" />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const ink = "#28261f";
const paper = "#fffcf5";
const teal = "#175a67";
const s = StyleSheet.create({
  trigger: { flexDirection: "row", gap: 10, alignItems: "center", minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: ink },
  triggerPressed: { backgroundColor: "#423e32" },
  triggerTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: paper },
  count: { color: "#efd29a", fontSize: 13, fontWeight: "700" },
  overlay: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(16,13,9,0.45)" },
  sheet: { width: "100%", maxWidth: 600, maxHeight: "92%", backgroundColor: paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 12, paddingBottom: 8, borderBottomWidth: 1, borderColor: "#e6dfd0" },
  heading: { flex: 1, fontFamily: Platform?.OS === "android" ? "serif" : "Georgia", fontSize: 24, color: ink },
  close: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "center" },
  closeLabel: { color: teal, fontWeight: "600", fontSize: 15 },
  list: { flexShrink: 1 },
  items: { paddingVertical: 8, gap: 2 },
  item: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  current: { backgroundColor: "#e0efea" },
  pressed: { backgroundColor: "#f2eadb" },
  number: { minWidth: 30, minHeight: 30, paddingHorizontal: 4, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  currentNumber: { backgroundColor: teal },
  index: { fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"], color: "#665e50" },
  currentIndex: { color: paper },
  title: { flex: 1, fontSize: 16, color: ink },
  currentTitle: { fontWeight: "700", color: teal },
});
