import { useState } from "react";
import { money, type Order } from "../lib/catalog";

export function Download({ order }: { order: Order }) {
  const [error, set] = useState(false);
  if (!["paid", "demo"].includes(order.status)) return null;
  return (
    <button
      className="link"
      onClick={async () => {
        try {
          const r = await fetch("/api/shop", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "receipt", id: order.id }),
          });
          if (!r.ok || r.headers.get("content-type") !== "application/pdf")
            throw Error();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(await r.blob());
          a.download = "pedido-" + order.id + ".pdf";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
          set(false);
        } catch {
          set(true);
        }
      }}
    >
      {error ? "No se pudo descargar. Reintentar" : "Descargar comprobante PDF"}
    </button>
  );
}
export default function Support({
  list,
  refresh,
}: {
  list: Order[];
  refresh: () => Promise<Order[]>;
}) {
  const [selected, select] = useState(""),
    [question, type] = useState(""),
    [busy, wait] = useState(false);
  const [history, add] = useState<{ q: string; a: string; order?: Order }[]>(
    [],
  );
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    wait(true);
    type("");
    const orders = await refresh();
    const query = q
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const ref = query.match(/\b[a-f0-9]{8}(?:-[a-f0-9-]{27})?\b/)?.[0];
    const o = ref
      ? orders.find((x) => x.id.startsWith(ref))
      : selected
        ? orders.find((x) => x.id === selected)
        : orders[0];
    let a =
      "No encuentro ese pedido en tu cuenta. Selecciona uno de la lista o vuelve a iniciar sesión.";
    if (o) {
      const state =
        o.status === "demo"
          ? "Compra de prueba sin cobro"
          : o.status === "pending"
            ? "Pago pendiente de confirmación"
            : o.status === "expired"
              ? "La sesión de pago caducó"
              : o.fulfillment === "delivered"
                ? "Entregado"
                : o.fulfillment === "shipped"
                  ? "Enviado"
                  : "Pago confirmado. En preparación";
      const status = state + (o.tracking ? " · Guía " + o.tracking : "");
      const detail = /cuanto|precio|total|valor|cost/.test(query)
        ? "Total " + money(o.total)
        : /articulo|producto|compre|contiene|talla/.test(query)
          ? o.items
              .map((i) => i.qty + " × " + i.name + " (" + i.size + ")")
              .join(", ")
          : /pdf|recibo|comprobante|factura/.test(query)
            ? ["paid", "demo"].includes(o.status)
              ? "Puedes descargar el comprobante aquí."
              : "Se genera al confirmar el pago."
            : /llega|cuando|fecha de entrega/.test(query)
              ? status + ". No tengo una fecha estimada de entrega."
              : /pedido|estado|envio|pago|guia|rastre|donde|seguimiento|despach|entrega/.test(
                    query,
                  ) || ref
                ? status
                : "Puedo consultar el estado, la guía, el total, los productos o el comprobante.";
      a = "Pedido " + o.id.slice(0, 8) + " · " + detail;
      if (ref) select(o.id);
    }
    add((h) => [...h, { q, a, order: o }]);
    wait(false);
  }
  return (
    <>
      <p>
        Consulta tus compras. Selecciona un pedido o pregunta por el más
        reciente.
      </p>
      <select
        className="w-full border rounded-lg p-3"
        value={selected}
        onChange={(e) => select(e.target.value)}
        aria-label="Pedido"
      >
        <option value="">Más reciente</option>
        {list.map((o) => (
          <option key={o.id} value={o.id}>
            {o.id.slice(0, 8)} · {o.items[0]?.name}
          </option>
        ))}
      </select>
      <div className="my-4 flex flex-wrap gap-2">
        {[
          "¿Dónde está mi pedido?",
          "¿Cuánto pagué?",
          "¿Qué compré?",
          "Comprobante PDF",
        ].map((q) => (
          <button
            key={q}
            disabled={busy}
            className="chip"
            onClick={() => ask(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <div
        aria-live="polite"
        className="flex flex-col-reverse max-h-[38vh] overflow-auto"
      >
        {history
          .slice()
          .reverse()
          .map((m, i) => (
            <div key={history.length - i}>
              <div className="bg-black text-white rounded-xl p-3 ml-10">
                {m.q}
              </div>
              <div className="rounded-xl bg-stone-100 p-3 mr-6 my-3">
                {m.a}
                {m.order && (
                  <div>
                    <Download order={m.order} />
                  </div>
                )}
              </div>
            </div>
          ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <input
          placeholder="Escribe tu consulta"
          value={question}
          maxLength={400}
          onChange={(e) => type(e.target.value)}
        />
        <button className="primary" disabled={busy || !question.trim()}>
          Consultar
        </button>
      </form>
    </>
  );
}
