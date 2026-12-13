-- Expand only: existing lesson data and imports are preserved and remain unmanaged.
BEGIN;
CREATE TYPE "CourseLessonRevisionKind" AS ENUM ('baseline', 'draft', 'publish', 'restore');
CREATE TABLE "course_lesson_revisions" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "version" INTEGER NOT NULL,
  "kind" "CourseLessonRevisionKind" NOT NULL, "sourceVersion" INTEGER,
  "title" TEXT NOT NULL, "trackId" TEXT NOT NULL, "lessonNumber" INTEGER NOT NULL, "unitNumber" INTEGER NOT NULL,
  "content" JSONB NOT NULL, "createdBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_lesson_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "course_lesson_revision_version_check" CHECK (
    ("kind" = 'baseline' AND "version" = 0 AND "sourceVersion" IS NULL)
    OR ("kind" = 'draft' AND "version" > 0 AND "sourceVersion" IS NULL)
    OR ("kind" IN ('publish', 'restore') AND "sourceVersion" IS NOT NULL AND "sourceVersion" >= 0 AND "sourceVersion" < "version")
  )
);
CREATE UNIQUE INDEX "course_lesson_revisions_slug_version_key" ON "course_lesson_revisions"("slug", "version");
CREATE UNIQUE INDEX "course_lesson_revisions_slug_id_key" ON "course_lesson_revisions"("slug", "id");
ALTER TABLE "course_lessons" ADD COLUMN "publishedRevisionId" TEXT;
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_slug_publishedRevisionId_fkey"
  FOREIGN KEY ("slug","publishedRevisionId") REFERENCES "course_lesson_revisions"("slug","id") ON DELETE RESTRICT ON UPDATE RESTRICT;
-- History cannot be silently rewritten, including by ad-hoc updates outside the editor.
CREATE FUNCTION mandario_immutable_lesson_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Lesson revisions are immutable; restore an older revision as a new draft.';
END; $$;
CREATE TRIGGER course_lesson_revisions_immutable BEFORE UPDATE OR DELETE ON "course_lesson_revisions"
  FOR EACH ROW EXECUTE FUNCTION mandario_immutable_lesson_revision();
-- A rolling/older file importer only updates snapshot fields, not publishedRevisionId.
-- Return the existing row (rather than failing its entire import). Publishing a new
-- revision intentionally changes the pointer and proceeds through the normal FK.
CREATE FUNCTION mandario_keep_editor_published_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RETURN OLD;
END; $$;
CREATE TRIGGER keep_editor_published_course_lesson BEFORE UPDATE ON "course_lessons"
  FOR EACH ROW WHEN (OLD."publishedRevisionId" IS NOT NULL AND NEW."publishedRevisionId" IS NOT DISTINCT FROM OLD."publishedRevisionId")
  EXECUTE FUNCTION mandario_keep_editor_published_snapshot();
-- A same-slug FK alone is not enough: a draft is never a publication, and the
-- legacy denormalized CourseLesson columns must describe the actual immutable snapshot.
CREATE FUNCTION mandario_check_course_lesson_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."publishedRevisionId" IS NULL THEN
    IF TG_OP = 'UPDATE' THEN
      IF OLD."publishedRevisionId" IS NOT NULL THEN
        RAISE EXCEPTION 'An editor publication cannot be removed by clearing its revision pointer.' USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW; -- ordinary pre-editor/imported row
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM "course_lesson_revisions" AS r
    WHERE r."id" = NEW."publishedRevisionId" AND r."slug" = NEW."slug" AND r."kind" = 'publish'
      AND r."content" = NEW."content"
      AND r."trackId" = NEW."trackId" AND r."lessonNumber" = NEW."lessonNumber" AND r."unitNumber" = NEW."unitNumber"
      AND r."title" = NEW."title" AND r."content"->>'title' = NEW."title"
      AND r."content"->>'slug' = NEW."slug" AND COALESCE(r."content"->>'trackId','elementary-1') = NEW."trackId"
      AND r."content"->'number' = to_jsonb(NEW."lessonNumber") AND r."content"->'unitNumber' = to_jsonb(NEW."unitNumber")
      AND r."content"->>'chinese' = NEW."chineseTitle" AND r."content"->>'pinyin' = NEW."pinyinTitle"
      AND r."content"->>'subtitle' = NEW."subtitle"
      AND jsonb_array_length(r."content"->'words') = NEW."wordCount" AND jsonb_array_length(r."content"->'steps') = NEW."stepCount"
      AND NEW."status" = 'ready'
  ) THEN
    RAISE EXCEPTION 'Published lesson data must match an immutable publish revision for this lesson.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER validate_course_lesson_publication BEFORE INSERT OR UPDATE OF "publishedRevisionId" ON "course_lessons"
  FOR EACH ROW EXECUTE FUNCTION mandario_check_course_lesson_publication();
COMMIT;
-- Roll back the application without deleting these additive columns/tables or their revision history.
