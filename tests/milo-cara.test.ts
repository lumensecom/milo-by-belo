// La cara de Milo cambia según de qué esté hablando; si no hay tema claro, no se inventa uno.
import { test } from "node:test";
import assert from "node:assert/strict";
import { caraPorTema, REPERTORIO_MENU, REPERTORIO_CHAT, STICKER_OPCION } from "../lib/milo-cara.ts";

test("caraPorTema: cada tema cae en su clip", () => {
  assert.equal(caraPorTema("De impuestos no opino: eso lo define tu contador."), "impuestos");
  assert.equal(caraPorTema("Aparté US$300 para la DIAN, en dólares."), "impuestos");
  assert.equal(caraPorTema("Tus alcancías rinden 10 % al año."), "ahorre");
  assert.equal(caraPorTema("Nada se mueve hasta que apruebes en Belo."), "tu-manejas");
  assert.equal(caraPorTema("Tienes 3 cambios en tu historial."), "presupuesto");
});

test("caraPorTema: sin tema claro devuelve null y no inventa una celebración", () => {
  assert.equal(caraPorTema("Hola, ¿en qué te ayudo?"), null);
  assert.equal(caraPorTema(""), null);
});

test("el repertorio de relleno no trae caras que afirmen un logro o una tasa", () => {
  const prohibidas = ["ahorre", "meta-cumplida", "cero-deudas", "hoy-conviene", "mejor-espera", "alerta", "impuestos"];
  for (const e of [...REPERTORIO_MENU, ...REPERTORIO_CHAT]) assert.ok(!prohibidas.includes(e), e);
  assert.ok(REPERTORIO_MENU.length >= 3 && REPERTORIO_CHAT.length >= 3);
});

test("cada opción del menú tiene cara y un sticker que no promete nada hecho", () => {
  for (const [, v] of Object.entries(STICKER_OPCION)) {
    assert.equal(v.sticker.length, 2);
    assert.doesNotMatch(v.sticker.join(" "), /ahorraste|listo|cumplida|frenado/i);
  }
  assert.ok(Object.keys(STICKER_OPCION).length >= 6);
});
