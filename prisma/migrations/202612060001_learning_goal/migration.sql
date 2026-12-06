CREATE TABLE "learning_goals" (
  "userId" TEXT NOT NULL,
  "trackId" TEXT NOT NULL,
  "targetDate" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "learning_goals_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "learning_goals_trackId_check" CHECK ("trackId" IN ('elementary-1', 'hsk-1', 'hsk-2', 'hsk-3')),
  CONSTRAINT "learning_goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
