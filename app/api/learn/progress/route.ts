import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { findChineseLesson } from "@/lib/chinese-course";
import type { CourseProgress } from "@/lib/chinese-course-progress";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";

export async function GET() {
  if (!isDatabaseConfigured() || !isClerkConfigured()) {
    return NextResponse.json({
      authenticated: false,
      progress: {},
      savedWords: [],
    });
  }

  const userId = await syncCurrentClerkUser();
  if (!userId) {
    return NextResponse.json({
      authenticated: false,
      progress: {},
      savedWords: [],
    });
  }

  const [rows, savedRows] = await Promise.all([
    prismadb.courseLessonProgress.findMany({
      where: { userId },
      select: { lessonSlug: true, completedSteps: true },
    }),
    prismadb.savedCourseWord.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { hanzi: true, pinyin: true, meaning: true },
    }),
  ]);

  const progress: CourseProgress = {};
  for (const row of rows) {
    progress[row.lessonSlug] = row.completedSteps;
  }

  return NextResponse.json({
    authenticated: true,
    progress,
    savedWords: savedRows,
  });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured() || !isClerkConfigured()) {
    return NextResponse.json({ synced: false }, { status: 200 });
  }

  const userId = await syncCurrentClerkUser();
  if (!userId) {
    return NextResponse.json({ synced: false }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | { type: "step"; lessonSlug?: unknown; stepId?: unknown }
    | { type: "merge"; progress?: unknown }
    | {
        type: "word";
        action?: unknown;
        word?: { hanzi?: unknown; pinyin?: unknown; meaning?: unknown };
      }
    | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (body.type === "step") {
    if (typeof body.lessonSlug !== "string" || typeof body.stepId !== "string") {
      return NextResponse.json({ error: "Invalid step payload." }, { status: 400 });
    }
    const lesson = findChineseLesson(body.lessonSlug);
    if (!lesson || !lesson.steps.some((s) => s.id === body.stepId)) {
      return NextResponse.json({ error: "Unknown lesson or step." }, { status: 404 });
    }

    const existing = await prismadb.courseLessonProgress.findUnique({
      where: { userId_lessonSlug: { userId, lessonSlug: lesson.slug } },
      select: { completedSteps: true },
    });
    const nextSteps = Array.from(
      new Set([...(existing?.completedSteps ?? []), body.stepId]),
    );

    await prismadb.courseLessonProgress.upsert({
      where: { userId_lessonSlug: { userId, lessonSlug: lesson.slug } },
      create: { userId, lessonSlug: lesson.slug, completedSteps: nextSteps },
      update: { completedSteps: nextSteps },
    });

    return NextResponse.json({ synced: true, completedSteps: nextSteps });
  }

  if (body.type === "merge") {
    if (!body.progress || typeof body.progress !== "object" || Array.isArray(body.progress)) {
      return NextResponse.json({ error: "Invalid progress map." }, { status: 400 });
    }

    const entries = Object.entries(body.progress as Record<string, unknown>);
    for (const [slug, rawSteps] of entries) {
      const lesson = findChineseLesson(slug);
      if (!lesson || !Array.isArray(rawSteps)) continue;
      const validIds = new Set(lesson.steps.map((s) => s.id));
      const cleanSteps = rawSteps.filter(
        (id): id is string => typeof id === "string" && validIds.has(id),
      );
      if (cleanSteps.length === 0) continue;

      const existing = await prismadb.courseLessonProgress.findUnique({
        where: { userId_lessonSlug: { userId, lessonSlug: lesson.slug } },
        select: { completedSteps: true },
      });
      const merged = Array.from(
        new Set([...(existing?.completedSteps ?? []), ...cleanSteps]),
      );

      await prismadb.courseLessonProgress.upsert({
        where: { userId_lessonSlug: { userId, lessonSlug: lesson.slug } },
        create: { userId, lessonSlug: lesson.slug, completedSteps: merged },
        update: { completedSteps: merged },
      });
    }

    return NextResponse.json({ synced: true });
  }

  if (body.type === "word") {
    const action = body.action;
    const word = body.word;
    if (
      (action !== "save" && action !== "remove") ||
      !word ||
      typeof word.hanzi !== "string" ||
      !word.hanzi.trim()
    ) {
      return NextResponse.json({ error: "Invalid word payload." }, { status: 400 });
    }

    const hanzi = word.hanzi.trim().slice(0, 32);
    if (action === "remove") {
      await prismadb.savedCourseWord.deleteMany({
        where: { userId, hanzi },
      });
      return NextResponse.json({ synced: true });
    }

    const pinyin = typeof word.pinyin === "string" ? word.pinyin.trim().slice(0, 64) : "";
    const meaning = typeof word.meaning === "string" ? word.meaning.trim().slice(0, 128) : "";

    await prismadb.savedCourseWord.upsert({
      where: { userId_hanzi: { userId, hanzi } },
      create: { userId, hanzi, pinyin, meaning },
      update: { pinyin, meaning },
    });

    return NextResponse.json({ synced: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
