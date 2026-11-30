export const stripeEventStatuses = {
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type StripeEventStatus =
  (typeof stripeEventStatuses)[keyof typeof stripeEventStatuses];

export type StripeEventRecord = {
  stripeEventId: string;
  type: string;
  status: StripeEventStatus;
  processedAt: Date | null;
  error: string | null;
  updatedAt: Date;
};

export type StripeEventStore = {
  findUnique(args: {
    where: { stripeEventId: string };
  }): Promise<StripeEventRecord | null>;
  create(args: {
    data: {
      stripeEventId: string;
      type: string;
      status: StripeEventStatus;
    };
  }): Promise<StripeEventRecord>;
  updateMany(args: {
    where: {
      stripeEventId: string;
      OR: Array<Record<string, unknown>>;
    };
    data: {
      type: string;
      status: StripeEventStatus;
      processedAt: Date | null;
      error: string | null;
    };
  }): Promise<{ count: number }>;
  update(args: {
    where: { stripeEventId: string };
    data: {
      status: StripeEventStatus;
      processedAt: Date | null;
      error: string | null;
    };
  }): Promise<StripeEventRecord>;
};

export type StripeEventClaim = "CLAIMED" | "DUPLICATE" | "IN_PROGRESS";

const STALE_PROCESSING_WINDOW_MS = 5 * 60 * 1000;

export async function claimStripeEvent(
  store: StripeEventStore,
  stripeEventId: string,
  type: string,
  now = new Date(),
): Promise<StripeEventClaim> {
  let existing = await store.findUnique({ where: { stripeEventId } });

  if (!existing) {
    try {
      await store.create({
        data: {
          stripeEventId,
          type,
          status: stripeEventStatuses.PROCESSING,
        },
      });
      return "CLAIMED";
    } catch (error) {
      existing = await store.findUnique({ where: { stripeEventId } });
      if (!existing) throw error;
    }
  }

  if (existing.status === stripeEventStatuses.COMPLETED) {
    return "DUPLICATE";
  }

  const staleProcessing =
    existing.status === stripeEventStatuses.PROCESSING &&
    now.getTime() - existing.updatedAt.getTime() >= STALE_PROCESSING_WINDOW_MS;
  const canReclaim = existing.status === stripeEventStatuses.FAILED || staleProcessing;

  if (canReclaim) {
    const reclaimed = await store.updateMany({
      where: {
        stripeEventId,
        OR: staleProcessing
          ? [
              {
                status: stripeEventStatuses.PROCESSING,
                updatedAt: { lt: new Date(now.getTime() - STALE_PROCESSING_WINDOW_MS) },
              },
            ]
          : [{ status: stripeEventStatuses.FAILED }],
      },
      data: {
        error: null,
        processedAt: null,
        status: stripeEventStatuses.PROCESSING,
        type,
      },
    });

    if (reclaimed.count === 1) return "CLAIMED";

    existing = await store.findUnique({ where: { stripeEventId } });
    if (existing?.status === stripeEventStatuses.COMPLETED) {
      return "DUPLICATE";
    }
  }

  return "IN_PROGRESS";
}

export async function completeStripeEvent(
  store: StripeEventStore,
  stripeEventId: string,
) {
  await store.update({
    where: { stripeEventId },
    data: {
      status: stripeEventStatuses.COMPLETED,
      processedAt: new Date(),
      error: null,
    },
  });
}

export async function failStripeEvent(
  store: StripeEventStore,
  stripeEventId: string,
  error: unknown,
) {
  const message =
    error instanceof Error
      ? error.message.slice(0, 500)
      : "Unknown webhook error";

  await store.update({
    where: { stripeEventId },
    data: {
      status: stripeEventStatuses.FAILED,
      processedAt: null,
      error: message,
    },
  });
}
