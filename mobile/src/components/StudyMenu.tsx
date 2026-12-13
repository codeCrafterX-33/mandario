import React, { useState } from "react";
import { Modal, NativeModules, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, SlideInRight, useReducedMotion } from "react-native-reanimated";
import {
  BookOpen,
  Brain,
  ChevronRight,
  ClipboardList,
  Headphones,
  Home,
  Layers,
  ListChecks,
  Menu,
  PenLine,
  Settings,
  User,
  X,
  BarChart3,
  NotebookPen,
  Library,
} from "lucide-react-native";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { FONTS } from "@/theme/tokens";

const groups = [
  [
    "Learn",
    [
      ["Home", "/(tabs)", Home],
      ["Learn Chinese", "/(tabs)/learn", BookOpen],
      ["Listening Lab", "/learn/hsk/listening", Headphones],
      ["Character Lab", "/learn/characters", PenLine],
      ["Vocabulary", "/(tabs)/vocabulary", Layers],
    ],
  ],
  [
    "Practice",
    [
      ["HSK Exams", "/(tabs)/exams", ClipboardList],
      ["Quizzes", "/quizzes", ListChecks],
      ["Quick Review", "/learn/quick-review", Brain],
      ["Lesson Revision", "/learn/revision", Library],
    ],
  ],
  [
    "Your learning",
    [
      ["Your progress", "/profile/progress", BarChart3],
      ["Learning goal", "/profile/goal", ClipboardList],
      ["Review queue", "/profile/review", ListChecks],
      ["Study notes", "/profile/notes", NotebookPen],
    ],
  ],
  [
    "Account",
    [
      ["Profile", "/(tabs)/profile", User],
      ["Account settings", "/profile/settings", Settings],
    ],
  ],
] as const;

export function StudyMenu({ color = "#29261f" }: { color?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { isSignedIn } = useMandarioAuth();
  const current = (href: string) => (href.replace("/(tabs)", "") || "/") === pathname;
  const close = () => setOpen(false);
  const go = (href: string) => {
    close();
    if (!current(href)) router.push(href);
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        accessibilityState={{ expanded: open }}
        style={s.icon}
        onPress={() => setOpen(true)}
      >
        <Menu color={color} size={24} />
      </Pressable>
      {open && (
        <Modal visible transparent statusBarTranslucent onRequestClose={close} animationType="none">
          <Animated.View
            entering={reduced ? undefined : FadeIn.duration(160)}
            style={[StyleSheet.absoluteFill, { backgroundColor: "#0e0b0766" }]}
          >
            <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={close} />
          </Animated.View>
          <Animated.View
            entering={reduced ? undefined : SlideInRight.duration(230)}
            style={[s.drawer, { paddingTop: insets.top + 8 }]}
            accessibilityViewIsModal
          >
            <View style={s.header}>
              <Pressable
                style={s.profile}
                accessibilityRole="button"
                accessibilityLabel="Learning Dashboard"
                onPress={() => go("/learn/dashboard")}
              >
                <BarChart3 color="#f5ead9" size={22} />
                <Text numberOfLines={1} style={s.name}>
                  Learning Dashboard
                </Text>
                <ChevronRight size={16} color="#f5ead9" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={close} style={s.icon}>
                <X size={23} color="#f5ead9" />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
              {__DEV__ && (
                <Pressable accessibilityRole="button" style={s.link} onPress={() => {
                  close();
                  requestAnimationFrame(() => require("expo-dev-client").openMenu());
                }}>
                  <Settings color="#ffae8d" size={19} />
                  <Text style={s.label}>Open developer menu</Text>
                </Pressable>
              )}
              {__DEV__ && NativeModules.EXDevLauncherExtension?.navigateToLauncherAsync && (
                <Pressable accessibilityRole="button" style={s.link} onPress={() => {
                  close();
                  requestAnimationFrame(() => NativeModules.EXDevLauncherExtension.navigateToLauncherAsync());
                }}>
                  <Home color="#ffae8d" size={19} />
                  <Text style={s.label}>Open development launcher</Text>
                </Pressable>
              )}
              {groups.filter(([section]) => isSignedIn || section !== "Your learning").map(([section, links]) => (
                <View key={section}>
                  <Text accessibilityRole="header" style={s.section}>
                    {section.toUpperCase()}
                  </Text>
                  {section === "Account" && !isSignedIn ? (
                    <Pressable accessibilityRole="button" style={s.link} onPress={() => go("/sign-in")}>
                      <Text style={s.label}>Sign in</Text>
                    </Pressable>
                  ) : (
                    links.map(([title, href, Icon]) => (
                      <Pressable
                        key={href}
                        accessibilityRole="button"
                        accessibilityState={{ selected: current(href) }}
                        onPress={() => go(href)}
                        style={({ pressed }) => [s.link, (pressed || current(href)) && s.active]}
                      >
                        <Icon color={current(href) ? "#ffae8d" : "#e8dcc9"} size={19} />
                        <Text style={[s.label, current(href) && { color: "#ffae8d" }]}>{title}</Text>
                      </Pressable>
                    ))
                  )}
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </Modal>
      )}
    </>
  );
}

const s = StyleSheet.create({
  drawer: {
    flex: 1,
    alignSelf: "flex-end",
    width: "83%",
    maxWidth: 360,
    backgroundColor: "#120f0b",
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#ffffff24",
    paddingBottom: 10,
  },
  profile: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 10 },
  name: { color: "#fff5e7", fontFamily: FONTS.outfitSemiBold, fontSize: 19, flexShrink: 1 },
  icon: { height: 44, width: 44, justifyContent: "center", alignItems: "center" },
  section: {
    color: "#cbbba5",
    fontFamily: FONTS.monoMedium,
    fontSize: 11,
    letterSpacing: 2,
    marginTop: 20,
    marginBottom: 5,
    paddingLeft: 12,
  },
  link: { flexDirection: "row", alignItems: "center", minHeight: 46, padding: 12, gap: 14, borderRadius: 10 },
  active: { backgroundColor: "#342820" },
  label: { fontFamily: FONTS.outfit, fontSize: 17, color: "#fff5e7", flexShrink: 1 },
});
