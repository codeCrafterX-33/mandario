import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { upsertClerkUserProfile } from "@/lib/user-sync";

export async function syncCurrentClerkUser() {
  const clerkUser = await currentUser();

  if (!clerkUser) {
    return null;
  }

  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    null;

  await upsertClerkUserProfile({
    id: clerkUser.id,
    email: primaryEmail,
    firstName: clerkUser.firstName,
    lastName: clerkUser.lastName,
    imageUrl: clerkUser.imageUrl,
  });

  return clerkUser.id;
}
