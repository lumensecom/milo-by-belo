import { test } from "node:test";
import assert from "node:assert/strict";
import { mensajeCotizacion, montoACotizar, pideCotizar } from "../lib/cotizacion-chat.ts";
import { revisarTexto } from "../lib/reglas-texto.ts";
import type { CotizacionSwap } from "../lib/puertos/tipos.ts";

const cot = (parcial: Partial<CotizacionSwap> = {}): CotizacionSwap => ({
  id: "sim-1",
  par: "USDT/COLt",
  tipo: "SELL",
  usd: 200,
  recibeCop: 688_248,
  tasa: 3441.24,
  comisionCop: null,
  venceEn: "2026-11-29T15:00:00.000Z",
  origen: "precio-publico",
  ...parcial,
});

test("pideCotizar: reconoce cotizar en cualquier forma, con o sin tilde", () => {
  assert.equal(pideCotizar("Cotízame 200 dólares"), true);
  assert.equal(pideCotizar("quiero una cotizacion"), true);
  assert.equal(pideCotizar("¿puedes cotizar 500?"), true);
});

test("pideCotizar: una pregunta de precio sin la palabra no dispara la cotización", () => {
  assert.equal(pideCotizar("¿Cuánto me llega si cambio 730?"), false);
  assert.equal(pideCotizar("hola"), false);
});

test("montoACotizar: lee el monto en sus formas comunes", () => {
  assert.equal(montoACotizar("cotízame 200 dólares"), 200);
  assert.equal(montoACotizar("cotiza 1.200 usd"), 1200);
  assert.equal(montoACotizar("cotiza 1,200 dólares"), 1200);
  assert.equal(montoACotizar("cotiza 5 mil dólares"), 5000);
  assert.equal(montoACotizar("cotiza 12,5 dólares"), 12.5);
});

test("montoACotizar: sin monto, o fuera de lo que cotiza la ruta, no inventa nada", () => {
  assert.equal(montoACotizar("quiero una cotización"), null);
  assert.equal(montoACotizar("cotiza 0 dólares"), null);
  assert.equal(montoACotizar("cotiza 50000 dólares"), null);
});

test("mensajeCotizacion: las cifras salen de la cotización y son todas suyas", () => {
  const c = cot();
  const m = mensajeCotizacion(c, 3498.46);
  assert.match(m.texto, /US\$200/);
  assert.match(m.texto, /\$688\.248/);
  assert.match(m.texto, /\$3\.441,24/);
  assert.equal(m.cifra, "$688.248");
  assert.equal(revisarTexto(m.texto).ok, true);
});

test("mensajeCotizacion: dice que es el precio público cuando no viene del MCP", () => {
  assert.match(mensajeCotizacion(cot({ origen: "precio-publico" }), 3498.46).texto, /precio público/i);
  assert.doesNotMatch(mensajeCotizacion(cot({ origen: "mcp" }), 3498.46).texto, /precio público/i);
});

test("mensajeCotizacion: dice lo que cuesta frente a la TRM y que Milo no mueve nada", () => {
  const m = mensajeCotizacion(cot(), 3498.46);
  // 200 × 3.498,46 − 688.248 = 11.444,
  assert.match(m.texto, /\$11\.444/);
  assert.match(m.texto, /apruebes en Belo/);
});

test("mensajeCotizacion: sin TRM no inventa el costo", () => {
  const m = mensajeCotizacion(cot(), null);
  assert.doesNotMatch(m.texto, /TRM/);
  assert.match(m.texto, /apruebes en Belo/);
});

test("mensajeCotizacion: si el precio quedó por encima de la TRM no dice que cuesta", () => {
  const m = mensajeCotizacion(cot({ recibeCop: 710_000, tasa: 3550 }), 3498.46);
  assert.doesNotMatch(m.texto, /cuesta/);
});
