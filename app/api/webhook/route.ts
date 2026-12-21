import { db, check, stripe } from "../../../lib/server";
export async function POST(req: Request) {
  const client = db();
  if (!client || !process.env.STRIPE_WEBHOOK_SECRET)
    return new Response(null, { status: 503 });
  let event;
  try {
    event = stripe().webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature")!,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.expired"
  ) {
    const s = event.data.object;
    const paid = event.type === "checkout.session.completed";
    if (s.metadata?.order && (!paid || s.payment_status === "paid")) {
      const row = check(
        await client
          .from("orders")
          .select("total")
          .eq("id", s.metadata.order)
          .single(),
      );
      if (paid && (row.total !== s.amount_total || s.currency !== "cop"))
        return new Response(null, { status: 400 });
      check(
        await client.rpc("settle", {
          oid: s.metadata.order,
          paid,
          shipping: s.collected_information?.shipping_details ?? null,
        }),
      );
    }
  }
  return Response.json({ received: true });
}
