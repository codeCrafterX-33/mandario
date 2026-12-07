import "server-only";

import { prismadb } from "@/lib/prismadb";

export type ClerkUserProfile = {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
};

export async function upsertClerkUserProfile(profile: ClerkUserProfile) {
  // A concurrent deletion must remain a tombstone, even when a stale session
  // or delayed Clerk event still carries a valid profile.
  const [, updated] = await prismadb.$transaction([
    prismadb.user.createMany({ data: [profile], skipDuplicates: true }),
    prismadb.user.updateMany({
      where: { id: profile.id, deletedAt: null },
      data: {
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        imageUrl: profile.imageUrl,
      },
    }),
  ]);
  return updated.count > 0;
}
