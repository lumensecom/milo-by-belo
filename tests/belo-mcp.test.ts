import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearBeloMcp, type LectorMcp } from "../lib/puertos/belo-mcp.ts";
import { ErrorEntrada } from "../lib/puertos/tipos.ts";

const f = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/belo-mcp/${n}.json`, import.meta.url), "utf8"));
const lector = (tx: string): LectorMcp => ({
  async llamar(h) {
    if (h === "belo_get_balances") return f("get_balances");
    if (h === "belo_list_vaults") return f("list_vaults");
    if (h === "belo_list_transactions") return f(tx);
    throw new Error(`herramienta inesperada ${h}`);
  },
});

test("leerCuenta toma saldos, rendimiento con bono y alcancía en pesos; solo consulta", async () => {
  const c = await crearBeloMcp(lector("list_transactions_vacio")).leerCuenta();
  assert.deepEqual(c.permisos, { consultar: true, operar: false });
  assert.deepEqual(c.saldos.map((s) => s.moneda), ["USDT", "USDC", "COLt"]);
  const usdt = c.saldos[0];
  assert.equal(usdt.rendimientoAnualPct, 10);
  assert.equal(usdt.bonoCampanaPct, 6.67);
  assert.deepEqual(c.alcancias, [{ nombre: "Ahorro", montoCop: 0 }]);
});

test("cuenta sin movimientos devuelve lista vacía", async () => {
  assert.deepEqual(await crearBeloMcp(lector("list_transactions_vacio")).listarMovimientos(), []);
});

test("movimiento REAL: la compra de USDT con pesos se lee con la forma verdadera de receipt.conversion", async () => {
  const m = await crearBeloMcp(lector("list_transactions_real")).listarMovimientos();
  assert.equal(m.length, 2);
  const c = m[0];
  assert.equal(c.fecha, "2026-11-29");
  assert.equal(c.tipo, "swap");
  assert.equal(c.sentido, "compra");
  assert.equal(c.descripcion, "Compra de USDT con pesos");
  assert.equal(c.usd, 2.841283);
  assert.equal(c.pesos, 10000);
  // 10000 / 2,841283 da 3.519,5368: el USDT viene redondeado a 6 decimales, de ahí la diferencia con la cotización (3.519,5356).
  assert.ok(Math.abs(c.tasa! - 3519.5356) < 0.01, `tasa ${c.tasa}`);
  assert.equal(m[1].tipo, "deposito");
});

test("movimiento sintético de VENTA con la misma forma: dólares a pesos", async () => {
  const [v] = await crearBeloMcp(lector("list_transactions_SINTETICO")).listarMovimientos();
  assert.equal(v.sentido, "venta");
  assert.equal(v.descripcion, "Venta de USDT a pesos");
  assert.equal(v.usd, 10);
  assert.equal(v.pesos, 34412);
  assert.ok(Math.abs(v.tasa! - 3441.2) < 0.01);
});

const ID = "11111111-1111-4111-8111-111111111111";
const llamadas: { h: string; args: unknown }[] = [];
const operacion = (respuesta: object | Error): LectorMcp => ({
  async llamar(h, args) {
    llamadas.push({ h, args });
    if (respuesta instanceof Error) throw respuesta;
    return respuesta;
  },
});

test("confirmarSwap: pide la aprobación en belo y queda esperando; no ejecuta nada", async () => {
  llamadas.length = 0;
  const r = await crearBeloMcp(operacion({ id: ID, status: "awaiting_approval", approvalExpiresAt: "2026-11-29T16:10:00Z" })).confirmarSwap(ID);
  assert.deepEqual(r, { id: ID, estado: "esperando-aprobacion" });
  // Solo belo_confirm_swap, sin waitForApproval: la persona aprueba en la app de belo.
  assert.deepEqual(llamadas, [{ h: "belo_confirm_swap", args: { transactionId: ID } }]);
});

test("confirmarSwap: una cotización vencida se dice vencida; un id inventado ni sale a belo", async () => {
  llamadas.length = 0;
  assert.deepEqual(await crearBeloMcp(operacion(new Error("quote expired"))).confirmarSwap(ID), { id: ID, estado: "vencida" });
  await assert.rejects(crearBeloMcp(operacion({})).confirmarSwap("no-soy-un-uuid"), ErrorEntrada);
  assert.equal(llamadas.length, 1);
});

test("confirmarSwap: sin permiso de operar se lo dice a la persona, sin códigos", async () => {
  const e = await crearBeloMcp(operacion(new Error("missing permission swaps:execute"))).confirmarSwap(ID).catch((x) => x);
  assert.ok(e instanceof ErrorEntrada);
  assert.equal(e.status, 403);
  assert.match(e.message, /Operar/);
  assert.doesNotMatch(e.message, /swaps:execute|belo_/);
});

test("estadoOperacion: traduce los estados de belo", async () => {
  const de = (status: string) => crearBeloMcp(operacion({ id: ID, status })).estadoOperacion(ID);
  assert.equal((await de("awaiting_approval")).estado, "esperando-aprobacion");
  assert.equal((await de("pending")).estado, "esperando-aprobacion");
  assert.equal((await de("success")).estado, "exitosa");
  assert.equal((await de("failed")).estado, "fallida");
  assert.equal((await de("rejected")).estado, "fallida");
  assert.equal((await de("expired")).estado, "vencida");
});

test("historial real: la compra real de USDT se calcula frente a la TRM de su día", async () => {
  const { movimientosRealesConCosto, insightsReales } = await import("../lib/historial-real.ts");
  const { trmDelArchivo } = await import("../lib/trm.ts");
  const movs = await crearBeloMcp(lector("list_transactions_real")).listarMovimientos();
  const r = movimientosRealesConCosto(movs, trmDelArchivo("2021-01-01"));
  assert.equal(r.length, 1);
  assert.equal(r[0].real, true);
  assert.equal(r[0].sentido, "compra");
  // Pagó $10.000 por 2,841283 USDT: con la TRM de 3.498,46 eso vale ~$9.940, así que pagó ~$60 de más (0,6 %).
  assert.ok(r[0].costoVsTrmCop > 55 && r[0].costoVsTrmCop < 65, `costo ${r[0].costoVsTrmCop}`);
  assert.ok(Math.abs(r[0].costoVsTrmPct - 0.6) < 0.05);
  const [i] = insightsReales(r);
  assert.match(i.texto, /pagaste .* de más/);
  assert.doesNotMatch(i.texto + i.cifra, /ejemplo/i);
  // El de venta sintético: lo que dejó de llegar es lo que valían los dólares a la TRM de su día menos lo que llegó.
  const v = movimientosRealesConCosto(await crearBeloMcp(lector("list_transactions_SINTETICO")).listarMovimientos(), trmDelArchivo("2021-01-01"));
  assert.equal(v[0].sentido, "venta");
  assert.ok(Math.abs(v[0].costoVsTrmCop - (10 * v[0].trm - 34412)) < 0.01);
});

test("permisos: operar solo es true si Belo concedió convertir; sin dato, solo consulta", async () => {
  const con = (scopes: string[] | null): LectorMcp => ({ ...lector("list_transactions_vacio"), scopes: () => scopes });
  assert.equal((await crearBeloMcp(con(["account:read", "swaps:execute"])).leerCuenta()).permisos.operar, true);
  assert.equal((await crearBeloMcp(con(["account:read", "vaults:read"])).leerCuenta()).permisos.operar, false);
  assert.equal((await crearBeloMcp(con(null)).leerCuenta()).permisos.operar, false);
  assert.equal((await crearBeloMcp(lector("list_transactions_vacio")).leerCuenta()).permisos.operar, false);
});

const preview = (r: object | Error): LectorMcp => ({
  async llamar(h, args) {
    if (h !== "belo_preview_swap") throw new Error(`herramienta inesperada ${h}`);
    seen.push(args as object);
    if (r instanceof Error) throw r;
    return r;
  },
});
const seen: object[] = [];

test("cotizarSwap: pide la venta de USDT con el monto como texto y mapea la cotización", async () => {
  // Forma real que devolvió belo_preview_swap el 29-nov-2026 (aquí para una venta de 10 USDT a 3441,24).
  const q = { id: "11111111-1111-4111-8111-111111111111", status: "pending", pairCode: "USDT/COLt", type: "SELL", price: "3441.240000", baseAmount: "10.000000", quoteAmount: "34412", expiresAt: "2026-11-29T06:07:38.617Z" };
  const c = await crearBeloMcp(preview(q)).cotizarSwap(10);
  assert.deepEqual(seen.at(-1), { pairCode: "USDT/COLt", quoteAmount: "10.00", quoteCurrency: "USDT", type: "SELL" });
  assert.deepEqual(c, { id: q.id, par: "USDT/COLt", tipo: "SELL", usd: 10, recibeCop: 34412, tasa: 3441.24, comisionCop: null, venceEn: q.expiresAt, origen: "mcp" });
});

test("cotizarSwap: sin saldo se lo dice a la persona sin códigos de error", async () => {
  const e = await crearBeloMcp(preview(new Error("belo call failed: Insufficient balance for this operation"))).cotizarSwap(3).catch((x) => x);
  assert.ok(e instanceof ErrorEntrada);
  assert.match(e.message, /saldo/);
  assert.doesNotMatch(e.message, /insufficient|belo_|code/i);
});

test("cotizarSwap: una cotización cuyos números no cuadran no se muestra", async () => {
  const mala = { id: "22222222-2222-4222-8222-222222222222", price: "3441.24", baseAmount: "10", quoteAmount: "344120", expiresAt: "2026-11-29T06:07:38.617Z" };
  await assert.rejects(crearBeloMcp(preview(mala)).cotizarSwap(10), ErrorEntrada);
});
