import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileCoursesResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Props = { value: string | null; disabled: boolean; onChange: (slug: string | null) => void };

export function NoteLessonPicker({ value, disabled, onChange }: Props) {
  const { userId, getToken } = useMandarioAuth();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(6);
  const courses = useQuery({
    queryKey: ["mobile-courses", userId],
    enabled: open && Boolean(userId),
    queryFn: async () => apiFetch<MobileCoursesResponse>("/api/mobile/courses", { token: await getToken() }),
  });
  const lessons = React.useMemo(() => (courses.data?.tracks ?? []).flatMap(track => track.lessons.map(lesson => ({
    slug: lesson.slug,
    label: track.title + " · " + lesson.number + ". " + lesson.title,
    chinese: lesson.chinese,
  }))), [courses.data]);
  const choice = lessons.find(item => item.slug === value);
  const matches = lessons.filter(item => (item.label + " " + item.chinese + " " + item.slug)
    .toLowerCase().includes(search.trim().toLowerCase()));
  function choose(slug: string | null) {
    onChange(slug);
    setOpen(false);
    setSearch("");
    setLimit(6);
  }
  return <View>
    <Pressable disabled={disabled} accessibilityRole="button" accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)} style={styles.row}>
      <Text style={styles.heading}>Related lesson · {choice?.label ?? value ?? "General study note"} {open ? "−" : "+"}</Text>
    </Pressable>
    {open && <View>
      <TextInput accessibilityLabel="Find a lesson" placeholder="Find a lesson or HSK level" value={search}
        editable={!disabled} onChangeText={text => { setSearch(text); setLimit(6); }} style={styles.search} />
      <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ selected: !value }}
        onPress={() => choose(null)} style={styles.row}>
        <Text style={styles.body}>General study note</Text>
      </Pressable>
      {courses.isLoading ? <Text style={styles.body}>Loading lessons…</Text>
        : courses.isError ? <Pressable accessibilityRole="button" onPress={() => void courses.refetch()}>
          <Text style={styles.heading}>Couldn’t load lessons. Try again</Text>
        </Pressable> : matches.length === 0 && <Text style={styles.body}>No matching lessons.</Text>}
      {matches.slice(0, limit).map(item => <Pressable key={item.slug} accessibilityRole="button"
        accessibilityState={{ selected: value === item.slug }} disabled={disabled}
        onPress={() => choose(item.slug)} style={styles.row}>
        <Text style={value === item.slug ? styles.heading : styles.body}>{item.label}</Text>
      </Pressable>)}
      {matches.length > limit && <Pressable accessibilityRole="button" onPress={() => setLimit(limit + 6)} style={styles.row}>
        <Text style={styles.heading}>More lessons</Text>
      </Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  row: { minHeight: 44, justifyContent: "center" },
  heading: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold },
  body: { color: PAPER_THEME.ink, fontFamily: FONTS.outfit },
  search: { borderWidth: 1, borderRadius: RADII.md, borderColor: PAPER_THEME.borderStrong,
    color: PAPER_THEME.ink, fontFamily: FONTS.outfit, padding: SPACING.md },
});
