import type { Prisma, PrismaClient } from "../generated/prisma/client";
import { allCourseLessons, findChineseLesson } from "./chinese-course";
import { courseTrackIds, isCourseTrackId, type ChineseLesson } from "./chinese-course-types";
import { parseCourseLessonDraft } from "./course-lesson-editor-validation";
import {
  LessonEditorError, type LessonEditorAction, type LessonEditorDetail, type LessonEditorHistoryEntry,
  type LessonEditorRevisionKind, type LessonEditorSummary,
} from "./course-lesson-editor-contract";
import { courseLessonSnapshot, lockCourseLesson } from "./import-course-lesson";

type Tx = Prisma.TransactionClient;
type RevisionAudit = {
  slug: string; version: number; kind: Exclude<LessonEditorRevisionKind, "baseline">; sourceVersion: number | null;
};
type WriteRevisionAudit = (tx: Tx, entry: RevisionAudit) => Promise<void>;
const lessonRowSelect = { slug: true, content: true, publishedRevisionId: true, publishedRevision: { select: { version: true } } } as const;
type LessonRow = Prisma.CourseLessonGetPayload<{ select: typeof lessonRowSelect }>;

function validLesson(raw: unknown, slug: string, previous?: ChineseLesson, snapshot = false): ChineseLesson {
  const result = parseCourseLessonDraft(raw, { previous, snapshot });
  if (!result.ok) throw new LessonEditorError(422, "This lesson cannot be saved in its current form.", result.errors);
  if (result.lesson.slug !== slug) throw new LessonEditorError(422, "The lesson slug does not match the editor address.");
  return result.lesson;
}
// Unmanaged database imports never supersede a bundled learner-facing lesson.
function sourceLesson(slug: string, row: LessonRow | null): ChineseLesson | undefined {
  if (!row?.publishedRevisionId) {
    const bundled = findChineseLesson(slug);
    if (bundled) return bundled;
  }
  return row ? validLesson(row.content, slug, undefined, true) : undefined;
}

async function readDetail(tx: Tx, slug: string, version?: number): Promise<LessonEditorDetail> {
  const [row, records] = await Promise.all([
    tx.courseLesson.findUnique({ where: { slug }, select: lessonRowSelect }),
    tx.courseLessonRevision.findMany({ where: { slug }, orderBy: { version: "desc" }, select: { version: true, kind: true, sourceVersion: true, createdAt: true } }),
  ]);
  const latestVersion = records[0]?.version ?? 0;
  const selectedVersion = version ?? latestVersion;
  const history: LessonEditorHistoryEntry[] = records.map(r => ({ ...r, createdAt: r.createdAt.toISOString() }));
  let lesson: ChineseLesson | null;
  if (!records.length && selectedVersion === 0) {
    lesson = sourceLesson(slug, row) ?? null;
  } else {
    const revision = await tx.courseLessonRevision.findUnique({ where: { slug_version: { slug, version: selectedVersion } }, select: { content: true } });
    if (!revision) throw new LessonEditorError(404, "That lesson revision does not exist.");
    lesson = validLesson(revision.content, slug, undefined, true);
  }
  return { slug, latestVersion, publishedVersion: row?.publishedRevision?.version ?? null, selectedVersion, history, lesson,
    hasLive: !!row?.publishedRevisionId || (!records.some(r=>r.kind==="withdraw") && !!findChineseLesson(slug)),
    canWithdraw: !!row?.publishedRevisionId && !records.some(r=>r.kind==="baseline"),
    placementLocked: !!findChineseLesson(slug) || records.some(r=>r.kind==="publish" || r.kind==="baseline") };
}

export function getEditorLesson(db: PrismaClient, slug: string, version?: number) {
  return db.$transaction(tx => readDetail(tx, slug, version), { isolationLevel: "RepeatableRead" });
}

