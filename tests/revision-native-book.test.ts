import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import postcss from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { REVISION_NATIVE_HTML } from "../mobile/src/features/learn/revisionNativeDocument.generated";
import { allCourseLessons } from "../lib/chinese-course";
import { revisionSections } from "../components/study/revision-content";
import { revisionMaterials } from "../components/study/revision-materials";
import { nativeRevisionSections, revisionBookmarkOffset, publicImageOrigin } from "../components/study/revision-native";

const lesson = allCourseLessons.find(item => item.slug === "hsk1-people-and-places")!;
const { illustration, grammarIllustrations, glossary, vocabulary } = revisionMaterials(lesson);
const payload = {
  lesson, illustration, grammarIllustrations,
  glossary: glossary ? Object.fromEntries(glossary) : null, supplement: vocabulary.slice(lesson.words.length),
};

test("the bundled reader uses every web revision section and block, including illustrated grammar", () => {
  const web = revisionSections(lesson);
  const mobile = nativeRevisionSections(JSON.parse(JSON.stringify(payload)));
  const markup = (sections: typeof web) => sections.map(({ title, blocks }) =>
    [title, blocks.map(({ id, content }) => [id, renderToStaticMarkup(content)])]);
  assert.deepEqual(markup(mobile), markup(web));
  assert.equal(mobile[0].title, "What to remember");
});

test("web and bundled single pages project from the same camera and keep the original turn and return", () => {
  const web = readFileSync(new URL("../components/study/study-book.module.css", import.meta.url), "utf8");
  const bundled = REVISION_NATIVE_HTML.split("<style>")[1].split("</style>")[0];
  for (const css of [web, bundled]) {
    const sheet = postcss.parse(css);
    const turns = new Map<string, string>();
    sheet.walkDecls("animation", rule => {
      const [name, ...timing] = rule.value.split(/\s+/);
      turns.set(name, timing.join(" "));
    });
    const paths: number[][] = [];
    sheet.walkAtRules("keyframes", frames => {
      const angles: number[] = [];
      frames.walkDecls("transform", rule => {
        if (!rule.value.includes("var(--leaf-projection")) return;
        angles.push(Number(rule.value.match(/rotateY\((-?\d+)/)?.[1]));
      });
      if (!angles.length) return;
      assert.equal(turns.get(frames.params), "1.25s cubic-bezier(.22,.7,.25,1) both");
      paths.push(angles);
    });
    assert.deepEqual(paths, [[0, -88], [-88, 0]]);
    assert.match(css, /--book-depth:\s*1800px/);
    const narrow: string[] = [];
    sheet.walkAtRules("media", media => {
      if (!/max-width:\s*1023px/.test(media.params)) return;
      media.walkDecls("--leaf-projection", rule => {
        assert.match(rule.parent!.toString(), /perspective:\s*none/);
        narrow.push(rule.value);
      });
    });
    assert.equal(narrow.length, 1);
    assert.match(narrow[0], /^translate\(.+?\)\s+perspective\(var\(--book-depth\)\)\s+translate\(/s);
  }
});

test("both legacy native IDs and web continuation offsets resume the correct block", () => {
  const sections = nativeRevisionSections(payload);
  const offset = (value: string | null) => revisionBookmarkOffset(value, sections, vocabulary);
  assert.equal(offset("intro"), 0);
  assert.equal(offset("goals"), 0);
  assert.equal(offset("words-" + vocabulary[5].hanzi), lesson.goals.length + 5);
  assert.equal(offset("grammar-" + lesson.grammar![0].id), lesson.goals.length + vocabulary.length);
  assert.equal(offset("web:3.5"), 3.5);
  assert.equal(offset("web:0"), 0);
  for (const invalid of ["web:NaN", "web:-1", "web:500000", "unknown", null]) assert.equal(offset(invalid), null);
});

test("only secure public image origins are eligible for the isolated reader", () => {
  assert.equal(publicImageOrigin("https://example.org"), "https://example.org");
  for (const value of ["http://example.org", "https://user:pw@example.org", "data:text/html,hi", "foo", "https://example.org/foo"]) {
    assert.equal(publicImageOrigin(value), null);
  }
});

test("native speaker and translated examples retain separate labelled playback targets", () => {
  const sections = nativeRevisionSections(payload, { speak: () => {} });
  const words = sections.find(section => section.id === "vocabulary")!;
  const content = renderToStaticMarkup(words.blocks[0].content);
  assert.match(content, /aria-label="Hear 他"/);
  assert.match(content, /aria-label="Hear 他是我的朋友。"/);
  assert.match(content, /<svg[^>]+width="16"[^>]+stroke="#1f6f5b"[^>]+lucide-volume-2/);
  const web = revisionSections(lesson).find(section => section.id === "vocabulary")!;
  assert.doesNotMatch(renderToStaticMarkup(web.blocks[0].content), /aria-label="Hear/);
});

test("the mobile vocabulary shows a visible speaker for both the word and sentence, with lesson tone colors", () => {
  const mobile = nativeRevisionSections(payload, { speak: () => {}, toneColors: true });
  const words = mobile.find(section => section.id === "vocabulary")!;
  const markup = renderToStaticMarkup(words.blocks[0].content);
  assert.equal((markup.match(/lucide-volume-2/g) ?? []).length, 2);
  assert.match(markup, /color:#bd4938[^>]*>tā/i);
  assert.match(markup, /color:#175a67[^>]*>shì/i);
  assert.match(markup, /color:#246e55[^>]*>wǒ/i);
  const web = renderToStaticMarkup(revisionSections(lesson).find(section => section.id === "vocabulary")!.blocks[0].content);
  assert.doesNotMatch(web, /lucide-volume-2|style="color:#/);
});
