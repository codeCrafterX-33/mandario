import "server-only";

import { activeLearningMembershipWhere, availableWithoutMembershipWhere } from "@/lib/learning-access-policy";
import { isCurrentUserAdmin } from "@/lib/admin-auth";
import { prismadb } from "@/lib/prismadb";

export { isCurrentUserAdmin as hasAdminExamAccess };

export async function hasActiveCourseMembership(userId: string) {
  const membership = await prismadb.courseMembership.findFirst({
    where: { userId, user: { deletedAt: null }, ...activeLearningMembershipWhere() },
    select: { id: true },
  });

  return Boolean(membership);
}

export async function canAccessLearningLibrary(userId: string) {
  return (await isCurrentUserAdmin()) || (await hasActiveCourseMembership(userId));
}

export async function canAccessMockExam(userId: string, examId: string) {
  if (await canAccessLearningLibrary(userId)) return true;

  const exam = await prismadb.exam.findFirst({
    where: { id: examId, ...availableWithoutMembershipWhere(userId) },
    select: { id: true },
  });
  return Boolean(exam);
}