export async function listEditorLessons(db: PrismaClient): Promise<LessonEditorSummary[]> {
  const [rows, revisions] = await db.$transaction(async tx => Promise.all([
    tx.courseLesson.findMany({ select: { slug: true, title: true, trackId: true, unitNumber: true, lessonNumber: true, publishedRevision: { select: { version: true } } } }),
    // Index thumbnails and the lesson menu do not need to transport every historical JSON document.
    tx.$queryRaw<{slug:string; title:string; trackId:string; unitNumber:number; lessonNumber:number; version:number; withdrawnBefore:boolean}[]>`
      SELECT DISTINCT ON (h.slug) h.slug, h.title, h."trackId", h."unitNumber", h."lessonNumber", h.version,
        EXISTS (SELECT 1 FROM "course_lesson_revisions" w WHERE w.slug=h.slug AND w.kind='withdraw') AS "withdrawnBefore"
      FROM "course_lesson_revisions" h ORDER BY h.slug, h.version DESC`,
  ]), { isolationLevel: "RepeatableRead" });
  const bySlug = new Map<string, LessonEditorSummary>();
  for (const lesson of allCourseLessons) {
    bySlug.set(lesson.slug, { slug: lesson.slug, title: lesson.title, trackId: lesson.trackId ?? "elementary-1", unitNumber: lesson.unitNumber,
      lessonNumber: lesson.number, latestVersion: 0, publishedVersion: null, hasDraft: false, hasLive: true });
  }
  for (const { publishedRevision, ...r } of rows) {
    if (!publishedRevision && bySlug.has(r.slug)) continue;
    if (!isCourseTrackId(r.trackId)) continue;
    bySlug.set(r.slug, { ...r, trackId: r.trackId, latestVersion: publishedRevision?.version ?? 0, publishedVersion: publishedRevision?.version ?? null,
      hasLive: !!publishedRevision, hasDraft: false });
  }
  for (const {version,withdrawnBefore, ...r} of revisions) {
    if (!isCourseTrackId(r.trackId)) continue;
    const previous = bySlug.get(r.slug), publishedVersion = previous?.publishedVersion ?? null;
    bySlug.set(r.slug, { ...r, trackId: r.trackId, publishedVersion, latestVersion: version, hasLive: !!publishedVersion || (!withdrawnBefore && (previous?.hasLive ?? false)), hasDraft: version > (publishedVersion ?? 0) });
  }
  return [...bySlug.values()].sort((a,b) => courseTrackIds.indexOf(a.trackId)-courseTrackIds.indexOf(b.trackId) ||
    a.lessonNumber-b.lessonNumber || a.slug.localeCompare(b.slug));
}

function revisionFields(lesson: ChineseLesson, createdBy: string) {
  return { slug: lesson.slug, title: lesson.title, trackId: lesson.trackId ?? "elementary-1", lessonNumber: lesson.number, unitNumber: lesson.unitNumber,
    content: lesson as unknown as Prisma.InputJsonValue, createdBy };
}

