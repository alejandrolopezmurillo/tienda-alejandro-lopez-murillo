import { receipt } from "./lib/receipt.ts";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
const item = {
  name: "Alpine Shell",
  size: "M",
  price: 24900000,
  qty: 1,
  id: "1",
};
const order = {
  status: "demo",
  created_at: new Date().toISOString(),
  id: crypto.randomUUID(),
  items: [item],
  total: item.price,
};
await assert.rejects(receipt({ ...order, status: "pending" }));
const pdf = await receipt(order);
assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1);
if (process.env.PDF_SAMPLE) writeFileSync(process.env.PDF_SAMPLE, pdf);
assert.ok(
  (
    await PDFDocument.load(
      await receipt({ ...order, items: Array(50).fill(item) }),
    )
  ).getPageCount() > 1,
);
