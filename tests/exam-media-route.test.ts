import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import esmock from "esmock";

const root = process.cwd();
const params = Promise.resolve({ slug: "h10901", file: "q1.webp" });
const paper = {
  code: "H10901", audioUrl: "/api/exam-media/h10901/listening.mp3",
  listeningSeconds: 10, transferSeconds: 5, readingSeconds: 10,
};
async function handler(options: {
  userId?: string | null; access?: boolean; attempt?: boolean; filename?: string;
  cloudUrl?: string | null; configError?: boolean; invalidPaper?: boolean;
} = {}) {
  const calls: string[] = [];
  const paperQueries: Array<{ sql: string; parameters: unknown[] }> = [];
  const route = await esmock.strict(path.join(root, "app/api/exam-media/[slug]/[file]/route.ts"), {
    "@clerk/nextjs/server": { auth: async () => ({ userId: options.userId === undefined ? "learner" : options.userId }) },
    [path.join(root, "lib/prismadb.ts")]: { prismadb: {
      exam: { findUnique: async () => { calls.push("exam"); return { id: "exam" }; } },
      $queryRaw: async (parts: TemplateStringsArray, ...parameters: unknown[]) => {
        calls.push("paper");
        paperQueries.push({ sql: parts.join("?"), parameters });
        return options.attempt === false ? [] : [{ paper: options.invalidPaper ? null : paper }];
      },
    } },
    [path.join(root, "lib/course-membership.ts")]: { canAccessLearningLibrary: async () => options.access !== false },
    [path.join(root, "lib/exam-media.ts")]: { resolveExamMedia: (_slug: string, file: string) =>
      file.includes("..") ? null : { filename: options.filename ?? "/missing/mandario-media" } },
    [path.join(root, "lib/exam-cloud-media.ts")]: { examCloudMediaUrl: () => {
      if (options.configError) throw new Error("missing configuration");
      return options.cloudUrl ?? null;
    } },
  });
  return { get: route.GET as (request: Request, context: { params: typeof params }) => Promise<Response>, calls, paperQueries };
}
const request = (range?: string) => new Request("http://localhost/api/exam-media/h10901/q1.webp", {
  headers: range ? { range } : {},
});

test("exam media requires authentication before accessing the database", async () => {
  const { get, calls } = await handler({ userId: null });
  assert.equal((await get(request(), { params })).status, 401);
  assert.deepEqual(calls, []);
});
test("exam media enforces access and image attempt requirements", async () => {
  for (const options of [{ access: false }, { attempt: false }]) {
    const { get } = await handler(options);
    assert.equal((await get(request(), { params })).status, 403);
  }
});
test("pre-start listening never loads the attempt or question snapshot", async () => {
  const { get, calls } = await handler({ attempt: false });
  const audioParams = Promise.resolve({ slug: "h10901", file: "listening.mp3" });
  const response = await get(request(), { params: audioParams });
  assert.equal(response.status, 404); // Media is absent in this fixture; authorization succeeded.
  assert.deepEqual(calls, ["exam"]);
});

test("question media reads only the scoped latest attempt's paper and retains paper validation", async () => {
  const { get, calls, paperQueries } = await handler({ invalidPaper: true });
  const response = await get(request(), { params });
  assert.equal(response.status, 403);
  assert.equal(await response.text(), "Start the exam first");
  assert.deepEqual(calls, ["exam", "paper"]);
  assert.equal(paperQueries.length, 1);
  assert.deepEqual(paperQueries[0].parameters, ["learner", "exam"]);
  assert.match(paperQueries[0].sql, /SELECT "questionSnapshot"\s*->\s*'paper' AS paper/);
  assert.match(paperQueries[0].sql, /ORDER BY "createdAt" DESC, "id" DESC\s+LIMIT 1/);
});

