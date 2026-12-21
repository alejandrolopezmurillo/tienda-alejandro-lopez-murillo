import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { seed, type Customer, type Order, type Product } from "./catalog";
const env = process.env;
export const storefront = (token?: string) =>
  env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: token
          ? { headers: { Authorization: "Bearer " + token } }
          : undefined,
      })
    : db();
export const db = () =>
  env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
export const stripe = () => new Stripe(env.STRIPE_SECRET_KEY!);
export function check<T>({ data, error }: { data: T; error: unknown }) {
  if (error)
    throw Error(
      "No se pudo completar la operación. Comprueba los datos y el inventario.",
    );
  return data!;
}
export type Local = {
  products: Product[];
  customers: Customer[];
  orders: Order[];
  passwords: Record<string, string>;
  sessions: Record<string, string>;
};
export function read(): Local {
  if (
    env.NODE_ENV === "production" ||
    env.SUPABASE_URL ||
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.STRIPE_SECRET_KEY
  )
    throw Error("Configura Supabase para activar la tienda.");
  return existsSync(".local-store")
    ? JSON.parse(readFileSync(".local-store", "utf8"))
    : {
        products: seed.map((p) => ({ ...p })),
        customers: [],
        orders: [],
        passwords: {},
        sessions: {},
      };
}
export function save(s: Local) {
  writeFileSync(".local-store.tmp", JSON.stringify(s), { mode: 0o600 });
  renameSync(".local-store.tmp", ".local-store");
}
