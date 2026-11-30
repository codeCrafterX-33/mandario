import { auth, currentUser } from "@clerk/nextjs/server";
import { cache } from "react";
import { redirect } from "next/navigation";

const getCurrentUser = cache(currentUser);

export async function isCurrentUserAdmin() {
  const user = await getCurrentUser();
  return user?.publicMetadata.role === "admin";
}

export const requireAdmin = cache(async () => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await getCurrentUser();

  if (user?.publicMetadata.role !== "admin") {
    redirect("/profile");
  }

  const actorEmail =
    user.primaryEmailAddress?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  return { actorEmail, userId };
});
