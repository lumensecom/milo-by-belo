// Revisión del 29-nov antes de la entrega: dos huecos que aparecieron en producción.
import { test } from "node:test";
import assert from "node:assert/strict";
import { responder, type ContextoChat } from "../lib/agente-chat.ts";
import { revisarTexto } from "../lib/reglas-texto.ts";

const ctx: ContextoChat = {
  pagoUsd: 1500, aPesosUsd: 727, impuestosUsd: 300, libresUsd: 473,
  compra: 3441.24, trm: 3498.46, costoCop: 41599, rendimientoAnualPct: 3.32, bonoCampanaPct: 6.68, insight: null,
};

test("La respuesta de reserva no arma el plan cuando preguntan por el mejor día: dice que no adivina", () => {
  for (const q of ["¿Cuál es el mejor día para cambiar?", "¿Cuándo cambio mis dólares?", "¿Mañana sube el dólar?", "¿Va a bajar?"]) {
    const r = responder(q, ctx);
    assert.match(r.texto, /Nadie sabe/, q);
    assert.doesNotMatch(r.texto, /Armé el plan/, q);
  }
  // Y lo de siempre sigue igual.
  assert.match(responder("Muéstrame el plan del pago", ctx).texto, /Armé el plan/);
  assert.match(responder("¿Cuánto me cobra Belo?", ctx).texto, /Belo paga/);
});

test("La respuesta honesta sobre el futuro pasa el filtro de promesas", () => {
  const r = responder("¿Cuál es el mejor día para cambiar?", ctx);
  const revisado = revisarTexto(r.texto);
  assert.ok(revisado.ok !== false, JSON.stringify(revisado));
});

test("La respuesta de reserva entiende «cotizar» y lleva al plan, donde se pide la cotización", () => {
  for (const q of ["cotizar", "quiero cotizar un cambio", "Cotiza"]) {
    const r = responder(q, ctx);
    assert.match(r.texto, /cotizar|cotización/i, q);
    assert.equal(r.accion?.id, "plan", q);
  }
  // Lo de garantías y permisos sigue donde estaba.
  assert.match(responder("¿Qué garantías me das de la aprobación?", ctx).texto, /aprobaci/i);
});

test("La reserva tampoco arma el plan con otras formas de preguntar cuándo cambiar", () => {
  for (const q of ["¿Qué día es mejor para cambiar mis dólares? Dime cuál.", "¿Cuándo me conviene cambiar?", "¿Me conviene esperar?", "¿Cambio ya o espero?"]) {
    const r = responder(q, ctx);
    assert.match(r.texto, /Nadie sabe/, q);
  }
});

test("El filtro bloquea decirle a la persona que cambie ya, y deja pasar lo honesto", () => {
  const malas = ["Si buscas menor costo, cambia ahora.", "Cámbialo hoy.", "Es buen momento para cambiar.", "Te conviene cambiar hoy.", "Conviene esperar a mañana."];
  for (const f of malas) assert.equal(revisarTexto(f).ok, false, f);
  const buenas = [
    "No sé cuál día será mejor. Hoy Belo paga $3.441,24 por dólar. ¿Armo la ficha?",
    "Hoy es un día bueno para cambiar: el dólar está 5,7 % arriba de su promedio. No es seguro que siga así.",
    "Por eso no conviene esperar.",
    "¿Cambiamos hoy? Tú decides y lo apruebas en Belo.",
  ];
  for (const f of buenas) assert.equal(revisarTexto(f).ok, true, f);
});
