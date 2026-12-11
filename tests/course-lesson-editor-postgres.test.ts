import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { allCourseLessons } from "../lib/chinese-course";
import { getEditorLesson, listEditorLessons, applyEditorAction } from "../lib/course-lesson-editor-store";
import { readPublishedCourseCatalog } from "../lib/published-course-reader";
import { courseLessonSnapshot, importBundledCourseLesson } from "../lib/import-course-lesson";

// Opt in on a non-root machine with PostgreSQL's initdb, pg_ctl, and psql on PATH.
// Starts its own socket-only database; never reads DATABASE_URL or connects to an installed cluster.
test("editor drafts, publication, import protection, revision history, conflicts and audit are atomic in PostgreSQL", { skip: process.env.MANDARIO_TEST_POSTGRES !== "1", timeout: 90_000 }, async () => {
  const baseDir = mkdtempSync(join(process.cwd(), ".lesson-db-test-"));
  const data = join(baseDir, "data");
  const child = { stdio: "pipe" as const, env: {...process.env, LC_ALL: "C"} };
  let started = false; let db: PrismaClient | undefined;
  try {
    execFileSync("initdb", ["-D", data, "-U", "lesson_test", "--auth-local=trust", "--auth-host=reject", "--no-locale", "-E", "UTF8"], child);
    const log = join(baseDir, "pg.log");
    try {
      execFileSync("pg_ctl", ["-D", data, "-l", log, "-w", "-o", `-c listen_addresses='' -c unix_socket_directories='${baseDir.replaceAll("'", "''")}' -c max_connections=12 -c shared_buffers=8MB -c max_parallel_workers=0 -c max_wal_senders=0`, "start"], child);
      started = true;
    } catch (error) {
      const tail = existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(-18).join("\n") : "No PostgreSQL startup log was created.";
      throw new Error(`Disposable PostgreSQL could not start:\n${tail}`, { cause: error });
    }
    for (const dir of readdirSync("prisma/migrations", { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort()) {
      execFileSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-h", baseDir, "-p", "5432", "-U", "lesson_test", "-d", "postgres", "-f", resolve("prisma/migrations", dir, "migration.sql")], child);
    }
    db = new PrismaClient({ adapter: new PrismaPg({ host: baseDir, port:5432, user:"lesson_test", database:"postgres" }) });
    const client = db;
    const lesson = allCourseLessons[0];
    const slug = lesson.slug;
    const audit = async (tx: Parameters<Parameters<typeof applyEditorAction>[3]>[0], entry: Parameters<Parameters<typeof applyEditorAction>[3]>[1]) => { await tx.auditLog.create({ data: { resourceId: entry.slug, resourceType:"courseLesson", action:entry.kind, actorId:"editor", source:"ADMIN", outcome:"SUCCESS" } }); };
    const first = await getEditorLesson(client, slug);
    assert.equal(first.hasLive, true); assert.equal(first.latestVersion, 0); assert.equal(first.lesson?.title, lesson.title);
    assert.equal(await importBundledCourseLesson(client, lesson), true);
    const draft = { ...lesson, title:"An edited lesson" };
    const save = { action:"save" as const, slug, lesson:draft, expectedVersion:0 };
    const edits = await Promise.allSettled([applyEditorAction(client, save, "editor", audit), applyEditorAction(client, save, "editor", audit)]);
    assert.equal(edits.filter(e => e.status === "fulfilled").length, 1);
    assert.equal(edits.find(e => e.status === "rejected")?.reason.status, 409);
    const unpublished = await client.courseLesson.findUniqueOrThrow({ where:{slug} });
    assert.equal(unpublished.publishedRevisionId, null); assert.equal(unpublished.title, lesson.title);
    assert.deepEqual((await getEditorLesson(client, slug)).history.map(r => [r.version,r.kind]), [[1,"draft"],[0,"baseline"]]);
    await assert.rejects(applyEditorAction(client, {action:"publish",slug,expectedVersion:1,version:1}, "editor", async () => { throw new Error("audit failed"); }), /audit failed/);
    assert.equal((await getEditorLesson(client, slug)).latestVersion, 1);
    assert.equal((await client.courseLesson.findUniqueOrThrow({where:{slug}})).publishedRevisionId, null);
    const published = await applyEditorAction(client, {action:"publish",slug,expectedVersion:1,version:1}, "editor", audit);
    assert.equal(published.publishedVersion,2); assert.equal(published.lesson?.title,draft.title);
    assert.equal(await importBundledCourseLesson(client, lesson), false);
    const live = await client.courseLesson.findUniqueOrThrow({ where:{slug} });
    assert.equal(live.title,draft.title); assert.ok(live.publishedRevisionId);
    // Older binaries may still run their unguarded UPDATE during a rolling deployment.
    await client.courseLesson.update({ where: {slug}, data: { title:"Legacy importer", content:{old:true} } });
    const afterLegacyImport = await client.courseLesson.findUniqueOrThrow({ where:{slug} });
    assert.equal(afterLegacyImport.title,draft.title); assert.deepEqual(afterLegacyImport.content, live.content);
    assert.equal((await readPublishedCourseCatalog(client)).findLesson(slug)?.title, draft.title);
    const restored = await applyEditorAction(client, {action:"restore",slug,expectedVersion:2,version:0}, "editor", audit);
    assert.equal(restored.publishedVersion,2); assert.equal(restored.lesson?.title,lesson.title);
    assert.equal((await client.courseLesson.findUniqueOrThrow({where:{slug}})).title,draft.title);
    assert.equal((await readPublishedCourseCatalog(client)).findLesson(slug)?.title, draft.title);
    assert.equal((await getEditorLesson(client,slug,1)).lesson?.title,draft.title);
    assert.deepEqual(restored.history.map(r=>[r.version,r.kind,r.sourceVersion]),[[3,"restore",0],[2,"publish",1],[1,"draft",null],[0,"baseline",null]]);
    assert.equal((await listEditorLessons(client)).find(row=>row.slug===slug)?.hasDraft,true);
    assert.equal(await client.auditLog.count({ where:{resourceId:slug} }),3);
    await assert.rejects(client.courseLesson.update({where:{slug},data:{publishedRevisionId:null}}), /cannot be removed/i);
    const savedDraft = await client.courseLessonRevision.findUniqueOrThrow({where:{slug_version:{slug,version:1}}});
    // A same-slug FK alone would let a caller expose a draft by moving the pointer.
    await assert.rejects(client.courseLesson.update({where:{slug},data:{...courseLessonSnapshot(draft),publishedRevisionId:savedDraft.id}}), /must match an immutable publish revision/i);
    assert.equal((await client.courseLesson.findUniqueOrThrow({where:{slug}})).publishedRevisionId, live.publishedRevisionId);
    await applyEditorAction(client,{action:"publish",slug,expectedVersion:3,version:3},"editor",audit);
    // Even a real earlier publish cannot be used as an authorization marker for different JSON or placement.
    const snapshot = courseLessonSnapshot(draft);
    for (const changes of [{content: {...draft,title:"Different JSON"}}, {unitNumber:draft.unitNumber+1}, {trackId:"hsk-2"}, {lessonNumber:999}]) {
      await assert.rejects(client.courseLesson.update({where:{slug},data:{...snapshot,...changes,publishedRevisionId:live.publishedRevisionId!}}), /must match an immutable publish revision/i);
    }
    await assert.rejects(client.courseLessonRevision.update({where:{id:live.publishedRevisionId!},data:{title:"rewrite history"}}));
    const fresh = "private-draft-only";
    const freshLesson = { ...lesson, number:88, slug:fresh };
    await assert.rejects(applyEditorAction(client, {action:"save",expectedVersion:0,slug:fresh,lesson:{...lesson,slug:fresh}}, "editor", audit), e => (e as {status:number;issues:string[]}).status===422 && (e as {issues:string[]}).issues.some(i=>i.includes("another lesson")));
    const newDraft = await applyEditorAction(client, {action:"save",expectedVersion:0,slug:fresh,lesson:freshLesson}, "editor", audit);
    assert.equal(newDraft.hasLive,false); assert.equal(newDraft.publishedVersion,null);
    assert.equal(await client.courseLesson.count({where:{slug:fresh}}),0);
    assert.equal((await readPublishedCourseCatalog(client)).findLesson(fresh), undefined);
    const freshDraft = await client.courseLessonRevision.findUniqueOrThrow({where:{slug_version:{slug:fresh,version:1}}});
    await assert.rejects(client.courseLesson.create({data:{slug:fresh,...courseLessonSnapshot(freshLesson),publishedRevisionId:freshDraft.id}}), /must match an immutable publish revision/i);
    assert.equal(await client.courseLesson.count({where:{slug:fresh}}),0);
    assert.equal((await listEditorLessons(client)).find(row=>row.slug===fresh)?.hasLive,false);
    assert.equal((await applyEditorAction(client,{action:"publish",expectedVersion:1,slug:fresh,version:1},"editor",audit)).hasLive,true);
    assert.equal((await readPublishedCourseCatalog(client)).findLesson(fresh)?.title, freshLesson.title);
  } finally {
    try { await db?.$disconnect(); }
    finally {
      if (started || existsSync(join(data, "postmaster.pid"))) execFileSync("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"], child);
      rmSync(baseDir, {recursive:true,force:true});
    }
  }
});
