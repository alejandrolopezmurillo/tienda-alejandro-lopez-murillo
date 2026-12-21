import { existsSync, renameSync } from "node:fs";
if (existsSync(".local-store"))
  throw Error("Ejecuta en una copia sin datos locales.");
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await p.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(850);
    await p.screenshot({ path: "/tmp/tienda" + width + ".jpg" });
  }
  p.setDefaultTimeout(3500);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const action = async (action, extra = {}) =>
    await (
      await p.request.post("http://127.0.0.1:3000/api/shop", {
        data: { action, ...extra },
      })
    ).json();
  if (!(await action("state")).demo) throw Error("Solo ejecutar en demo");
  if (!(await action("product")).error) throw Error("admin access");
  for (let i = 0; i < 4; i++) await click("Arrastra para girar");
  await p.waitForTimeout(300);
  await p.screenshot({ path: "/tmp/back.jpg" });
  await click("Siguiente");
  await click("Ver producto");
  await click("M");
  await click("Añadir a la bolsa");
  await click("Continuar al pago");
  await click("Crear cuenta");
  await p.locator("[name=email]").fill("prueba" + Date.now() + "@example.org");
  await p.locator("[name=password]").fill(crypto.randomUUID());
  await click("Registrarme");
  for (const name of ["nombre", "direccion", "ciudad", "cp"])
    await p
      .locator("[name=" + name + "]")
      .fill(name === "cp" ? "110111" : "Demo");
  await click("Confirmar pedido de prueba");
  await click("Mis pedidos");
  const state = await action("state");
  if (state.orders[0]?.total !== 29900000 || !(await action("block")).error)
    throw Error("checkout or permissions");
  await click("Consultar mi pedido");
  await click("¿Cuánto pagué?");
  await p
    .getByText(/Total.*299.000 COP/)
    .first()
    .waitFor();
  const downloaded = p.waitForEvent("download");
  await click("Descargar comprobante PDF");
  if (!(await downloaded).suggestedFilename().endsWith(".pdf"))
    throw Error("pdf");
  await click("Cerrar");
  await click("Mi cuenta");
  await click("Cerrar sesión");
  if (!(await action("receipt", { id: state.orders[0].id })).error)
    throw Error("anonymous receipt");
  await click("Mi cuenta");
  await click("Entrar como administrador · Demo local");
  await click("Editar");
  await p.locator("[name=stock]").fill("15");
  await click("Guardar producto");
  await click("Usuarios");
  await click("Suspender");
  await p.getByText("Reactivar").first().waitFor();
  if ((await action("state")).products[0].stock !== 15) throw Error("stock");
  console.log("e2e OK");
} finally {
  await browser.close();
  if (existsSync(".local-store"))
    renameSync(".local-store", "/tmp/tienda-" + crypto.randomUUID());
}
