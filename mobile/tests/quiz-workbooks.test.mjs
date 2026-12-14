import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { act } from "react";
import textbook from "../../content/course/elementary-1/manifest.json" with { type: "json" };
import records from "../../content/course/elementary-1/unit-checkpoints.json" with { type: "json" };
import { screen } from "./study-screen-host.mjs";

const elementary = records.map(({ questions, ...record }) => ({
  ...record, id: record.slug, questionCount: questions.length,
}));
const catalog = {
  checkpoints: [{ id: "hsk", slug: "hsk-1-unit-1-checkpoint", unitNumber: 1, hskLevel: 1,
    lessonRange: "Lessons 1–4", subjects: ["Reading"], duration: 5, questionCount: 12 }],
  skillDrills: [{ id: "d", slug: "drill", title: "Reading drill", duration: 5, questionCount: 3 }],
  elementaryCheckpoints: elementary,
};

async function open(t, params, data = catalog, width = 390) {
  const routes = [];
  const ui = await screen(t, "quizzes/index", async (path, options) => {
    assert.equal(path, "/api/mobile/quizzes");
    assert.equal(options, undefined);
    return typeof data === "function" ? data() : data;
  }, {
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ push: href => routes.push(href) }) },
    "react-native": { useWindowDimensions: () => ({ width, height: 650, fontScale: width === 320 ? 2 : 1 }) },
    "./usePreviousPage": { usePreviousPage: () => ({ label: "Study", goBack: () => routes.push("back") }) },
    "lucide-react-native": { ChevronLeft: () => null },
  }, { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" });
  return { ...ui, routes };
}

const illustrations = ui => ui.all("image").map(image => image.source?.uri)
  .filter(uri => uri?.includes("/images/mandario/course/"));

test("while totals load, both course links, their paintings and navigation work, even on a failed request", async t => {
  const request = Promise.withResolvers();
  const ui = await open(t, {}, request.promise, 320);
  assert.ok(ui.button(/^Back to Study$/));
  assert.equal(ui.all("menu").length, 1);
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /Choose the course/);
  const counts = ui.all("view").filter(v => v.testID === "quiz-count-loading");
  assert.equal(counts.length, 2);
  assert.ok(counts.every(v => v.accessibilityElementsHidden && v.pointerEvents === "none"));
  const art = illustrations(ui);
  assert.match(art[0], /hsk-3\/neighbors.webp/);
  assert.match(art[1], /hsk-2\/classroom.webp/);
  await ui.press(/^Mandario HSK 1–6\. Open workbook$/);
  await act(async () => request.reject(new Error("offline")));
  assert.deepEqual(illustrations(ui), art);
  assert.ok(!ui.all("view").some(v => v.testID === "quiz-count-loading"));
  assert.ok(ui.button(/Try again/));
  await ui.press(/^Elementary Comprehensive I\. Open workbook$/);
  assert.deepEqual(ui.routes.map(route => route.params.track), ["hsk", "elementary-1"]);
});

test("pending workbooks retain real course headers and first illustrations, with no fake controls or progress", async t => {
  for (const [params, heading, art, width] of [
    [{ track: "hsk" }, "Mandario HSK 1–6", "hsk-2/coffee", 390],
    [{ level: "6" }, "Mandario HSK 1–6", "hsk-2/opinion", 390],
    [{ track: "elementary-1" }, "Elementary Comprehensive I", "hsk-3/meeting", 390],
    [{ track: "elementary-1" }, "Elementary Comprehensive I", null, 320],
    [{ level: "1" }, "Mandario HSK 1–6", null, 320],
  ]) {
    const request = Promise.withResolvers();
    const ui = await open(t, params, request.promise, width);
    assert.ok(ui.text().includes(heading));
    assert.ok(ui.button(/^Back to Study$/));
    assert.equal(ui.all("menu").length, 1);
    assert.equal(ui.all("button").length, 1);
    assert.deepEqual(ui.busyLabels(), ["Loading quizzes"]);
    assert.equal(ui.all("view").find(v => v.accessibilityRole === "progressbar").pointerEvents, "none");
    assert.equal(ui.all("view").filter(v => v.testID === "quiz-unit-loading").length, 3);
    assert.equal(ui.all("view").some(v => v.testID === "quiz-levels-loading"), params.track !== "elementary-1");
    assert.doesNotMatch(ui.text(), /not available|aren’t available|Start quiz|Review lessons|questions|Skill drills/);
    if (art) assert.ok(illustrations(ui)[0].endsWith(art + ".webp"));
    else assert.deepEqual(illustrations(ui), []);
    const checkpoints = params.level === "6"
      ? [{ ...catalog.checkpoints[0], hskLevel: 6, slug: "hsk-6-unit-1-checkpoint" }] : catalog.checkpoints;
    await act(async () => request.resolve({ ...catalog, checkpoints }));
    assert.deepEqual(ui.busyLabels(), []);
    assert.ok(ui.text().includes(heading));
    assert.ok(ui.button(/^Start quiz for /));
    assert.ok(!ui.all("view").some(v => v.testID === "quiz-unit-loading"));
    if (art) assert.ok(illustrations(ui)[0].endsWith(art + ".webp"));
    else assert.deepEqual(illustrations(ui), []);
  }
});

