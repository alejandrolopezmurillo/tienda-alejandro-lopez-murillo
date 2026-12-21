"use client";
import { useState, useEffect, useRef } from "react";
import {
  Search,
  Heart,
  UserRound,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize,
  Minimize,
  X,
  Plus,
  Minus,
  Trash2,
  Rotate3D,
  Menu,
  Box,
  Check,
  ChevronRight,
} from "lucide-react";
import {
  money,
  type Product,
  type Order,
  type Customer,
  type Line,
} from "../lib/catalog";
import Support from "./support";
import Viewer from "./viewer";
import Admin, { Orders } from "./admin";

type Data = {
  products: Product[];
  user?: Customer;
  orders: Order[];
  customers: Customer[];
  demo: boolean;
};
const pad = (n: number) => String(n).padStart(2, "0");
export default function Home() {
  const [data, setData] = useState<Data>({
    products: [],
    orders: [],
    customers: [],
    demo: false,
  });
  const [cart, setCart] = useState<Line[]>([]),
    [fav, setFav] = useState<string[]>([]),
    [loaded, load] = useState(false);
  const [id, select] = useState("1"),
    [angle, rotate] = useState(0),
    [panel, show] = useState(""),
    [query, search] = useState(""),
    [size, choose] = useState(""),
    [wide, expand] = useState(false),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [buy, resume] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { user, orders, customers, demo } = data,
    products = data.products.filter((p) => p.active);
  const p = products.find((p) => p.id === id) || products[0],
    index = products.indexOf(p);
  function go(i: number) {
    if (!products.length) return;
    select(products[(i + products.length) % products.length].id);
    rotate(0);
    choose("");
  }
  function open(name: string) {
    say("");
    search("");
    show(name);
    if (!name) resume(false);
  }
  function heart(k: string) {
    setFav(fav.includes(k) ? fav.filter((x) => x !== k) : [...fav, k]);
  }
  async function api(action: string, body: object = {}) {
    wait(true);
    say("");
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const d = await res.json();
      if (d.error) {
        say(d.error);
        return;
      }
      setData(d);
      if (d.notice) say(d.notice);
      if (d.url) {
        location.assign(d.url);
        return;
      }
      if (action === "checkout") {
        setCart([]);
        open("Pedido confirmado");
      }
      if (action === "logout") open("");
      if (["demo", "login", "signup"].includes(action) && d.user)
        open(buy ? "Pago" : action === "demo" ? "Administración" : "Mi cuenta");
      return d as Data;
    } catch {
      say("No se pudo conectar con la tienda. Inténtalo de nuevo.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.bag || "[]"));
      setFav(JSON.parse(localStorage.favorites || "[]"));
    } catch {}
    load(true);
    const params = new URLSearchParams(location.search),
      oid = params.get("pedido");
    let cancel = false;
    async function init() {
      for (let i = 0; i < 6 && !cancel; i++) {
        const d = await api("state");
        if (!oid || cancel) break;
        if (d?.orders.some((o) => o.id === oid && o.status === "paid")) {
          setCart([]);
          open("Pedido confirmado");
          history.replaceState(null, "", "/");
          break;
        }
        open("Mi cuenta");
        say(
          "Pago pendiente de confirmación. Consulta tus pedidos en unos instantes.",
        );
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    init();
    if (params.has("cancelado")) {
      open("Bolsa");
      say("Pago cancelado. La reserva se libera al caducar la sesión de pago.");
      history.replaceState(null, "", "/");
    }
    return () => {
      cancel = true;
    };
  }, []);
  useEffect(() => {
    if (loaded) {
      localStorage.bag = JSON.stringify(cart);
      localStorage.favorites = JSON.stringify(fav);
    }
  }, [cart, fav, loaded]);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (panel) return;
      if (e.key === "Escape") expand(false);
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const count = cart.reduce((a, l) => a + l.qty, 0);
  const lines = cart.map((l) => ({
    ...l,
    p: products.find((x) => x.id === l.id),
  }));
  const total = lines.reduce((a, l) => a + l.qty * (l.p?.price || 0), 0);
  const used = (k: string) =>
    cart.filter((l) => l.id === k).reduce((a, l) => a + l.qty, 0);
  const valid = lines.every(
    (l) => l.p && l.p.sizes.includes(l.size) && l.p.stock >= used(l.id),
  );
  function change(i: number, n: number) {
    setCart(
      cart.map((l, j) => (j === i ? { ...l, qty: n } : l)).filter((l) => l.qty),
    );
  }
  function add() {
    const s = size || p.sizes[0],
      i = cart.findIndex((l) => l.id === p.id && l.size === s);
    if (i < 0) setCart([...cart, { id: p.id, size: s, qty: 1 }]);
    else change(i, cart[i].qty + 1);
    open("Bolsa");
  }
  const listing = products.filter(
    (x) =>
      (panel !== "Favoritos" || fav.includes(x.id)) &&
      (x.name + " " + x.description)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const nav = (
    <>
      <button
        className="active"
        onClick={() => {
          open("");
          go(0);
        }}
      >
        Galería 3D
      </button>
      <button onClick={() => open("Tienda")}>Tienda</button>
      <button onClick={() => open("Nosotros")}>Nosotros</button>
    </>
  );
  return (
    <main className={wide ? "wide" : ""}>
      <header>
        <button className="logo" onClick={() => go(0)}>
          <svg width="42" height="34" viewBox="0 0 48 36" fill="currentColor">
            <path d="M0 35 19 2h10l19 33H37L24 12 11 35zM16 35l8-14 8 14z" />
          </svg>
          <span>
            Alejandro <span>López Murillo</span>
          </span>
        </button>
        <nav>{nav}</nav>
        <div className="icons">
          <button aria-label="Buscar" onClick={() => open("Buscar")}>
            <Search />
          </button>
          <button aria-label="Mi cuenta" onClick={() => open("Mi cuenta")}>
            <UserRound />
          </button>
          <button aria-label="Favoritos" onClick={() => open("Favoritos")}>
            <Heart fill={fav.length ? "currentColor" : "none"} />
          </button>
          <button aria-label="Bolsa" onClick={() => open("Bolsa")}>
            <ShoppingBag />
            <b>{count}</b>
          </button>
          <button
            className="mobile"
            aria-label="Menú"
            onClick={() => open("Menú")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <section className="stage">
        {p ? (
          <>
            <div className="copy" key={p.id}>
              <div className="eyebrow">
                <i /> COLECCIÓN 01 <span /> FW 26
              </div>
              <h1>
                {p.name.split(" ").map((w, i) => (
                  <span key={i}>{w} </span>
                ))}
              </h1>
              <strong>{money(p.price)}</strong>
              <button className="primary" onClick={() => open("Producto")}>
                Ver producto <ArrowUpRight size={20} />
              </button>
            </div>
            <div className="model" key={"model" + p.id}>
              <div
                className="shadow-floor"
                style={{
                  transform:
                    "scaleX(" + (1 - 0.5 * Math.abs(Math.sin(angle))) + ")",
                }}
              />
              <Viewer
                src={p.image}
                angle={angle}
                rotate={rotate}
                open={() => open("Producto")}
              />
              {!wide && (
                <button
                  className="spot"
                  aria-label="Detalles"
                  onClick={() => open("Producto")}
                >
                  <Plus size={18} />
                </button>
              )}
            </div>
            <aside>
              {products.map((x, i) => (
                <button
                  key={x.id}
                  className={p === x ? "selected" : ""}
                  aria-label={x.name}
                  onClick={() => go(i)}
                >
                  <img src={x.image} alt="" />
                </button>
              ))}
            </aside>
            <footer>
              <div className="steps">
                <button aria-label="Anterior" onClick={() => go(index - 1)}>
                  <ArrowLeft />
                </button>
                <button aria-label="Siguiente" onClick={() => go(index + 1)}>
                  <ArrowRight />
                </button>
                <b>{pad(index + 1)}</b>
                <div>
                  <i
                    style={{
                      width: (100 * (index + 1)) / products.length + "%",
                    }}
                  />
                </div>
                {pad(products.length)}
              </div>
              <button
                className="hint"
                onClick={() => rotate(angle + Math.PI / 4)}
              >
                <Rotate3D size={23} />
                Arrastra para girar
              </button>
              <button
                className="full"
                aria-label={wide ? "Reducir" : "Ampliar"}
                onClick={() => expand(!wide)}
              >
                {wide ? <Minimize /> : <Maximize />}
              </button>
            </footer>
          </>
        ) : (
          <h2 className="m-auto">Colección en preparación</h2>
        )}
      </section>
      {!panel && msg && (
        <button className="notice fixed top-24 left-4" onClick={() => say("")}>
          {msg} ×
        </button>
      )}
      <dialog
        ref={dialog}
        className={panel === "Administración" ? "admin" : ""}
        aria-label={panel}
        onCancel={() => open("")}
        onClick={(e) => {
          if (e.clientX < e.currentTarget.getBoundingClientRect().left)
            open("");
        }}
      >
        <div className="heading">
          <h2>{panel === "Producto" ? p?.name : panel}</h2>
          <button aria-label="Cerrar" onClick={() => open("")}>
            <X />
          </button>
        </div>
        {msg && (
          <p role="alert" className="notice">
            {msg}
          </p>
        )}
        {panel === "Menú" && <div className="grid gap-6">{nav}</div>}
        {panel === "Nosotros" && (
          <>
            <h3>Alejandro López Murillo · FW 26</h3>
            <p>
              Diseñamos prendas técnicas para los cambios de tiempo entre la
              ciudad y la montaña. Nuestra primera colección combina capas
              ligeras, aislamiento y accesorios de uso diario.
            </p>
            <button className="primary" onClick={() => open("Tienda")}>
              Explorar tienda <ArrowRight />
            </button>
          </>
        )}
        {["Tienda", "Buscar", "Favoritos"].includes(panel) && (
          <>
            {panel !== "Favoritos" && (
              <input
                placeholder="Buscar productos"
                autoFocus={panel === "Buscar"}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            )}
            <div className="grid grid-cols-2 gap-4 my-5">
              {listing.map((x) => (
                <div className="relative" key={x.id}>
                  <button
                    className="text-left w-full"
                    onClick={() => {
                      go(products.indexOf(x));
                      open("Producto");
                    }}
                  >
                    <img className="tile" src={x.image} alt="" />
                    <b>{x.name}</b>
                    <br />
                    {money(x.price)}
                  </button>
                  <button
                    aria-label="Guardar"
                    className="absolute top-2 right-2"
                    onClick={() => heart(x.id)}
                  >
                    <Heart
                      size={18}
                      fill={fav.includes(x.id) ? "black" : "none"}
                    />
                  </button>
                </div>
              ))}
            </div>
            {!listing.length && (
              <p>
                {panel === "Favoritos"
                  ? "Guarda tus productos favoritos con el corazón."
                  : "Sin resultados."}
              </p>
            )}
          </>
        )}
        {panel === "Producto" && p && (
          <>
            <button
              className="relative w-full"
              onClick={() => {
                open("");
                expand(true);
              }}
            >
              <img src={p.image} className="tile h-[33vh]!" alt={p.name} />
              <span className="absolute bottom-6 right-4 flex gap-2">
                <Box size={18} /> Ver en 3D
              </span>
            </button>
            <div className="row">
              <h3>{money(p.price)}</h3>
              <button aria-label="Favorito" onClick={() => heart(p.id)}>
                <Heart fill={fav.includes(p.id) ? "black" : "none"} />
              </button>
            </div>
            <p>{p.description}</p>
            <b>Talla</b>
            <div className="flex flex-wrap gap-2 my-3">
              {p.sizes.map((s) => (
                <button
                  key={s}
                  className={"chip " + ((size || p.sizes[0]) === s ? "on" : "")}
                  onClick={() => choose(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              className="primary"
              disabled={used(p.id) >= p.stock}
              onClick={add}
            >
              {!p.stock
                ? "Agotado"
                : used(p.id) >= p.stock
                  ? "Sin más existencias"
                  : "Añadir a la bolsa"}
              <ShoppingBag />
            </button>
            <button className="link" onClick={() => open("Tienda")}>
              Ver toda la tienda
            </button>
          </>
        )}
        {["Bolsa", "Pago"].includes(panel) &&
          (cart.length ? (
            <>
              {lines.map((l, i) => (
                <div key={i} className="row line">
                  {l.p && <img src={l.p.image} alt="" />}
                  <div className="grow">
                    <b>{l.p?.name || "No disponible"}</b>
                    <div>Talla {l.size}</div>
                    {panel === "Bolsa" ? (
                      <div className="flex items-center gap-3 mt-3">
                        <button
                          aria-label="Restar"
                          onClick={() => change(i, l.qty - 1)}
                        >
                          <Minus size={16} />
                        </button>
                        {l.qty}
                        <button
                          aria-label="Sumar"
                          disabled={
                            !l.p || used(l.id) >= l.p.stock || l.qty >= 99
                          }
                          onClick={() => change(i, l.qty + 1)}
                        >
                          <Plus size={16} />
                        </button>
                        <button
                          aria-label="Quitar"
                          onClick={() => change(i, 0)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ) : (
                      l.qty + " uds."
                    )}
                  </div>
                  {money((l.p?.price || 0) * l.qty)}
                </div>
              ))}
              <h3 className="row my-6">
                Total <span>{money(total)}</span>
              </h3>
              {!valid && (
                <p>Hay artículos sin disponibilidad. Ajusta la bolsa.</p>
              )}
              {panel === "Bolsa" ? (
                <button
                  className="primary"
                  disabled={!valid || busy}
                  onClick={() => {
                    resume(true);
                    open(user ? "Pago" : "Mi cuenta");
                  }}
                >
                  Continuar al pago <ArrowRight />
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    api("checkout", {
                      lines: cart,
                      address: Object.fromEntries(
                        new FormData(e.currentTarget),
                      ),
                    });
                  }}
                >
                  {demo ? (
                    <>
                      <p>
                        Pedido de prueba sin cobro. Utiliza datos ficticios.
                      </p>
                      <input required name="nombre" placeholder="Nombre" />
                      <input
                        required
                        name="direccion"
                        placeholder="Dirección de envío"
                      />
                      <input required name="ciudad" placeholder="Ciudad" />
                      <input
                        required
                        name="cp"
                        placeholder="Código postal"
                        pattern="[0-9]{5,6}"
                      />
                    </>
                  ) : (
                    <p>
                      Indica tu dirección de envío en Colombia o España y paga
                      con tarjeta en Stripe.
                    </p>
                  )}
                  <button className="primary" disabled={busy || !valid}>
                    {demo ? "Confirmar pedido de prueba" : "Pagar con Stripe"}
                    <ArrowRight />
                  </button>
                </form>
              )}
              <button
                className="link"
                onClick={() => open(panel === "Pago" ? "Bolsa" : "Tienda")}
              >
                {panel === "Pago" ? "Editar bolsa" : "Seguir comprando"}
              </button>
            </>
          ) : (
            <>
              <p>Tu bolsa está vacía.</p>
              <button className="primary" onClick={() => open("Tienda")}>
                Explorar tienda <ArrowRight />
              </button>
            </>
          ))}
        {panel === "Pedido confirmado" && (
          <>
            <Check size={48} />
            <p>
              {demo
                ? "Pedido de prueba guardado. No se ha realizado ningún cobro."
                : "Gracias por tu compra. Pago confirmado."}
            </p>
            <button className="primary" onClick={() => open("Mi cuenta")}>
              Mis pedidos <ArrowRight />
            </button>
          </>
        )}
        {panel === "Asistente de pedidos" && user && (
          <Support
            list={orders.filter((o) => o.owner === user.id)}
            refresh={async () => {
              const d = await api("state");
              return d?.orders.filter((o) => o.owner === d.user?.id) ?? [];
            }}
          />
        )}
        {["Mi cuenta", "Crear cuenta"].includes(panel) &&
          (user ? (
            <>
              <p>{user.email}</p>
              {user.admin && (
                <button
                  className="primary"
                  onClick={() => open("Administración")}
                >
                  Administración <ChevronRight />
                </button>
              )}
              <button
                className="primary"
                onClick={() => open("Asistente de pedidos")}
              >
                Consultar mi pedido <ChevronRight />
              </button>
              <h3 className="mt-8">Mis pedidos</h3>
              <Orders list={orders.filter((o) => o.owner === user.id)} />
              <button className="link" onClick={() => api("logout")}>
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              {buy && (
                <p>
                  Inicia sesión o crea una cuenta para continuar con tu pedido.
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  api(
                    panel === "Mi cuenta" ? "login" : "signup",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <input
                  name="email"
                  type="email"
                  placeholder="Correo electrónico"
                  required
                />
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  required
                  placeholder="Contraseña (mínimo 8 caracteres)"
                />
                <button disabled={busy} className="primary">
                  {panel === "Mi cuenta" ? "Iniciar sesión" : "Registrarme"}
                  <ArrowRight />
                </button>
              </form>
              <button
                className="link"
                onClick={() =>
                  open(panel === "Mi cuenta" ? "Crear cuenta" : "Mi cuenta")
                }
              >
                {panel === "Mi cuenta" ? "Crear cuenta" : "Ya tengo cuenta"}
              </button>
              {demo && (
                <button
                  className="chip w-full mt-10"
                  disabled={busy}
                  onClick={() => api("demo")}
                >
                  Entrar como administrador · Demo local
                </button>
              )}
            </>
          ))}
        {panel === "Administración" && user?.admin && (
          <Admin
            {...{ products: data.products, customers, orders, api, busy, user }}
          />
        )}
      </dialog>
    </main>
  );
}
