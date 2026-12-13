import React from "react";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
  User,
} from "lucide-react-native";
import {
  FONTS,
  LITHO_THEME,
  NOVU_THEME,
  PAPER_THEME,
} from "@/theme/tokens";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => {
        const isHome = route.name === "index";
        const isExams = route.name === "exams";

        const bg = isHome
          ? LITHO_THEME.header
          : isExams
            ? NOVU_THEME.bg
            : PAPER_THEME.bg;
        const borderTopColor = isHome
          ? LITHO_THEME.border
          : isExams
            ? NOVU_THEME.line
            : PAPER_THEME.border;
        const activeTint = isHome
          ? LITHO_THEME.text
          : isExams
            ? NOVU_THEME.accent
            : PAPER_THEME.vermilion[600];
        const inactiveTint = isHome
          ? LITHO_THEME.muted
          : isExams
            ? NOVU_THEME.mute
            : PAPER_THEME.subtle;

        return {
          headerShown: false,
          tabBarActiveTintColor: activeTint,
          tabBarInactiveTintColor: inactiveTint,
          tabBarStyle: {
            backgroundColor: bg,
            borderTopColor,
            borderTopWidth: 1,
            height: 64,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontFamily: FONTS.monoMedium,
            fontSize: 10,
            letterSpacing: 0.4,
          },
        };
      }}
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <Compass color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: "Learn",
          tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="vocabulary"
        options={{
          title: "Vocab",
          tabBarIcon: ({ color, size }) => <Layers color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="exams"
        options={{
          title: "HSK Exams",
          tabBarIcon: ({ color, size }) => (
            <GraduationCap color={color} size={size - 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} />,
        }}
      />
    </Tabs>
  );
}
