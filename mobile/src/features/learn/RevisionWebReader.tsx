import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TurboModuleRegistry, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import type { WebView as WebViewHandle, WebViewMessageEvent } from "react-native-webview";
import { assetUrl } from "@/api/client";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import type { RevisionSheet } from "./RevisionReader";
import {
  buildRevisionMount, decodeRevisionMessage, isRevisionDocument, publicRevisionAssetOrigin, REVISION_DOCUMENT_ORIGIN,
} from "./revisionWebBridge";
import { REVISION_NATIVE_HTML } from "./revisionNativeDocument.generated";

type Props = RevisionSheet & {
  owner?: string | null;
  backLabel: string;
  onBack: () => void;
  onPractise: () => void;
  onNotes: () => void;
  onReadingModeChange: (active: boolean) => void;
};

type WebViewComponent = typeof import("react-native-webview").WebView;

function getNativeWebView(): WebViewComponent | null {
  // OTA/dev JS can be newer than the installed client. Never evaluate a
  // package that enforces a missing native module during app startup.
  try {
    if (!TurboModuleRegistry.get("RNCWebViewModule")) return null;
    return (require("react-native-webview") as typeof import("react-native-webview")).WebView;
  } catch { return null; }
}

export function RevisionWebReader(props: Props) {
  const WebView = useMemo(getNativeWebView, []);
  if (!WebView) return (
    <View style={styles.message}>
      <Text accessibilityRole="alert" style={styles.title}>This build needs an update to open the revision book.</Text>
    </View>
  );
  return <EmbeddedBook key={JSON.stringify([props.owner ?? null, props.lesson.slug])} WebView={WebView} {...props} />;
}

type NoteProps = {
  note: { title: string; pages: readonly { id: string; text: string }[] };
  bookmarkKey: string;
  onReadingModeChange: Props["onReadingModeChange"];
  fallback: React.ReactNode;
};

export function NoteBookReader(props: NoteProps) {
  const WebView = useMemo(getNativeWebView, []);
  return WebView ? <EmbeddedBook WebView={WebView} {...props} /> : props.fallback;
}

