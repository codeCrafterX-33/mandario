import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { loadModule } from "./study-screen-host.mjs";
import * as motion from "../src/features/home/lithoMotion.ts";
import { LITHO_NATIVE_HTML } from "../src/features/home/lithoNativeDocument.generated.ts";

const input = { width: 390, height: 820, range: 640, maxScroll: 640 };

// Metro evaluates the release gate when the module loads. Keep each fixture
// independent of the developer's environment and restore it before rendering.
function loadBackdrop(mode, modules) {
  const flag = "EXPO_PUBLIC_MANDARIO_HOME_WEBGL";
  const original = process.env[flag];
  const dev = Object.getOwnPropertyDescriptor(globalThis, "__DEV__");
  try {
    globalThis.__DEV__ = mode === "dev";
    if (mode === "opt-in") process.env[flag] = "1";
    else delete process.env[flag];
    return loadModule("../src/features/home/LithoHomeBackdrop.tsx", modules);
  } finally {
    if (original === undefined) delete process.env[flag];
    else process.env[flag] = original;
    if (dev) Object.defineProperty(globalThis, "__DEV__", dev);
    else delete globalThis.__DEV__;
  }
}

// Mount the shipped host, substituting native views, frame clock and bridge I/O.
async function mount(t, { installed = true, reduced = false, layout = input, os = "ios", mode = "dev" } = {}) {
  const states = [], listeners = new Set(), motionListeners = new Set(), scroll = { value: 0 };
  let browser, fallback, onFrame, running = false, time = 0;
  function WebView(props) {
    React.useImperativeHandle(props.ref, () => ({
      injectJavaScript(code) {
        // Exercise the actual JS string crossing into the document.
        const receive = state => states.push(JSON.parse(JSON.stringify(state)));
        runInNewContext(code, { window: { __mandarioLithoSetState: receive } }, { timeout: 100 });
      },
    }));
    React.useLayoutEffect(() => {
      browser = props;
      return () => { browser = undefined; };
    });
    return null;
  }
  function LithoParticleGlyph(props) {
    React.useLayoutEffect(() => {
      fallback = props;
      return () => { fallback = undefined; };
    });
    return null;
  }
  const { LithoHomeBackdrop } = loadBackdrop(mode, {
    "./lithoNativeDocument.generated": { LITHO_NATIVE_HTML },
    "./LithoParticleGlyph": { LithoParticleGlyph },
    "./lithoMotion": motion,
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native": {
      Platform: { OS: os },
      TurboModuleRegistry: { get: name => installed && name === "RNCWebViewModule" ? {} : null },
      View: ({ children }) => children,
      StyleSheet: { create: styles => styles, absoluteFillObject: {} },
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => reduced,
        addEventListener(_, callback) {
          motionListeners.add(callback);
          return { remove: () => motionListeners.delete(callback) };
        },
      },
      AppState: {
        currentState: "active",
        addEventListener(_, callback) {
          listeners.add(callback);
          return { remove: () => listeners.delete(callback) };
        },
      },
    },
    "react-native-webview": { WebView },
    "react-native-reanimated": {
      useReducedMotion: () => reduced, runOnJS: fn => fn,
      useSharedValue: value => React.useRef({ value }).current,
      useFrameCallback(fn, active) {
        onFrame = fn;
        return React.useMemo(() => {
          running = active;
          return { setActive: value => { running = value; } };
        }, []);
      },
    },
  });
  const root = createRoot({ nodeType: 1, tagName: "DIV", addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(async () => act(() => root.unmount()));
  await act(async () => root.render(React.createElement(LithoHomeBackdrop, { scroll, ...layout })));
  return {
    get browser() { return browser; }, get fallback() { return fallback; },
    states, scroll,
    async message(data, url = "about:blank") {
      await act(async () => browser.onMessage({ nativeEvent: { data, url } }));
    },
    async reduce() { await act(async () => { for (const listener of motionListeners) listener(true); }); },
    async change(state) { await act(async () => { for (const listener of listeners) listener(state); }); },
    advance(y) {
      scroll.value = y;
      for (let i = 0; i < 3 && running; i++) onFrame({ timestamp: time += 50 });
      return states.at(-1);
    },
  };
}

test("release Home keeps native particles unless WebGL is explicitly enabled", async t => {
  const standard = await mount(t, { mode: "release" });
  assert.ok(!standard.browser);
  assert.equal(standard.fallback.scroll, standard.scroll);
  const optedIn = await mount(t, { mode: "opt-in" });
  assert.ok(optedIn.browser);
});

test("Home loads only the embedded document and declines navigation outside it", async t => {
  const { browser } = await mount(t);
  assert.equal(browser.source.html, LITHO_NATIVE_HTML);
  assert.equal(browser.source.uri, undefined);
  // Have RN WebView pass *every* request to our URL guard, not OS Linking.
  assert.deepEqual(browser.originWhitelist, ["*"]);
  assert.equal(browser.javaScriptCanOpenWindowsAutomatically, false);
  assert.equal(browser.allowFileAccess, false);
  assert.equal(browser.mixedContentMode, "never");
  assert.equal(browser.incognito, true);
  assert.equal(browser.sharedCookiesEnabled, false);
  const permits = url => browser.onShouldStartLoadWithRequest({ url });
  assert.equal(permits("about:blank"), true);
  for (const url of ["https://example.test/", "http://localhost", "mandario://learn", "file:///sample", "about:blank.evil"]) {
    assert.equal(permits(url), false, url);
  }
  const policy = LITHO_NATIVE_HTML.match(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i)?.[1];
  assert.ok(policy, "offline HTML must include a CSP");
  const directives = policy.split(";").map(rule => rule.trim());
  for (const name of ["default-src", "connect-src", "frame-src", "object-src", "base-uri", "form-action"]) {
    assert.ok(directives.includes(name + " 'none'"), name);
  }
  assert.ok(directives.includes("script-src 'unsafe-inline'"));
  assert.ok(directives.includes("img-src data:"));
  assert.ok(directives.includes("style-src 'unsafe-inline'"));
  assert.ok(!/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=/i.test(LITHO_NATIVE_HTML));
});

// Exercise the actual generated Three.js bundle with a tiny canvas fixture.
// The device can sample text but cannot allocate a WebGL context.
function bootWithoutWebGL() {
  const messages = [], sampled = [], network = [], contexts = [];
  function request(url) { network.push(url); }
  function canvas() {
    return {
      style: {}, addEventListener() {},
      getContext(kind) {
        contexts.push(kind);
        if (kind !== "2d") return null;
        return {
          fillRect() {}, fillText(char) { sampled.push(char); },
          getImageData(_, __, w, h) {
            const data = new Uint8ClampedArray(w * h * 4);
            data[(w + 1) * 4] = data[(2 * w + 2) * 4] = 255;
            return { data };
          },
        };
      },
    };
  }
  const sandbox = {
    document: { getElementById: () => ({}), createElement: canvas, createElementNS: canvas },
    ReactNativeWebView: { postMessage: message => messages.push(JSON.parse(message)) },
    fetch: request, XMLHttpRequest: request, WebSocket: request,
  };
  sandbox.window = sandbox;
  const script = LITHO_NATIVE_HTML.match(/<script>([\s\S]+?)<\/script>/)[1];
  runInNewContext(script, sandbox, { timeout: 3000 });
  assert.deepEqual(network, []);
  assert.deepEqual(sampled, ["汉", "学", "通"]);
  assert.ok(contexts.some(kind => kind.startsWith("webgl")));
  assert.deepEqual(messages, [{ type: "failed" }]);
  return JSON.stringify(messages[0]);
}

test("GPU unavailable at startup: the real offline script tells the host to retain its fallback", async t => {
  const host = await mount(t);
  await host.message(bootWithoutWebGL());
  assert.ok(!host.browser);
  assert.equal(host.fallback.scroll, host.scroll);
});

test("Home sends clamped progress through the ready bridge and pauses in the background", async t => {
  const host = await mount(t);
  assert.equal(host.fallback.scroll, host.scroll, "local fallback stays visible during startup");
  await host.message("not JSON");
  await host.message('{"type":"unknown"}');
  await host.message('{"type":"ready"}', "https://example.test/");
  host.advance(320);
  assert.equal(host.states.length, 0);
  await host.message('{"type":"ready"}');
  assert.equal(host.fallback, undefined);
  for (const [scroll, expected] of [[320, .5], [800, 1], [-30, 0]]) {
    assert.deepEqual(host.advance(scroll), { progress: expected, travel: expected, active: true });
  }
  await host.change("background");
  assert.equal(host.advance(320).active, false);
  await host.change("active");
  assert.equal(host.advance(320).active, true);
});

test("the cloud can keep travelling after the last character has formed", async t => {
  const host = await mount(t, { layout: { ...input, range: 600, maxScroll: 1000 } });
  await host.message('{"type":"ready"}');
  assert.deepEqual(host.advance(600), { progress: 1, travel: 6 / 7, active: true });
  assert.deepEqual(host.advance(700), { progress: 1, travel: 1, active: true });
});

test("Android accepts its inline document's opaque origin without clearing shared cookies", async t => {
  const host = await mount(t, { os: "android" });
  assert.equal(host.browser.incognito, false);
  assert.equal(host.browser.thirdPartyCookiesEnabled, false);
  await host.message('{"type":"ready"}', "https://example.test");
  assert.equal(host.states.length, 0);
  await host.message('{"type":"ready"}', "null");
  assert.equal(host.advance(320).progress, .5);
});

test("a renderer that never becomes ready times out without leaving a blank hero", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const host = await mount(t);
  assert.ok(host.browser);
  await act(async () => t.mock.timers.tick(6000));
  assert.ok(!host.browser);
  assert.equal(host.fallback.scroll, host.scroll);
});

