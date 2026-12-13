import assert from "node:assert/strict";
import { test } from "node:test";
import { openLesson } from "./lesson-screen-host.mjs";

for (const { track, slug, label, from, history, pop } of [
  { track: "hsk-2", slug: "hsk2-routines-and-rest", label: "Mandario HSK 2", from: "books", history: true, pop: true },
  { track: "hsk-2", slug: "hsk2-routines-and-rest", label: "Mandario HSK 2", from: "books", history: false },
  { track: "elementary-1", slug: "your-first-hello", label: "All adventures", from: "home", history: true },
]) {
  test(`the pinned ${label} link ${pop ? "returns to the existing shelf" : "opens the correct shelf"} from ${from}`, async t => {
    const navigation = [];
    const ui = await openLesson(t, track, "01", "exercises", {
      overrides: {
        "expo-router": {
          useLocalSearchParams: () => ({ slug, from, activity: track === "hsk-2" ? "hsk2-l1-exercises" : "hello-exercises" }),
          useRouter: () => ({
            canGoBack: () => history,
            back: () => navigation.push("back"),
            replace: route => navigation.push(route),
          }),
        },
      },
    });

    assert.ok(!ui.button(/^Mandario home$/));
    assert.equal(ui.all("menu").length, 1);
    const links = ui.all("button").filter(b => b.accessibilityLabel === label);
    assert.equal(links.length, 1);
    assert.equal(links[0].accessibilityRole, "link");
    assert.ok(ui.all("view").some(view =>
      view.children?.type?.name === "FixedStudyHeader" && view.children.props.children.props.label === label
    ), "the shelf link should sit in the fixed header beside the menu");
    assert.ok(ui.button(/^Lesson revision/));
    assert.ok(ui.button(/^Write a study note/));
    assert.ok(ui.button(/^Standard text size$/));
    assert.ok(ui.button(/^Pinyin:/));

    await ui.press(new RegExp("^" + label + "$"));
    assert.deepEqual(navigation, [pop ? "back" : { pathname: "/learn/books", params: { track } }]);
    assert.deepEqual(ui.stampRequests, []);
  });
}
