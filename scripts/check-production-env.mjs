import "dotenv/config";

const staging = process.argv[2] === "--staging";
if (process.argv.length > (staging ? 3 : 2)) throw new Error("Unknown environment validation mode.");
const target = staging ? "staging" : "production";
const mode = staging ? "test" : "live";

const requiredVariables = [
  "DATABASE_URL",
  "DIRECT_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
  "CLERK_SECRET_KEY",
  "CLERK_WEBHOOK_SIGNING_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_SECRET",
];

const missingVariables = requiredVariables.filter(
  (name) => !process.env[name]?.trim(),
);

if (missingVariables.length > 0) {
  console.error(
    `Missing required Mandario ${target} environment variables: ${missingVariables.join(", ")}`,
  );
  process.exit(1);
}

let appUrl;

try {
  appUrl = new URL(process.env.NEXT_PUBLIC_APP_URL);
} catch {
  console.error("NEXT_PUBLIC_APP_URL must be a valid absolute URL.");
  process.exit(1);
}

if (appUrl.protocol !== "https:") {
  console.error(`NEXT_PUBLIC_APP_URL must use HTTPS in ${target}.`);
  process.exit(1);
}

if (["localhost", "127.0.0.1"].includes(appUrl.hostname)) {
  console.error(`NEXT_PUBLIC_APP_URL cannot point to localhost in ${target}.`);
  process.exit(1);
}

const keyRules = [
  ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", `pk_${mode}_`],
  ["CLERK_SECRET_KEY", `sk_${mode}_`],
  ["STRIPE_SECRET_KEY", `sk_${mode}_`],
  ["STRIPE_WEBHOOK_SECRET", "whsec_"],
  ["CLERK_WEBHOOK_SIGNING_SECRET", "whsec_"],
];

for (const [name, prefix] of keyRules) {
  if (!process.env[name].startsWith(prefix)) {
    console.error(`${name} must be a ${target} value beginning with ${prefix}`);
    process.exit(1);
  }
}

console.log(`Mandario ${target} environment validated for ${appUrl.origin}.`);
