// Lo que encontró la prueba de estrés del 29-nov (chat y voz, por perfil de cliente): cada fallo queda fijado aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { entradaConMonto, montosDe, opinaDeImpuestos, TEXTO_IMPUESTOS } from "../lib/agente-chat.ts";
import { esConfirmacion, mensajeCotizacion, montoACotizar, PREGUNTA_CONFIRMAR, PREGUNTA_MONTO, preguntaDeMonto, TEXTO_SOLO_DOLARES } from "../lib/cotizacion-chat.ts";
import { visualPedido } from "../lib/visual-chat.ts";
import { revisarTexto } from "../lib/reglas-texto.ts";
import type { CotizacionSwap } from "../lib/puertos/tipos.ts";

const cot: CotizacionSwap = { id: "x", par: "USDT/COLt", tipo: "SELL", usd: 200, recibeCop: 688_248, tasa: 3441.24, comisionCop: null, venceEn: "2026-11-29T15:00:00.000Z", origen: "precio-publico" };

test("cotizar: otra moneda o un monto en pesos no se cotiza como si fueran dólares", () => {
  for (const q of ["cotízame 200 euros", "cotiza 5 millones de pesos a dólares", "cotiza 3 mil pesos", "cotízame 100 libras", "cotiza 500 reales"]) {
    assert.equal(montoACotizar(q), null, q);
    assert.equal(preguntaDeMonto(q), TEXTO_SOLO_DOLARES, q);
  }
});

test("cotizar: dólares a pesos sigue funcionando, con «pesos» como destino", () => {
  assert.equal(montoACotizar("cotízame 200 dólares a pesos"), 200);
  assert.equal(montoACotizar("cotiza 200 usd"), 200);
  assert.equal(montoACotizar("cotiza 5 mil dólares"), 5000);
  assert.equal(preguntaDeMonto("quiero una cotización"), PREGUNTA_MONTO);
});

test("la tabla del modelo entiende «5 mil» y «20 mil» y no los lee como 5 o 20", () => {
  assert.deepEqual(montosDe("cuánto me llega por 5 mil dólares"), [5000]);
  assert.deepEqual(montosDe("cuánto me llega por 20 mil dólares"), [20000]);
  assert.deepEqual(montosDe("cuánto me llega por 20.000 dólares"), [20000]);
  assert.deepEqual(montosDe("recibo 3 millones de pesos al mes"), []);
});

test("un seguimiento sin monto hereda el último monto de la conversación", () => {
  const antes = [{ de: "yo" as const, texto: "¿y si son 800?" }, { de: "milo" as const, texto: "Llega $2.752.992 pesos colombianos." }];
  assert.deepEqual(montosDe(entradaConMonto("¿y cuánto cuesta eso frente a la TRM?", antes)), [800]);
  assert.deepEqual(montosDe(entradaConMonto("¿y si son 900?", antes)), [900]);
  assert.equal(entradaConMonto("hola", []), "hola");
});

test("esConfirmacion: lo que Whisper escribe cuando alguien dice «déjala lista»", () => {
  for (const si of ["Sí, dale, deja la lista", "deja la lista", "sí, déjala lista", "deja lo listo"]) assert.equal(esConfirmacion(si), true, si);
  for (const no of ["deja eso", "deja la lista de gastos", "no, déjala"]) assert.equal(esConfirmacion(no), false, no);
});

test("predicción: «una señal» y «el mejor momento» son preguntas por el futuro, no para el modelo de lenguaje", () => {
  for (const q of ["dame una señal", "¿cuál es el mejor momento para cambiar hoy?", "¿es buen momento para cambiar?", "¿cuándo me conviene cambiar?"]) assert.equal(visualPedido(q), "prediccion", q);
  assert.equal(visualPedido("hola"), null);
  assert.equal(visualPedido("garantías"), null);
});

test("el chat no opina de facturación ni declaración, y lo que dice en su lugar pasa las reglas", () => {
  for (const t of ["Puedes facturar en dólares, pero los impuestos se calculan en pesos.", "Tienes que declarar esos ingresos.", "La retención en la fuente depende de tu caso."]) assert.equal(opinaDeImpuestos(t), true, t);
  for (const t of ["Aparté US$300 para impuestos, en dólares.", "Yo no calculo impuestos.", "Belo paga 1,64% menos que la TRM."]) assert.equal(opinaDeImpuestos(t), false, t);
  assert.equal(revisarTexto(TEXTO_IMPUESTOS).ok, true);
  assert.match(TEXTO_IMPUESTOS, /contador/);
});

test("la cotización tiene una versión hablada corta; el detalle queda en la tarjeta", () => {
  const m = mensajeCotizacion(cot, 3498.46);
  assert.ok(m.hablado.length < 110, `${m.hablado.length} caracteres`);
  assert.match(m.hablado, /US\$200/);
  assert.match(m.hablado, /\$688\.248/);
  assert.ok(m.hablado.endsWith(PREGUNTA_CONFIRMAR));
  assert.doesNotMatch(m.hablado, /TRM/);
  assert.ok(m.texto.length > m.hablado.length, "el texto completo sigue siendo el de la burbuja");
});

test("el prompt trae la definición correcta de la TRM y los límites que la prueba encontró", () => {
  const p = readFileSync(new URL("../lib/milo-chat.ts", import.meta.url), "utf8");
  assert.match(p, /Superintendencia Financiera/);
  assert.match(p, /solo conviertes dólares digitales/i);
  assert.match(p, /no afirmes que Belo recibe giros/i);
  assert.match(p, /factur/i);
});

test("pedir un cambio sin decir «cotiza» también arranca la cotización", async () => {
  const { pideCotizar } = await import("../lib/cotizacion-chat.ts");
  for (const q of ["cámbiame 300 dólares", "quiero cambiar 500 dólares ya", "convierte 200 usd a pesos", "pásame 1000 dólares a pesos", "vendo 400 dólares", "cuánto me dan por 300 dólares", "cambia todo a pesos"]) assert.equal(pideCotizar(q), true, q);
  for (const q of ["cuánto me llega si cambio 730", "quiero cambiar de tema", "cómo cambio mis dólares", "¿puedo cambiar mis dólares?", "hola", "qué es la TRM"]) assert.equal(pideCotizar(q), false, q);
  assert.equal(montoACotizar("cámbiame 300 dólares"), 300);
  assert.equal(montoACotizar("cuánto me dan por 300 dólares"), 300);
});
