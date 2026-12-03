import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";

async function handler() {
  const completed = new Set<string>();
  const profiles: unknown[] = [];
  const audits: Array<{ outcome: string; metadata: { svixId?: string } }> = [];
  let event = { type: "user.updated", data: {
    id: "learner", user_id: "learner", primary_email_address_id: null,
    email_addresses: [], first_name: "Learner", last_name: null, image_url: null,
  } };
  let invalidSignature = false, deleted = false, failSync = false, fetched = 0;
  const root = process.cwd();
  const route = await esmock.strict(path.join(root, "app/api/webhooks/clerk/route.ts"), {
    "@clerk/nextjs/webhooks": { verifyWebhook: async () => {
      if (invalidSignature) throw new Error("invalid");
      return event;
    } },
    "@clerk/nextjs/server": { clerkClient: async () => ({ users: { getUser: async () => {
      fetched++; return { id: "learner", emailAddresses: [] };
    } } }) },
    [path.join(root, "lib/prismadb.ts")]: { prismadb: {
      auditLog: { findFirst: async ({ where }: { where: { metadata: { equals: string } } }) =>
        completed.has(where.metadata.equals) ? { id: "audit" } : null },
      user: {
        findUnique: async () => ({ deletedAt: deleted ? new Date() : null }),
        upsert: async () => { deleted = true; },
      },
    } },
    [path.join(root, "lib/user-sync.ts")]: { upsertClerkUserProfile: async (profile: unknown) => {
      if (failSync) throw new Error("database unavailable");
      profiles.push(profile);
    } },
    [path.join(root, "lib/audit-log.ts")]: {
      AuditOutcome: { SUCCESS: "SUCCESS", FAILURE: "FAILURE" }, AuditSource: { CLERK: "CLERK" },
      getAuditRequestContext: () => ({}),
      writeAuditLog: async (audit: typeof audits[number]) => {
        audits.push(audit);
        if (audit.outcome === "SUCCESS" && audit.metadata.svixId) completed.add(audit.metadata.svixId);
      },
    },
  });
  return {
    post: (svixId = "evt_1") => route.POST(new Request("http://localhost/api/webhooks/clerk", { method: "POST", headers: { "svix-id": svixId } })),
    setType: (type: string) => { event = { ...event, type }; },
    setInvalid: () => { invalidSignature = true; },
    setFail: (value: boolean) => { failSync = value; },
    profiles, audits, fetched: () => fetched,
  };
}
test("Clerk rejects invalid signatures without syncing or recording success", async () => {
  const h = await handler(); h.setInvalid();
  assert.equal((await h.post()).status, 400);
  assert.equal(h.profiles.length, 0); assert.equal(h.audits.length, 0);
});
test("Clerk deduplicates successful svix-id deliveries and accepts distinct events", async () => {
  const h = await handler();
  assert.equal((await h.post()).status, 200);
  assert.equal((await h.post()).status, 200);
  assert.equal(h.profiles.length, 1); assert.equal(h.audits.length, 1);
  assert.equal((await h.post("evt_2")).status, 200);
  assert.equal(h.profiles.length, 2);
});
test("Clerk session retry does not refetch the remote profile", async () => {
  const h = await handler(); h.setType("session.created");
  await h.post(); await h.post();
  assert.equal(h.fetched(), 1); assert.equal(h.profiles.length, 1);
});
test("Clerk retries failed events instead of deduplicating them", async () => {
  const h = await handler(); h.setFail(true);
  assert.equal((await h.post()).status, 500);
  h.setFail(false);
  assert.equal((await h.post()).status, 200);
  assert.deepEqual(h.audits.map(a => a.outcome), ["FAILURE", "SUCCESS"]);
  assert.equal(h.profiles.length, 1);
});
test("Clerk out-of-order updates and sessions preserve soft deletion", async () => {
  const h = await handler(); h.setType("user.deleted"); await h.post("delete");
  h.setType("user.updated"); await h.post("update");
  h.setType("session.created"); await h.post("session");
  assert.equal(h.profiles.length, 0); assert.equal(h.fetched(), 0);
});
