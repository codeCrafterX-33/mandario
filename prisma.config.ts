import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

let migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (migrationUrl) {
  const url = new URL(migrationUrl);
  // Prisma's schema engine does not support Neon's channel_binding parameter.
  url.searchParams.delete("channel_binding");
  if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode") ?? "")) {
    url.searchParams.set("sslmode", "verify-full");
  }
  migrationUrl = url.toString();
}
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: migrationUrl,
  },
});
