import "server-only";

import Stripe from "stripe";

import { MembershipPlan, MembershipStatus } from "@/generated/prisma/enums";
import { prismadb } from "@/lib/prismadb";
import { getStripe } from "@/lib/stripe";
import { getStripeSubscriptionPeriodEnd } from "@/lib/stripe-subscription-period";

const membershipPlanMap = {
  monthly: MembershipPlan.MONTHLY,
  "three-month": MembershipPlan.THREE_MONTH,
  "six-month": MembershipPlan.SIX_MONTH,
} as const;

const planRank: Record<MembershipPlan, number> = {
  [MembershipPlan.MONTHLY]: 1,
  [MembershipPlan.THREE_MONTH]: 2,
  [MembershipPlan.SIX_MONTH]: 3,
};

type MembershipPlanId = keyof typeof membershipPlanMap;

function isMembershipPlanId(value: string | undefined): value is MembershipPlanId {
  return Boolean(value && Object.hasOwn(membershipPlanMap, value));
}

function getStripeObjectId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id ?? null;
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export async function fulfillMembershipCheckout(session: Stripe.Checkout.Session) {
  const userId = session.metadata?.userId;
  const planId = session.metadata?.planId;

  if (!userId || !isMembershipPlanId(planId)) {
    throw new Error("Stripe Checkout session is missing membership metadata.");
  }

  if (session.payment_status !== "paid") {
    throw new Error("Stripe Checkout payment has not completed.");
  }

  const existing = await prismadb.courseMembership.findUnique({
    where: { stripeSessionId: session.id },
  });
  if (existing) {
    if (existing.userId !== userId) throw new Error("Checkout membership owner mismatch.");
    return existing;
  }

  const plan = membershipPlanMap[planId];
  const purchasedAt = new Date(session.created * 1000);
  const upgradeFromMembershipId = session.metadata?.upgradeFromMembershipId;
  let startsAt = purchasedAt;
  let monthlyEndsAt: Date | null = null;
  let status: MembershipStatus = MembershipStatus.ACTIVE;
  let cancelledAt: Date | null = null;
  const subscriptionId = getStripeObjectId(session.subscription);

  if (plan === MembershipPlan.MONTHLY) {
    if (!subscriptionId) throw new Error("Monthly checkout is missing its subscription.");
    const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
    monthlyEndsAt = getStripeSubscriptionPeriodEnd(subscription);
    if (!monthlyEndsAt || !Number.isFinite(monthlyEndsAt.getTime())) {
      throw new Error("Stripe did not return a verified subscription period end.");
    }
    if (
      !["active", "trialing"].includes(subscription.status) ||
      monthlyEndsAt.getTime() <= Date.now()
    ) {
      status = MembershipStatus.EXPIRED;
    }
    cancelledAt = subscription.cancel_at_period_end ? new Date() : null;
  }

  if (upgradeFromMembershipId) {
    const sourceMembership = await prismadb.courseMembership.findFirst({
      where: { id: upgradeFromMembershipId, userId },
      select: {
        endsAt: true,
        id: true,
        plan: true,
        stripeSubscriptionId: true,
      },
    });

    if (!sourceMembership || planRank[plan] <= planRank[sourceMembership.plan]) {
      throw new Error("Stripe Checkout contains an invalid membership upgrade.");
    }

    let sourceEndsAt = sourceMembership.endsAt;

    if (sourceMembership.plan === MembershipPlan.MONTHLY && sourceMembership.stripeSubscriptionId) {
      const subscription = await getStripe().subscriptions.update(
        sourceMembership.stripeSubscriptionId,
        { cancel_at_period_end: true },
      );
      sourceEndsAt = getStripeSubscriptionPeriodEnd(subscription);

      if (!sourceEndsAt) {
        throw new Error("Stripe did not return the current paid period end.");
      }

      await prismadb.courseMembership.update({
        where: { id: sourceMembership.id },
        data: {
          cancelledAt: new Date(),
          endsAt: sourceEndsAt,
        },
      });
    }

    if (!sourceEndsAt) {
      throw new Error("The current membership has no verified access end date.");
    }

    startsAt = sourceEndsAt > purchasedAt ? sourceEndsAt : purchasedAt;
  }

  const latestScheduledMembership = await prismadb.courseMembership.findFirst({
    where: {
      userId,
      status: MembershipStatus.ACTIVE,
      startsAt: { gt: purchasedAt },
      endsAt: { not: null },
      stripeSessionId: { not: session.id },
    },
    orderBy: { endsAt: "desc" },
    select: { endsAt: true },
  });

  if (
    latestScheduledMembership?.endsAt &&
    latestScheduledMembership.endsAt > startsAt
  ) {
    startsAt = latestScheduledMembership.endsAt;
  }

  const endsAt =
    plan === MembershipPlan.THREE_MONTH
      ? addMonths(startsAt, 3)
      : plan === MembershipPlan.SIX_MONTH
        ? addMonths(startsAt, 6)
        : monthlyEndsAt;

  try {
    return await prismadb.courseMembership.create({
      data: {
        userId,
        plan,
        status,
        cancelledAt,
        stripeSessionId: session.id,
        stripePaymentIntentId: getStripeObjectId(session.payment_intent),
        stripeSubscriptionId: subscriptionId,
        startsAt,
        endsAt,
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const fulfilled = await prismadb.courseMembership.findUnique({
        where: { stripeSessionId: session.id },
      });
      if (fulfilled?.userId === userId) return fulfilled;
    }
    throw error;
  }
}
