import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const invalid = [];
if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_")) invalid.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
if (process.env.CLERK_SECRET_KEY?.startsWith("sk_live_")) invalid.push("CLERK_SECRET_KEY");
if (process.env.STRIPE_SECRET_KEY?.startsWith("sk_live_")) invalid.push("STRIPE_SECRET_KEY");

if (invalid.length) {
  console.error(`Mandario local development must use Clerk and Stripe test keys. Replace these live values in .env.local: ${invalid.join(", ")}`);
  process.exit(1);
}

console.log("Mandario local environment key modes validated.");
