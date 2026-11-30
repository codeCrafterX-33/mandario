import "server-only";

import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { hasAdminExamAccess } from "@/lib/course-membership";
import { MembershipPlan, MembershipStatus } from "@/generated/prisma/enums";
import { prismadb } from "@/lib/prismadb";
import { getStripe } from "@/lib/stripe";
import { getStripeSubscriptionPeriodEnd } from "@/lib/stripe-subscription-period";

const membershipPlans = {
  monthly: {
    amount: 2_900,
    description: "Monthly Mandario Pro access to all HSK 1–6 exams and drills",
    mode: "subscription" as const,
    name: "Mandario Pro Monthly",
  },
  "three-month": {
    amount: 6_900,
    description: "3-Month Mandario Pro access to all HSK 1–6 exams and drills",
    mode: "payment" as const,
    name: "Mandario Pro 3-Month",
  },
  "six-month": {
    amount: 11_900,
    description: "6-Month Mandario Pro access to all HSK 1–6 exams and drills",
    mode: "payment" as const,
    name: "Mandario Pro 6-Month",
  },
} as const;

const databasePlans = {
  monthly: MembershipPlan.MONTHLY,
  "three-month": MembershipPlan.THREE_MONTH,
  "six-month": MembershipPlan.SIX_MONTH,
} as const;

const planRank: Record<MembershipPlan, number> = {
  [MembershipPlan.MONTHLY]: 1,
  [MembershipPlan.THREE_MONTH]: 2,
  [MembershipPlan.SIX_MONTH]: 3,
};

export type MembershipPlanId = keyof typeof membershipPlans;

function safeInternalReturnTo(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return "/hsk-exams";
  const trimmed = value.trim();
  return trimmed.startsWith("/") && !trimmed.startsWith("//")
    ? trimmed
    : "/hsk-exams";
}

function getAppUrl() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not configured.");
  return appUrl;
}

export async function createMembershipCheckout(
  planId: MembershipPlanId,
  formData: FormData,
) {
  const userId = await syncCurrentClerkUser();
  if (!userId) {
    redirect("/sign-in?redirect_url=/membership");
  }

  if (await hasAdminExamAccess()) {
    throw new Error("Administrator accounts cannot purchase or upgrade memberships.");
  }

  const plan = membershipPlans[planId];
  if (!plan) {
    throw new Error("Unknown membership plan.");
  }

  const now = new Date();
  const currentMembership = await prismadb.courseMembership.findFirst({
    where: {
      userId,
      status: MembershipStatus.ACTIVE,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      endsAt: true,
      plan: true,
      stripeSubscriptionId: true,
    },
  });

  if (currentMembership) {
    if (planRank[databasePlans[planId]] <= planRank[currentMembership.plan]) {
      redirect("/profile/access");
    }
    if (
      currentMembership.plan === MembershipPlan.MONTHLY &&
      currentMembership.stripeSubscriptionId
    ) {
      const sub = await getStripe().subscriptions.retrieve(
        currentMembership.stripeSubscriptionId,
      );
      if (!getStripeSubscriptionPeriodEnd(sub)) {
        redirect("/profile/access");
      }
    } else if (!currentMembership.endsAt) {
      redirect("/profile/access");
    }
  }

  const returnTo = safeInternalReturnTo(formData.get("returnTo"));
  const appUrl = getAppUrl();
  const successUrl = new URL("/membership/welcome", appUrl);
  successUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
  successUrl.searchParams.set("returnTo", returnTo);
  const cancelUrl = new URL("/membership", appUrl);
  cancelUrl.searchParams.set("returnTo", returnTo);

  const metadata = {
    planId,
    purchaseType: "course_membership",
    userId,
    ...(currentMembership ? { upgradeFromMembershipId: currentMembership.id } : {}),
  };

  const session = await getStripe().checkout.sessions.create({
    mode: plan.mode,
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: plan.amount,
          product_data: {
            name: plan.name,
            description: plan.description,
          },
          ...(plan.mode === "subscription"
            ? { recurring: { interval: "month" } }
            : {}),
        },
        quantity: 1,
      },
    ],
    metadata,
    ...(plan.mode === "subscription" ? { subscription_data: { metadata } } : {}),
    success_url: successUrl.toString().replace("%7BCHECKOUT_SESSION_ID%7D", "{CHECKOUT_SESSION_ID}"),
    cancel_url: cancelUrl.toString(),
  });

  if (!session.url) {
    throw new Error("Stripe Checkout did not return a redirect URL.");
  }

  redirect(session.url);
}
