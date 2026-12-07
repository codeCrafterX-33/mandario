import "server-only";
import { prismadb } from "@/lib/prismadb";

import { isCurrentUserAdmin } from "@/lib/admin-auth";

export { isCurrentUserAdmin as hasAdminExamAccess };

export async function canAccessLearningLibrary(userId: string) {
  if (!userId) return false;
  const user = await prismadb.user.findUnique({ where: { id: userId }, select: { deletedAt: true } });
  return Boolean(user && !user.deletedAt);
}
