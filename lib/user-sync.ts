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
  await prismadb.user.upsert({
    where: { id: profile.id },
    update: {
      email: profile.email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      imageUrl: profile.imageUrl,
      deletedAt: null,
    },
    create: profile,
  });
}
