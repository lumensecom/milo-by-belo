import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_ENTENDI, responder, SIN_MODELO, type ContextoChat } from "../lib/agente-chat.ts";
import { revisarTexto } from "../lib/reglas-texto.ts";

const ctx: ContextoChat = { pagoUsd: 1500, aPesosUsd: 600, impuestosUsd: 300, libresUsd: 600, compra: 3441.24, trm: 3498.46, costoCop: 8400, rendimientoAnualPct: 10, bonoCampanaPct: 6.67, insight: null };

test("lo que las palabras clave no reconocen es NO_ENTENDI: el panel no lo muestra como respuesta y espera al modelo", () => {
  for (const q of ["cuéntame un chiste corto", "estoy estresado con la plata", "qué opinas del fútbol"]) assert.equal(responder(q, ctx).texto, NO_ENTENDI, q);
});

test("lo que sí reconocen no es NO_ENTENDI: sale al instante mientras el modelo piensa", () => {
  for (const q of ["impuestos", "plan del pago", "garantías"]) assert.notEqual(responder(q, ctx).texto, NO_ENTENDI, q);
});

test("si el modelo no contesta, Milo dice la verdad y pasa las reglas de texto", () => {
  assert.notEqual(SIN_MODELO, NO_ENTENDI);
  assert.match(SIN_MODELO, /Ahora no te puedo responder/);
  assert.equal(revisarTexto(SIN_MODELO).ok, true);
});
