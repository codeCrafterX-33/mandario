-- Additive revision kind; no existing publications or learner data change.
BEGIN;
ALTER TYPE "CourseLessonRevisionKind" ADD VALUE IF NOT EXISTS 'withdraw';
COMMIT;

BEGIN;
ALTER TABLE "course_lesson_revisions" DROP CONSTRAINT "course_lesson_revision_version_check",
  ADD CONSTRAINT "course_lesson_revision_version_check" CHECK (
    ("kind" = 'baseline' AND "version" = 0 AND "sourceVersion" IS NULL)
    OR ("kind" = 'draft' AND "version" > 0 AND "sourceVersion" IS NULL)
    OR ("kind" IN ('publish', 'restore', 'withdraw') AND "sourceVersion" IS NOT NULL AND "sourceVersion" >= 0 AND "sourceVersion" < "version")
  );
CREATE INDEX course_lesson_withdrawn_slugs ON "course_lesson_revisions" (slug,"trackId") WHERE kind='withdraw';
CREATE FUNCTION mandario_require_withdrawal_before_removal() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE latest "course_lesson_revisions"%ROWTYPE;
BEGIN
  IF OLD."publishedRevisionId" IS NOT NULL THEN
    SELECT * INTO latest FROM "course_lesson_revisions" WHERE slug = OLD.slug ORDER BY version DESC LIMIT 1;
    IF latest.kind IS DISTINCT FROM 'withdraw' OR NOT EXISTS (
      SELECT 1 FROM "course_lesson_revisions" r WHERE r.id=OLD."publishedRevisionId" AND r.slug=OLD.slug AND r.version=latest."sourceVersion"
    ) OR EXISTS (SELECT 1 FROM "course_lesson_revisions" WHERE slug=OLD.slug AND kind='baseline') THEN
      RAISE EXCEPTION 'A live lesson requires an explicit withdrawal of its current publication.' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN OLD;
END; $$;
CREATE TRIGGER course_lesson_remove_only_after_withdrawal BEFORE DELETE ON "course_lessons"
  FOR EACH ROW EXECUTE FUNCTION mandario_require_withdrawal_before_removal();
COMMIT;
