import "dotenv/config";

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
    `Missing required Mandario production environment variables: ${missingVariables.join(", ")}`,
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
  console.error("NEXT_PUBLIC_APP_URL must use HTTPS in production.");
  process.exit(1);
}

if (["localhost", "127.0.0.1"].includes(appUrl.hostname)) {
  console.error("NEXT_PUBLIC_APP_URL cannot point to localhost in production.");
  process.exit(1);
}

const productionKeyRules = [
  ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_live_"],
  ["CLERK_SECRET_KEY", "sk_live_"],
  ["STRIPE_SECRET_KEY", "sk_live_"],
  ["STRIPE_WEBHOOK_SECRET", "whsec_"],
  ["CLERK_WEBHOOK_SIGNING_SECRET", "whsec_"],
];

for (const [name, prefix] of productionKeyRules) {
  if (!process.env[name].startsWith(prefix)) {
    console.error(`${name} must be a production value beginning with ${prefix}`);
    process.exit(1);
  }
}

console.log(`Mandario production environment validated for ${appUrl.origin}.`);
