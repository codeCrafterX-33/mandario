import { createHash } from "node:crypto";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isSupplementalStaticRecording, supplementalRecordingObjectKey, supplementalVocabulary } from "../lib/supplemental-vocabulary";
import { buildCourseVocabularyEntries, buildSupplementalVocabularyEntries } from "../lib/course-vocabulary";
import { planSupplementalVocabularyInserts, requireSupplementalMp3Digest, supplementalSyncSelection, supplementalVocabularyInsertData } from "../lib/supplemental-vocabulary-sync";

function getArgs() {
  const args = process.argv.slice(2);
  const allowed = /^(?:--inspect-db|--apply|--kind=(?:reused|generated)|--expect-db=[a-f0-9]{64}|--app-origin=.+)$/;
  if (args.some(arg => !allowed.test(arg)) || new Set(args.map(arg => arg.split("=")[0])).size !== args.length) {
    throw new Error("Invalid supplemental sync options");
  }
  const inspect = args.includes("--inspect-db");
  const apply = args.includes("--apply");
  const expectDb = args.find(arg => arg.startsWith("--expect-db="))?.slice("--expect-db=".length);
  const appOrigin = args.find(arg => arg.startsWith("--app-origin="))?.slice("--app-origin=".length);
  if ((apply && (inspect || !expectDb || !appOrigin)) || (!apply && (expectDb || appOrigin))) {
    throw new Error("Use --inspect-db for a read-only plan, or --apply with --expect-db=<reported fingerprint> and --app-origin=<HTTPS deployment>");
  }
  const kind = args.includes("--kind=reused") ? "reused" as const : args.includes("--kind=generated") ? "generated" as const : undefined;
  return { inspect, apply, expectDb, appOrigin, kind };
}

function validateAppOrigin(raw: string): URL {
  const origin = new URL(raw);
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.href !== origin.origin + "/") {
    throw new Error("Expected an HTTPS application origin, without a path, query, or credentials");
  }
  return origin;
}

async function probePublishedRecording(recording: string, origin: URL): Promise<void> {
  const url = new URL(recording, origin);
  if (isSupplementalStaticRecording(recording)) {
    const expected = supplementalVocabulary.find(w => w.audio.recording === recording)?.audio.sha256;
    const local = readFileSync(resolve("public", "." + recording));
    const digest = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
    if (!expected || expected !== digest(local) || local.length < 100 || local.length > 4_000_000) {
      throw new Error("Local recording differs from its verified source digest");
    }
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(12_000) });
    const reader = response.body?.getReader();
    if (!reader || !response.ok || !/^audio\//i.test(response.headers.get("content-type") ?? "")) {
      await reader?.cancel();
      throw new Error("Static recording is not a published audio response");
    }
    const hash = createHash("sha256");
    let length = 0;
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        length += value.length;
        if (length > local.length) throw new Error("Unexpected published recording length");
        hash.update(value);
      }
    } finally { await reader.cancel(); }
    if (length !== local.length || hash.digest("hex") !== expected) throw new Error("Published static recording differs from the reviewed source");
    return;
  }
  const key = supplementalRecordingObjectKey(recording);
  const expectedDigest = key?.match(/^vocabulary\/supplemental\/([a-f0-9]{64})\.mp3$/)?.[1];
  const options = {
    ...(expectedDigest ? {} : { headers: { Range: "bytes=0-4095" } }),
    signal: AbortSignal.timeout(10_000),
    redirect: "manual",
  } as const;
  let response = await fetch(url, options);
  if (response.status === 307 && url.origin === origin.origin) {
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location) throw new Error("Missing audio redirect target");
    const target = new URL(location);
    if (target.protocol !== "https:" || target.username || target.password ||
      !target.hostname.endsWith(".r2.cloudflarestorage.com")) throw new Error("Unexpected audio redirect target");
    response = await fetch(target, options);
  }
  if (expectedDigest) {
    await requireSupplementalMp3Digest(response, expectedDigest);
    return;
  }
  const reader = response.body?.getReader();
  try {
    if (!reader || !response.ok || !/^audio\//i.test(response.headers.get("content-type") ?? "")) {
      throw new Error(`Audio returned status ${response.status} or an invalid media type`);
    }
    const first = new Uint8Array(3);
    let offset = 0;
    while (offset < first.length) {
      const result = await reader.read();
      if (result.done) break;
      const available = result.value.subarray(0, first.length - offset);
      first.set(available, offset);
      offset += available.length;
    }
    const validHeader = offset === first.length && ((first[0] === 73 && first[1] === 68 && first[2] === 51)
      || (first[0] === 255 && (first[1] & 224) === 224));
    if (!validHeader) throw new Error("Audio did not contain an MP3 header");
  } finally {
    await reader?.cancel();
  }
}