export async function applyEditorAction(db: PrismaClient, command: LessonEditorAction, actorId: string, audit: WriteRevisionAudit): Promise<LessonEditorDetail> {
  const { slug, expectedVersion, action } = command;
  try {
    return await db.$transaction(async tx => {
      await lockCourseLesson(tx, slug);
      const head = await tx.courseLessonRevision.findFirst({ where: { slug }, orderBy: { version: "desc" }, select: { version: true } });
      const previousVersion = head?.version ?? 0;
      if (previousVersion !== expectedVersion) throw new LessonEditorError(409, "Another edit was saved. Keep your draft and reload the latest revision before continuing.");
      const row = await tx.courseLesson.findUnique({ where: { slug }, select: lessonRowSelect });
      const lastPublic = row?.publishedRevisionId ? null : await tx.courseLessonRevision.findFirst({
        where:{slug,kind:"publish"}, orderBy:{version:"desc"}, select:{content:true}
      });
      const current = lastPublic ? validLesson(lastPublic.content, slug, undefined, true) : sourceLesson(slug, row);
      if (command.action === "withdraw") {
        if (await tx.courseLessonRevision.findFirst({where:{slug,kind:"baseline"},select:{id:true}}))
          throw new LessonEditorError(422,"Bundled lessons cannot be withdrawn. Restore a previous revision instead.");
        if (!row?.publishedRevision || row.publishedRevision.version !== command.version)
          throw new LessonEditorError(409,"The live revision has changed. Reload before withdrawing.");
        const latest = await tx.courseLessonRevision.findUniqueOrThrow({where:{slug_version:{slug,version:previousVersion}}, select:{content:true}});
        const worksheet = validLesson(latest.content, slug, undefined, true);
        const version = previousVersion + 1;
        await tx.courseLessonRevision.create({data:{...revisionFields(worksheet,actorId),version,kind:"withdraw",sourceVersion:command.version}});
        // This is only the public projection. Revisions, notes and progress have their own immutable IDs.
        await tx.courseLesson.delete({where:{slug}});
        await audit(tx,{slug,version,kind:"withdraw",sourceVersion:command.version});
        return readDetail(tx,slug);
      }
      let raw: unknown;
      const sourceVersion = command.action !== "save" ? command.version : null;
      if (command.action === "save") raw = command.lesson;
      else {
        if (action === "publish" && row?.publishedRevision?.version === command.version) throw new LessonEditorError(409, "This revision is already live.");
        const source = await tx.courseLessonRevision.findUnique({ where: { slug_version: { slug, version: command.version } }, select: { content: true } });
        if (!source) throw new LessonEditorError(404, "That saved lesson revision does not exist.");
        raw = source.content;
      }
      // Restoration does not publish. If progress steps have been added since an old revision,
      // the draft can still be recovered, but those steps must be retained before publishing it.
      const lesson = validLesson(raw, slug, current, action === "restore");
      const trackId = lesson.trackId ?? "elementary-1";
      const positionError = () => new LessonEditorError(422, "Choose a different lesson number.", ["lesson.number: this position belongs to another lesson or draft."]);
      // Drafts have no public row. Serialize reservations across different slugs as well,
      // and look only at each draft's latest position so relocating one frees the old number.
      await lockCourseLesson(tx,`position:${trackId}:${lesson.number}`);
      const competing = await tx.$queryRaw<{slug:string}[]>`
        SELECT slug FROM (SELECT DISTINCT ON (slug) slug, "trackId","lessonNumber" FROM "course_lesson_revisions" WHERE slug <> ${slug} ORDER BY slug,version DESC) head
        WHERE "trackId" = ${trackId} AND "lessonNumber" = ${lesson.number} LIMIT 1`;
      if (competing.length) throw positionError();
      const occupant = await tx.courseLesson.findUnique({ where: { trackId_lessonNumber: { trackId, lessonNumber: lesson.number } }, select: { slug: true } });
      if (occupant && occupant.slug !== slug) throw positionError();
      if (!head && current) {
        // The first publish must be reversible too. Capture the learner-visible original before any draft can change it.
        await tx.courseLessonRevision.create({ data: { ...revisionFields(current, actorId), version: 0, kind: "baseline" }, select: { id: true } });
      }
      const version = previousVersion + 1;
      const kind = action === "save" ? "draft" : action;
      const revision = await tx.courseLessonRevision.create({ data: { ...revisionFields(lesson, actorId), kind, sourceVersion, version }, select: { id: true } });
      if (action === "publish") {
        const data = { ...courseLessonSnapshot(lesson), publishedRevisionId: revision.id };
        await tx.courseLesson.upsert({ where: { slug }, create: { slug, ...data }, update: data });
      }
      // Failed audit, failed snapshot write, and failed history write all roll back together.
      await audit(tx, { slug, version, kind, sourceVersion });
      return readDetail(tx, slug);
    }, { isolationLevel: "ReadCommitted", timeout: 15_000 });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") throw new LessonEditorError(409, "Another lesson or revision already uses that position. Reload before trying again.");
    throw error;
  }
}
