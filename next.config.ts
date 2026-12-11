import type { NextConfig } from "next";

function getServerActionOrigins() {
  const origins = new Set<string>();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (appUrl) {
    try {
      origins.add(new URL(appUrl).host);
    } catch {
      throw new Error("NEXT_PUBLIC_APP_URL must be a valid absolute URL.");
    }
  }

  const extraOrigins = process.env.SERVER_ACTION_ALLOWED_ORIGINS?.split(",") ?? [];
  for (const raw of extraOrigins) {
    const entry = raw.trim();
    if (!entry) continue;
    try {
      origins.add(entry.includes("://") ? new URL(entry).host : entry);
    } catch {
      throw new Error(`Invalid SERVER_ACTION_ALLOWED_ORIGINS entry: ${entry}`);
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    origins.add(vercelUrl.replace(/^https?:\/\//, ""));
  }

  return Array.from(origins);
}

const nextConfig: NextConfig = {
  // Private exam assets travel on their separately verified runtime mount, not in a function.
  outputFileTracingExcludes: {
    "/api/exam-media/[slug]/[file]": ["./storage/exams/**/*"],
  },
  experimental: {
    serverActions: {
      allowedOrigins: getServerActionOrigins(),
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      ] },
      {
        source: "/audio/course/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
