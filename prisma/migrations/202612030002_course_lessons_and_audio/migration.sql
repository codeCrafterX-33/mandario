-- CreateTable
CREATE TABLE "course_lessons" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "lessonNumber" INTEGER NOT NULL,
    "unitNumber" INTEGER NOT NULL,
    "unitTitle" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "chineseTitle" TEXT NOT NULL,
    "pinyinTitle" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ready',
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "stepCount" INTEGER NOT NULL DEFAULT 0,
    "content" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_audio" (
    "id" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "voice" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "audioUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_audio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "course_lessons_slug_key" ON "course_lessons"("slug");

-- CreateIndex
CREATE INDEX "course_lessons_trackId_unitNumber_idx" ON "course_lessons"("trackId", "unitNumber");

-- CreateIndex
CREATE UNIQUE INDEX "course_lessons_trackId_lessonNumber_key" ON "course_lessons"("trackId", "lessonNumber");

-- CreateIndex
CREATE INDEX "course_audio_trackId_idx" ON "course_audio"("trackId");

-- CreateIndex
CREATE UNIQUE INDEX "course_audio_trackId_cacheKey_key" ON "course_audio"("trackId", "cacheKey");
