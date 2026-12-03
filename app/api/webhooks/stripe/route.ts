import { NextRequest } from "next/server";
import Stripe from "stripe";
import { MembershipStatus } from "@/generated/prisma/enums";
import {
  AuditOutcome,
  AuditSource,
  getAuditRequestContext,
  writeAuditLog,
} from "@/lib/audit-log";
import { fulfillMembershipCheckout } from "@/lib/membership-checkout";
import { prismadb } from "@/lib/prismadb";
import { getStripe } from "@/lib/stripe";
import {
  claimStripeEvent,
  completeStripeEvent,
  failStripeEvent,
  type StripeEventStore,
} from "@/lib/stripe-event";
import { getStripeSubscriptionPeriodEnd } from "@/lib/stripe-subscription-period";

export const runtime = "nodejs";

function getStripeObjectId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id ?? null;
}

async function syncMembershipFromSubscription(subscriptionId: string) {
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const subscriptionData = subscription as unknown as {
    cancel_at_period_end?: boolean;
    status: string;
  };
  const endsAt = getStripeSubscriptionPeriodEnd(subscription);

  const nextStatus =
    subscriptionData.status === "active" ||
    subscriptionData.status === "trialing"
      ? MembershipStatus.ACTIVE
      : MembershipStatus.EXPIRED;

  if (subscriptionData.cancel_at_period_end) {
    // Preserve the original cancelledAt timestamp on subsequent subscription updates.
    await prismadb.courseMembership.updateMany({
      where: { stripeSubscriptionId: subscription.id, cancelledAt: null },
      data: { cancelledAt: new Date() },
    });
    await prismadb.courseMembership.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: { endsAt, status: nextStatus },
    });
  } else {
    await prismadb.courseMembership.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: { cancelledAt: null, endsAt, status: nextStatus },
    });
  }
}

async function expireMembershipForPaymentIntent(paymentIntentId: string) {
  const now = new Date();
  const directMatch = await prismadb.courseMembership.updateMany({
    where: { stripePaymentIntentId: paymentIntentId },
    data: { endsAt: now, status: MembershipStatus.EXPIRED },
  });

  if (directMatch.count > 0) return;

  const paymentIntent = await getStripe().paymentIntents.retrieve(paymentIntentId);
  const paymentIntentData = paymentIntent as unknown as {
    invoice?: string | Stripe.Invoice | null;
  };
  const invoiceId = getStripeObjectId(paymentIntentData.invoice);

  if (!invoiceId) return;

  const invoice = await getStripe().invoices.retrieve(invoiceId);
  const subscriptionId = getStripeObjectId(
    invoice.parent?.subscription_details?.subscription,
  );

  if (subscriptionId) {
    await prismadb.courseMembership.updateMany({
      where: { stripeSubscriptionId: subscriptionId },
      data: { endsAt: now, status: MembershipStatus.EXPIRED },
    });
  }
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return Response.json({ error: "Stripe webhook is not configured." }, { status: 500 });
  }

  if (!signature) {
    return Response.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  const payload = await request.text();
  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature.";
    return Response.json({ error: message }, { status: 400 });
  }

  const stripeEventStore = prismadb.stripeEvent as unknown as StripeEventStore;
  let eventClaim;

  try {
    eventClaim = await claimStripeEvent(stripeEventStore, event.id, event.type);
  } catch (error) {
    console.error("Stripe webhook event claim failed", error);
    return Response.json({ error: "Webhook event could not be claimed." }, { status: 500 });
  }

  if (eventClaim === "DUPLICATE") {
    return Response.json({ received: true, duplicate: true });
  }

  if (eventClaim === "IN_PROGRESS") {
    return Response.json({ error: "Webhook event is already being processed." }, { status: 500 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status === "paid" && session.metadata?.purchaseType === "course_membership") {
          await fulfillMembershipCheckout(session);
        }
        break;
      }
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.purchaseType === "course_membership") {
          await fulfillMembershipCheckout(session);
        }
        break;
      }
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await syncMembershipFromSubscription(subscription.id);
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = getStripeObjectId(
          invoice.parent?.subscription_details?.subscription,
        );
        if (subscriptionId) {
          await syncMembershipFromSubscription(subscriptionId);
        }
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = getStripeObjectId(charge.payment_intent);
        if (charge.refunded && paymentIntentId) {
          await expireMembershipForPaymentIntent(paymentIntentId);
        }
        break;
      }
      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const paymentIntentId = getStripeObjectId(dispute.payment_intent);
        if (paymentIntentId) {
          await expireMembershipForPaymentIntent(paymentIntentId);
        }
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await prismadb.courseMembership.updateMany({
          where: { stripeSubscriptionId: subscription.id },
          data: { endsAt: new Date(), status: MembershipStatus.EXPIRED },
        });
        break;
      }
      default:
        break;
    }

    await completeStripeEvent(stripeEventStore, event.id);

    const eventObject = event.data.object as { id?: string; object?: string };
    await writeAuditLog({
      action: `STRIPE_${event.type.replaceAll(".", "_").toUpperCase()}`,
      metadata: { eventId: event.id, eventType: event.type, livemode: event.livemode },
      outcome: AuditOutcome.SUCCESS,
      requestContext: getAuditRequestContext(request),
      resourceId: eventObject.id ?? event.id,
      resourceType: `Stripe:${eventObject.object ?? "Event"}`,
      source: AuditSource.STRIPE,
      summary: `Processed Stripe event ${event.type}.`,
    });
  } catch (error) {
    console.error("Stripe webhook fulfillment failed", error);
    try {
      await failStripeEvent(stripeEventStore, event.id, error);
    } catch (markFailedError) {
      console.error("Stripe webhook failure state could not be recorded", markFailedError);
    }
    const eventObject = event.data.object as { id?: string; object?: string };
    await writeAuditLog({
      action: `STRIPE_${event.type.replaceAll(".", "_").toUpperCase()}_FAILED`,
      metadata: {
        error: error instanceof Error ? error.message : "Unknown error",
        eventId: event.id,
        eventType: event.type,
        livemode: event.livemode,
      },
      outcome: AuditOutcome.FAILURE,
      requestContext: getAuditRequestContext(request),
      resourceId: eventObject.id ?? event.id,
      resourceType: `Stripe:${eventObject.object ?? "Event"}`,
      source: AuditSource.STRIPE,
      summary: `Stripe event ${event.type} failed during fulfillment.`,
    });
    return Response.json({ error: "Webhook fulfillment failed." }, { status: 500 });
  }

  return Response.json({ received: true });
}
