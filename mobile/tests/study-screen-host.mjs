import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as query from "@tanstack/react-query";
import ts from "typescript";
import * as theme from "../src/theme/tokens.ts";
import * as tabClearance from "../src/components/tabClearance.ts";
import * as characterLabSearch from "../../lib/character-lab-search.ts";
import * as characterDrill from "../../lib/character-drill.ts";
import * as characterGuide from "../../lib/character-lab-guide.ts";
import * as worksheetInput from "../../lib/worksheet-input.ts";
import * as pinyinTyping from "../../lib/pinyin-typing.ts";
import * as carousel from "../../lib/vocabulary-carousel.ts";
import * as quizBookletOrder from "../../lib/quiz-booklet-order.ts";
import * as lessonPattern from "../../lib/lesson-pattern.ts";

// Exercise the actual Expo screen, hooks and query cache without a simulator.
// Substitute native views and I/O only. No DOM elements or network calls.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
const { QueryClient, QueryClientProvider, notifyManager } = query;
notifyManager.setScheduler(queueMicrotask);
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const words = node => Array.isArray(node) ? node.map(words).join("")
  : React.isValidElement(node) ? words(node.props.children) : String(node ?? "");

export function loadModule(path, modules = {}) {
  const require = createRequire(new URL(path, import.meta.url));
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
  const Canvas = native("canvas");
  const getToken = async () => "session-test";
  const audio = { play: input => plays.push(input), stop() {}, isPlaying: false, togglePause: () => false, changeRate() {} };
  // Capture the real screen's gesture configuration and worklet callbacks.
  // Native hit-testing and arbitration are exercised separately on the device.
  const recognizer = kind => {
    const handler = { kind, config: {} };
    for (const prop of ["enabled", "onStart", "onFinalize", "maxDistance", "maxPointers", "activeOffsetX", "failOffsetY", "onBegin", "onUpdate", "onEnd"]) {
      handler[prop] = value => { handler.config[prop] = value; return handler; };
    }
    return handler;
  };
  const icons = { Eye:()=>null, EyeOff:()=>null, LockKeyhole:()=>null, UserRound:()=>null, X:()=>null, Search:()=>null, Check:()=>null, ChevronDown:()=>null, Pause:()=>null, Play:()=>null, Volume2:()=>null, Square:()=>null, Printer:()=>null, Film:()=>null, Download:()=>null, BookOpen:()=>null, ArrowRight:()=>null, ExternalLink:()=>null };
  const modules = {
    "@tanstack/react-query": query,
    "@/components/usePreviousPage": {usePreviousPage: () => ({label:"Home",goBack() {}})},
    "react-native": {
      ...(route === "learn/characters" || route.startsWith("learn/characters/") ? {Platform:{OS:"ios"}} : {}),
      ...(["learn/characters/worksheet","learn/characters/gif"].includes(route) ? {Keyboard:{dismiss() {}},findNodeHandle:()=>42,Switch:native("switch")} : {}),
      useWindowDimensions: () => ({width:390,height:844}),
      View: native("view"), ScrollView: native("scroll"), Text: native("text"),
      Pressable: native("button"), TextInput: native("input"), StyleSheet: { create: styles => styles },
      Modal: ({ visible, children }) => visible ? children : null,
      ...nativeOverrides,
    },
    "@/features/home/practice": { recordPractice() {} },
    "expo-haptics": { selectionAsync: async () => {}, notificationAsync: async () => {}, NotificationFeedbackType: { Success: "success" } },
    "react-native-reanimated": { __esModule: true, default: { View: native("view") }, useReducedMotion: () => true },
    "react-native-gesture-handler": {
      GestureDetector: native("gesture"),
      Gesture: {
        Pan: () => recognizer("pan"), Tap: () => recognizer("tap"),
        Exclusive: (...handlers) => ({ kind: "exclusive", handlers }),
      },
    },
    "expo-status-bar": { StatusBar: () => null },
    "@react-navigation/native": { useFocusEffect: callback => React.useEffect(callback, [callback]) },
    "expo-crypto": { randomUUID },
    "expo-image": { Image: native("image") },
    "../../assets/mandario-logo.png": 1,
    "../../../assets/learn-study-painting.webp": 105,
    "../../assets/learn-study-painting.webp": 105,
    "@/auth/SignInArt": { GoogleMark: () => null, SignInLandscape: () => null },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ getToken, userId: "learner", isSignedIn: true }) },
    "@/auth/withLearningAccess": { withLearningAccess: component => component },
    "lucide-react-native": new Proxy(icons, { get: (target, key) => iconOverrides?.[key] ?? target[key] }),
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    "../../../lib/character-lab-search": characterLabSearch,
    "../../../lib/character-drill": characterDrill,
    "../../../lib/worksheet-input": worksheetInput,
    "../../../../lib/character-drill": characterDrill,
    "../../../../lib/worksheet-input": worksheetInput,
    "../../../lib/character-lab-guide": characterGuide,
    "../../../../lib/character-lab-guide": characterGuide,
    "../../../assets/mascot/laoshi-tip.webp": 1,
    "../../../../lib/pinyin-typing": pinyinTyping,
    "../../../../lib/lesson-pattern": lessonPattern,
    "../../../lib/quiz-booklet-order": quizBookletOrder,
    "@/components/LaoshiMessage": {LaoshiMessage: native("message"), LaoshiMascot: native("mascot")},
    "@/features/hsk/StudyMotion": {StudyMotion: native("motion")},
    "@/features/hsk/ExamIntro": {ExamIntro: native("intro")},
    "@/features/exam/examLotus": {warmExamLotus: async () => 102},
    "@/components/StudyMenu": {StudyMenu: native("menu")},
    "@/features/learn/RevisionWebReader": { NoteBookReader: props => props.fallback },
    "@/components/StudioHeader": { StudioHeader: () => null },
    "@/features/characters/StrokeCanvas": { StrokeCanvas: props => React.createElement(Canvas, props, props.caption) },
    "@/theme/tokens": theme,
    "@/components/tabClearance": tabClearance,
    "@/api/deviceWeb": {},
    "@/api/client": { apiFetch, assetUrl: path => new URL(path, "https://example.test").href },
    "@/audio/useMandarioAudio": { useMandarioAudio: () => audio },
    ...otherOverrides,
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({}), ...otherOverrides["expo-router"] },
  };
  modules["@/components/HeaderPainting"] = loadModule("../src/components/HeaderPainting.tsx", {
    ...modules,
    "../../assets/learn-study-painting.webp": 105,
    "react-native-svg": new Proxy({__esModule:true}, { get: (target, key) => target[key] ?? (() => null) }),
  });
  modules["@/components/ScreenSkeleton"] = loadModule("../src/components/ScreenSkeleton.tsx", modules);
  if (route === "learn/characters/worksheet" || route === "learn/characters/gif") {
    Object.assign(icons, {Share2:()=>null, ChevronLeft:()=>null, ChevronRight:()=>null, Plus:()=>null, Minus:()=>null});
    modules["../../../../lib/worksheet-request"] = loadModule("../../lib/worksheet-request.ts", {
      "./character-drill": characterDrill, "./worksheet-input": worksheetInput,
    });
    modules["@/features/characters/useWorksheetRead"] = loadModule("../src/features/characters/useWorksheetRead.ts", modules);
  }
  if (route === "learn/characters") {
    const r2 = loadModule("../../lib/r2-vocabulary.ts");
    const audio = loadModule("../../lib/character-audio.ts", { "./r2-vocabulary": r2 });
    modules["../../../lib/character-audio"] = audio;
    modules["../../../lib/character-board-info"] = loadModule("../../lib/character-board-info.ts", {"./character-audio":audio});
    modules["../../../../lib/character-script-comparison"] = loadModule("../../lib/character-script-comparison.ts", { "./character-audio": audio, "./r2-vocabulary": r2 });
    modules["@/features/characters/CharacterScriptComparison"] = loadModule("../src/features/characters/CharacterScriptComparison.tsx", modules);
  }
  modules["@/features/exam/QuestionPicture"] = loadModule("../src/features/exam/QuestionPicture.tsx", modules);
  modules["@/features/learn/lessonPresentation"] = loadModule("../src/features/learn/lessonPresentation.ts", modules);
  if (route === "learn/characters") {
    modules["@react-native-async-storage/async-storage"] = {
      getItem: async () => null, ...modules["@react-native-async-storage/async-storage"],
    };
    modules["../../../../lib/pinyin-syllable"] = loadModule("../../lib/pinyin-syllable.ts");
    modules["@/features/characters/SyllableBreakdown"] =
      loadModule("../src/features/characters/SyllableBreakdown.tsx", modules);
  }
  modules["@/features/learn/LessonAudioDock"] = loadModule("../src/features/learn/LessonAudioDock.tsx", modules);
  if (route === "(tabs)/learn") {
    modules["@/components/StudyPainting"] = { StudyPainting: native("painting") };
    modules["@/features/learn/DailyIdiom"] = loadModule("../src/features/learn/DailyIdiom.tsx", {
      ...modules,
      "react-native": {
        AppState: { addEventListener: () => ({ remove() {} }) },
        ...modules["react-native"],
      },
      "../../../../lib/daily-idiom": loadModule("../../lib/daily-idiom.ts"),
    });
    modules["@/features/learn/MiniCourseShelf"] = loadModule("../src/features/learn/MiniCourseShelf.tsx", {
      ...modules,
      "../../../../lib/mini-course-catalog": loadModule("../../lib/mini-course-catalog.ts"),
      "./useMiniCourseProgress": loadModule("../src/features/learn/useMiniCourseProgress.ts", modules),
    });
  }
  if (route === "(tabs)/vocabulary") {
    Object.assign(icons, { ArrowRight:()=>null, ArrowLeft:()=>null, RotateCw:()=>null });
    modules["react-native-svg"] = new Proxy({__esModule:true}, { get: (target, key) => target[key] ?? (() => null) });
    modules["@/components/StudyPainting"] = loadModule("../src/components/StudyPainting.tsx", {
      ...modules, "../../assets/learn-study-painting.webp": 1,
    });
    modules["react-native-reanimated"] = {
      runOnJS: fn => fn, useFrameCallback: () => ({setActive() {}}),
      withTiming: value => value, Easing: {bezier: () => null},
      ...modules["react-native-reanimated"],
      useSharedValue: value => React.useRef({ value, get() { return this.value; }, set(v) { this.value = v; } }).current,
    };
    modules["../../../lib/vocabulary-carousel"] = modules["../../../../lib/vocabulary-carousel"] = carousel;
    modules["@/features/vocabulary/VocabularyFlashcardCarousel"] =
      loadModule("../src/features/vocabulary/VocabularyFlashcardCarousel.tsx", modules);
    modules["@/features/vocabulary/VocabularyDeck"] = loadModule("../src/features/vocabulary/VocabularyDeck.tsx", modules);
    modules["@/features/vocabulary/VocabularyFilters"] = loadModule("../src/features/vocabulary/VocabularyFilters.tsx", modules);
  }
  if (route === "exam/[slug]/index" || route === "exam/[slug]/start") {
    modules["../../../../lib/hsk-paper-time"] = loadModule("../../lib/hsk-paper-time.ts", modules);
    modules["@/features/exam/paperTime"] = loadModule("../src/features/exam/paperTime.ts", modules);
    modules["@/features/exam/useExamEntry"] = loadModule("../src/features/exam/useExamEntry.ts", modules);
  }
  if (route === "exam/[slug]/index" || route === "exam/[slug]/start" || route === "exam/[slug]/attempt") {
    Object.assign(icons, { ArrowRight: () => null, Clock: () => null, Layers: () => null, ShieldCheck: () => null });
    modules["react-native-svg"] = new Proxy({__esModule:true}, { get: (target, key) => target[key] ?? (() => null) });
    modules["@/features/exam/GlowingExamCard"] = loadModule("../src/features/exam/GlowingExamCard.tsx", {
      ...modules, "../../../assets/exam-intro-landscape.webp": 101,
      "../../../assets/exam-intro-landscape-native.png": 103,
      "./examLotusFrame.generated": loadModule("../src/features/exam/examLotusFrame.generated.ts"),
      "./examLotus": otherOverrides["@/features/exam/examLotus"] ?? loadModule("../src/features/exam/examLotus.ts", {
        "../../../assets/exam-start-lotus.png": 102,
        "react-native": { Image: { resolveAssetSource: () => ({ uri: "file:///bundled.png" }) } },
        "expo-asset": { Asset: { fromModule: () => assert.fail("A packaged painting needs no download") } },
      }),
      "react-native": {
        Platform: { OS: "ios" },
        Image: Object.assign(native("image"), { resolveAssetSource: id =>
          id === 102 ? { width: 1536, height: 1024 } : { width: 1672, height: 941 } }),
        ...modules["react-native"],
      },
    });
  }
  if (route === "learn/quick-review") {
    modules["react-native"].Switch = native("switch");
    modules["react-native-svg"] = new Proxy({ __esModule: true }, { get: (target, key) => target[key] ?? (() => null) });
    modules["@/components/StudyPainting"] = loadModule("../src/components/StudyPainting.tsx", modules);
  }
  if (route === "learn/[slug]" || route === "learn/quick-review") {
    modules["@/features/learn/useLessonPlayback"] = loadModule("../src/features/learn/useLessonPlayback.ts", modules);
    modules["@/features/learn/LessonActivitySelector"] = loadModule("../src/features/learn/LessonActivitySelector.tsx", modules);
    modules["../../../../lib/pinyin-segments"] = loadModule("../../lib/pinyin-segments.ts", { "./pinyin-typing": pinyinTyping });
    modules["./CoursePinyinText"] = loadModule("../src/features/learn/CoursePinyinText.tsx", modules);
    modules["@/features/learn/CoursePinyinText"] = modules["./CoursePinyinText"];
  }
  if (route === "profile/goal") Object.assign(icons, { Library: () => null, BookOpen: () => null, ChevronLeft: () => null, ChevronRight: () => null });
  if (route === "learn/dashboard") {
    modules["@/components/LaoshiMascot"] = { LaoshiMascot: native("mascot") };
    Object.assign(icons, { ListChecks: () => null, NotebookPen: () => null, Library: () => null, BookMarked: () => null });
  }
  if (route === "quizzes/index") {
    Object.assign(icons, { BookOpen: () => null, ArrowRight: () => null, Clock3: () => null, ListChecks: () => null });
  }
  if (route === "(tabs)/profile") {
    Object.assign(icons, { User: native("person"), ArrowRight: () => null, ChevronRight: () => null });
    modules["react-native-svg"] ??= new Proxy({__esModule:true}, { get: (target, key) => target[key] ?? (() => null) });
    modules["@/components/ProfileAvatar"] = loadModule("../src/components/ProfileAvatar.tsx", modules);
  }
  const menu = components["@/components/StudyMenu"];
  if (menu) modules["@/components/StudyMenu"] = loadModule(menu, modules);
  Object.defineProperty(modules, "@/components/FixedStudyHeader", {
    get: () => loadModule("../src/components/FixedStudyHeader.tsx", modules),
  });
  for (const [name, path] of Object.entries(components)) {
    if (name !== "@/components/StudyMenu") modules[name] = loadModule(path, modules);
  }
  if (route === "learn/listening" || route === "learn/hsk/listening") {
    modules["react-native"].ActivityIndicator ??= native("spinner");
    Object.assign(icons, { Volume1: () => null, VolumeX: () => null, PanelLeftClose: () => null, PanelLeftOpen: () => null, Square: () => null });
    modules["react-native"].Platform ??= { OS: "ios" };
    modules["react-native-svg"] = new Proxy({__esModule:true}, { get: (target, key) => target[key] ?? (() => null) });
    const animation = { duration: () => animation, easing: () => animation };
    modules["react-native-reanimated"] = {
      ...modules["react-native-reanimated"],
      default: { ScrollView: native("scroll"), View: native("view") },
      FadeInUp: animation, LinearTransition: animation,
      useSharedValue: value => React.useRef({value, get() { return this.value; }, set(v) { this.value = v; }}).current,
      useAnimatedStyle: fn => fn(), useAnimatedScrollHandler: fn => fn, useAnimatedReaction() {}, Easing: { bezier: () => null }, runOnJS: fn => fn,
    };
    modules["@/features/listening/ConversationVolume"] = loadModule("../src/features/listening/ConversationVolume.tsx", modules);
    modules["@/features/listening/ListeningLab"] = loadModule("../src/features/listening/ListeningLab.tsx", modules);
    if (route === "learn/hsk/listening") modules["../listening"] = loadModule("../app/learn/listening.tsx", modules);
  }
  if (route === "learn/dashboard" || route === "profile/goal") {
    modules["@/components/StudyWelcome"] = loadModule("../src/components/StudyWelcome.tsx", {
      ...modules, "@/components/LaoshiMascot": { LaoshiMascot: native("mascot") },
    });
  }
  if (route === "exam/[slug]/attempt") {
    modules["react-native"].Switch ??= native("switch");
    modules["@/features/exam/elementaryPromptEnglish"] = loadModule("../src/features/exam/elementaryPromptEnglish.ts");
    modules["@/features/exam/ElementaryCheckpoint"] = loadModule("../src/features/exam/ElementaryCheckpoint.tsx", modules);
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