for (const failure of ["failed", "onError", "onHttpError", "onRenderProcessGone", "onContentProcessDidTerminate"]) {
  test(failure + " unmounts WebView and restores the native glyph at the current scroll", async t => {
    const host = await mount(t);
    await host.message('{"type":"ready"}');
    host.advance(320);
    if (failure === "failed") await host.message('{"type":"failed"}');
    else await act(async () => host.browser[failure]({ nativeEvent: {} }));
    assert.ok(!host.browser);
    assert.equal(host.fallback.scroll, host.scroll);
    assert.equal(host.fallback.range, input.range);
    const messages = host.states.length;
    host.advance(480);
    assert.equal(host.states.length, messages);
  });
}

test("missing native WebView or Reduce Motion avoids loading the document", async t => {
  for (const options of [{ installed: false }, { reduced: true }]) {
    const host = await mount(t, options);
    assert.ok(!host.browser);
    assert.equal(host.fallback.scroll, host.scroll);
  }
});

test("switching Reduce Motion on while animating removes the renderer", async t => {
  const host = await mount(t);
  await host.message('{"type":"ready"}');
  await host.reduce();
  assert.ok(!host.browser);
  assert.equal(host.fallback.scroll, host.scroll);
  assert.equal(host.fallback.forcedReduced, true);
});
