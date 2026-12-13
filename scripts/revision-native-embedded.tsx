// Bundled for a standalone WebView, never served remotely. All auth and
// navigation stay native; only a single lesson's study material comes in.
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RevisionBook } from "../components/study/RevisionBook";
import { RevisionBookLayout } from "../components/study/RevisionBookLayout";
import {
  nativeRevisionSections, publicImageOrigin, revisionBookmarkOffset, type RevisionSheetData,
} from "../components/study/revision-native";

type Payload = RevisionSheetData & {
  label: string;
  backLabel: string;
  bookmark: string | null;
  assetOrigin: string;
};
type Event = { type: "ready" | "error" | "back" | "practice" | "notes" }
  | { type: "bookmark"; value: string | null }
  | { type: "speak"; text: string }
  | { type: "reading"; active: boolean };
const bridge = window as Window & {
  MandarioRevision?: { mount: (payload: Payload) => void };
  ReactNativeWebView?: { postMessage: (message: string) => void };
};
const send = (event: Event) => bridge.ReactNativeWebView?.postMessage(JSON.stringify(event));
const error = () => send({ type: "error" });

function Ready() {
  useEffect(() => send({ type: "ready" }), []);
  return null;
}

let mounted = false;
function mount(payload: Payload) {
  if (mounted) return;
  mounted = true;
  try {
    const { lesson, label, backLabel, bookmark, supplement, assetOrigin } = payload;
    const imageOrigin = publicImageOrigin(assetOrigin);
    const sections = nativeRevisionSections(payload, { imageOrigin, toneColors: true, speak: text => send({ type: "speak", text }) });
    const position = revisionBookmarkOffset(bookmark, sections, [...lesson.words, ...(supplement ?? [])]);
    const bookmarkStore = {
      getItem: () => position === null ? null : String(position),
      setItem: (_key: string, value: string) => send({ type: "bookmark", value: "web:" + value }),
      removeItem: () => send({ type: "bookmark", value: null }),
    };
    const root = createRoot(document.getElementById("revision-root")!, { onUncaughtError: error });
    // The fixed native header already owns Back, outside the scrolling book.
    root.render(<RevisionBookLayout lesson={lesson} backLabel={backLabel} imageOrigin={imageOrigin}
      link={(type, className, text) => type === "back" ? null :
        <button type="button" className={className} onClick={() => send({ type })}>{text}</button>}>
      <RevisionBook lessonSlug={lesson.slug} title={lesson.title} label={label} sections={sections} bookmarkStore={bookmarkStore}
        keepBookmarkInReadingMode onReadingChange={active => send({ type: "reading", active })} />
      <Ready />
    </RevisionBookLayout>);
  } catch {
    error();
  }
}
bridge.MandarioRevision = { mount };
