import type { NextConfig } from "next";

function getServerActionOrigins() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (!appUrl) return [];

  try {
    return [new URL(appUrl).host];
  } catch {
    throw new Error("NEXT_PUBLIC_APP_URL must be a valid absolute URL.");
  }
}

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: getServerActionOrigins(),
    },
  },
};

export default nextConfig;
