import React, { useCallback, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { FONTS, LITHO_THEME as theme } from "@/theme/tokens";
import { practice, targets } from "./practice";

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });

export function PracticeWeek({ userId }: { userId: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof practice>>>();
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async (goal?: number) => {
    try {
      setData(await practice(userId, goal ? { goal } : undefined));
      setFailed(false);
      if (goal) setEditing(false);
    } catch {
      setFailed(true);
    }
  }, [userId]);
  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      void refresh();
      const now = new Date();
      clearTimeout(timer);
      timer = setTimeout(update, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
    };
    update();
    const listener = AppState.addEventListener("change", state => { if (state === "active") update(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [refresh]));

  if (failed) return <Pressable accessibilityRole="button" onPress={() => void refresh()}>
    <Text style={s.note}>Daily activity unavailable. Tap to reload.</Text>
  </Pressable>;
  if (!data) return null;
  const { goal, streak, week } = data;
  const count = week[6].count;
  return <View style={s.card}>
    <View style={s.row}>
      <Text style={s.heading}>{count >= goal ? "Goal met" : "Today"} · {count}/{goal}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: editing }} style={s.edit} onPress={() => setEditing(!editing)}>
        <Text style={s.link}>{editing ? "Close" : "Edit goal"}</Text>
      </Pressable>
    </View>
    {editing && <>
      <Text style={s.note}>Choose a daily target. Each lesson activity or review item counts once a day. Practise daily to keep your streak.</Text>
      <View style={s.row}>{targets.map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n + " activities per day"}
        accessibilityState={{ selected: goal === n }} style={[s.option, goal === n && s.selected]} onPress={() => void refresh(n)}>
        <Text style={s.link}>{n}</Text>
      </Pressable>)}</View>
    </>}
    <View style={s.row}>{week.map(({ date, count: total }, i) => {
      const label = i === 6 ? "Today" : weekday.format(date * 86400000);
      return <View key={date} accessible accessibilityLabel={label + ", " + total + " activities"} style={s.day}>
        <Text style={s.label}>{total}</Text>
        <View style={s.track}><View style={[s.fill, { height: `${Math.min(100, total * 100 / goal)}%` }]} /></View>
        <Text style={[s.label, i === 6 && s.link]}>{label}</Text>
      </View>;
    })}</View>
    <Text style={s.note}>{streak ? `${streak}-day streak` : "Start a streak"} · Last 7 days on this device</Text>
  </View>;
}

const s = StyleSheet.create({
  card: { borderRadius: 18, backgroundColor: theme.surface, paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" },
  heading: { color: theme.text, fontFamily: FONTS.serif, fontSize: 25 },
  edit: { minHeight: 44, justifyContent: "center" },
  link: { color: "#ffab84", fontFamily: FONTS.outfitSemiBold },
  note: { fontFamily: FONTS.outfit, color: theme.body, fontSize: 14 },
  option: { minWidth: 52, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  selected: { backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: "#ffab84" },
  day: { alignItems: "center", flex: 1, gap: 5 },
  label: { fontFamily: FONTS.mono, color: theme.body, fontSize: 11 },
  track: { height: 32, width: 12, backgroundColor: theme.border, borderRadius: 6, justifyContent: "flex-end" },
  fill: { backgroundColor: "#ffab84", borderRadius: 6 },
});
