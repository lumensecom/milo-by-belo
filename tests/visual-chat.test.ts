import { test } from "node:test";
import assert from "node:assert/strict";
import { armarVisualPrediccion, armarVisualTrm, caminoDe, crearEscala, indiceMasCercano, visualPedido, type Caja, type Punto } from "../lib/visual-chat.ts";

const caja: Caja = { ancho: 320, alto: 170, izq: 40, der: 12, arriba: 12, abajo: 22 };
const dia = (n: number) => new Date(Date.UTC(2026, 10, 1 + n)).toISOString().slice(0, 10);
const serie = (valores: number[]): Punto[] => valores.map((valor, i) => ({ fecha: dia(i), valor }));

test("visualPedido: la TRM y su tendencia piden la gráfica de la TRM", () => {
  for (const q of ["¿Cómo va la TRM?", "muéstrame la gráfica", "cuál es la tendencia del dólar", "cuánto es la TRM hoy", "como esta el dolar"]) assert.equal(visualPedido(q), "trm", q);
});

test("visualPedido: preguntar por el futuro pide la predicción, aunque nombre la TRM", () => {
  for (const q of ["¿qué va a pasar con la TRM?", "¿va a subir el dólar?", "dame la predicción", "¿bajará mañana?", "¿cuál es el mejor día para cambiar?"]) assert.equal(visualPedido(q), "prediccion", q);
});

test("visualPedido: lo que no es de la TRM no dibuja nada", () => {
  for (const q of ["hola", "mis impuestos", "garantías", "plan del pago", "estructura"]) assert.equal(visualPedido(q), null, q);
});

test("crearEscala: la serie ocupa el ancho útil y el tiempo corre hacia la derecha", () => {
  const p = serie([3500, 3520, 3490, 3510]);
  const e = crearEscala(p, caja);
  assert.equal(e.x(Date.parse(p[0].fecha)), caja.izq);
  assert.equal(e.x(Date.parse(p[3].fecha)), caja.ancho - caja.der);
  assert.ok(e.x(Date.parse(p[1].fecha)) < e.x(Date.parse(p[2].fecha)));
});

test("crearEscala: un valor más alto queda más arriba y todo cabe dentro de la caja", () => {
  const p = serie([3500, 3600, 3400, 3550]);
  const e = crearEscala(p, caja);
  assert.ok(e.y(3600) < e.y(3400));
  for (const v of [3400, 3500, 3600]) assert.ok(e.y(v) >= caja.arriba && e.y(v) <= caja.alto - caja.abajo, String(v));
});

test("crearEscala: con proyección el tiempo se estira y el valor proyectado también cabe", () => {
  const p = serie([3500, 3510, 3490]);
  const sin = crearEscala(p, caja);
  const con = crearEscala(p, caja, { dias: 3, valor: 3700 });
  const ultimo = Date.parse(p[2].fecha);
  assert.ok(con.x(ultimo) < sin.x(ultimo), "el último punto cede lugar a la proyección");
  assert.ok(con.y(3700) >= caja.arriba);
});

test("crearEscala: marcas del eje limpias, ordenadas y dentro del rango", () => {
  const e = crearEscala(serie([3412.6, 3688.9, 3500, 3601]), caja);
  assert.ok(e.ticksY.length >= 2 && e.ticksY.length <= 5);
  assert.deepEqual([...e.ticksY].sort((a, b) => a - b), e.ticksY);
  for (const t of e.ticksY) { assert.ok(t >= e.v0 && t <= e.v1); assert.equal(t % 50, 0, `marca redonda: ${t}`); }
});

test("crearEscala: una serie plana no se divide por cero", () => {
  const e = crearEscala(serie([3500, 3500, 3500]), caja);
  assert.ok(Number.isFinite(e.y(3500)));
  assert.ok(e.ticksY.length >= 1);
});

test("caminoDe: un movimiento a cada punto, en orden", () => {
  const p = serie([3500, 3520, 3490]);
  const d = caminoDe(p, crearEscala(p, caja));
  assert.match(d, /^M /);
  assert.equal(d.split("L").length - 1, 2);
});

test("indiceMasCercano: devuelve el punto más cercano al dedo", () => {
  const p = serie([3500, 3520, 3490, 3510, 3530]);
  const e = crearEscala(p, caja);
  assert.equal(indiceMasCercano(p, e, e.x(Date.parse(p[3].fecha)) + 2), 3);
  assert.equal(indiceMasCercano(p, e, -50), 0);
  assert.equal(indiceMasCercano(p, e, 9999), 4);
});

test("armarVisualTrm: se queda con los últimos 90 puntos, en orden", () => {
  const largo = serie(Array.from({ length: 300 }, (_, i) => 3000 + i));
  const v = armarVisualTrm(largo);
  assert.equal(v.tipo, "trm");
  assert.equal(v.puntos.length, 90);
  assert.equal(v.puntos[89].valor, 3299);
});

test("armarVisualPrediccion: proyecta desde el último dato real y trae la prueba tal cual", () => {
  const p = serie(Array.from({ length: 60 }, () => 3500));
  const v = armarVisualPrediccion(p, { horizonteDias: 3, direccion: "sube", cambioEsperadoPct: 2 }, { aciertoPct: 46.26, baselineMayoriaPct: 55.03, usable: false });
  assert.equal(v.tipo, "prediccion");
  assert.equal(v.puntos.length, 30);
  assert.equal(v.proyectado, 3570);
  assert.equal(v.usable, false);
  assert.equal(v.aciertoPct, 46.26);
  assert.equal(v.referenciaPct, 55.03);
});
