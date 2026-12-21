import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  "create role anon;create role authenticated; create role service_role; create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql as 'select null::uuid';",
);
await db.exec(readFileSync("schema.sql", "utf8"));
await db.exec(readFileSync("notifications.sql", "utf8"));
await db.exec(readFileSync("access.sql", "utf8"));
await db.exec(readFileSync("demo.sql", "utf8"));
const uid = crypto.randomUUID(),
  oid = crypto.randomUUID();
await db.exec(
  "insert into auth.users values('" +
    uid +
    "'); insert into customers(id,email) values('" +
    uid +
    "','demo@example.org')",
);
const reserve = (id, qty) =>
  db.query("select * from reserve($1,$2,$3)", [
    id,
    uid,
    JSON.stringify([{ id: "1", size: "M", qty, price: 1 }]),
  ]);
const stock = async () =>
  (await db.query("select stock from products where id='1'")).rows[0].stock;
assert.equal((await reserve(oid, 2)).rows[0].total, 49800000);
assert.equal(await stock(), 18);
await assert.rejects(reserve(crypto.randomUUID(), 19));
for (let i = 0; i < 2; i++)
  await db.query("select settle($1,false,null)", [oid]);
assert.equal(await stock(), 20);
const paid = crypto.randomUUID();
await reserve(paid, 1);
for (const v of [true, true, false])
  await db.query("select settle($1,$2,null)", [paid, v]);
assert.equal(await stock(), 19);
const claim = async () =>
  (await db.query("select * from claim_mail(8)")).rows.map((x) => x.kind);
assert.deepEqual(await claim(), ["receipt"]);
assert.deepEqual(await claim(), []);
await db.exec("update order_mail set due_at=now() where kind='reminder'");
assert.deepEqual(await claim(), ["reminder"]);
await db.exec(
  "update orders set fulfillment='shipped',tracking='ABC' where status='paid'",
);
assert.deepEqual(await claim(), ["shipped"]);
await db.exec("update orders set fulfillment='delivered' where status='paid'");
assert.deepEqual(await claim(), ["delivered"]);
await db.close();
console.log("OK");
