import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as query from "@tanstack/react-query";
import ts from "typescript";
import * as theme from "../src/theme/tokens.ts";
import * as pinyinTyping from "../../lib/pinyin-typing.ts";
import * as quizBookletOrder from "../../lib/quiz-booklet-order.ts";
import * as lessonPattern from "../../lib/lesson-pattern.ts";

// Exercise the actual Expo screen, hooks and query cache without a simulator.
// Substitute native views and I/O only. No DOM elements or network calls.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
const { QueryClient, QueryClientProvider, notifyManager } = query;
notifyManager.setScheduler(queueMicrotask);
const require = createRequire(import.meta.url);
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const words = node => Array.isArray(node) ? node.map(words).join("")
  : React.isValidElement(node) ? words(node.props.children) : String(node ?? "");

export function loadModule(path, modules = {}) {
  const compiled = ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } });
  const exports = {};
  new Function("require", "exports", compiled.outputText)(name => modules[name] ?? require(name), exports);
  return exports;
}

export async function screen(t, route, apiFetch, overrides = {}, components = {}) {
  const { "react-native": nativeOverrides, "lucide-react-native": iconOverrides, ...otherOverrides } = overrides;
  const views = new Set();
  const plays = [];
  const native = kind => function NativeView(props) {
    React.useImperativeHandle(kind === "button" ? props.ref : undefined, () => ({measureInWindow: callback => callback(15,200,350,48)}));
    React.useLayoutEffect(() => {
      const view = { kind, ...props };
      views.add(view);
      return () => { views.delete(view); };
    });
    return kind === "text" ? null : props.children;
  };
  const getToken = async () => "session-test";
  const audio = { play: input => plays.push(input), stop() {}, isPlaying: false };
  const icons = { Check:()=>null, ChevronDown:()=>null, Pause:()=>null, Play:()=>null, Volume2:()=>null };
  const modules = {
    "@tanstack/react-query": query,
    "@/components/usePreviousPage": {usePreviousPage: () => ({label:"Home",goBack() {}})},
    "react-native": {
      useWindowDimensions: () => ({width:390,height:844}),
      View: native("view"), ScrollView: native("scroll"), Text: native("text"),
      Pressable: native("button"), TextInput: native("input"), StyleSheet: { create: styles => styles },
      Modal: ({ visible, children }) => visible ? children : null,
      ...nativeOverrides,
    },
    "@/features/home/practice": { recordPractice() {} },
    "expo-haptics": { selectionAsync: async () => {}, notificationAsync: async () => {}, NotificationFeedbackType: { Success: "success" } },
    "react-native-reanimated": { __esModule: true, default: { View: native("view") }, useReducedMotion: () => true },
    "expo-status-bar": { StatusBar: () => null },
    "expo-router": { useLocalSearchParams: () => ({}) },
    "@react-navigation/native": { useFocusEffect: callback => React.useEffect(callback, [callback]) },
    "expo-crypto": { randomUUID },
    "expo-image": { Image: native("image") },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ getToken, userId: "learner", isSignedIn: true }) },
    "@/auth/withLearningAccess": { withLearningAccess: component => component },
    "lucide-react-native": new Proxy(icons, { get: (target, key) => iconOverrides?.[key] ?? target[key] }),
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    "../../../../lib/pinyin-typing": pinyinTyping,
    "../../../../lib/lesson-pattern": lessonPattern,
    "../../../lib/quiz-booklet-order": quizBookletOrder,
    "@/components/LaoshiMessage": {LaoshiMessage: native("message"), LaoshiMascot: native("mascot")},
    "@/features/hsk/StudyMotion": {StudyMotion: native("motion")},
    "@/features/hsk/ExamIntro": {ExamIntro: native("intro")},
    "@/components/StudyMenu": {StudyMenu: native("menu")},
    "@/components/StudioHeader": { StudioHeader: () => null },
    "@/features/characters/StrokeCanvas": { StrokeCanvas: native("canvas") },
    "@/theme/tokens": theme,
    "@/api/deviceWeb": {},
    "@/api/client": { apiFetch, assetUrl: path => new URL(path, "https://example.test").href },
    "@/audio/useMandarioAudio": { useMandarioAudio: () => audio },
    ...otherOverrides,
  };
  modules["@/components/ScreenSkeleton"] = loadModule("../src/components/ScreenSkeleton.tsx", modules);
  modules["@/features/exam/QuestionPicture"] = loadModule("../src/features/exam/QuestionPicture.tsx", modules);
  modules["@/features/learn/lessonPresentation"] = loadModule("../src/features/learn/lessonPresentation.ts", modules);
  modules["@/features/learn/LessonAudioDock"] = loadModule("../src/features/learn/LessonAudioDock.tsx", modules);
  if (route === "learn/[slug]") {
    modules["@/features/learn/useLessonPlayback"] = loadModule("../src/features/learn/useLessonPlayback.ts", modules);
    modules["@/features/learn/LessonActivitySelector"] = loadModule("../src/features/learn/LessonActivitySelector.tsx", modules);
    modules["../../../../lib/pinyin-segments"] = loadModule("../../lib/pinyin-segments.ts", { "./pinyin-typing": pinyinTyping });
    modules["./CoursePinyinText"] = loadModule("../src/features/learn/CoursePinyinText.tsx", modules);
    modules["@/features/learn/CoursePinyinText"] = modules["./CoursePinyinText"];
  }
  if (route === "quizzes/index") {
    Object.assign(icons, { BookOpen: () => null, ArrowRight: () => null, Clock3: () => null, ListChecks: () => null });
  }
  const menu = components["@/components/StudyMenu"];
  if (menu) modules["@/components/StudyMenu"] = loadModule(menu, modules);
  Object.defineProperty(modules, "@/components/FixedStudyHeader", {
    get: () => loadModule("../src/components/FixedStudyHeader.tsx", modules),
  });
  for (const [name, path] of Object.entries(components)) {
    if (name !== "@/components/StudyMenu") modules[name] = loadModule(path, modules);
  }
  const exports = loadModule(`../app/${route}.tsx`, modules);
  const root = createRoot({ nodeType: 1, tagName: "DIV", addEventListener() {}, ownerDocument: { addEventListener() {} } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  t.after(async () => {
    await act(() => root.unmount());
    client.clear();
  });
  await act(async () => root.render(React.createElement(QueryClientProvider, { client }, React.createElement(exports.default))));
  const all = kind => [...views].filter(view => view.kind === kind);
  const button = label => all("button").find(v => !v.disabled && label.test(words(v.children)))
    ?? all("button").find(v => !v.disabled && v.accessibilityLabel && label.test(v.accessibilityLabel));
  return {
    all, button, plays, client,
    busyLabels: () => all("view").filter(v => v.accessibilityRole === "progressbar" && v.accessibilityState?.busy)
      .map(v => v.accessibilityLabel),
    text: () => all("text").map(v => words(v.children)).join(" "),
    press: async label => {
      const control = button(label);
      assert.ok(control, `Missing enabled button ${label}`);
      await act(async () => control.onPress());
    },
  };
}
