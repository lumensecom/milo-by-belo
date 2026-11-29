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

test("movimientos sintéticos: el cambio trae monto, tasa y comisión", async () => {
  const m = await crearBeloMcp(lector("list_transactions_SINTETICO")).listarMovimientos();
  assert.equal(m.length, 2);
  assert.deepEqual(m[0], { fecha: "2026-11-20", tipo: "swap", descripcion: "Cambio USDT/COLt", usd: 10, pesos: 36900, tasa: 3700, comisionCop: 100, simulado: false });
  assert.equal(m[1].tipo, "deposito");
});

const ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const llamadas: { h: string; args: unknown }[] = [];
const belo = (respuestas: Record<string, object | Error>): LectorMcp => ({
  async llamar(h, args) {
    llamadas.push({ h, args });
    const r = respuestas[h];
    if (!r) throw new Error(`herramienta inesperada ${h}`);
    if (r instanceof Error) throw r;
    return r;
  },
});

test("confirmar: en la cuenta propia deja la operación esperando la aprobación en la app de Belo", async () => {
  llamadas.length = 0;
  const p = crearBeloMcp(belo({ belo_confirm_swap: { id: ID, status: "awaiting_approval", approvalExpiresAt: "2026-11-29T15:10:00Z" } }));
  assert.deepEqual(await p.confirmarSwap(ID), { id: ID, estado: "esperando-aprobacion" });
  assert.deepEqual(llamadas, [{ h: "belo_confirm_swap", args: { transactionId: ID } }]);
});

test("confirmar: si Belo entrega un link para aprobar, se pasa tal cual", async () => {
  const p = crearBeloMcp(belo({ belo_confirm_swap: { id: ID, status: "awaiting_approval", approvalUrl: "https://app.belo.app/aprobar/abc" } }));
  assert.equal((await p.confirmarSwap(ID)).aprobacionUrl, "https://app.belo.app/aprobar/abc");
});

test("confirmar: un id que no es de una cotización de Belo ni se envía", async () => {
  llamadas.length = 0;
  const p = crearBeloMcp(belo({ belo_confirm_swap: { status: "awaiting_approval" } }));
  await assert.rejects(p.confirmarSwap("sim-123"), ErrorEntrada);
  await assert.rejects(p.confirmarSwap(""), ErrorEntrada);
  assert.equal(llamadas.length, 0);
});

test("confirmar: cotización vencida se dice como vencida, sin reintentar", async () => {
  llamadas.length = 0;
  const p = crearBeloMcp(belo({ belo_confirm_swap: new Error("Quote expired") }));
  assert.deepEqual(await p.confirmarSwap(ID), { id: ID, estado: "vencida" });
  assert.equal(llamadas.length, 1);
});

test("confirmar: sin permiso de convertir se le explica en sus palabras, sin nombres de herramientas", async () => {
  const p = crearBeloMcp(belo({ belo_confirm_swap: new Error("Missing permission swaps:execute") }));
  await assert.rejects(p.confirmarSwap(ID), (e: unknown) => e instanceof ErrorEntrada && e.status === 403 && !/swaps:execute|belo_/.test(e.message));
});

test("confirmar: cualquier otro fallo no se reintenta y no filtra el error de Belo", async () => {
  llamadas.length = 0;
  const p = crearBeloMcp(belo({ belo_confirm_swap: new Error("500 internal xyz") }));
  await assert.rejects(p.confirmarSwap(ID), (e: unknown) => e instanceof ErrorEntrada && e.status === 502 && !/xyz|500/.test(e.message));
  assert.equal(llamadas.length, 1);
});

test("estado: espera mientras Belo espera la aprobación o liquida", async () => {
  for (const status of ["awaiting_approval", "pending"]) {
    const p = crearBeloMcp(belo({ belo_get_transaction: { id: ID, status } }));
    assert.deepEqual(await p.estadoOperacion(ID), { id: ID, estado: "esperando-aprobacion" });
  }
});

test("estado: success es exitosa; failed es fallida, y vencida si la aprobación expiró", async () => {
  const con = (r: object) => crearBeloMcp(belo({ belo_get_transaction: r })).estadoOperacion(ID);
  assert.equal((await con({ id: ID, status: "success" })).estado, "exitosa");
  assert.equal((await con({ id: ID, status: "failed", approval: { status: "rejected" } })).estado, "fallida");
  assert.equal((await con({ id: ID, status: "failed", approval: { status: "expired" } })).estado, "vencida");
  assert.equal((await con({ data: { id: ID, status: "success" } })).estado, "exitosa");
});

test("estado: un estado que no se conoce no se da por bueno", async () => {
  const p = crearBeloMcp(belo({ belo_get_transaction: { id: ID, status: "algo-nuevo" } }));
  await assert.rejects(p.estadoOperacion(ID), ErrorEntrada);
  await assert.rejects(p.estadoOperacion("x"), ErrorEntrada);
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
