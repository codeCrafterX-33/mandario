-- Track identifiers are validated by the application course-track registry.
-- Keep the database open to future HSK tracks without requiring a migration.
ALTER TABLE "learning_goals" DROP CONSTRAINT IF EXISTS "learning_goals_trackId_check";
