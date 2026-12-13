// Read only public settings into the Expo process. Never load the root env
// wholesale into Metro or expose server credentials to the client bundle.
const fs = require("node:fs");
const { parseEnv } = require("node:util");
const file = require("node:path").resolve(__dirname, "../../.env.local");
const web = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {};
const hosted = require("./hosted-settings.cjs")();
const origin = new URL(
  hosted?.origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    web.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000",
);
const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
const key =
  hosted?.clerk ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  web.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!local && origin.protocol !== "https:")
  throw new Error("Use HTTPS for a hosted server.");
if (key?.startsWith("pk_live_") && !hosted?.clerk)
  throw new Error("Use the development Clerk instance for local testing.");
if (key) process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY = key;
const video =
  process.env.NEXT_PUBLIC_MANDARIO_HSK_VIDEO_URL ||
  web.NEXT_PUBLIC_MANDARIO_HSK_VIDEO_URL;
if (video) process.env.EXPO_PUBLIC_MANDARIO_HSK_VIDEO_URL = video;
const port = process.env.MANDARIO_METRO_PORT || "8082";
if (local) {
  process.env.MANDARIO_WEB_DEV_ORIGIN = origin.origin;
  process.env.EXPO_PUBLIC_API_URL = `http://${process.env.REACT_NATIVE_PACKAGER_HOSTNAME}:${port}/__mandario`;
} else process.env.EXPO_PUBLIC_API_URL = origin.origin;
process.env.MANDARIO_DEVICE_WEB = "1";
process.argv = [
  process.execPath,
  require.resolve("expo/bin/cli"),
  "start",
  "--dev-client",
  "--lan",
  "--port",
  port,
];
require(process.argv[1]);
