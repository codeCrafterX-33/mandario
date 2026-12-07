import { auth } from "@clerk/nextjs/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { examCloudMediaUrl } from "@/lib/exam-cloud-media";
import { resolveExamMedia } from "@/lib/exam-media";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";
import { snapshotPaperConfig } from "@/lib/hsk-paper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response("Sign in required", { status: 401 });
  const { slug, file } = await params;
  const asset = resolveExamMedia(slug, file);
  if (!asset) return new Response("Not found", { status: 404 });
  const exam = await prismadb.exam.findUnique({ where: { slug }, select: { id: true, paperConfig: true } });
  if (!exam || !(await canAccessLearningLibrary(userId))) return new Response("Access required", { status: 403 });
  const attempt = await prismadb.examAttempt.findFirst({ where: { userId, examId: exam.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { status: true, startedAt: true, questionSnapshot: true } });
  const paper = attempt ? snapshotPaperConfig(attempt.questionSnapshot) : null;
  // Listening audio can be prepared before the timed attempt begins.
  // Question images remain protected by the learner access and attempt checks.
  if ((!paper || !attempt) && file !== "listening.mp3") return new Response("Start the exam first", { status: 403 });

  let cloudUrl: string | null = null;
  let cloudConfigError = false;
  try {
    cloudUrl = examCloudMediaUrl(slug, file);
  } catch {
    cloudConfigError = true;
  }

  if (cloudUrl) {
    try {
      const range = file.endsWith(".mp3") ? request.headers.get("range") : null;
      const upstream = await fetch(cloudUrl, {
        signal: AbortSignal.timeout(20000),
        ...(range ? { headers: { Range: range } } : {}),
      });
      if (upstream.status === 416) return new Response(null, { status: 416,
        headers: upstream.headers.has("content-range") ? { "Content-Range": upstream.headers.get("content-range")! } : {},
      });
      if (!upstream.ok) return new Response("Exam media unavailable", { status: 502 });
      const contentType = file.endsWith(".mp3")
        ? "audio/mpeg"
        : upstream.headers.get("content-type") || "image/webp";
      return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers: {
        "Content-Type": contentType,
        "Cache-Control": file.endsWith(".webp") ? "private, max-age=3600" : "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        ...(upstream.headers.get("content-range") ? { "Content-Range": upstream.headers.get("content-range")! } : {}),
        ...(upstream.headers.get("accept-ranges") ? { "Accept-Ranges": upstream.headers.get("accept-ranges")! } : {}),
        ...(upstream.headers.get("content-length") ? { "Content-Length": upstream.headers.get("content-length")! } : {}),
      } });
    } catch { return new Response("Exam media unavailable", { status: 502 }); }
  }

  const filename = asset.filename;
  const info = await stat(filename).catch(() => null);
  if (!info || info.size === 0) {
    return new Response(
      cloudConfigError ? "Exam media configuration unavailable" : "Not found",
      { status: cloudConfigError ? 503 : 404 },
    );
  }

  let start = 0, end = info.size - 1;
  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    if (!match[1]) start = Math.max(0, info.size - Number(match[2]));
    else { start = Number(match[1]); if (match[2]) end = Math.min(end, Number(match[2])); }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
  }

  const byteLength = end - start + 1;
  const stream = Readable.toWeb(createReadStream(filename, { start, end })) as ReadableStream;
  return new Response(stream, { status: range ? 206 : 200, headers: {
    "Content-Type": file.endsWith(".mp3") ? "audio/mpeg" : "image/webp",
    "Content-Length": String(byteLength),
    "Accept-Ranges": "bytes",
    "Cache-Control": file.endsWith(".webp") ? "private, max-age=3600" : "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
    ...(range ? { "Content-Range": `bytes ${start}-${end}/${info.size}` } : {}),
  } });
}
