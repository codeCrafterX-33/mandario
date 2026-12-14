import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as theme from "../src/theme/tokens.ts";
import * as clearance from "../src/components/tabClearance.ts";
import { loadModule } from "./study-screen-host.mjs";

async function layout(t, { os = "ios", installed = { supportsSystemTabs: true }, bottom = 34 } = {}) {
  const ui = { probes: 0, managers: 0, haptics: 0, events: [], actions: [], veto: false };
  const state = { key: "main", index: 0, routes: [] };
  const navigation = {
    getState: () => state,
    emit(event) {
      ui.events.push(event);
      ui.tabs.screenListeners[event.type]();
      return { defaultPrevented: ui.veto };
    },
    dispatch(action) { ui.actions.push(action); },
  };
  function NativeControl(props) { ui.native = props; return null; }
  function Tabs(props) {
    ui.tabs = props;
    ui.insets = clearance.useTabScrollInsets();
    state.routes = props.children.map(({ props: { name } }) => ({
      name, key: name + "-route", params: name === "exams" ? { level: "2" } : undefined,
    }));
    const descriptors = Object.fromEntries(state.routes.map(({ key }, index) => [key, props.children[index].props]));
    return props.tabBar?.({ state, descriptors, navigation }) ?? null;
  }
  Tabs.Screen = () => null;
  const { default: TabsLayout } = loadModule("../app/(tabs)/_layout.tsx", {
    "@/theme/tokens": theme,
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ avatarUrl: ui.avatarUrl }) },
    "@/components/ProfileAvatar": { ProfileAvatar: "profile-avatar" },
    "@/components/tabClearance": clearance,
    "react-native": { Platform: { OS: os }, StyleSheet: { absoluteFill: { position: "absolute" } } },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 48, left: 0, right: 0, bottom }) },
    "@react-navigation/native": {
      CommonActions: { navigate: (name, params) => ({ type: "NAVIGATE", payload: { name, params } }) },
    },
    "expo-haptics": { selectionAsync: async () => { ui.haptics++; } },
    "expo-router": { Tabs },
    "lucide-react-native": new Proxy({}, { get: (_, name) => name }),
    expo: {
      requireOptionalNativeModule(name) {
        ui.probes++;
        assert.equal(name, "MandarioGlass");
        return installed;
      },
      requireNativeView(name) {
        ui.managers++;
        assert.equal(name, "MandarioGlass");
        return NativeControl;
      },
    },
  });
  const root = createRoot({ nodeType: 1, tagName: "DIV", addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(async () => { await act(() => root.unmount()); });
  ui.focus = async index => {
    state.index = index;
    await act(() => root.render(React.createElement(TabsLayout)));
  };
  ui.photo = async avatarUrl => {
    ui.avatarUrl = avatarUrl;
    await ui.focus(state.index);
  };
  ui.select = async name => { await act(() => ui.native.onTabSelect({ nativeEvent: { name } })); };
  ui.options = name => ui.tabs.screenOptions({ route: { name } });
  await ui.focus(0);
  return ui;
}

test("One system control owns all five tab titles, symbols, active tint and router selection", async t => {
  const ui = await layout(t);
  assert.equal(ui.managers, 1);
  assert.deepEqual(ui.native.items.map(item => [item.name, item.title]), [
    ["index", "Home"], ["learn", "Learn"], ["vocabulary", "Vocab"],
    ["exams", "HSK Exams"], ["profile", "Profile"],
  ]);
  assert.ok(ui.native.items.every(item => item.symbol));
  for (const [index, item] of ui.native.items.entries()) {
    await ui.focus(index);
    assert.equal(ui.native.selection.name, item.name);
    assert.equal(ui.native.dark, index === 0);
    assert.equal(ui.native.activeTint, index === 0 ? theme.LITHO_THEME.text
      : index === 3 ? theme.NOVU_THEME.accent : theme.PAPER_THEME.vermilion[600]);
  }
  assert.equal(ui.haptics, 0, "programmatic navigation must not re-emit tab presses");
});

test("A native selection navigates once, preserves route params and respects reselection and vetoes", async t => {
  const ui = await layout(t);
  await ui.select("exams");
  assert.deepEqual(ui.actions, [{ type: "NAVIGATE", target: "main", payload: { name: "exams", params: { level: "2" } } }]);
  assert.equal(ui.haptics, 1);
  await ui.focus(3);
  await ui.select("exams");
  assert.equal(ui.events[1].data.behavior.scrollToTop, true);
  assert.equal(ui.actions.length, 1);
  ui.veto = true;
  const selection = ui.native.selection;
  await ui.select("profile");
  assert.equal(ui.events[2].target, "profile-route");
  assert.equal(ui.actions.length, 1);
  assert.equal(ui.native.selection.name, "exams");
  assert.notEqual(ui.native.selection.revision, selection.revision);
  await ui.select("not-a-route");
  assert.equal(ui.events.length, 3);
});

test("Profile photo switches and clears independently from the five native tabs and selection", async t => {
  const ui = await layout(t, { installed: { supportsSystemTabs: true, supportsProfileAvatar: true } });
  await ui.focus(3);
  const { items, selection } = ui.native;
  assert.equal(ui.native.profileAvatarUrl, null);
  assert.equal(items.find(item => item.name === "profile").symbol, "person.crop.circle.fill");
  for (const avatar of ["https://example.test/first.jpg", "https://example.test/second.jpg", undefined]) {
    await ui.photo(avatar);
    assert.equal(ui.native.profileAvatarUrl, avatar ?? null);
    assert.deepEqual(ui.native.items, items);
    assert.deepEqual(ui.native.selection, selection);
    assert.equal(ui.events.length, 0);
    assert.equal(ui.actions.length, 0);
  }
  await ui.select("profile");
  assert.equal(ui.actions[0].payload.name, "profile");
});

test("Older system-tab clients keep their native Profile symbol and never receive the new prop", async t => {
  const ui = await layout(t);
  await ui.photo("https://example.test/portrait.jpg");
  assert.equal(Object.hasOwn(ui.native, "profileAvatarUrl"), false);
  assert.equal(ui.native.items[4].symbol, "person.crop.circle.fill");
  await ui.select("profile");
  assert.equal(ui.actions[0].payload.name, "profile");
});

test("Without system tabs, Profile alone uses the shared account portrait and its fallback", async t => {
  const ui = await layout(t, { os: "android" });
  for (const avatarUrl of ["https://example.test/portrait.jpg", undefined]) {
    await ui.photo(avatarUrl);
    const icons = ui.tabs.children.map(screen => screen.props.options.tabBarIcon({ color: "tint", size: 26 }));
    assert.deepEqual(icons.map(icon => icon.type), ["Compass", "BookOpen", "Layers", "GraduationCap", "profile-avatar"]);
    assert.deepEqual(icons[4].props, { avatarUrl, color: "tint", size: 24 });
  }
});

test("The actual measured UIKit height replaces the initial safe area estimate on all tab scenes", async t => {
  const ui = await layout(t);
  assert.equal(ui.insets.contentInset.bottom, 98);
  for (const height of [83, 66]) {
    await act(() => ui.native.onTabHeightChange({ nativeEvent: { height } }));
    assert.equal(ui.insets.contentInset.bottom, height);
    assert.equal(ui.insets.scrollIndicatorInsets.bottom, height);
    for (const { name } of ui.native.items) {
      assert.equal(ui.options(name).tabBarStyle.height, height);
    }
  }
});

test("Missing, material-only and unsupported clients, Android and web never mount the iOS controller", async t => {
  for (const [os, installed] of [["ios", null], ["ios", { isSupported: true }], ["ios", { supportsSystemTabs: false }], ["android"], ["web"]]) {
    const ui = await layout(t, { os, installed });
    assert.equal(ui.probes, os === "ios" ? 1 : 0);
    assert.equal(ui.managers, 0);
    assert.deepEqual(ui.insets, {});
    assert.equal(ui.tabs.tabBar, undefined);
    assert.equal(ui.options("learn").tabBarStyle.backgroundColor, theme.PAPER_THEME.bg);
    assert.equal(ui.options("index").tabBarStyle.backgroundColor, theme.LITHO_THEME.header);
    assert.equal(ui.options("exams").tabBarStyle.backgroundColor, theme.NOVU_THEME.bg);
  }
});