test("refreshing a loaded workbook never covers the existing units with placeholders", async t => {
  const request = Promise.withResolvers();
  let first = true;
  const ui = await open(t, { track: "elementary-1" }, () => first ? catalog : request.promise);
  first = false;
  await act(async () => { void ui.client.invalidateQueries({ queryKey: ["mobile-quizzes"] }); });
  assert.deepEqual(ui.busyLabels(), []);
  assert.ok(ui.button(/^Review lessons for Elementary I · Unit 6$/));
  await act(async () => request.resolve(catalog));
  assert.ok(ui.button(/^Start quiz for Elementary I · Unit 6$/));
});

test("Quizzes opens two whole-cover course links with readable, wrapping labels at 320pt and 200%", async t => {
  const ui = await open(t, {}, catalog, 320);
  assert.match(ui.text(), /Choose the course/);
  assert.match(ui.text(), /6 checkpoints/);
  assert.doesNotMatch(ui.text(), /All HSK|Start quiz|Review lessons/);
  const links = ui.all("button").filter(b => b.accessibilityRole === "link");
  assert.equal(links.length, 2);
  for (const link of links) {
    const style = Object.assign({}, ...link.style({ pressed: true }));
    assert.notEqual(style.flexDirection, "row");
    assert.ok(style.opacity < 1);
  }
  for (const node of ui.all("text")) {
    assert.equal(node.numberOfLines, undefined);
    assert.notEqual(node.allowFontScaling, false);
  }
  await ui.press(/^Mandario HSK 1–6\. Open workbook$/);
  await ui.press(/^Elementary Comprehensive I\. Open workbook$/);
  assert.deepEqual(ui.routes, ["hsk", "elementary-1"].map(track => ({ pathname: "/quizzes", params: { track } })));
  const hsk = await open(t, ui.routes[0].params);
  assert.ok(hsk.button(/^Skill drills$/));
  assert.ok(hsk.button(/^Start quiz for HSK 1 · Unit 1$/));
  assert.ok(!hsk.button(/^Review lessons for Elementary/));
});

test("all six Elementary booklets match the course, review the exact unit, and open only their own quizzes", async t => {
  const ui = await open(t, { track: "elementary-1", level: "6" });
  assert.equal(elementary.length, 6);
  assert.doesNotMatch(ui.text(), /All HSK|Skill drills|HSK 6|aren’t available/);
  const pictures = ui.all("image").filter(image => image.source?.uri?.includes("/images/mandario/course/"));
  assert.equal(pictures.length, 6);
  for (const picture of pictures) {
    const asset = new URL(picture.source.uri).pathname;
    assert.ok(existsSync(new URL("../../public" + asset, import.meta.url)), asset);
  }
  for (const { number, title } of textbook.units) {
    const row = elementary.find(r => r.unitNumber === number);
    assert.ok(ui.text().includes(title));
    assert.ok(ui.text().includes(row.lessonRange));
    const unit = "Elementary I · Unit " + number;
    await ui.press(new RegExp("^Topics for " + unit + "$"));
    assert.ok(ui.text().includes(row.description));
    await ui.press(new RegExp("^Review lessons for " + unit + "$"));
    await ui.press(new RegExp("^Start quiz for " + unit + "$"));
    assert.deepEqual(ui.routes.splice(0), [
      { pathname: "/(tabs)/learn", params: { track: "elementary-1", unit: String(number) } },
      "/exam/" + row.slug,
    ]);
  }
});

test("older or partial catalogs keep all textbook review links but never invent quiz starts", async t => {
  for (const published of [undefined, [], [elementary[5]]]) {
    const ui = await open(t, { track: "elementary-1" }, { ...catalog, elementaryCheckpoints: published }, 320);
    assert.match(ui.text(), /checkpoints aren’t available yet/);
    assert.equal(ui.all("button").filter(b => b.accessibilityLabel?.startsWith("Review lessons")).length, 6);
    assert.equal(ui.all("button").filter(b => b.accessibilityLabel?.startsWith("Start quiz")).length, published?.length ?? 0);
    for (const row of elementary) assert.ok(ui.text().includes(row.lessonRange));
    assert.ok(!ui.button(/^Start quiz for Elementary I · Unit 1$/));
    if (published?.length) assert.ok(ui.button(/^Start quiz for Elementary I · Unit 6$/));
    else assert.doesNotMatch(ui.text(), /questions|Start quiz|Topics/);
  }
});
