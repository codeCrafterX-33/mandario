import { auth } from "@clerk/nextjs/server";
import { isCurrentUserAdmin } from "@/lib/admin-auth";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { AuditOutcome, AuditSource, getAuditRequestContext, writeAuditLog } from "@/lib/audit-log";
import { isEditorSlug, isEditorVersion, LessonEditorError, parseLessonEditorAction } from "@/lib/course-lesson-editor-contract";
import { applyEditorAction, getEditorLesson, listEditorLessons } from "@/lib/course-lesson-editor-store";
import { prismadb } from "@/lib/prismadb";
import { assertSameOrigin, readBoundedJson, RequestValidationError } from "@/lib/request-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });

async function editorActor() {
  if (!isClerkConfigured()) throw new LessonEditorError(503, "Lesson editing requires configured sign-in.");
  const { userId } = await auth();
  if (!userId) throw new LessonEditorError(401, "Sign in to manage lessons.");
  if (!(await isCurrentUserAdmin())) throw new LessonEditorError(403, "Administrator access is required.");
  if (!isDatabaseConfigured()) throw new LessonEditorError(503, "The lesson editor is temporarily unavailable.");
  return userId;
}
function failed(error: unknown) {
  if (error instanceof LessonEditorError) return json({ error: error.message, ...(error.issues && { issues: error.issues }) }, error.status);
  if (error instanceof RequestValidationError) return json({ error: error.message }, error.status);
  return json({ error: "Couldn’t complete the request. Keep your draft and check the latest revision before trying again." }, 503);
}
export async function GET(request: Request) {
  try {
    await editorActor();
    const params = new URL(request.url).searchParams;
    const slug = params.get("slug"), rawVersion = params.get("version");
    if (slug === null && rawVersion === null) return json({ lessons: await listEditorLessons(prismadb) });
    if (!isEditorSlug(slug)) throw new LessonEditorError(400, "Invalid lesson slug.");
    const version = rawVersion === null ? undefined : Number(rawVersion);
    if (rawVersion !== null && (!/^(0|[1-9]\d*)$/.test(rawVersion) || !isEditorVersion(version))) throw new LessonEditorError(400, "Invalid revision number.");
    return json(await getEditorLesson(prismadb, slug, version));
  } catch (error) { return failed(error); }
}
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actorId = await editorActor();
    const expectedActor = request.headers.get("X-Mandario-Editor-Account");
    if (expectedActor !== null && expectedActor !== actorId) throw new LessonEditorError(412,"The signed-in account changed. Return to your original admin account to keep editing.");
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new LessonEditorError(415, "Send lesson changes as JSON.");
    const cmd = parseLessonEditorAction(await readBoundedJson(request, 256 * 1024));
    const requestContext = getAuditRequestContext(request);
    return json(await applyEditorAction(prismadb, cmd, actorId, (tx, entry) => writeAuditLog({
      action: `course.lesson.${entry.kind}`, actor: { id: actorId }, source: AuditSource.ADMIN, outcome: AuditOutcome.SUCCESS,
      resourceId: entry.slug, resourceType: "courseLesson", metadata: { version: entry.version, sourceVersion: entry.sourceVersion },
      requestContext,
    }, tx)));
  } catch (error) { return failed(error); }
}
