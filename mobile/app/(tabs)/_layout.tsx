import React from "react";
import { Platform, StyleSheet, type NativeSyntheticEvent, type ViewProps } from "react-native";
import { CommonActions } from "@react-navigation/native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { TabClearance } from "@/components/tabClearance";
import {
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
} from "lucide-react-native";
import {
  FONTS,
  LITHO_THEME,
  NOVU_THEME,
  PAPER_THEME,
} from "@/theme/tokens";

type NativeTabsProps = ViewProps & {
  items: { name: string; title: string; symbol: string }[];
  profileAvatarUrl?: string | null;
  selection: { name: string; revision: string };
  activeTint: string;
  dark: boolean;
  onTabSelect: (event: NativeSyntheticEvent<{ name: string }>) => void;
  onTabHeightChange: (event: NativeSyntheticEvent<{ height: number }>) => void;
};

const symbols: Record<string, string> = {
  index: "house.fill",
  learn: "book.fill",
  vocabulary: "square.stack.3d.up.fill",
  exams: "graduationcap.fill",
  profile: "person.crop.circle.fill",
};

// A stale development client may include the previous material-only view.
// Never mount that as a tab bar: it has neither buttons nor a delegate.
const glass = Platform.OS === "ios"
  ? requireOptionalNativeModule<{ supportsSystemTabs: boolean; supportsProfileAvatar?: boolean }>("MandarioGlass")
  : null;
const SystemTabs = glass?.supportsSystemTabs
  ? requireNativeView<NativeTabsProps>("MandarioGlass")
  : null;

export default function TabsLayout() {
  const { avatarUrl } = useMandarioAuth();
  const insets = useSafeAreaInsets();
  const [barHeight, setBarHeight] = React.useState<number>();
  const [revision, resync] = React.useReducer((current: number) => current + 1, 0);
  const clearance = SystemTabs ? barHeight ?? 64 + insets.bottom : 0;

  function renderSystemTabs({ state, descriptors, navigation }: BottomTabBarProps) {
    if (!SystemTabs) return null;
    const name = state.routes[state.index].name;
    return (
      <SystemTabs
        testID="mandario-system-tabs"
        style={StyleSheet.absoluteFill}
        {...(glass?.supportsProfileAvatar ? { profileAvatarUrl: avatarUrl ?? null } : {})}
        items={state.routes.map(route => ({
          name: route.name,
          title: descriptors[route.key].options.title ?? route.name,
          symbol: symbols[route.name],
        }))}
        selection={{ name, revision: String(revision) }}
        dark={name === "index"}
        activeTint={name === "index" ? LITHO_THEME.text : name === "exams" ? NOVU_THEME.accent : PAPER_THEME.vermilion[600]}
        onTabHeightChange={({ nativeEvent }) => setBarHeight(nativeEvent.height)}
        onTabSelect={({ nativeEvent }) => {
          const current = navigation.getState();
          const route = current.routes.find(item => item.name === nativeEvent.name);
          if (!route) return resync();
          const focused = current.routes[current.index].key === route.key;
          const event = navigation.emit({
            type: "tabPress", target: route.key, canPreventDefault: true,
            data: { behavior: { scrollToTop: focused, popToTop: focused } },
          });
          // UIKit has already moved the selection. If a listener vetoes it,
          // issue a fresh command even though the router index hasn't changed.
          if (event.defaultPrevented) return resync();
          if (!focused) {
            navigation.dispatch({
              ...CommonActions.navigate(route.name, route.params),
              target: current.key,
            });
          }
        }}
      />
    );
  }

  const tabs = (
    <Tabs
      tabBar={SystemTabs ? renderSystemTabs : undefined}
      screenOptions={({ route }) => {
        const isHome = route.name === "index";
        const isExams = route.name === "exams";
        if (SystemTabs) return { headerShown: false, tabBarStyle: { position: "absolute", height: clearance } };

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
          tabBarIcon: ({ color, size }) => <ProfileAvatar avatarUrl={avatarUrl} color={color} size={size - 2} />,
        }}
      />
    </Tabs>
  );
  return <TabClearance.Provider value={clearance}>{tabs}</TabClearance.Provider>;
}
