BEGIN;
-- Expand first. Old app versions need not know about either new table.
CREATE TABLE "character_writing_states" (
  "userId" TEXT NOT NULL,
  "progress" JSONB NOT NULL DEFAULT '{}',
  "baseline" JSONB NOT NULL DEFAULT '{}',
  "revision" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "character_writing_states_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "character_writing_states_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "character_writing_states_valid" CHECK ("revision" >= 0 AND jsonb_typeof("progress") = 'object' AND jsonb_typeof("baseline") = 'object')
);

CREATE TABLE "character_writing_operations" (
  "userId" TEXT NOT NULL,
  "operationId" TEXT NOT NULL,
  "characterId" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "practisedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "character_writing_operations_pkey" PRIMARY KEY ("userId", "operationId"),
  CONSTRAINT "character_writing_operations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "character_writing_states"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "character_writing_operations_outcome" CHECK ("outcome" IN ('unaided','assisted','missed'))
);
CREATE INDEX "character_writing_operations_userId_characterId_idx" ON "character_writing_operations"("userId","characterId");

-- A soft deletion from either version also erases the learner's new progress and retry receipts.
CREATE FUNCTION clear_deleted_character_writing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM "character_writing_states" WHERE "userId" = NEW."id";
  RETURN NEW;
END;
$$;
CREATE TRIGGER clear_deleted_character_writing
  AFTER UPDATE OF "deletedAt" ON "users" FOR EACH ROW
  WHEN (OLD."deletedAt" IS NULL AND NEW."deletedAt" IS NOT NULL)
  EXECUTE FUNCTION clear_deleted_character_writing();
COMMIT;
-- Roll back the app first; leave these additive tables and deletion trigger in place to preserve learner data.
