import "server-only";

import { isCurrentUserAdmin } from "@/lib/admin-auth";

export { isCurrentUserAdmin as hasAdminExamAccess };

export async function canAccessLearningLibrary(userId: string) {
  return Boolean(userId);
}
