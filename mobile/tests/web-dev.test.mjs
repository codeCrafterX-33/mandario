import test from "node:test";
import assert from "node:assert/strict";
import { webDev } from "../scripts/web-dev.cjs";

test("device development preserves Metro's fallback and restricts the web server to local app routes", () => {
  const done = () => {};
  const bridge = webDev("http://localhost:3000", (req, res, callback) =>
    assert.equal(callback, done),
  );
  bridge({ url: "/_expo/open" }, {}, done);
  for (const url of [
    "/admin",
    "//example.org/api/mobile",
    "/videos/../admin",
    "/api/admin",
    "/images/a.png",
  ]) {
    let status;
    bridge(
      { url: "/__mandario" + url, method: "POST" },
      {
        writeHead(code) {
          status = code;
          return { end() {} };
        },
      },
      done,
    );
    assert.equal(status, 404);
  }
  assert.throws(() => webDev("https://example.org", () => {}));
});
