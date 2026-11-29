import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearBeloMcp, type LectorMcp } from "../lib/puertos/belo-mcp.ts";
import { NoImplementado } from "../lib/puertos/tipos.ts";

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

test("cotizar, confirmar y consultar siguen sin implementar", async () => {
  const p = crearBeloMcp(lector("list_transactions_vacio"));
  await assert.rejects(p.cotizarSwap(10), NoImplementado);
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
