const fs = require("node:fs");
const file = require("node:path").resolve(__dirname, "../.env.development.local");

// Read on every manifest request so running Metro sessions pick up host changes.
module.exports = function hostedSettings() {
  if (!fs.existsSync(file)) return;
  const settings = require("node:util").parseEnv(fs.readFileSync(file, "utf8"));
  const url = settings.EXPO_PUBLIC_API_URL;
  if (!url) return;
  const origin = new URL(url);
  if (origin.protocol === "https:" && origin.href === origin.origin + "/") {
    return { origin: origin.origin, clerk: settings.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY };
  }
};
