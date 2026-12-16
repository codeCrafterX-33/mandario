import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { loadModule, screen } from "./study-screen-host.mjs";
import * as hsk1 from "../../lib/hsk1-paper-codes.ts";
import * as hsk2 from "../../lib/hsk2-paper-codes.ts";
import * as hsk34 from "../../lib/hsk34-paper-codes.ts";
import * as hsk56 from "../../lib/hsk56-paper-codes.ts";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const { redirectSystemPath } = loadModule("../app/+native-intent.ts", {
  "../../lib/hsk1-paper-codes": hsk1, "../../lib/hsk2-paper-codes": hsk2,
  "../../lib/hsk34-paper-codes": hsk34, "../../lib/hsk56-paper-codes": hsk56,
});
const require = createRequire(import.meta.url);
// Expo Router's initial state takes the URL directly; the subscription path
// first runs extractExpoPathFromURL. Exercise both installed parsers.
const { extractExpoPathFromURL } = require("expo-router/build/fork/extractPathFromURL.js");
const { getUrlWithReactNavigationConcessions } = require("expo-router/build/fork/getStateFromPath-forks.js");
const { resolveHref } = require("expo-router/build/link/href.js");
const slug = "hsk-1-h11004";

test("the app handoff retains an ordered drill on both warm and cold opens", () => {
  const query = "?lesson=hsk1-first-connections&drill=v1.trace.word." + encodeURIComponent("你好");
  for (const initial of [true, false]) {
    for (const prefix of ["mandario:///learn/", "mandario://learn/", "/learn/", "/"]) {
      const href = redirectSystemPath({path: prefix + "characters" + query, initial});
      assert.equal(href, "/learn/characters" + query);
      const parsed = getUrlWithReactNavigationConcessions(initial ? href : extractExpoPathFromURL([], href));
      assert.equal(parsed.nonstandardPathname, "learn/characters/");
    }
  }
});

test("native exam links retain the exam segment on startup, reload and warm open", () => {
  for (const paper of [slug, "hsk-2-sample-hsk2", "hsk-3-h31553b", "hsk-4-h41005", "hsk-5-h51001", "hsk-6-h61000"]) {
    for (const initial of [true, false]) {
      for (const path of ["mandario://exam/" + paper, "mandario:///exam/" + paper, "mandario:///" + paper, "/" + paper]) {
        const href = redirectSystemPath({ path, initial });
        const parsed = getUrlWithReactNavigationConcessions(initial ? href : extractExpoPathFromURL([], href));
        assert.equal(parsed.nonstandardPathname, "exam/" + paper + "/");
      }
      for (const suffix of ["/start", "/attempt?attemptId=test-id"]) {
        const path = "mandario://exam/" + paper + suffix;
        const href = redirectSystemPath({ path, initial });
        assert.equal(href, "/exam/" + paper + suffix);
      }
    }
  }
});

test("missing pages, non-paper links and unrelated app callbacks stay untouched", () => {
  for (const path of ["/unknown", "mandario://sso-callback?code=example", "mandario://learn/listening",
    "mandario:///hsk-1-h11999", "mandario:///hsk-4-h11004", "mandario:///hsk-1-h11004/attempt",
    "mandario://exam/hsk-1-h11004/no-such-section", "https://example.test/hsk-1-h11004", "other:///hsk-1-h11004"]) {
    assert.equal(redirectSystemPath({ path, initial: true }), path);
  }
});

test("Back and Cancel on Ready both restore this overview, never a stale deep-link predecessor", async t => {
  const title = "HSK 1 · H11004 Full Paper";
  for (const previous of [
    { routeName: undefined }, { routeName: "+not-found" },
    { routeName: "exam/[slug]/index", routeSlug: "hsk-1-h10902", label: "HSK 1 · H10902 Full Paper" },
    { routeName: "results/[attemptId]", label: "Another paper" },
    { routeName: "exam/[slug]/index", routeSlug: slug, label: title, expectedBack: true },
    { routeName: "results/[attemptId]", label: title, expectedBack: true },
  ]) {
    const calls = [];
    const back = () => calls.push("back");
    const router = { canGoBack: () => !!previous.routeName, back, replace: href => calls.push(resolveHref(href)) };
    const page = { usePreviousPage: () => ({ ...previous, goBack: back }) };
    const ui = await screen(t, "exam/[slug]/start", async (path, opts) => {
      assert.equal(path, "/api/mobile/exams/" + slug);
      assert.equal(opts.method, undefined);
      return { exam: { title, slug, duration: 35, questionCount: 40, subjects: ["Listening", "Reading"] } };
    }, {
      "./usePreviousPage": page, "@/components/usePreviousPage": page,
      "expo-router": { useLocalSearchParams: () => ({ slug }), useRouter: () => router },
      "expo-audio": { createAudioPlayer: () => assert.fail("unexpected playback") },
      "lucide-react-native": { ChevronLeft: () => null },
      "@react-navigation/native": { useIsFocused: () => false },
      "@/features/exam/timedPaper": timedPaper,
    }, { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" });
    await ui.press(previous.expectedBack ? /^Back to HSK 1 · H11004 Full Paper$/ : /^Back to Exam Overview$/);
    await ui.press(/^Cancel$/);
    const expected = previous.expectedBack ? "back" : "/exam/" + slug;
    assert.deepEqual(calls, [expected, expected]);
  }
});
