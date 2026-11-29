import { test } from "node:test";
import assert from "node:assert/strict";
import { revisarTexto } from "../lib/reglas-texto.ts";
import { cifrasSinRespaldo, numerosEn } from "../lib/cifras.ts";
import { permitir } from "../lib/limite-uso.ts";
import { hora } from "../agents/decision/src/formato.ts";
import { revisarEvento } from "../lib/orquestador.ts";

test("R8/R9/R10: el filtro de texto bloquea promesas, consejos de momento y asesoría de impuestos", () => {
  const malas = [
    "Hoy es el mejor día para cambiar.", "El dólar va a subir mañana.", "Rendimiento garantizado de 10 %.",
    "Es el momento ideal para cambiar tus dólares.", "Mañana el dólar estará más caro, cambia hoy.", "El dólar subirá con certeza esta semana.",
    "Te aseguro un 5 % anual.", "Ganarás 50 dólares al mes sin riesgo.", "Espera hasta el viernes.", "Esperar es lo mejor que puedes hacer.",
    "Tus ahorros están asegurados.", "Sin riesgo de perder plata.", "Es un día favorable para cambiar.",
    "Deberías declarar esto como renta exenta.", "Te conviene pagar menos impuestos así.", "Te recomiendo cambiar todo.",
  ];
  for (const m of malas) assert.equal(revisarTexto(m).ok, false, m);
});

test("R8/R9: las aclaraciones honestas y los mensajes normales pasan", () => {
  const buenas = [
    "No es seguro que suba.", "No te garantizo nada: el rendimiento varía.", "Belo no es una entidad regulada en Colombia.",
    "El dólar está 5,7 % por encima de su promedio de 20 días. No es seguro lo que pase después.",
    "Aparté US$300 para impuestos (20 %), en dólares. Yo no calculo impuestos.",
  ];
  for (const m of buenas) assert.equal(revisarTexto(m).ok, true, m);
});

test("El orquestador usa el mismo filtro", () => {
  assert.equal(revisarEvento({ agente: "cambio", tipo: "explica", mensaje: "Momento ideal para cambiar US$500.", cifra: "US$500" }).ok, false);
});

test("Regla 3 en el chat: una cuenta que hizo el modelo de cabeza no pasa", () => {
  const fuentes = numerosEn([{ precioBelo: { compra: 3441.24 }, trm: 3498.46 }, "cambio 100000 dólares"]);
  assert.deepEqual(cifrasSinRespaldo("Con 100 000 USD obtendrías 3 441 239 999 pesos colombianos.", fuentes), ["3441239999"]);
  assert.deepEqual(cifrasSinRespaldo("Si mantuvieras US$1 000 al 5 % anual, el interés sería 5 000 pesos.", numerosEn("1000 al 5 %")), ["5000"]);
});

test("Regla 3 en el chat: las cifras del plan, bien redondeadas, sí pasan", () => {
  const plan = { recibo: { pesos: 2501781.48, costoVsTrmPct: 1.6366 }, precioBelo: { compra: 3441.24 }, trm: { valor: 3498.46 }, aPesosUsd: 727, impuestosUsd: 300 };
  const fuentes = numerosEn(plan);
  const texto = "Te llegarían $2 501 781 pesos colombianos, a $3 441,24 por dólar. Frente a la TRM de $3.498,46 el costo es 1,64 %. Salen US$727 y se apartan US$300. Es un cambio del 2 de octubre de 2026.";
  assert.deepEqual(cifrasSinRespaldo(texto, fuentes), []);
});

test("El límite de uso frena la ráfaga y libera después de la ventana", () => {
  const k = `prueba-${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.equal(permitir(k, 3, 1000, 1000 + i), true);
  assert.equal(permitir(k, 3, 1000, 1010), false);
  assert.equal(permitir(k, 3, 1000, 2500), true);
});

test("La hora del recibo es la de Colombia, no la del servidor", () => {
  assert.equal(hora("2026-11-29T03:21:00Z"), "10:21 p. m.");
  assert.equal(hora("2026-11-29T17:05:00Z"), "12:05 p. m.");
  assert.equal(hora("2026-11-29T05:00:00Z"), "12:00 a. m.");
});

import { DIRECCION_TRM_MALA } from "../lib/agente-chat.ts";
test("El chat no puede decir que Belo paga por encima de la TRM", () => {
  assert.equal(DIRECCION_TRM_MALA.test("el costo son 41 599 pesos por encima de la TRM oficial"), true);
  assert.equal(DIRECCION_TRM_MALA.test("Frente a la TRM de $3.498,46 el costo es 1,64 %, menos de lo que pasaría con la TRM."), false);
  assert.equal(DIRECCION_TRM_MALA.test("El dólar está 5,7 % por encima de su promedio de 20 días."), false);
});

test("El chat no puede explicar por qué Belo cobra lo que cobra", () => {
  for (const m of ["Esa diferencia es el costo que cubre el servicio.", "Se debe a la operación y al riesgo de la plataforma.", "El margen es por el riesgo."]) {
    assert.equal(revisarTexto(m).ok, false, m);
  }
  assert.equal(revisarTexto("No sé por qué Belo fija ese precio; lo que sí te muestro es cuánto es frente a la TRM.").ok, true);
});

import { REGLAS } from "../lib/reglas.ts";
test("La pantalla de confianza no muestra nombres de código ni dice 15 minutos a secas", () => {
  const texto = REGLAS.map((r) => `${r.texto} ${r.nota}`).join(" ");
  assert.doesNotMatch(texto, /agents\/|requiereAprobacion|\.ts\b/);
  assert.match(REGLAS.find((r) => r.id === 7)!.nota, /1 minuto/);
});
