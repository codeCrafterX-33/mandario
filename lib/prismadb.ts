import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

function normalizePgSslMode(connectionString: string): string {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode");
  const useLibpqCompat = url.searchParams.get("uselibpqcompat") === "true";

  if (
    !useLibpqCompat &&
    ["prefer", "require", "verify-ca"].includes(sslMode ?? "")
  ) {
    url.searchParams.set("sslmode", "verify-full");
  }

  if (!url.searchParams.get("connect_timeout")) {
    url.searchParams.set("connect_timeout", "15");
  }

  return url.toString();
}

const globalForPrisma = globalThis as unknown as {
  prismadb?: PrismaClient;
};

function getPrismaClient(): PrismaClient {
  if (globalForPrisma.prismadb) {
    return globalForPrisma.prismadb;
  }

  const rawConnectionString = process.env.DATABASE_URL;
  if (!rawConnectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const connectionString = normalizePgSslMode(rawConnectionString);
  const client = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      connectionTimeoutMillis: 15_000,
      idleTimeoutMillis: 30_000,
      max: 5,
    }),
  });

  globalForPrisma.prismadb = client;

  return client;
}

export const prismadb = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
