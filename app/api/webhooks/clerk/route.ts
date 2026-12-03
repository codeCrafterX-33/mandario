import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { clerkClient } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";
import {
  AuditOutcome,
  AuditSource,
  getAuditRequestContext,
  writeAuditLog,
} from "@/lib/audit-log";
import { prismadb } from "@/lib/prismadb";
import { upsertClerkUserProfile } from "@/lib/user-sync";

export const runtime = "nodejs";

function primaryEmail(data: {
  primary_email_address_id: string | null;
  email_addresses: Array<{ id: string; email_address: string }>;
}) {
  return (
    data.email_addresses.find((email) => email.id === data.primary_email_address_id)
      ?.email_address ??
    data.email_addresses[0]?.email_address ??
    null
  );
}

async function syncUserById(userId: string) {
  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const email =
    user.emailAddresses.find((address) => address.id === user.primaryEmailAddressId)
      ?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  await upsertClerkUserProfile({
    id: user.id,
    email,
    firstName: user.firstName,
    lastName: user.lastName,
    imageUrl: user.imageUrl,
  });
}

export async function POST(request: NextRequest) {
  let event;

  try {
    event = await verifyWebhook(request);
  } catch {
    return new Response("Invalid webhook signature", { status: 400 });
  }

  const svixId = request.headers.get("svix-id")?.trim() || null;
  if (svixId) {
    const alreadyProcessed = await prismadb.auditLog.findFirst({
      where: {
        source: AuditSource.CLERK,
        resourceType: "ClerkEvent",
        outcome: AuditOutcome.SUCCESS,
        metadata: { path: ["svixId"], equals: svixId },
      },
      select: { id: true },
    });
    if (alreadyProcessed) {
      return new Response("Webhook already processed", { status: 200 });
    }
  }

  const eventData = event.data as { id?: string; user_id?: string };

  try {
    if (event.type === "user.created") {
      const user = event.data;
      await upsertClerkUserProfile({
        id: user.id,
        email: primaryEmail(user),
        firstName: user.first_name,
        lastName: user.last_name,
        imageUrl: user.image_url,
      });
    }

    if (event.type === "user.updated") {
      const user = event.data;
      const existing = await prismadb.user.findUnique({
        where: { id: user.id },
        select: { deletedAt: true },
      });
      if (!existing?.deletedAt) {
        await upsertClerkUserProfile({
          id: user.id,
          email: primaryEmail(user),
          firstName: user.first_name,
          lastName: user.last_name,
          imageUrl: user.image_url,
        });
      }
    }

    if (event.type === "session.created" && event.data.user_id) {
      const existing = await prismadb.user.findUnique({
        where: { id: event.data.user_id },
        select: { deletedAt: true },
      });
      if (!existing?.deletedAt) {
        await syncUserById(event.data.user_id);
      }
    }

    if (event.type === "user.deleted" && event.data.id) {
      const deletedAt = new Date();
      await prismadb.user.upsert({
        where: { id: event.data.id },
        update: {
          email: null,
          firstName: null,
          lastName: null,
          imageUrl: null,
          deletedAt,
        },
        create: { id: event.data.id, deletedAt },
      });
    }

    await writeAuditLog({
      action: `CLERK_${event.type.replaceAll(".", "_").toUpperCase()}`,
      metadata: { eventType: event.type, ...(svixId ? { svixId } : {}) },
      outcome: AuditOutcome.SUCCESS,
      requestContext: getAuditRequestContext(request),
      resourceId: eventData.id ?? eventData.user_id ?? null,
      resourceType: "ClerkEvent",
      source: AuditSource.CLERK,
      summary: `Processed Clerk event ${event.type}.`,
    });
  } catch (error) {
    await writeAuditLog({
      action: `CLERK_${event.type.replaceAll(".", "_").toUpperCase()}_FAILED`,
      metadata: {
        error: error instanceof Error ? error.message : "Unknown error",
        eventType: event.type,
      },
      outcome: AuditOutcome.FAILURE,
      requestContext: getAuditRequestContext(request),
      resourceId: eventData.id ?? eventData.user_id ?? null,
      resourceType: "ClerkEvent",
      source: AuditSource.CLERK,
      summary: `Clerk event ${event.type} failed during processing.`,
    });
    return new Response("Webhook processing failed", { status: 500 });
  }

  return new Response("Webhook processed", { status: 200 });
}
