import { test } from "node:test";
import assert from "node:assert/strict";
import { REGLAS, UMBRAL_DERIVA_PCT, estadoLink, guardiaDeriva, preguntaAntesDeCotizar } from "../lib/reglas.ts";

test("R5: si la cotización es peor que la ficha por más del umbral, Milo frena", () => {
  const d = guardiaDeriva(3441.24, 3441.24 * (1 - 0.01));
  assert.equal(d.frena, true);
  assert.ok(d.derivaPct < -UMBRAL_DERIVA_PCT);
  assert.match(d.texto, /no avanzo/);
});

test("R5: una baja pequeña no frena", () => {
  const d = guardiaDeriva(3441.24, 3441.24 * (1 - 0.003));
  assert.equal(d.frena, false);
});

test("R5: si el precio mejora, avisa pero no frena", () => {
  const d = guardiaDeriva(3441.24, 3441.24 * 1.02);
  assert.equal(d.frena, false);
  assert.match(d.texto, /mejoró/);
});

test("R5: sin cambio, dice que sigue igual", () => {
  assert.match(guardiaDeriva(3441.24, 3441.24).texto, /igual/);
});

test("R6: sobre el tope pregunta antes de cotizar; en el tope no", () => {
  assert.equal(preguntaAntesDeCotizar(301, 300), true);
  assert.equal(preguntaAntesDeCotizar(300, 300), false);
});

test("R7: el link vence a los 15 minutos", () => {
  const vence = "2026-11-28T15:15:00.000Z";
  assert.deepEqual(estadoLink(vence, new Date("2026-11-28T15:00:00.000Z").getTime()), { vigente: true, segundos: 900 });
  assert.equal(estadoLink(vence, new Date("2026-11-28T15:15:01.000Z").getTime()).vigente, false);
});

test("las 13 reglas están listadas y ninguna dice «cumple» sin nota", () => {
  assert.equal(REGLAS.length, 13);
  assert.deepEqual(REGLAS.map((r) => r.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  for (const r of REGLAS) assert.ok(r.nota.length > 10, `la regla ${r.id} necesita nota`);
});
