-- Additive rollout: historical attempts remain unclassified (NULL).
-- Rollback: deploy the previous reader/writer; retain these nullable columns and data.
ALTER TABLE "listening_attempts"
  ADD COLUMN "measurementVersion" INTEGER,
  ADD COLUMN "independentScore" INTEGER,
  ADD COLUMN "listeningMeta" JSONB,
  ADD COLUMN "assistanceMeta" JSONB,
  ADD COLUMN "speakingMeta" JSONB;
