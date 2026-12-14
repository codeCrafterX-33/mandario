import { StudyWelcome } from "@/components/StudyWelcome";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { ChevronLeft, ChevronRight, Check, BookOpen, Library } from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileProfileResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { SkeletonBar } from "@/components/ScreenSkeleton";
import { FONTS, HEADER_TARGET, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

const paths = [
  {
    id: "elementary-1",
    title: "Elementary Comprehensive I",
    detail: "A guided course in everyday Mandarin",
    Icon: BookOpen,
  },
  { id: "hsk", title: "Mandario HSK", detail: "Choose a level for your HSK preparation", Icon: Library },
] as const;

const levels = ["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5", "hsk-6"] as const;

const dateLabel = (date: Date) => date.toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" });

function GoalSkeleton({ list }: { list: boolean }) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }}
      accessibilityLabel="Loading your goal" pointerEvents="none" style={{ gap: SPACING.md }}>
      <View style={styles.placeholderHeading}><SkeletonBar w="66%" h={SPACING.xxl} /></View>
      <View style={styles.paths}>
        {[false, true].map(hsk => (
          <View key={String(hsk)} style={styles.path}>
            <SkeletonBar w={SPACING.xxl} h={SPACING.xxl} color={PAPER_THEME.jade[100]} />
            <View style={{ flex: 1, gap: SPACING.sm, paddingVertical: SPACING.xs }}>
              <SkeletonBar w={hsk ? "46%" : "80%"} h={SPACING.lg} />
              <SkeletonBar w="92%" color={PAPER_THEME.border} />
              {hsk && <SkeletonBar w="36%" color={PAPER_THEME.border} />}
            </View>
            <View style={styles.radio} />
          </View>
        ))}
      </View>
      <View style={styles.dateHeader}>
        <SkeletonBar w="30%" h={SPACING.xxl} />
        <SkeletonBar w="16%" />
      </View>
      <View style={{ marginTop: -SPACING.sm }}><SkeletonBar w="24%" h={SPACING.lg} color={PAPER_THEME.jade[100]} /></View>
      <View style={styles.calendar}>
        <View style={styles.placeholderMonth}><SkeletonBar w="38%" h={SPACING.lg} /></View>
        <View style={styles.grid}>
          {!list && Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={styles.placeholderWeekday}><SkeletonBar w={SPACING.lg} h={SPACING.sm} /></View>
          ))}
          {Array.from({ length: days + (list ? 0 : first) }, (_, i) => (
            <View key={i} style={[styles.cell, list && styles.listCell]}>
              {(list || i >= first) && <SkeletonBar w={list ? "55%" : SPACING.lg} color={PAPER_THEME.border} />}
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.primaryBtn, { backgroundColor: PAPER_THEME.border }]}>
        <SkeletonBar w="24%" h={SPACING.xl} />
      </View>
    </View>
  );
}