test("exam media rejects unregistered paths before database access", async () => {
  const { get, calls } = await handler();
  assert.equal((await get(request(), { params: Promise.resolve({ slug: "h10901", file: "../secret" }) })).status, 404);
  assert.deepEqual(calls, []);
});
test("missing cloud configuration streams local media, including byte ranges", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "mandario-media-"));
  try {
    const filename = path.join(dir, "audio.mp3");
    await writeFile(filename, "0123456789");
    const { get } = await handler({ filename, configError: true, attempt: false });
    const audioParams = Promise.resolve({ slug: "h10901", file: "listening.mp3" });
    for (const [range, expected, contentRange] of [
      [undefined, "0123456789", null], ["bytes=2-5", "2345", "bytes 2-5/10"],
      ["bytes=-3", "789", "bytes 7-9/10"], ["bytes=8-", "89", "bytes 8-9/10"],
    ] as const) {
      const response = await get(request(range), { params: audioParams });
      assert.equal(response.status, range ? 206 : 200);
      assert.equal(response.headers.get("content-type"), "audio/mpeg");
      assert.equal(response.headers.get("content-range"), contentRange);
      assert.equal(response.headers.get("content-length"), String(expected.length));
      assert.equal(await response.text(), expected);
    }
    for (const range of ["bytes=10-", "bytes=5-2", "bytes=-0", "bytes=", "bytes=0-1,3-4"]) {
      const response = await get(request(range), { params: audioParams });
      assert.equal(response.status, 416);
      assert.equal(response.headers.get("content-range"), "bytes */10");
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test("missing local media distinguishes missing cloud configuration from an unknown asset", async () => {
  for (const [configError, status] of [[true, 503], [false, 404]] as const) {
    const { get } = await handler({ configError });
    assert.equal((await get(request(), { params })).status, status);
  }
});
test("cloud proxy preserves upstream content type and handles upstream failure", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const { get } = await handler({ cloudUrl: "https://example.com/media" });
    globalThis.fetch = async () => new Response("image", { headers: { "content-type": "image/png" } });
    const response = await get(request(), { params });
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.equal(await response.text(), "image");
    globalThis.fetch = async () => new Response(null, { status: 404 });
    assert.equal((await get(request(), { params })).status, 502);
    globalThis.fetch = async () => { throw new Error("network failure"); };
    assert.equal((await get(request(), { params })).status, 502);
  } finally { globalThis.fetch = originalFetch; }
});

test("exam media middleware returns 503 without Clerk while preserving public local preview", async () => {
  const { NextRequest } = await import("next/server");
  const middleware = await esmock.strict(path.join(root, "middleware.ts"), {
    [path.join(root, "lib/env-flags.ts")]: { isClerkConfigured: () => false },
  });
  const response = middleware.default(new NextRequest("http://localhost/api/exam-media/h10901/q1.webp"), {});
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Account access is unavailable." });
  const preview = middleware.default(new NextRequest("http://localhost/hsk-exams"), {});
  assert.equal(preview.headers.get("x-middleware-next"), "1");
});

test('cloud listening audio preserves seeking ranges and unsatisfiable-range responses', async () => {
  const originalFetch=globalThis.fetch;
  try {
    const {get}=await handler({cloudUrl:'https://media.example/audio.mp3',attempt:false});
    globalThis.fetch=async (_input,init)=>{
      assert.equal(new Headers(init?.headers).get('range'),'bytes=2-5');
      return new Response('2345',{status:206,headers:{'content-range':'bytes 2-5/10','accept-ranges':'bytes','content-length':'4'}});
    };
    const audioParams=Promise.resolve({slug:'hsk-6-h61001',file:'listening.mp3'});
    const response=await get(request('bytes=2-5'),{params:audioParams});
    assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 2-5/10');assert.equal(response.headers.get('content-type'),'audio/mpeg');assert.equal(await response.text(),'2345');
    globalThis.fetch=async ()=>new Response(null,{status:416,headers:{'content-range':'bytes */10'}});
    const rejected=await get(request('bytes=100-'),{params:audioParams});assert.equal(rejected.status,416);assert.equal(rejected.headers.get('content-range'),'bytes */10');
  }finally{globalThis.fetch=originalFetch;}
});
