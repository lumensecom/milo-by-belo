import { test } from "node:test";
import assert from "node:assert/strict";
import { insightsDe, movimientosDeEjemplo } from "../lib/historial.ts";

test("los movimientos de ejemplo usan la TRM real de cada fecha y su costo frente a ella", () => {
  const movs = movimientosDeEjemplo();
  assert.equal(movs.length, 6);
  for (const m of movs) {
    assert.ok(m.trm > 3000 && m.trm < 5000, `TRM razonable el ${m.fecha}`);
    assert.ok(m.costoVsTrmCop >= 0, "nunca llega más que la TRM en estas rutas");
    assert.ok(Math.abs(m.pesos + m.costoVsTrmCop - m.usd * m.trm) < 1, "pesos + costo = dólares × TRM");
  }
});

test("los insights traen el total, la ruta más cara, el mes más caro y el ahorro posible", () => {
  const ins = insightsDe(movimientosDeEjemplo());
  assert.deepEqual(ins.map((i) => i.id), ["total", "ruta-cara", "mes-caro", "ahorro"]);
  for (const i of ins) assert.ok(i.cifra.length > 0);
});
