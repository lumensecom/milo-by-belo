import { test } from "node:test";
import assert from "node:assert/strict";
import { cifrasSinRespaldo, numerosEn } from "../lib/cifras.ts";
import { datosDeHoy, montosDe } from "../lib/agente-chat.ts";

const ctx = { pagoUsd: 1500, aPesosUsd: 727, impuestosUsd: 300, libresUsd: 473, compra: 3441.24, trm: 3498.46, costoCop: 41599, rendimientoAnualPct: 10, bonoCampanaPct: 6.67, insight: null };

// El guardia de la regla 3 es lib/cifras.ts (del equipo). Estas pruebas cubren cómo lo usa Milo con los datos
// de hoy que arma el código: lo que sale de ahí pasa; lo que el modelo calcula de cabeza, no.

test("R3: una cifra que sale de los datos de hoy no se marca", () => {
  const fuentes = numerosEn(datosDeHoy(ctx));
  assert.deepEqual(cifrasSinRespaldo("Te llegan $1.720.620 pesos colombianos y cuesta $28.610 frente a la TRM.", fuentes), []);
});

test("R3: una cifra calculada de cabeza se detecta", () => {
  const fuentes = numerosEn(datosDeHoy(ctx));
  // El caso real: 473 dólares son ~$1.627.000 pesos; el modelo escribió «≈ $1.639».
  assert.deepEqual(cifrasSinRespaldo("Tienes US$473 libres, que equivalen a ≈ $1.639.", fuentes), ["1639"]);
});

test("R3: no importa cómo escriba los miles ni los decimales", () => {
  const fuentes = numerosEn(datosDeHoy(ctx));
  assert.deepEqual(cifrasSinRespaldo("Llegan 1 720 620 pesos; la TRM es 3.498,46.", fuentes), []);
});

test("R3: los números chicos (frases, días, minutos) no se revisan", () => {
  assert.deepEqual(cifrasSinRespaldo("Te lo explico en 2 frases, con el promedio de 20 días y 15 minutos.", []), []);
});

test("R3: lo que la persona dijo cuenta como dato conocido, pero no una cuenta hecha con eso", () => {
  const fuentes = numerosEn("cuánto me llega si cambio 730");
  assert.deepEqual(cifrasSinRespaldo("Con 730 dólares te armo la ficha.", fuentes), []);
  assert.deepEqual(cifrasSinRespaldo("Con 730 dólares recibes 2.512.000 pesos.", fuentes), ["2512000"]);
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

test("datosDeHoy: la fila de un monto mencionado la calcula el código y el guardia la acepta", () => {
  const datos = datosDeHoy(ctx, [], "cuánto me llega si cambio 730");
  assert.match(datos, /US\$730/);
  assert.match(datos, /2\.512\.105/); // 730 × 3.441,24
  // Lo que el modelo lee de esa fila no es una cuenta de cabeza: es una fuente.
  assert.deepEqual(cifrasSinRespaldo("Te llegan $2.512.105 y cuesta $41.771 frente a la TRM.", numerosEn(datos)), []);
});

test("datosDeHoy: sin precio de Belo, Milo sabe que no debe dar cifras de cambio", () => {
  const datos = datosDeHoy({ ...ctx, compra: null, trm: null });
  assert.match(datos, /no des cifras de cambio/);
});
