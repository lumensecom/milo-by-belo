import { test } from "node:test";
import assert from "node:assert/strict";
import { crearConReserva } from "../lib/milo-chat.ts";

// Un cliente de Groq de mentira: cada modelo responde lo que se le diga, y se anota en qué orden se llamó.
function clienteFalso(respuestas: Record<string, "ok" | number>) {
  const llamados: string[] = [];
  const cliente = {
    chat: {
      completions: {
        create: async (p: { model: string }) => {
          llamados.push(p.model);
          const r = respuestas[p.model];
          if (r === "ok") return { choices: [{ message: { content: `respuesta de ${p.model}` } }] };
          throw Object.assign(new Error(`HTTP ${r}`), { status: r });
        },
      },
    },
  };
  return { cliente, llamados };
}

const PARAMS = { messages: [{ role: "user" as const, content: "hola" }] };

test("reserva: si el modelo principal responde, no se toca el de reserva", async () => {
  const { cliente, llamados } = clienteFalso({ grande: "ok", chico: "ok" });
  const r = await crearConReserva(cliente as never, PARAMS, ["grande", "chico"]);
  assert.deepEqual(llamados, ["grande"]);
  assert.equal(r.choices[0].message.content, "respuesta de grande");
});

test("reserva: sin cuota (429) en el principal, responde el de reserva", async () => {
  const { cliente, llamados } = clienteFalso({ grande: 429, chico: "ok" });
  const r = await crearConReserva(cliente as never, PARAMS, ["grande", "chico"]);
  assert.deepEqual(llamados, ["grande", "chico"]);
  assert.equal(r.choices[0].message.content, "respuesta de chico");
});

test("reserva: un error que no es de cuota NO prueba otro modelo (no se esconde un fallo real)", async () => {
  const { cliente, llamados } = clienteFalso({ grande: 500, chico: "ok" });
  await assert.rejects(() => crearConReserva(cliente as never, PARAMS, ["grande", "chico"]), /HTTP 500/);
  assert.deepEqual(llamados, ["grande"]);
});

test("reserva: si todos están sin cuota, falla con el último error", async () => {
  const { cliente, llamados } = clienteFalso({ grande: 429, chico: 429 });
  await assert.rejects(() => crearConReserva(cliente as never, PARAMS, ["grande", "chico"]), /HTTP 429/);
  assert.deepEqual(llamados, ["grande", "chico"]);
});

test("reserva: el modelo se manda dentro del pedido sin tocar el resto de los parámetros", async () => {
  let recibido: Record<string, unknown> = {};
  const cliente = { chat: { completions: { create: async (p: Record<string, unknown>) => { recibido = p; return { choices: [] }; } } } };
  await crearConReserva(cliente as never, { ...PARAMS, temperature: 0.3 }, ["grande"]);
  assert.equal(recibido.model, "grande");
  assert.equal(recibido.temperature, 0.3);
});