function EmbeddedBook(props: (Props | NoteProps) & { WebView: WebViewComponent }) {
  const { WebView, onReadingModeChange } = props;
  const web = useRef<WebViewHandle>(null);
  const bookmarkKey = "note" in props ? props.bookmarkKey : `mandario:revision-bookmark:${props.owner ?? "preview"}:${props.lesson.slug}`;
  const currentBookmark = useRef<string | null>(null);
  const writeQueue = useRef(Promise.resolve());
  const [loadedBookmark, setLoadedBookmark] = useState(false);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [bookmarkError, setBookmarkError] = useState(false);
  const { play, stop } = useMandarioAudio("words");
  useFocusEffect(useCallback(() => stop, [stop]));
  const fail = useCallback(() => {
    readyRef.current = false;
    onReadingModeChange(false);
    setError(true);
  }, [onReadingModeChange]);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(bookmarkKey).then(bookmark => {
      if (active) currentBookmark.current = bookmark;
    }).catch(() => {}).finally(() => { if (active) setLoadedBookmark(true); });
    return () => { active = false; };
  }, [bookmarkKey]);

  useEffect(() => {
    if (!loadedBookmark || ready || error) return;
    const timeout = setTimeout(fail, 10_000);
    return () => clearTimeout(timeout);
  }, [loadedBookmark, ready, error, retry, fail]);

  const assetOrigin = publicRevisionAssetOrigin(assetUrl("/")) ?? "https://images.invalid";
  const source = useMemo(() => ({
    html: REVISION_NATIVE_HTML.replaceAll("__MANDARIO_REVISION_ASSET_ORIGIN__", assetOrigin),
    baseUrl: REVISION_DOCUMENT_ORIGIN + "/",
  }), [assetOrigin]);

  function mount() {
    if ("note" in props) {
      web.current?.injectJavaScript(buildRevisionMount({ note: props.note, bookmark: currentBookmark.current }));
      return;
    }
    const { lesson, illustration, grammarIllustrations, supplement, glossary, backLabel } = props;
    const track = lesson.trackId?.startsWith("hsk-") ? "Mandario HSK " + lesson.trackId.slice(4) : "Elementary Comprehensive I";
    const label = `${track} · Lesson ${lesson.number}`;
    web.current?.injectJavaScript(buildRevisionMount({
      lesson, illustration, grammarIllustrations, supplement, glossary, label,
      bookmark: currentBookmark.current, assetOrigin, backLabel,
    }));
  }

  function onMessage({ nativeEvent: { url, data } }: WebViewMessageEvent) {
    // Android’s WebMessageListener can report an opaque inline origin.
    if (!isRevisionDocument(url) && !(Platform.OS === "android" && url === "null")) return;
    const message = decodeRevisionMessage(data);
    if (!message) return;
    if (message.type === "ready") {
      readyRef.current = true;
      setReady(true);
      setError(false);
      return;
    }
    if (message.type === "error") { fail(); return; }
    if (!readyRef.current) return;
    switch (message.type) {
      case "reading": onReadingModeChange(message.active); return;
      case "back": if ("lesson" in props) props.onBack(); return;
      case "practice": if ("lesson" in props) props.onPractise(); return;
      case "notes": if ("lesson" in props) props.onNotes(); return;
      case "speak": void play({ text: message.text }); return;
      case "bookmark": {
        const value = message.value;
        currentBookmark.current = value;
        writeQueue.current = writeQueue.current.catch(() => {}).then(() => value === null
          ? AsyncStorage.removeItem(bookmarkKey) : AsyncStorage.setItem(bookmarkKey, value));
        void writeQueue.current.then(() => setBookmarkError(false), () => setBookmarkError(true));
        return;
      }
    }
  }

  if (error && "note" in props) return props.fallback;
  if (error) return <View style={styles.message}>
    <Text accessibilityRole="alert" style={styles.title}>The revision book couldn’t open.</Text>
    <Pressable accessibilityRole="button" onPress={() => {
      readyRef.current = false;
      setReady(false); setError(false); setRetry(value => value + 1);
    }} style={styles.action}><Text style={styles.actionText}>Try again</Text></Pressable>
  </View>;

  return <View style={styles.root}>
    {loadedBookmark && <WebView
      key={retry}
      ref={web}
      source={source}
      accessibilityLabel={"note" in props ? props.note.title : `${props.lesson.title} revision book`}
      originWhitelist={["*"]}
      onShouldStartLoadWithRequest={(request) => isRevisionDocument(request.url)}
      javaScriptEnabled
      domStorageEnabled={false}
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never"
      onLoadEnd={mount}
      onMessage={onMessage}
      onError={fail}
      onRenderProcessGone={fail}
      onContentProcessDidTerminate={() => {
        if (retry >= 1) { fail(); return; }
        readyRef.current = false;
        onReadingModeChange(false);
        setReady(false);
        setRetry(value => value + 1);
      }}
      style={styles.web}
    />}
    {!ready && <View pointerEvents="none" style={styles.loading}>
      {"note" in props
        ? <ScreenSkeleton variant="noteCover" label="Loading study note" />
        : <ScreenSkeleton variant="reader" label="Loading revision book" style={styles.reader} />}
    </View>}
    {bookmarkError && <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.title}>Couldn’t save this bookmark on your device.</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#faf7f2" },
  web: { flex: 1, backgroundColor: "#faf7f2" },
  message: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 20, backgroundColor: "#faf7f2" },
  title: { color: "#28261f", fontSize: 15, lineHeight: 23, textAlign: "center" },
  action: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 8, borderColor: "#cdbfa9", borderWidth: 1, backgroundColor: "#fffaf0" },
  actionText: { color: "#173e31", fontSize: 14, fontWeight: "600" },
  loading: { ...StyleSheet.absoluteFillObject, backgroundColor: "#faf7f2", overflow: "hidden" },
  reader: { width: "100%", maxWidth: 860, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4 },
  notice: { backgroundColor: "#fffaf0", padding: 8 },
});
