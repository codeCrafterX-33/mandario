"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MembershipPlan, MembershipStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/admin-auth";
import { AuditOutcome, AuditSource, writeAuditLog } from "@/lib/audit-log";
import { activeLearningMembershipWhere, manualMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

const plans = new Map<string, MembershipPlan>([
  ["1", MembershipPlan.MONTHLY],
  ["3", MembershipPlan.THREE_MONTH],
  ["6", MembershipPlan.SIX_MONTH],
]);

export async function updateLearningAccess(userId: string, formData: FormData) {
  const admin = await requireAdmin();
  const operation = formData.get("operation");
  const months = String(formData.get("months") ?? "");
  const examId = formData.get("examId");
  const plan = plans.get(months);
  const detailPath = `/admin/users/${encodeURIComponent(userId)}`;

  let result;
  try {
    result = await prismadb.$transaction(async (tx) => {
      // Serialize changes for this learner, including simultaneous grants or revokes.
      const [learner] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${userId} AND "deletedAt" IS NULL FOR UPDATE
      `;
      if (!learner) return "missing-user";

      const audit = (action: string, metadata: Record<string, unknown>) =>
        writeAuditLog({
          action,
          actor: { id: admin.userId, email: admin.actorEmail },
          metadata,
          outcome: AuditOutcome.SUCCESS,
          resourceId: userId,
          resourceType: "User",
          summary: `Updated manual grant records for ${userId}.`,
          source: AuditSource.ADMIN,
        }, tx);

      const now = new Date();
      if (operation === "grant-membership" && plan) {
        const existing = await tx.courseMembership.findFirst({
          where: { userId, ...activeLearningMembershipWhere(now) },
          select: { id: true },
        });
        if (existing) return "already-active";

        const endsAt = new Date(now);
        const day = endsAt.getUTCDate();
        endsAt.setUTCDate(1);
        endsAt.setUTCMonth(endsAt.getUTCMonth() + Number(months));
        const lastDay = new Date(Date.UTC(endsAt.getUTCFullYear(), endsAt.getUTCMonth() + 1, 0)).getUTCDate();
        endsAt.setUTCDate(Math.min(day, lastDay));

        const membership = await tx.courseMembership.create({
          data: { userId, plan, startsAt: now, endsAt },
        });
        await audit("MEMBERSHIP_GRANTED", { membershipId: membership.id, months, endsAt });
        return "membership-granted";
      }

      if (operation === "revoke-membership") {
        const revoked = await tx.courseMembership.updateMany({
          where: {
            userId,
            ...manualMembershipWhere,
            status: MembershipStatus.ACTIVE,
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          data: { status: MembershipStatus.CANCELLED, cancelledAt: now },
        });
        if (!revoked.count) return "no-membership";
        await audit("MEMBERSHIP_REVOKED", { count: revoked.count });
        return "membership-revoked";
      }

      if (typeof examId !== "string" || !examId || examId.length > 191) return "invalid";
      if (operation === "grant-exam") {
        const exam = await tx.exam.findUnique({ where: { id: examId }, select: { price: true } });
        if (!exam) return "missing-exam";
        if (exam.price.isZero()) return "free-exam";

        const grant = await tx.examAccessGrant.upsert({
          where: { userId_examId: { userId, examId } },
          update: {},
          create: { userId, examId, grantedBy: admin.userId },
        });
        await audit("EXAM_ACCESS_GRANTED", { examId, grantId: grant.id });
        return "exam-granted";
      }

      if (operation === "revoke-exam") {
        const removed = await tx.examAccessGrant.deleteMany({ where: { userId, examId } });
        if (!removed.count) return "no-exam-grant";
        await audit("EXAM_ACCESS_REVOKED", { examId });
        return "exam-revoked";
      }
      return "invalid";
    });
  } catch (error) {
    console.error("Manual grant update failed", error);
    result = "failed";
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/audit-logs");
  redirect(result === "missing-user" ? "/admin/users" : `${detailPath}?result=${result}`);
}
