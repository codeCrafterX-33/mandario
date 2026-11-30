import "server-only";

import { auth } from "@clerk/nextjs/server";
import { MembershipPlan, MembershipStatus } from "@/generated/prisma/enums";
import { prismadb } from "@/lib/prismadb";

export async function getCurrentMonthlySubscription() {
  const { userId } = await auth();

  if (!userId) {
    return null;
  }

  const now = new Date();

  return prismadb.courseMembership.findFirst({
    where: {
      userId,
      plan: MembershipPlan.MONTHLY,
      status: MembershipStatus.ACTIVE,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      stripeSubscriptionId: { not: null },
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true, stripeSubscriptionId: true, userId: true },
  });
}
