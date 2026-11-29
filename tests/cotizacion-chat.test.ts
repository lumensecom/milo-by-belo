import { test } from "node:test";
import assert from "node:assert/strict";
import { esConfirmacion, esNegacion, mensajeCotizacion, mensajeConfirmada, mensajeFinal, montoACotizar, pideCotizar, PREGUNTA_CONFIRMAR, TEXTO_CANCELADA, TEXTO_SIN_NOTICIA, TEXTO_VENCIDA } from "../lib/cotizacion-chat.ts";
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

test("la cotización termina preguntando si se deja lista para aprobar, y no antes de decir que nada se mueve", () => {
  const t = mensajeCotizacion(cot(), 3498.46).texto;
  assert.ok(t.endsWith(PREGUNTA_CONFIRMAR));
  assert.ok(t.indexOf("nada se mueve") < t.indexOf(PREGUNTA_CONFIRMAR));
});

test("esConfirmacion: un sí corto y claro; lo que trae otra cosa no cuenta", () => {
  for (const si of ["sí", "Si", "dale", "claro", "hazlo", "confírmala", "déjala lista", "sí, por favor", "listo", "de una"]) assert.equal(esConfirmacion(si), true, si);
  for (const no of ["no", "sí pero cámbiale el monto", "cuánto es la TRM hoy", "quiero cotizar 300 dólares", "", "hola"]) assert.equal(esConfirmacion(no), false, no);
});

test("esNegacion: un no corto; un sí no es un no", () => {
  for (const no of ["no", "No, gracias", "mejor no", "cancela", "olvídalo"]) assert.equal(esNegacion(no), true, no);
  for (const si of ["sí", "dale", "no sé cuánto es la TRM"]) assert.equal(esNegacion(si), false, si);
});

test("mensajeConfirmada: en real manda a la app de Belo; en demo dice que no se mueve dinero", () => {
  assert.match(mensajeConfirmada(false), /app de Belo/);
  assert.match(mensajeConfirmada(true), /demostración/);
  assert.match(mensajeConfirmada(true), /no se mueve dinero/);
});

test("mensajeFinal: cada final dice la verdad y solo usa la cifra de la cotización", () => {
  const c = cot({ origen: "mcp" });
  assert.match(mensajeFinal("exitosa", c), /US\$200/);
  assert.match(mensajeFinal("exitosa", c), /monto final/);
  assert.doesNotMatch(mensajeFinal("exitosa", c), /\$688/);
  assert.match(mensajeFinal("exitosa", cot({ origen: "precio-publico" })), /demostración/);
  assert.match(mensajeFinal("fallida", c), /no se movió nada/);
  assert.match(mensajeFinal("vencida", c), /venció/);
  assert.match(mensajeFinal("vencida", c), /no se movió nada/);
});

test("todo lo que Milo dice en la confirmación pasa las reglas de texto y no nombra herramientas", () => {
  const c = cot({ origen: "mcp" });
  const textos = [PREGUNTA_CONFIRMAR, TEXTO_CANCELADA, TEXTO_SIN_NOTICIA, TEXTO_VENCIDA, mensajeConfirmada(true), mensajeConfirmada(false), mensajeFinal("exitosa", c), mensajeFinal("fallida", c), mensajeFinal("vencida", c)];
  for (const t of textos) {
    assert.equal(revisarTexto(t).ok, true, t);
    assert.doesNotMatch(t, /belo_|swap|MCP|error/i, t);
  }
});
