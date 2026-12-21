import { Download } from "./support";
import { useState } from "react";

import { type Customer, type Product, type Order, money } from "../lib/catalog";
export default function Admin({
  products,
  customers,
  orders,
  user,
  busy,
  api,
}: {
  products: Product[];
  customers: Customer[];
  orders: Order[];
  user: Customer;
  busy: boolean;
  api: (action: string, body: object) => Promise<unknown>;
}) {
  const [tab, set] = useState("Productos"),
    [edit, form] = useState<Product>();
  const sales = orders.filter((o) => ["paid", "demo"].includes(o.status));
  return (
    <>
      <div className="row my-5">
        <b>{money(sales.reduce((a, o) => a + o.total, 0))} en ventas</b>
        <span>{sales.length} pedidos confirmados</span>
      </div>
      <div className="flex gap-2 flex-wrap mb-5">
        {["Productos", "Usuarios", "Pedidos"].map((t) => (
          <button
            key={t}
            className={"chip " + (tab === t ? "on" : "")}
            onClick={() => {
              set(t);
              form(undefined);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Productos" &&
        (edit ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const product = {
                ...edit,
                name: String(d.get("name")),
                description: String(d.get("description")),
                sizes: Array.from(
                  new Set(
                    String(d.get("sizes"))
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  ),
                ),
                price: Math.round(Number(d.get("price")) * 100),
                stock: Number(d.get("stock")),
                active: d.has("active"),
              };
              if (await api("product", { product })) form(undefined);
            }}
          >
            <label>
              Nombre
              <input name="name" required defaultValue={edit.name} />
            </label>
            <label>
              Descripción
              <textarea
                name="description"
                required
                defaultValue={edit.description}
              />
            </label>
            <div className="row">
              <label>
                Precio (COP)
                <input
                  name="price"
                  type="number"
                  min="1"
                  step="1"
                  required
                  defaultValue={edit.price / 100}
                />
              </label>
              <label>
                Existencias
                <input
                  name="stock"
                  type="number"
                  min="0"
                  required
                  defaultValue={edit.stock}
                />
              </label>
            </div>
            <label>
              Tallas separadas por comas
              <input
                name="sizes"
                required
                defaultValue={edit.sizes.join(", ")}
              />
            </label>
            <label>
              Imagen transparente PNG o WebP (1 MB máx.)
              <input
                type="file"
                accept="image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => form({ ...edit, image: String(r.result) });
                  r.readAsDataURL(f);
                }}
              />
            </label>
            <div className="row">
              <img src={edit.image} className="h-20" alt="" />
              <label>
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={edit.active}
                />{" "}
                Publicado
              </label>
            </div>
            <button className="primary" disabled={busy}>
              Guardar producto
            </button>
            <button
              type="button"
              className="link"
              onClick={() => form(undefined)}
            >
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <button
              className="link"
              onClick={() =>
                form({
                  id: crypto.randomUUID(),
                  name: "",
                  description: "",
                  sizes: ["S", "M", "L"],
                  stock: 1,
                  price: 0,
                  active: true,
                  image: "/p0.webp",
                })
              }
            >
              + Nuevo producto
            </button>
            {products.map((p) => (
              <div className="row line" key={p.id}>
                <img src={p.image} alt="" />
                <div className="grow">
                  {p.name} {!p.active && "(Oculto)"}
                  <br />
                  {money(p.price)} · {p.stock} uds.
                </div>
                <button className="chip" onClick={() => form(p)}>
                  Editar
                </button>
              </div>
            ))}
          </>
        ))}
      {tab === "Usuarios" &&
        customers.map((c) => (
          <div className="row line" key={c.id}>
            {c.email}
            {c.id === user.id ? (
              "Tú"
            ) : (
              <button
                disabled={busy}
                className="chip"
                onClick={() => api("block", { id: c.id, blocked: !c.blocked })}
              >
                {c.blocked ? "Reactivar" : "Suspender"}
              </button>
            )}
          </div>
        ))}
      {tab === "Pedidos" && (
        <Orders
          list={orders}
          dispatch={(body) => api("dispatch", body)}
          busy={busy}
        />
      )}
    </>
  );
}

function shipping(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const fields = value as Record<string, unknown>;
  return [
    "name",
    "nombre",
    "direccion",
    "ciudad",
    "cp",
    "address",
    "line1",
    "line2",
    "postal_code",
    "city",
    "state",
    "country",
  ]
    .map((key) => {
      const part = fields[key];
      return typeof part === "string" ? part : shipping(part);
    })
    .filter(Boolean)
    .join(", ");
}
export function Orders({
  list,
  dispatch,
  busy,
}: {
  list: Order[];
  dispatch?: (body: object) => Promise<unknown>;
  busy?: boolean;
}) {
  return (
    <>
      {!list.length && <p>Aún no hay pedidos.</p>}
      {list.map((o) => (
        <details key={o.id} className="py-4 border-b border-neutral-200">
          <summary>
            {new Date(o.created_at).toLocaleDateString("es-CO")} ·{" "}
            {money(o.total)} ·{" "}
            {
              (
                {
                  paid: "Pagado",
                  expired: "Caducado",
                  pending: "Pendiente",
                  demo: "Prueba",
                } as Record<string, string>
              )[o.status]
            }
          </summary>
          <small>#{o.id}</small>
          {o.status === "paid" && (
            <p>
              {o.fulfillment === "delivered"
                ? "Entregado"
                : o.fulfillment === "shipped"
                  ? "Enviado"
                  : "En preparación"}{" "}
              {o.tracking && " · Guía " + o.tracking}
            </p>
          )}
          {!dispatch && <Download order={o} />}
          {dispatch && o.status === "paid" && o.fulfillment !== "delivered" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                dispatch({
                  id: o.id,
                  stage: o.fulfillment === "shipped" ? "delivered" : "shipped",
                  tracking: new FormData(e.currentTarget).get("tracking"),
                });
              }}
            >
              {o.fulfillment !== "shipped" && (
                <input
                  name="tracking"
                  placeholder="Transportadora y número de guía"
                  required
                />
              )}
              <button disabled={busy} className="chip">
                {o.fulfillment === "shipped"
                  ? "Marcar entregado"
                  : "Confirmar envío"}
              </button>
            </form>
          )}
          {o.items.map((i, k) => (
            <div key={k}>
              {i.qty} × {i.name} ({i.size})
            </div>
          ))}
          {o.address != null && (
            <p>
              <b>Envío</b> · {shipping(o.address)}
            </p>
          )}
        </details>
      ))}
    </>
  );
}
