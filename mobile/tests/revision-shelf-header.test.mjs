import assert from "node:assert/strict";
import { test } from "node:test";
import { screen } from "./study-screen-host.mjs";

const noIcon = () => null;
const flatten = style => Object.assign({}, ...[style].flat());

test("the revision shelf centers both labels between equal controls and keeps contextual Back", async t => {
  let returns = 0;
  const ui = await screen(t, "learn/revision/index", async () => ({ series: [] }), {
    "expo-router": { useRouter: () => ({}), usePathname: () => "/learn/revision" },
    "./usePreviousPage": { usePreviousPage: () => ({ label: "Mandario HSK 1", goBack: () => { returns++; } }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 47, right: 0 }) },
    "lucide-react-native": { ChevronLeft: noIcon, Menu: noIcon },
    "@/features/learn/BookShelfHero": { BookShelfHero: () => null },
  }, {
    "@/components/StudioHeader": "../src/components/StudioHeader.tsx",
    "@/components/StudyMenu": "../src/components/StudyMenu.tsx",
  });
  assert.doesNotMatch(ui.text(), /Mandario HSK 1/);
  const back = ui.button(/^Back to Mandario HSK 1$/);
  const menu = ui.button(/^Open menu$/);
  assert.ok(back.style.width >= 48 && back.style.height >= 48);
  assert.equal(back.children.props.size, 24);
  assert.equal(back.style.width, menu.style.width);
  assert.ok(ui.all("view").some(v => flatten(v.style).paddingHorizontal === 47));
  for (const line of ["STUDY BOOKS", "Lesson Revision"]) {
    const text = ui.all("text").find(node => node.children === line);
    assert.equal(flatten(text.style).textAlign, "center");
    assert.notEqual(text.numberOfLines, 1, "allow wrapping for large text on narrow screens");
  }
  await ui.press(/^Back to Mandario HSK 1$/);
  assert.equal(returns, 1);
});
