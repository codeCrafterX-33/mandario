import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/env-flags";

const isProtectedRoute = createRouteMatcher([
  "/exam/:slug/start(.*)",
  "/exam/:slug/attempt(.*)",
  "/exam/:slug/questions(.*)",
  "/results(.*)",
  "/learn(.*)",
  "/api/learn/progress(.*)",
  "/api/learn/listening(.*)",
  "/profile(.*)",
  "/vocabulary(.*)",
  "/admin(.*)",
  "/api/exam-media(.*)",
  "/api/profile(.*)",
  "/api/vocabulary/progress(.*)",
  "/api/mobile/courses/:slug",
  "/api/mobile/revision/:slug",
  "/api/mobile/listening",
  "/api/mobile/placement",
  "/api/mobile/profile(.*)",
  "/api/mobile/attempts(.*)",
  "/api/mobile/results(.*)",
  "/api/mobile/study-notes(.*)",
  "/api/mobile/quick-review(.*)",
  "/api/mobile/exams/:slug/start(.*)",
]);

const handler = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    if (req.nextUrl.pathname.startsWith("/api/")) {
      const { userId } = await auth();
      if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    await auth.protect();
  }
});

export default function middleware(req: Parameters<typeof handler>[0], event: Parameters<typeof handler>[1]) {
  if (isClerkConfigured()) return handler(req, event);
  if (!isProtectedRoute(req)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/") || !["GET", "HEAD"].includes(req.method)) {
    return NextResponse.json({ error: "Account access is unavailable." }, { status: 503 });
  }

  const signInUrl = new URL("/sign-in", req.url);
  signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(signInUrl);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|mp3|wav|webm|ogg|avif|m4a)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
