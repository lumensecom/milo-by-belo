import { test } from "node:test";
import assert from "node:assert/strict";
import { extrapolarRecta, regresionHistorica } from "../lib/prediccion/regresion-historica.ts";
import { evaluarModelo } from "../lib/prediccion/evaluar.ts";
import { getPrediccion, MODELOS } from "../lib/prediccion/index.ts";
import { trmDelArchivo } from "../lib/trm.ts";

// Valores calculados con predecir_dias_regresion_lineal de models/Taza/main.py (Santiago B) sobre esta misma serie.
const SERIE = [3700, 3720.5, 3690.25, 3710, 3755.1, 3740, 3768.9, 3790, 3781.5, 3802];

test("El puerto en TypeScript da el mismo número que el script de Python de Santiago B", () => {
  assert.ok(Math.abs(extrapolarRecta(SERIE, 1)! - 3812.67) < 1e-6);
  assert.ok(Math.abs(extrapolarRecta(SERIE, 3)! - 3836.977272727273) < 1e-6);
  assert.ok(Math.abs(extrapolarRecta(SERIE, 7)! - 3885.5918181818183) < 1e-6);
});

test("Casos borde de la recta: serie vacía, un solo dato y horizonte cero", () => {
  assert.equal(extrapolarRecta([], 3), null);
  assert.equal(extrapolarRecta([3500], 3), 3500);
  assert.equal(extrapolarRecta(SERIE, 0), 3802);
});

test("El modelo está registrado y se elige con PREDICCION_MODELO", () => {
  assert.ok(MODELOS["regresion-historica"]);
  const antes = process.env.PREDICCION_MODELO;
  process.env.PREDICCION_MODELO = "regresion-historica";
  assert.equal(getPrediccion().nombre, "regresion-historica-v1");
  if (antes === undefined) delete process.env.PREDICCION_MODELO; else process.env.PREDICCION_MODELO = antes;
});

test("Banco de pruebas: con la TRM 2021-2026 el modelo de la recta histórica NO le gana a la dirección que más se repite, así que Milo no lo usa", async () => {
  const puntos = trmDelArchivo("2021-01-01");
  for (const h of [1, 3, 7]) {
    const e = await evaluarModelo(regresionHistorica, puntos, h);
    assert.equal(e.usable, false, `h=${h}: acierto ${e.aciertoPct} frente a ${e.baselineMayoriaPct}`);
  }
});
