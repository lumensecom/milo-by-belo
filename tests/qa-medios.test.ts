// Pruebas de los arreglos medios de la revisión QA (docs/memoria/revision_qa-agentes-y-app.md del repo de coordinación).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROHIBIDO, revisarEvento } from "../lib/orquestador.ts";
import { beloSimulado } from "../lib/puertos/belo-simulado.ts";
import { ErrorEntrada } from "../lib/puertos/tipos.ts";
import { limpiarConAvisos, PARAMETROS_POR_DEFECTO } from "../lib/plan.ts";

const id = (msAtras: number) => `sim-${(Date.now() - msAtras).toString(36)}`;

test("Confirmar: un id inventado, vacío o que no es texto no se acepta", async () => {
  for (const malo of ["id-inventado-123", "sim-", "sim-zzzzzzzzzzzzzzzz", "", { $ne: 1 } as unknown as string]) {
    await assert.rejects(beloSimulado.confirmarSwap(malo), ErrorEntrada, `aceptó ${JSON.stringify(malo)}`);
    await assert.rejects(beloSimulado.estadoOperacion(malo), ErrorEntrada);
  }
});

test("Confirmar: una cotización de hace más de 15 minutos sale vencida", async () => {
  const r = await beloSimulado.confirmarSwap(id(16 * 60_000));
  assert.equal(r.estado, "vencida");
  assert.equal((await beloSimulado.estadoOperacion(id(16 * 60_000))).estado, "vencida");
});

test("Confirmar: sin memoria del servidor, el estado sale del id (sirve en Vercel)", async () => {
  const enviada = await beloSimulado.confirmarSwap(id(1000));
  assert.equal(enviada.estado, "esperando-aprobacion");
  assert.match(enviada.id, /\.c[0-9a-z]+$/);
  // Recién enviada: sigue esperando la aprobación en Belo.
  assert.equal((await beloSimulado.estadoOperacion(enviada.id)).estado, "esperando-aprobacion");
  // Enviada hace 3 s (en otro servidor): ya «la persona aprobó».
  const hace3s = `${id(5000)}.c${(Date.now() - 3000).toString(36)}`;
  assert.equal((await beloSimulado.estadoOperacion(hace3s)).estado, "exitosa");
  // Una cotización que nunca se envió no sale exitosa.
  assert.equal((await beloSimulado.estadoOperacion(id(5000))).estado, "esperando-aprobacion");
  // Y no se puede enviar dos veces.
  await assert.rejects(beloSimulado.confirmarSwap(hace3s), ErrorEntrada);
});

test("Entradas: lo que está fuera de rango se ajusta y se dice, nunca en silencio", () => {
  const cero = limpiarConAvisos({ pagoUsd: 0 });
  assert.equal(cero.params.pagoUsd, 50);
  assert.match(cero.ajustes.join(" "), /pago mínimo es US\$50/);

  const texto = limpiarConAvisos({ pagoUsd: "mil" as unknown as number });
  assert.equal(texto.params.pagoUsd, PARAMETROS_POR_DEFECTO.pagoUsd);
  assert.match(texto.ajustes.join(" "), /no era un número/);

  const imp = limpiarConAvisos({ impuestosPct: 100 });
  assert.equal(imp.params.impuestosPct, 60);
  assert.equal(imp.ajustes.length, 1);

  // Valores normales, vacíos o sin enviar: sin avisos.
  assert.deepEqual(limpiarConAvisos({ pagoUsd: 1500, gastosCop: 0 }).ajustes, []);
  assert.deepEqual(limpiarConAvisos({}).ajustes, []);
  assert.deepEqual(limpiarConAvisos(null).ajustes, []);
});

test("R8/R9: bloquea promesas y deja pasar las aclaraciones honestas", () => {
  const promesas = ["Hoy es el mejor día para cambiar.", "Te garantizo el 10%.", "Mañana sube seguro.", "Seguro sube esta semana.", "El dólar va a subir.", "El dólar subirá mañana.", "El dólar bajará.", "Es seguro que suba.", "Rendimiento fijo de 10%."];
  const honestas = ["No es seguro que suba.", "No te garantizo nada.", "Nadie sabe si va a seguir subiendo.", "Nadie sabe si subirá.", "Es un estimado y varía."];
  for (const f of promesas) assert.ok(PROHIBIDO.test(f), `dejó pasar: ${f}`);
  for (const f of honestas) assert.ok(!PROHIBIDO.test(f), `bloqueó: ${f}`);
});

test("El aviso de «día raro» cuando el dólar está bajo ya no se bloquea por su propia aclaración", () => {
  const v = revisarEvento({
    agente: "cambio",
    tipo: "dia-raro",
    mensaje: "Hoy es un día raro: el dólar está 2,1% más bajo que su promedio. Pasa en 3% de los días. Si no necesitas los pesos ya, puedes cambiar solo lo urgente y esperar el resto. No es seguro que suba.",
    cifra: "−2,1% sobre el promedio de 20 días",
  });
  assert.equal(v.ok, true, v.motivo);
});
