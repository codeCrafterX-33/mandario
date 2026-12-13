import React from "react";
import { AccessibilityInfo, AppState, Platform, StyleSheet, TurboModuleRegistry, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { runOnJS, useFrameCallback, useReducedMotion, useSharedValue } from "react-native-reanimated";
import type { WebView as WebViewHandle, WebViewMessageEvent } from "react-native-webview";
import { LithoParticleGlyph } from "./LithoParticleGlyph";
import { homeScrollProgress } from "./lithoMotion";
import { LITHO_NATIVE_HTML } from "./lithoNativeDocument.generated";

type Props = Omit<React.ComponentProps<typeof LithoParticleGlyph>, "forcedReduced">;
type WebViewComponent = typeof import("react-native-webview").WebView;
const documentSource = { html: LITHO_NATIVE_HTML };
const transparent = { backgroundColor: "transparent" };
const READY_TIMEOUT_MS = 5000;
// Keep the existing glyph in release builds until WebGL passes device checks.
const webGLEnabled = (typeof __DEV__ !== "undefined" && __DEV__) ||
  process.env.EXPO_PUBLIC_MANDARIO_HOME_WEBGL === "1";

function nativeWebView(): WebViewComponent | null {
  if (!webGLEnabled) return null;
  // An older development client may have the JS package but no native module.
  if (Platform?.OS !== "ios" && Platform?.OS !== "android") return null;
  try {
    if (!TurboModuleRegistry.get("RNCWebViewModule")) return null;
    return (require("react-native-webview") as typeof import("react-native-webview")).WebView;
  } catch {
    return null;
  }
}

function AnimatedDocument({ WebView, fallback, scroll, range, maxScroll }: Props & {
  WebView: WebViewComponent; fallback: React.ReactElement;
}) {
  const web = React.useRef<WebViewHandle>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "failed">("loading");
  const [appState, setAppState] = React.useState(AppState.currentState);
  const focused = useIsFocused();
  const active = focused && (appState == null || appState === "active");
  const ready = status === "ready";
  const acceptFrames = React.useRef(false);
  const lastTime = useSharedValue(-1);
  const lastScroll = useSharedValue(-1);

  const fail = React.useCallback(() => {
    acceptFrames.current = false;
    setStatus("failed");
  }, []);
  const onMessage = React.useCallback(({ nativeEvent: { url, data } }: WebViewMessageEvent) => {
    // Android's WebMessageListener reports the opaque inline origin as "null".
    if (url && url !== "about:blank" && !(Platform.OS === "android" && url === "null")) return;
    if (typeof data !== "string" || data.length > 128) return;
    try {
      const message = JSON.parse(data);
      if (message?.type === "ready") setStatus(s => s === "loading" ? "ready" : s);
      if (message?.type === "failed") fail();
    } catch {
      // The decorative surface has no app-facing commands.
    }
  }, [fail]);

  const send = React.useCallback((offset: number, playing: boolean) => {
    const { progress, travel } = homeScrollProgress(offset, range, maxScroll);
    const state = JSON.stringify({ progress, travel, active: playing });
    try {
      web.current?.injectJavaScript(`window.__mandarioLithoSetState(${state});true;`);
    } catch {
      fail();
    }
  }, [range, maxScroll, fail]);
  const sendFrame = React.useCallback((offset: number) => {
    // A previously queued UI-thread sample must not wake a backgrounded tab.
    if (acceptFrames.current) send(offset, true);
  }, [send]);

  const ticker = useFrameCallback(({ timestamp }) => {
    const offset = scroll.value;
    if (offset === lastScroll.value || (lastTime.value >= 0 && timestamp - lastTime.value < 1000 / 30 - 1)) return;
    lastTime.value = timestamp;
    lastScroll.value = offset;
    runOnJS(sendFrame)(offset);
  }, false);

  React.useEffect(() => {
    const sub = AppState.addEventListener("change", setAppState);
    return () => sub.remove();
  }, []);
  React.useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(fail, READY_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [status, fail]);
  React.useEffect(() => {
    if (!ready) return;
    const offset = scroll.value;
    lastTime.value = -1;
    lastScroll.value = offset;
    acceptFrames.current = active;
    send(offset, active);
    ticker.setActive(active);
    return () => {
      acceptFrames.current = false;
      ticker.setActive(false);
    };
  }, [ready, active, ticker, scroll, lastTime, lastScroll, send]);

  if (status === "failed") return fallback;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {!ready && fallback}
      <WebView
        ref={web}
        source={documentSource}
        containerStyle={transparent}
        style={transparent}
        // RN WebView hands non-whitelisted origins to the OS. Route all requests
        // through our stricter gate instead: nothing may leave the inline page.
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={({ url }) => url === "about:blank"}
        onOpenWindow={() => {}}
        javaScriptCanOpenWindowsAutomatically={false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        domStorageEnabled={false}
        cacheEnabled={false}
        // Android incognito clears cookies for *all* WebViews in the process.
        incognito={Platform.OS === "ios"}
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        scrollEnabled={false}
        bounces={false}
        allowsLinkPreview={false}
        onMessage={onMessage}
        onError={fail}
        onHttpError={fail}
        onContentProcessDidTerminate={fail}
        onRenderProcessGone={fail}
      />
    </View>
  );
}

export function useHomeReducedMotion() {
  const startupReduced = useReducedMotion();
  const [reduced, setReduced] = React.useState(startupReduced);
  React.useEffect(() => {
    // Reanimated's startup value does not track subsequent system changes.
    let current = true;
    const sub = AccessibilityInfo?.addEventListener("reduceMotionChanged", enabled => {
      current = false;
      setReduced(enabled);
    });
    AccessibilityInfo?.isReduceMotionEnabled?.().then(enabled => {
      if (current) setReduced(enabled);
    }).catch(() => {});
    return () => {
      current = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}

export function LithoHomeBackdrop(props: Props) {
  const reduced = useHomeReducedMotion();
  const WebView = React.useMemo(() => reduced ? null : nativeWebView(), [reduced]);
  const fallback = <LithoParticleGlyph {...props} forcedReduced={reduced} />;
  return WebView ? <AnimatedDocument {...props} WebView={WebView} fallback={fallback} /> : fallback;
}
