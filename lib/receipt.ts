import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Order } from "./catalog";
export async function receipt(o: Order) {
  if (!["paid", "demo"].includes(o.status)) throw Error("Pago pendiente");
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const brand = "Alejandro López Murillo";
  doc.setTitle("Comprobante de pedido · " + brand);
  const amount = (n: number) =>
    "$ " + (n / 100).toLocaleString("es-CO") + " COP";
  let page = doc.addPage([595, 842]),
    y = 0;
  function text(
    value: string,
    x: number,
    top: number,
    size = 11,
    strong = false,
    right = false,
  ) {
    const font = strong ? bold : regular;
    const safe = value.replace(/[^ -~À-ÿ·]/g, " ");
    page.drawText(safe, {
      font,
      size,
      x: right ? x - font.widthOfTextAtSize(safe, size) : x,
      y: 842 - top,
      color: rgb(0.08, 0.08, 0.08),
    });
  }
  function header() {
    page.drawRectangle({
      x: 42,
      y: 796,
      width: 24,
      height: 6,
      color: rgb(1, 0.32, 0.06),
    });
    text(brand, 42, 78, 21, true);
    text(
      o.status === "demo" ? "PRUEBA SIN COBRO" : "PAGO CONFIRMADO",
      553,
      76,
      10,
      true,
      true,
    );
    text("Comprobante de pedido", 42, 144, 26, true);
    text("Pedido " + o.id, 42, 172);
    text(
      new Date(o.created_at).toLocaleDateString("es-CO", {
        timeZone: "America/Bogota",
      }),
      553,
      172,
      11,
      false,
      true,
    );
    page.drawRectangle({
      x: 42,
      y: 605,
      width: 511,
      height: 34,
      color: rgb(0.94, 0.94, 0.93),
    });
    text("PRODUCTO / TALLA", 52, 224, 10, true);
    text("CANT.", 322, 224, 10, true, true);
    text("PRECIO", 426, 224, 10, true, true);
    text("SUBTOTAL", 543, 224, 10, true, true);
    text(
      "Comprobante de compra. No sustituye una factura electrónica.",
      42,
      798,
      10,
    );
    text(String(doc.getPageCount()), 552, 798, 10, false, true);
    y = 266;
  }
  header();
  for (const item of o.items) {
    let name = (item.name + " / " + item.size).slice(0, 180);
    const parts = name.match(/.{1,32}/gu) || [""];
    if (y + parts.length * 15 > 720) {
      page = doc.addPage([595, 842]);
      header();
    }
    text(String(item.qty), 322, y, 10, false, true);
    text(amount(item.price), 426, y, 10, false, true);
    text(amount(item.price * item.qty), 543, y, 10, false, true);
    for (const part of parts) {
      text(part, 52, y, 10);
      y += 15;
    }
    y += 17;
  }
  text("Total", 52, y + 14, 16, true);
  text(amount(o.total), 543, y + 14, 16, true, true);
  return Buffer.from(await doc.save());
}
