import { test } from "node:test";
import assert from "node:assert/strict";
import { aTonoNeutro } from "../lib/milo-voz.ts";

test("tono: el voseo se vuelve neutro, con la misma mayúscula", () => {
  assert.equal(aTonoNeutro("¿Querés que revisemos algo?"), "¿Quieres que revisemos algo?");
  assert.equal(aTonoNeutro("Si tenés el monto, podés decírmelo."), "Si tienes el monto, puedes decírmelo.");
  assert.equal(aTonoNeutro("¿Preferís que lo arme?"), "¿Prefieres que lo arme?");
});

test("tono: lo que ya es neutro no se toca", () => {
  const frase = "Te llegan $2.512.105 pesos colombianos. ¿Armo la ficha?";
  assert.equal(aTonoNeutro(frase), frase);
});

test("tono: no cambia palabras que solo contienen una forma de voseo", () => {
  // «querés» dentro de otra palabra o con otra terminación no es voseo.
  assert.equal(aTonoNeutro("Los quereres de cada uno."), "Los quereres de cada uno.");
});
