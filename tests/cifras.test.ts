import { test } from "node:test";
import assert from "node:assert/strict";
import { cifrasInventadas, sinCifrasInventadas } from "../lib/cifras.ts";
import { datosDeHoy, montosDe } from "../lib/agente-chat.ts";

const ctx = { pagoUsd: 1500, aPesosUsd: 727, impuestosUsd: 300, libresUsd: 473, compra: 3441.24, trm: 3498.46, costoCop: 41599, rendimientoAnualPct: 10, bonoCampanaPct: 6.67, insight: null };

test("R3: una cifra que sale de los datos de hoy no se marca", () => {
  const datos = datosDeHoy(ctx);
  assert.deepEqual(cifrasInventadas("Te llegan $1.720.620 pesos colombianos y cuesta $28.610 frente a la TRM.", datos), []);
});

test("R3: una cifra calculada de cabeza se detecta", () => {
  const datos = datosDeHoy(ctx);
  // El caso real: 473 dólares son ~$1.627.000 pesos; el modelo escribió «≈ $1.639».
  const malas = cifrasInventadas("Tienes US$473 libres, que equivalen a ≈ $1.639.", datos);
  assert.deepEqual(malas, ["1.639"]);
});

test("R3: no importa cómo escriba los miles ni los decimales", () => {
  const datos = datosDeHoy(ctx);
  assert.deepEqual(cifrasInventadas("Llegan 1 720 620 pesos; la TRM es 3.498,46.", datos), []);
  assert.deepEqual(cifrasInventadas("Llegan 1 720 620 pesos.", datos), []);
});

test("R3: redondear lo que sí está en los datos es válido", () => {
  const datos = datosDeHoy(ctx);
  // 1.720.620 → «1.720» (más corto) no es una cifra nueva, es la misma dicha más corta.
  assert.deepEqual(cifrasInventadas("Son unos 1.720 mil pesos colombianos.", datos), []);
});

test("R3: los números chicos (frases, días, minutos) no se revisan", () => {
  assert.deepEqual(cifrasInventadas("Te lo explico en 2 frases, con el promedio de 20 días y 15 minutos.", ""), []);
});

test("R3: lo que la persona dijo cuenta como dato conocido", () => {
  // Si pregunta por 730 dólares, 730 es suyo; lo que no puede aparecer es una cuenta hecha de cabeza con él.
  assert.deepEqual(cifrasInventadas("Con 730 dólares te armo la ficha.", "", "cuánto me llega si cambio 730"), []);
  assert.deepEqual(cifrasInventadas("Con 730 dólares recibes 2.512.000 pesos.", "", "cuánto me llega si cambio 730"), ["2.512.000"]);
});

test("montosDe: encuentra los montos en dólares que la persona mencionó", () => {
  assert.deepEqual(montosDe("cuánto me llega si cambio 730 dólares"), [730]);
  assert.deepEqual(montosDe("y si cambio 1.200 o 2,000"), [1200, 2000]);
});

test("montosDe: ignora lo que no es un monto o ya está en la tabla", () => {
  assert.deepEqual(montosDe("cambio 500"), []); // ya está en la tabla
  assert.deepEqual(montosDe("tengo 5 dólares"), []); // muy chico
  assert.deepEqual(montosDe("gasto 2.500.000 al mes"), []); // son pesos, no dólares
  assert.deepEqual(montosDe("hola, ¿qué tal?"), []);
});

test("datosDeHoy: la fila de un monto mencionado la calcula el código", () => {
  const datos = datosDeHoy(ctx, [], "cuánto me llega si cambio 730");
  assert.match(datos, /US\$730/);
  assert.match(datos, /2\.512\.105/); // 730 × 3.441,24
});

test("datosDeHoy: sin precio de Belo, Milo sabe que no debe dar cifras de cambio", () => {
  const datos = datosDeHoy({ ...ctx, compra: null, trm: null });
  assert.match(datos, /no des cifras de cambio/);
});

test("R3: si el modelo insiste en una cifra mala, se descarta solo esa frase y se conserva el resto", () => {
  const datos = datosDeHoy(ctx);
  const limpia = sinCifrasInventadas("¡Qué lindo detalle! Tienes US$473 libres, que equivalen a ≈ $1.639. ¿Armo la ficha?", datos);
  assert.equal(limpia, "¡Qué lindo detalle! ¿Armo la ficha?");
});

test("R3: si todas las frases traen una cifra mala, no queda nada y quien llama usa el respaldo", () => {
  assert.equal(sinCifrasInventadas("Son $1.639.", datosDeHoy(ctx)), "");
});
