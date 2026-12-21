import { receipt } from "../../../lib/receipt";

import { randomUUID, scryptSync } from "node:crypto";
import { storefront, db, check, read, save, stripe } from "../../../lib/server";
import type { Customer, Order, Product, Line } from "../../../lib/catalog";
function fail(message: string): never {
  throw new Error(message);
}
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("content-type") !== "application/json" ||
      (req.headers.get("origin") &&
        new URL(req.headers.get("origin")!).host !== req.headers.get("host"))
    )
      fail("Origen no válido");
    const b = await req.json(),
      action = b.action;
    let client = storefront(),
      local = client ? null : read();
    const session =
      req.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)session=([A-Za-z0-9._-]+)/)?.[1] || "";
    let token = session,
      user: Customer | undefined;
    let notice = "",
      url = "";
    if (action === "logout") {
      if (local) delete local.sessions[token];
      token = "";
    }
    if (["login", "signup", "demo"].includes(action)) {
      const demo = action === "demo" && local;
      const email = demo
        ? "admin@demo.local"
        : String(b.email).trim().toLowerCase();
      if (
        !demo &&
        (!/^\S+@\S+\.\S+$/.test(email) ||
          typeof b.password !== "string" ||
          b.password.length < 8)
      )
        fail("Comprueba el correo y usa al menos 8 caracteres.");
      if (client) {
        const auth = { email, password: b.password };
        const result =
          action === "signup"
            ? await storefront()!.auth.signUp(auth)
            : await storefront()!.auth.signInWithPassword(auth);
        if (result.error)
          fail("No se pudo acceder. Comprueba tus datos y confirma tu correo.");
        token = result.data.session?.access_token || "";
        if (!token) notice = "Revisa tu correo para confirmar la cuenta.";
      } else if (local) {
        let u = local.customers.find((x) => x.email === email);
        if (action === "signup" || (demo && !u)) {
          if (u || (!demo && email === "admin@demo.local"))
            fail("Correo no disponible");
          u = { email, id: randomUUID(), admin: !!demo, blocked: false };
          local.customers.push(u);
          if (!demo)
            local.passwords[u.id] = scryptSync(b.password, u.id, 64).toString(
              "hex",
            );
        } else if (
          !u ||
          (!demo &&
            local.passwords[u.id] !==
              scryptSync(b.password, u.id, 64).toString("hex"))
        )
          fail("Correo o contraseña incorrectos");
        token = randomUUID();
        local.sessions[token] = u.id;
      }
    }
    if (client && token) {
      const { data } = await client.auth.getUser(token);
      if (data.user) {
        const { id } = data.user;
        client = storefront(token)!;
        user = check(
          await client.from("customers").select("*").eq("id", id).single(),
        );
      } else token = "";
    } else if (local)
      user = local.customers.find((u) => u.id === local.sessions[token]);
    if (user?.blocked) {
      user = undefined;
      token = "";
      client = storefront();
      notice = "Cuenta suspendida";
    }
    if (action === "receipt") {
      if (!user) fail("Inicia sesión");
      const order: Order | undefined = client
        ? check(
            await client
              .from("orders")
              .select("*")
              .eq("owner", user.id)
              .eq("id", b.id)
              .single(),
          )
        : local!.orders.find((o) => o.owner === user!.id && o.id === b.id);
      if (!order) fail("Pedido no disponible");
      return new Response(new Uint8Array(await receipt(order)), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
          "Content-Disposition": 'attachment; filename="pedido.pdf"',
        },
      });
    }
    if (action === "dispatch") {
      client = db();
      if (!client || !user?.admin) fail("Acceso restringido");
      const shipped = b.stage === "shipped";
      if (
        shipped
          ? !/^[a-zA-Z0-9 ._-]{3,90}$/.test(String(b.tracking || "").trim())
          : b.stage !== "delivered"
      )
        fail("Revisa la guía");
      check(
        await client
          .from("orders")
          .update(
            shipped
              ? { fulfillment: "shipped", tracking: b.tracking.trim() }
              : { fulfillment: "delivered" },
          )
          .eq("id", b.id)
          .eq("status", "paid")
          .eq("fulfillment", shipped ? "preparing" : "shipped")
          .select("id")
          .single(),
      );
    }
    if (action === "product" || action === "block") {
      if (!user?.admin) fail("Acceso restringido");
      if (action === "block") {
        if (user.id === b.id) fail("No puedes suspender tu cuenta");
        if (client)
          check(
            await client
              .from("customers")
              .update({ blocked: !!b.blocked })
              .eq("id", b.id),
          );
        else local!.customers.find((x) => x.id === b.id)!.blocked = !!b.blocked;
      } else {
        const p: Product = b.product;
        if (
          !p.name.trim() ||
          !Number.isSafeInteger(p.price) ||
          p.price < 1 ||
          p.price > 99999999 ||
          !Number.isSafeInteger(p.stock) ||
          p.stock < 0 ||
          !p.sizes.length ||
          (!/^\/p[0-4]\.webp$/.test(p.image) &&
            !/^data:image\/(png|webp);base64,[a-zA-Z0-9+/=]{1,1500000}$/.test(
              p.image,
            ))
        )
          fail("Revisa los campos y la imagen (PNG o WebP de hasta 1 MB).");
        if (client) check(await client.from("products").upsert(p));
        else
          local!.products = [
            ...local!.products.filter((x) => x.id !== p.id),
            p,
          ];
      }
    }
    if (action === "checkout") {
      if (!user) fail("Inicia sesión para continuar");
      const lines: Line[] = b.lines,
        oid = randomUUID();
      if (
        !Array.isArray(lines) ||
        !lines.length ||
        lines.length > 50 ||
        lines.some(
          (l) =>
            !Number.isInteger(l.qty) ||
            l.qty < 1 ||
            l.qty > 99 ||
            typeof l.size !== "string",
        )
      )
        fail("Cantidad no válida");
      if (client) {
        client = db();
        if (!client) fail("Los pagos aún no están habilitados.");
        const site = process.env.SITE_URL;
        if (
          !site ||
          !process.env.STRIPE_SECRET_KEY ||
          !process.env.STRIPE_WEBHOOK_SECRET ||
          !process.env.RESEND_API_KEY ||
          !process.env.MAIL_FROM ||
          !process.env.STORE_EMAIL ||
          !process.env.CRON_SECRET
        )
          fail("Falta configurar los pagos o las notificaciones.");
        const order = check(
          await client.rpc("reserve", { oid, uid: user.id, lines }).single(),
        ) as Order;
        try {
          const session = await stripe().checkout.sessions.create(
            {
              mode: "payment",
              allowed_payment_method_types: ["card"],
              customer_email: user.email,
              metadata: { order: oid },
              expires_at: Math.floor(Date.now() / 1000) + 1900,
              shipping_address_collection: { allowed_countries: ["CO", "ES"] },
              success_url: site + "/?pedido=" + oid,
              cancel_url: site + "/?cancelado=1",
              line_items: order.items.map((i) => ({
                quantity: i.qty,
                price_data: {
                  currency: "cop",
                  unit_amount: i.price,
                  product_data: { name: i.name + " · " + i.size },
                },
              })),
            },
            { idempotencyKey: oid },
          );
          url = session.url!;
        } catch {
          check(
            await client.rpc("settle", { oid, paid: false, shipping: null }),
          );
          fail("Stripe no pudo iniciar el pago.");
        }
      } else {
        const items = lines.map((l) => {
          const p = local!.products.find((p) => p.active && p.id === l.id);
          if (!p || p.stock < l.qty || !p.sizes.includes(l.size))
            fail("Stock o talla no disponible");
          p.stock -= l.qty;
          return { ...l, price: p.price, name: p.name };
        });
        local!.orders.unshift({
          id: oid,
          owner: user.id,
          total: items.reduce((a, i) => a + i.qty * i.price, 0),
          items,
          status: "demo",
          address: b.address,
          created_at: new Date().toISOString(),
        });
      }
    }
    if (client) client = storefront(token || undefined);
    if (local && action !== "state") save(local);
    const products: Product[] = client
      ? check(await client.from("products").select("*").order("id"))
      : local!.products.sort((a, b) => a.id.localeCompare(b.id));
    const customers = user?.admin
      ? client
        ? check(await client.from("customers").select("*"))
        : local!.customers
      : [];
    let orders: Order[] = [];
    if (user) {
      if (client) {
        let q = client
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false });
        orders = check(await (user.admin ? q : q.eq("owner", user.id)));
      } else
        orders = local!.orders.filter(
          (o) => user!.admin || o.owner === user!.id,
        );
    }
    const res = Response.json({
      products: products.filter((p) => user?.admin || p.active),
      user,
      customers,
      orders,
      notice,
      url,
      demo: !!local,
    });
    res.headers.set("Cache-Control", "private, no-store");
    if (token !== session)
      res.headers.append(
        "Set-Cookie",
        "session=" +
          token +
          "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
          (token ? 3600 : 0) +
          (process.env.NODE_ENV === "production" ? "; Secure" : ""),
      );
    return res;
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Error && e.constructor === Error
            ? e.message
            : "No se pudo procesar la solicitud",
      },
      { status: 400 },
    );
  }
}
