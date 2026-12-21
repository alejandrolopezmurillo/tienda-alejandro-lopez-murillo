import { Resend } from "resend";
import { db, check } from "./server";
import { receipt } from "./receipt";
import type { Order } from "./catalog";
type Job = {
  id: string;
  kind: "receipt" | "shipped" | "delivered" | "reminder";
  order_id: string;
};
export async function deliver() {
  const client = db(),
    { RESEND_API_KEY, MAIL_FROM, STORE_EMAIL } = process.env;
  if (!client || !RESEND_API_KEY || !MAIL_FROM || !STORE_EMAIL)
    throw Error("Configura el correo");
  const mail = new Resend(RESEND_API_KEY);
  const jobs = check(
    await client.rpc("claim_mail", { batch_size: 8 }),
  ) as Job[];
  let sent = 0;
  for (const j of jobs) {
    try {
      const o = check(
        await client
          .from("orders")
          .select("*")
          .eq("id", j.order_id)
          .eq("status", "paid")
          .single(),
      ) as Order;
      const customer = check(
        await client
          .from("customers")
          .select("email")
          .eq("id", o.owner)
          .single(),
      );
      const title = {
        receipt: "Pago confirmado",
        shipped: "Pedido enviado",
        delivered: "Pedido entregado",
        reminder: "Pedido pendiente de envío",
      }[j.kind];
      const body = {
        receipt: "Gracias por tu compra. Te adjuntamos el comprobante en PDF.",
        shipped: "Tu pedido está en camino. Guía: " + o.tracking,
        delivered: "Tu pedido figura como entregado.",
        reminder:
          "Este pedido lleva 24 horas en preparación. Revisa el despacho en Administración.",
      }[j.kind];
      const result = await mail.emails.send(
        {
          from: MAIL_FROM,
          to: j.kind === "reminder" ? STORE_EMAIL : customer.email,
          subject: title + " · " + o.id.slice(0, 8),
          text: body + "\n\nPedido " + o.id + "\nAlejandro López Murillo",
          attachments:
            j.kind === "receipt"
              ? [
                  {
                    filename: "pedido-" + o.id + ".pdf",
                    content: await receipt(o),
                  },
                ]
              : undefined,
        },
        { idempotencyKey: j.id },
      );
      if (result.error) continue;
      check(
        await client
          .from("order_mail")
          .update({ sent_at: new Date().toISOString() })
          .eq("id", j.id),
      );
      sent++;
    } catch {
      console.error("Error al procesar correo de pedido", j.id);
    }
  }
  return { sent, failed: jobs.length - sent };
}
