import assert from "node:assert/strict";
import test from "node:test";
import {
  claimStripeEvent,
  completeStripeEvent,
  failStripeEvent,
  stripeEventStatuses,
  type StripeEventRecord,
  type StripeEventStore,
} from "../lib/stripe-event";

function createMemoryStore(): StripeEventStore {
  const records = new Map<string, StripeEventRecord>();
  return {
    async findUnique({ where }) {
      return records.get(where.stripeEventId) ?? null;
    },
    async create({ data }) {
      if (records.has(data.stripeEventId)) {
        throw new Error("Duplicate key");
      }
      const record: StripeEventRecord = {
        stripeEventId: data.stripeEventId,
        type: data.type,
        status: data.status,
        processedAt: null,
        error: null,
        updatedAt: new Date(),
      };
      records.set(data.stripeEventId, record);
      return record;
    },
    async updateMany({ where, data }) {
      const existing = records.get(where.stripeEventId);
      if (!existing) return { count: 0 };
      const matches = where.OR.some((cond) => cond.status === existing.status);
      if (!matches) return { count: 0 };
      records.set(where.stripeEventId, { ...existing, ...data, updatedAt: new Date() });
      return { count: 1 };
    },
    async update({ where, data }) {
      const existing = records.get(where.stripeEventId)!;
      const updated = { ...existing, ...data, updatedAt: new Date() };
      records.set(where.stripeEventId, updated);
      return updated;
    },
  };
}

test("claims new event, treats completed replay as duplicate, and retries failed event", async () => {
  const store = createMemoryStore();
  assert.equal(await claimStripeEvent(store, "evt_1", "checkout.session.completed"), "CLAIMED");
  assert.equal(await claimStripeEvent(store, "evt_1", "checkout.session.completed"), "IN_PROGRESS");

  await failStripeEvent(store, "evt_1", new Error("Temporary error"));
  assert.equal(await claimStripeEvent(store, "evt_1", "checkout.session.completed"), "CLAIMED");

  await completeStripeEvent(store, "evt_1");
  assert.equal(await claimStripeEvent(store, "evt_1", "checkout.session.completed"), "DUPLICATE");
  assert.equal((await store.findUnique({ where: { stripeEventId: "evt_1" } }))?.status, stripeEventStatuses.COMPLETED);
});