function GoalCalendar({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (date: string) => void;
}) {
  // Use the learner's local day, then do calendar arithmetic in UTC like the saved date.
  const now = new Date();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const selected = value ? new Date(value + "T00:00:00Z") : null;
  const anchor = selected ?? today;
  const [page, setPage] = useState<Date>();
  const month = page ?? anchor;
  const day = (number: number, offset = 0) =>
    new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, number));
  const first = day(1).getUTCDay();
  const count = day(0, 1).getUTCDate();
  const { width, fontScale = 1 } = useWindowDimensions();
  const list = width / fontScale < 300;

  return (
    <View style={styles.calendar}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={styles.arrow}
          onPress={() => setPage(day(1, -1))}
        >
          <ChevronLeft size={SPACING.xl} color={PAPER_THEME.ink} />
        </Pressable>
        <Text accessibilityLiveRegion="polite" style={styles.month}>
          {month.toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={styles.arrow}
          onPress={() => setPage(day(1, 1))}
        >
          <ChevronRight size={SPACING.xl} color={PAPER_THEME.ink} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {!list &&
          ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((name) => (
            <Text key={name} style={styles.weekday}>
              {name}
            </Text>
          ))}
        {!list && Array.from({ length: first }, (_, i) => <View key={"space" + i} style={styles.cell} />)}
        {Array.from({ length: count }, (_, i) => {
          const date = day(i + 1);
          const iso = date.toISOString().slice(0, 10);
          const active = iso === value;
          const isToday = +date === +today;
          return (
            <Pressable
              key={iso}
              accessibilityRole="button"
              disabled={disabled}
              accessibilityLabel={dateLabel(date) + (isToday ? ", today" : "")}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.cell, list && styles.listCell, pressed && styles.pressed]}
              onPress={() => onChange(iso)}
            >
              <Text style={[styles.day, isToday && styles.today, active && styles.activeDay]}>
                {list
                  ? date.toLocaleDateString("en", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    })
                  : i + 1}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function LearningGoalScreen() {
  const { userId, isLoaded, isSignedIn } = useMandarioAuth();
  if (isLoaded === false || !isSignedIn) {
    return (
      <StudyWelcome
        title="Plan your studies"
        returnTo="/profile/goal"
        invitation="Sign in to choose your path and track your progress. Add a target date if you like."
      >
        <StudioHeader title="Learning Goal" transparent />
      </StudyWelcome>
    );
  }
  return <GoalEditor key={userId} />;
}

function GoalEditor() {
  const { width, fontScale = 1 } = useWindowDimensions();
  const { getToken, isSignedIn, userId } = useMandarioAuth();
  const client = useQueryClient();
  const profileKey = ["mobile-profile", userId];
  const profile = useQuery({
    queryKey: profileKey,
    enabled: isSignedIn,
    refetchOnMount: "always",
    queryFn: async () => apiFetch<MobileProfileResponse>("/api/mobile/profile", { token: await getToken() }),
  });
  const [draft, setDraft] = useState<{ trackId: string; targetDate: string }>();
  const goal = profile.data?.learningGoal;
  const { trackId, targetDate } = draft ?? {
    trackId: goal?.trackId ?? "",
    targetDate: goal?.targetDate ?? "",
  };
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const isHsk = trackId === "hsk" || trackId.startsWith("hsk-");
  const ready = trackId === "elementary-1" || levels.some((level) => level === trackId);
  const [lastLevel, setLastLevel] = useState<string>();
  const choose = (id: string) => {
    if (trackId.startsWith("hsk-")) setLastLevel(trackId);
    setDraft({ trackId: id === "hsk" ? (lastLevel ?? "hsk") : id, targetDate });
    setStatus(null);
  };

  const saveGoal = async () => {
    if (!ready) return;
    if (saving || !isSignedIn || goal === undefined || profile.isError || profile.isFetching) return;
    setSaving(true);
    setStatus(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to save your goal.");
      const result = await apiFetch<{ saved: boolean; learningGoal: MobileProfileResponse["learningGoal"] }>(
        "/api/mobile/profile/goal",
        {
          method: "PUT",
          token,
          body: { trackId, targetDate: targetDate.trim() || null },
        },
      );
      if (result?.saved !== true || !result.learningGoal)
        throw new Error("Couldn’t confirm your goal. Try again.");
      client.setQueryData<MobileProfileResponse>(
        profileKey,
        (current) => current && { ...current, learningGoal: result.learningGoal },
      );
      void client.invalidateQueries({ queryKey: ["mobile-bootstrap"] });
      setDraft(undefined);
      setStatus("Your learning goal is saved.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save goal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View key={fontScale} style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader title="Learning Goal" />
      <ScrollView contentContainerStyle={styles.content}>
        {profile.isLoading ? (
          <GoalSkeleton list={width / fontScale < 300} />
        ) : profile.isError || goal === undefined ? (
          <Pressable accessibilityRole="button" onPress={() => void profile.refetch()}>
            <Text style={styles.status}>Couldn’t load your goal. Try again</Text>
          </Pressable>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.heading}>
              Choose your learning path
            </Text>
            <View style={styles.paths}>
              {paths.map(({ id, title, detail, Icon }) => {
                const selected = id === "hsk" ? isHsk : trackId === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityLabel={title}
                    accessibilityState={{ checked: selected }}
                    disabled={saving}
                    onPress={() => {
                      if (!selected) choose(id);
                    }}
                    style={({ pressed }) => [
                      styles.path,
                      selected && styles.activePath,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Icon
                      size={SPACING.xxl}
                      color={id === "hsk" ? PAPER_THEME.vermilion[600] : PAPER_THEME.jade[700]}
                      accessible={false}
                    />
                    <View style={styles.caption}>
                      <Text style={styles.pathTitle}>{title}</Text>
                      <Text style={styles.optional}>{detail}</Text>
                    </View>
                    <View style={[styles.radio, selected && styles.selected]}>
                      {selected && (
                        <Check size={SPACING.lg} color={PAPER_THEME.cardSolid} accessible={false} />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {isHsk && (
              <>
                <Text accessibilityRole="header" style={styles.heading}>
                  Choose your HSK level
                </Text>
                <View style={styles.courses}>
                  {levels.map((t) => {
                    const selected = trackId === t;
                    const label = t.replace("-", " ").toUpperCase();
                    return (
                      <Pressable
                        key={t}
                        accessibilityLabel={label}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        disabled={saving}
                        onPress={() => choose(t)}
                        style={({ pressed }) => [
                          styles.course,
                          width / fontScale < 350 && styles.wide,
                          selected && styles.selected,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.label, selected && styles.white]}>{label}</Text>
                        {selected && (
                          <Check size={SPACING.lg} color={PAPER_THEME.cardSolid} accessible={false} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            <View style={styles.dateHeader}>
              <Text accessibilityRole="header" style={styles.heading}>
                Target date
              </Text>
              {targetDate ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  style={styles.clear}
                  onPress={() => {
                    setDraft({ trackId, targetDate: "" });
                    setStatus(null);
                  }}
                >
                  <Text style={styles.clearLabel}>Clear date</Text>
                </Pressable>
              ) : (
                <Text style={styles.optional}>Optional</Text>
              )}
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.date}>
              {targetDate ? dateLabel(new Date(targetDate + "T00:00:00Z")) : "No deadline"}
            </Text>
            <GoalCalendar
              value={targetDate}
              disabled={saving}
              onChange={(date) => {
                setDraft({ trackId, targetDate: date });
                setStatus(null);
              }}
            />
            {status ? (
              <Text accessibilityLiveRegion="polite" style={styles.status}>
                {status}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryBtn,
                (pressed || !ready || saving || profile.isFetching) && styles.pressed,
              ]}
              onPress={saveGoal}
              disabled={!ready || saving || profile.isFetching}
            >
              <Text style={[styles.label, styles.white]}>{saving ? "Saving…" : "Save goal"}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: HEADER_TARGET,
  },
  heading: { fontFamily: FONTS.serif, fontSize: 28, color: PAPER_THEME.ink },
  placeholderHeading: { minHeight: SPACING.xxxl, justifyContent: "center" },
  placeholderMonth: { height: HEADER_TARGET, alignItems: "center", justifyContent: "center" },
  placeholderWeekday: { width: "14.2857%", height: SPACING.xxl, alignItems: "center", justifyContent: "center" },
  paths: { gap: SPACING.sm },
  path: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.lg,
    backgroundColor: PAPER_THEME.cardSolid,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.md,
  },
  activePath: { backgroundColor: PAPER_THEME.jade[50], borderColor: PAPER_THEME.jade[600] },
  caption: { flex: 1, gap: SPACING.xs },
  pathTitle: { fontFamily: FONTS.outfitSemiBold, fontSize: 16, color: PAPER_THEME.ink },
  radio: {
    width: SPACING.xxl,
    height: SPACING.xxl,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
  },
  courses: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  course: {
    flexBasis: "30%",
    flexGrow: 1,
    minHeight: HEADER_TARGET,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.sm,
    gap: SPACING.xs,
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
  },
  wide: { flexBasis: "100%" },
  selected: { backgroundColor: PAPER_THEME.jade[700] },
  label: {
    fontFamily: FONTS.outfitSemiBold,
    fontSize: 16,
    flexShrink: 1,
    textAlign: "center",
    color: PAPER_THEME.ink,
  },
  white: { color: PAPER_THEME.cardSolid },
  dateHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: HEADER_TARGET,
    marginTop: SPACING.xs,
  },
  clear: { minHeight: HEADER_TARGET, justifyContent: "center" },
  clearLabel: { fontFamily: FONTS.outfitMedium, color: PAPER_THEME.vermilion[600], fontSize: 15 },
  optional: { fontFamily: FONTS.outfit, color: PAPER_THEME.muted, fontSize: 15 },
  date: {
    marginTop: -SPACING.md,
    fontFamily: FONTS.outfitMedium,
    color: PAPER_THEME.jade[700],
    fontSize: 16,
  },
  calendar: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
  },
  row: { flexDirection: "row", alignItems: "center" },
  arrow: { width: HEADER_TARGET, height: HEADER_TARGET, justifyContent: "center", alignItems: "center" },
  month: {
    flex: 1,
    textAlign: "center",
    fontFamily: FONTS.outfitSemiBold,
    color: PAPER_THEME.ink,
    fontSize: 17,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: {
    width: "14.2857%",
    paddingVertical: SPACING.xs,
    textAlign: "center",
    fontFamily: FONTS.outfitMedium,
    color: PAPER_THEME.muted,
    fontSize: 14,
  },
  cell: { width: "14.2857%", minHeight: 44, justifyContent: "center", alignItems: "center" },
  listCell: { width: "50%" },
  day: {
    fontFamily: FONTS.outfit,
    fontSize: 16,
    color: PAPER_THEME.ink,
    textAlign: "center",
    minWidth: 36,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.pill,
    overflow: "hidden",
  },
  today: { color: PAPER_THEME.vermilion[600], fontFamily: FONTS.outfitBold, textDecorationLine: "underline" },
  activeDay: {
    backgroundColor: PAPER_THEME.jade[700],
    color: PAPER_THEME.cardSolid,
    textDecorationLine: "none",
  },
  pressed: { opacity: 0.65 },
  status: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: PAPER_THEME.ink },
  primaryBtn: {
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    padding: SPACING.lg,
    alignItems: "center",
    minHeight: HEADER_TARGET,
  },
});
