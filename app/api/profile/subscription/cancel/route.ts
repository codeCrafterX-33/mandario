import { assertSameOrigin } from "@/lib/request-safety";
import { MembershipStatus } from "@/generated/prisma/enums";
import {
  AuditOutcome,
  AuditSource,
  getAuditRequestContext,
  writeAuditLog,
} from "@/lib/audit-log";
import { hasAdminExamAccess } from "@/lib/course-membership";
import { getCurrentMonthlySubscription } from "@/lib/monthly-subscription";
import { prismadb } from "@/lib/prismadb";
import { getStripe } from "@/lib/stripe";
import { getStripeSubscriptionPeriodEnd } from "@/lib/stripe-subscription-period";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (await hasAdminExamAccess()) {
    return Response.json(
      { error: "Administrator accounts cannot manage membership billing." },
      { status: 403 },
    );
  }

  const membership = await getCurrentMonthlySubscription();
  if (!membership?.stripeSubscriptionId) {
    return Response.json(
      { error: "No active monthly subscription was found." },
      { status: 403 },
    );
  }

  try {
    const subscription = await getStripe().subscriptions.update(
      membership.stripeSubscriptionId,
      { cancel_at_period_end: true },
    );
    const subscriptionData = subscription as unknown as { cancel_at_period_end?: boolean };

    if (!subscriptionData.cancel_at_period_end) {
      await writeAuditLog({
        action: "SUBSCRIPTION_CANCELLATION_FAILED",
        actor: { id: membership.userId },
        metadata: { reason: "Stripe did not set cancel_at_period_end" },
        outcome: AuditOutcome.FAILURE,
        requestContext: getAuditRequestContext(request),
        resourceId: membership.id,
        resourceType: "CourseMembership",
        source: AuditSource.USER,
        summary: "Learner cancellation request was not scheduled by Stripe.",
      });
      return Response.json(
        { error: "Stripe did not schedule the cancellation. Please try again." },
        { status: 502 },
      );
    }

    const endsAt = getStripeSubscriptionPeriodEnd(subscription);
    await prismadb.courseMembership.update({
      where: { id: membership.id },
      data: { cancelledAt: new Date(), endsAt, status: MembershipStatus.ACTIVE },
    });

    await writeAuditLog({
      action: "SUBSCRIPTION_CANCELLATION_SCHEDULED",
      actor: { id: membership.userId },
      metadata: { accessThrough: endsAt },
      outcome: AuditOutcome.SUCCESS,
      requestContext: getAuditRequestContext(request),
      resourceId: membership.id,
      resourceType: "CourseMembership",
      source: AuditSource.USER,
      summary: "Learner scheduled monthly membership cancellation.",
    });

    return Response.json({
      accessThrough: endsAt?.toISOString() ?? null,
      cancelAtPeriodEnd: true,
    });
  } catch (error) {
    await writeAuditLog({
      action: "SUBSCRIPTION_CANCELLATION_FAILED",
      actor: { id: membership.userId },
      metadata: { error: error instanceof Error ? error.message : "Unknown error" },
      outcome: AuditOutcome.FAILURE,
      requestContext: getAuditRequestContext(request),
      resourceId: membership.id,
      resourceType: "CourseMembership",
      source: AuditSource.USER,
      summary: "Learner monthly membership cancellation failed.",
    });
    return Response.json(
      { error: "Could not schedule cancellation. Please try again." },
      { status: 502 },
    );
  }
}
