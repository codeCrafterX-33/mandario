import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const app = new URL("../app/", import.meta.url);
const drawerHosts = new Set(["StudyMenu", "FixedStudyHeader", "StudioHeader", "DashboardHeader", "LabHeader", "LithoHomeHeader"]);
const scrollContainers = new Set(["ScrollView", "FlatList", "SectionList"]);
const tag = (opening, source) => opening.tagName.getText(source).split(".").at(-1);

test("each mobile drawer host is outside scrollable content, across all navigation routes", () => {
  const nested = [], routes = new Set();
  for (const path of readdirSync(app, { recursive: true }).filter(name => name.endsWith(".tsx"))) {
    const source = ts.createSourceFile(path, readFileSync(new URL(path, app), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node, insideScroll = false) {
      const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
      const name = opening ? tag(opening, source) : "";
      if (drawerHosts.has(name)) {
        routes.add(path);
        if (insideScroll) nested.push(`${path}:<${name}>`);
      }
      ts.forEachChild(node, child => visit(child, insideScroll || scrollContainers.has(name)));
    }
    visit(source);
  }
  for (const route of ["(tabs)/learn.tsx", "(tabs)/vocabulary.tsx", "(tabs)/exams.tsx", "(tabs)/profile.tsx", "learn/books.tsx", "learn/levels.tsx"]) {
    assert.ok(routes.has(route), `Expected the drawer to remain available on ${route}`);
  }
  assert.deepEqual(nested, []);
});
