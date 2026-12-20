// Para una instancia local recién iniciada. Cada compra pasa por la misma API que usa la tienda.
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const url = new URL(
  process.env.BASE_URL || "http://127.0.0.1:" + (process.env.WEB_PORT || 8080),
);
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  process.env.DEMO_DATA !== "true"
)
  throw new Error("Este script solo funciona en local con DEMO_DATA=true.");
if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_EMAIL)
  throw new Error("Faltan las credenciales de demostración.");
function session() {
  let cookie = "";
  async function request(path, data, key) {
    const headers = {};
    if (data) {
      headers["X-CSRF-TOKEN"] = (await request("/csrf")).token;
      if (key) headers["Idempotency-Key"] = key;
      if (!(data instanceof URLSearchParams))
        headers["Content-Type"] = "application/json";
    }
    if (cookie) headers.cookie = cookie;
    const response = await fetch(url.origin + "/api" + path, {
      headers,
      method: data ? "POST" : "GET",
      redirect: "error",
      body: data instanceof URLSearchParams ? data : JSON.stringify(data),
    });
    for (const c of response.headers.getSetCookie())
      if (c.startsWith("BRUMA_SESSION=")) cookie = c.split(";")[0];
    if (!response.ok)
      throw new Error(
        path +
          " devolvió HTTP " +
          response.status +
          ". Verifica el catálogo y el límite de intentos.",
      );
    return response.status === 204 ? undefined : response.json();
  }
  return request;
}
const admin = session();
await admin(
  "/login",
  new URLSearchParams({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  }),
);
const names = [
  "Elena Ríos",
  "Nicolás Peña",
  "Valeria Mora",
  "Pablo García",
  "Lucía Díaz",
];
const skus = ["HUI-01", "NAR-02", "QUI-03", "SIE-04", "CAU-05"];
const catalog = (await admin("/products")).products;
const products = skus.map((sku) => catalog.find((p) => p.sku === sku));
const prev = await admin("/admin/reports");
if (
  prev.customers.length ||
  (await admin("/admin/users?q=%40demo.bruma.test")).length
)
  throw new Error(
    "Ya existen ventas o usuarios de muestra. Se conserva el histórico actual.",
  );
if (products.some((p, i) => !p || p.stock < 5 - i))
  throw new Error("Faltan los cinco productos iniciales o su inventario.");
for (const [index, name] of names.entries()) {
  const customer = session();
  const email = "cliente" + (index + 1) + "@demo.bruma.test",
    password = randomUUID();
  await customer("/register", { name, email, password });
  await customer("/login", new URLSearchParams({ email, password }));
  for (let i = 0; i < 5 - index; i++) {
    const order = await customer(
      "/orders",
      {
        random: false,
        items: [{ productId: products[index].id, quantity: 1 }],
      },
      randomUUID(),
    );
    if (i === 0) await admin("/admin/orders/" + order.id + "/fulfill", {});
  }
  await customer("/logout", {});
}
const report = await admin("/admin/reports");
assert.deepEqual(
  report.products.map((p) => p.value),
  [5, 4, 3, 2, 1],
);
assert.deepEqual(
  report.customers.map((c) => c.value),
  [5, 4, 3, 2, 1],
);
await admin("/logout", {});
console.log("5 clientes, 15 pedidos y ambos rankings verificados.");
