-- CreateTable
CREATE TABLE "course_lesson_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonSlug" TEXT NOT NULL,
    "completedSteps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_lesson_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_course_words" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "hanzi" TEXT NOT NULL,
    "pinyin" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_course_words_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_lesson_progress_userId_idx" ON "course_lesson_progress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "course_lesson_progress_userId_lessonSlug_key" ON "course_lesson_progress"("userId", "lessonSlug");

-- CreateIndex
CREATE INDEX "saved_course_words_userId_idx" ON "saved_course_words"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "saved_course_words_userId_hanzi_key" ON "saved_course_words"("userId", "hanzi");

-- AddForeignKey
ALTER TABLE "course_lesson_progress" ADD CONSTRAINT "course_lesson_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_course_words" ADD CONSTRAINT "saved_course_words_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
