export async function POST() {
  return Response.json({ error: "Subscription resumption is unavailable." }, { status: 403 });
}