async function main() {
  const { inspect, apply, expectDb, appOrigin, kind } = getArgs();
  // Build first so any chosen subset retains its true orderIndex. Never
  // auto-skip a failed route or a DB conflict; a partial batch is explicit.
  const entire = buildSupplementalVocabularyEntries();
  const candidates = supplementalSyncSelection(entire, supplementalVocabulary, kind);
  if (kind) console.log(`Explicit recording kind: ${kind}; selected ${candidates.length} of ${entire.length}. Other records are not part of this operation.`);
  const taught = buildCourseVocabularyEntries();
  planSupplementalVocabularyInserts(candidates, [], taught);
  if (!inspect && !apply) {
    console.log(`Local validation only: ${candidates.length} reviewed supplemental card(s); database not accessed.`);
    return;
  }
  config({ path: [".env.local", ".env"], quiet: true });
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  const target = new URL(process.env.DATABASE_URL);
  if (["host", "hostaddr", "port", "dbname", "database", "options"].some(key => target.searchParams.has(key))) {
    throw new Error("Database target overrides in connection options are not permitted");
  }
  const database = decodeURIComponent(target.pathname.slice(1));
  const schema = target.searchParams.get("schema") ?? "public";
  if (!database || !target.hostname) throw new Error("DATABASE_URL must specify a host and database");
  const fingerprint = createHash("sha256").update(JSON.stringify([target.hostname, target.port || "5432", database, schema])).digest("hex");
  if (apply && fingerprint !== expectDb) throw new Error("Database fingerprint differs from the reviewed dry-run target");

  const { prismadb } = await import("../lib/prismadb");
  async function transact(write: boolean) {
    return prismadb.$transaction(async tx => {
      if (!write) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [actual] = await tx.$queryRaw<[{ database: string; schema: string; readOnly: string }]>`
        SELECT current_database() AS database, current_schema() AS schema,
          current_setting('transaction_read_only') AS "readOnly"`;
      if (!write && actual.readOnly !== "on") throw new Error("Database inspection was not read-only");
      if (actual.database !== database || actual.schema !== schema) throw new Error("Connected database or schema does not match URL");
      const existing = candidates.length ? await tx.vocabularyItem.findMany({
        where: { OR: [{ id: { in: candidates.map(item => item.id) } }, { hanzi: { in: [...new Set(candidates.map(item => item.hanzi))] } }] },
      }) : [];
      const inserts = planSupplementalVocabularyInserts(candidates, existing, taught);
      if (write && inserts.length) {
        // Do not upsert, archive, delete, or skip conflicts. Any conflict
        // aborts the transaction, including a race with another writer.
        for (let start = 0; start < inserts.length; start += 200) {
          await tx.vocabularyItem.createMany({ data: inserts.slice(start, start + 200).map(supplementalVocabularyInsertData) });
        }
      }
      return inserts;
    }, { isolationLevel: "Serializable", maxWait: 20_000, timeout: 30_000 });
  }

  try {
    const planned = await transact(false);
    console.log(`Database fingerprint: ${fingerprint}; planned inserts: ${planned.length}; unchanged: ${candidates.length - planned.length}.`);
    if (!apply || !planned.length) return;
    const origin = validateAppOrigin(appOrigin!);
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, async () => {
      while (cursor < candidates.length) {
        const item = candidates[cursor++];
        try {
          await probePublishedRecording(item.audioUrl!, origin);
        } catch {
          // Fetch errors can contain a signed URL. Report only the public ID.
          throw new Error(`Playback verification failed for ${item.id}; no rows written`);
        }
      }
    }));
    const inserted = await transact(true);
    console.log(`Inserted ${inserted.length} supplemental card(s); existing cards and learner data unchanged.`);
  } finally {
    await prismadb.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Never print driver errors, connection URLs, storage secrets, or a trace.
  if (error instanceof Error && error.name === "Error" && !/postgres(?:ql)?:|https?:\/\/|AWSAccessKeyId|X-Amz-/i.test(error.message)) {
    console.error(error.message);
  } else {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      && /^[A-Z0-9]{5}$/.test(error.code) ? ` (${error.code})` : "";
    console.error(`Supplemental vocabulary sync stopped${code}. Check the configured target and schema.`);
  }
  process.exitCode = 1;
});
