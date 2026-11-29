import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearBeloMcp, type LectorMcp } from "../lib/puertos/belo-mcp.ts";
import { ErrorEntrada, NoImplementado } from "../lib/puertos/tipos.ts";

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

test("confirmar y consultar siguen sin implementar", async () => {
  const p = crearBeloMcp(lector("list_transactions_vacio"));
  await assert.rejects(p.confirmarSwap("x"), NoImplementado);
  await assert.rejects(p.estadoOperacion("x"), NoImplementado);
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
