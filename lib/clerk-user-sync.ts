import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { upsertClerkUserProfile } from "@/lib/user-sync";
import { prismadb } from "@/lib/prismadb";

export async function syncCurrentClerkUser() {
  const { userId } = await auth();
  if (!userId) return null;
  const existing = await prismadb.user.findUnique({
    where: { id: userId }, select: { id: true, deletedAt: true },
  });
  if (existing) return existing.deletedAt ? null : existing.id;
  const clerkUser = await currentUser();

  if (!clerkUser || clerkUser.id !== userId) {
    return null;
  }

  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    null;

  const active = await upsertClerkUserProfile({
    id: clerkUser.id,
    email: primaryEmail,
    firstName: clerkUser.firstName,
    lastName: clerkUser.lastName,
    imageUrl: clerkUser.imageUrl,
  });

  return active ? clerkUser.id : null;
}

// Optional personalization uses the same active-account check as progress writes.
// Without both services, render the non-personalized view without touching either.
export async function getLearningProgressUserId() {
  if (!isClerkConfigured() || !isDatabaseConfigured()) return null;
  return syncCurrentClerkUser();
}
