import type { Prisma } from "@/generated/prisma/client";
import { MembershipStatus } from "@/generated/prisma/enums";

export const manualMembershipWhere = {
  stripeSessionId: null,
  stripePaymentIntentId: null,
  stripeSubscriptionId: null,
} satisfies Prisma.CourseMembershipWhereInput;

export function activeLearningMembershipWhere(now = new Date()) {
  return {
    ...manualMembershipWhere,
    status: MembershipStatus.ACTIVE,
    startsAt: { lte: now },
    OR: [{ endsAt: null }, { endsAt: { gt: now } }],
  } satisfies Prisma.CourseMembershipWhereInput;
}

export function availableWithoutMembershipWhere(userId: string) {
  return {
    OR: [
      { price: 0 },
      { accessGrants: { some: { userId, user: { deletedAt: null } } } },
    ],
  } satisfies Prisma.ExamWhereInput;
}
