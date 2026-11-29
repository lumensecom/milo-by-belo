import { test } from "node:test";
import assert from "node:assert/strict";
import { orquestar, revisarEvento } from "../lib/orquestador.ts";
import { AGENTES, mensajePrediccion } from "../lib/agentes/agentes.ts";
import { revisarTexto } from "../lib/reglas-texto.ts";
import { PARAMETROS_POR_DEFECTO, limpiarParametros, planDesdeDatos, type ParametrosPlan } from "../lib/plan.ts";
import { beloSimulado } from "../lib/puertos/belo-simulado.ts";
import { movimientosDeEjemplo } from "../lib/historial.ts";
import { trmDelArchivo } from "../lib/trm.ts";
import type { Agente, ContextoAgentes, EventoMilo } from "../lib/agentes/tipos.ts";

// Contexto sin red: TRM del archivo y el precio de Belo leído el 28-nov-2026.
async function contexto(cambios: Partial<ParametrosPlan> = {}, extra: Partial<ContextoAgentes> = {}): Promise<ContextoAgentes> {
  const params = limpiarParametros({ ...PARAMETROS_POR_DEFECTO, ...cambios });
  const puntos = trmDelArchivo("2025-01-01");
  const precio = { par: "USDT/COLt", compra: 3441.24, venta: 3519.54, spreadPct: 2.2, leidoEn: "2026-11-28T19:31:00.000Z" };
  const plan = planDesdeDatos(params, { hoy: "2026-11-27", puntos, fuenteTrm: "archivo", precio });
  return {
    hoy: "2026-11-27",
    params,
    plan,
    cuenta: await beloSimulado.leerCuenta(),
    movimientos: await beloSimulado.listarMovimientos(),
    movimientosConCosto: movimientosDeEjemplo(),
    historialTrm: trmDelArchivo("2021-01-01"),
    ...extra,
  };
}

const agenteFijo = (id: Agente["id"], eventos: EventoMilo[]): Agente => ({ id, nombre: id, estado: "activo", duenio: "prueba", resuelve: "prueba", agenteEvento: "cambio", ejecutar: () => eventos });

test("O1: los ocho agentes corren sin fallas y entregan eventos", async () => {
  const r = await orquestar(await contexto());
  assert.equal(r.trazas.length, 8);
  assert.equal(r.trazas.filter((t) => t.error).length, 0);
  assert.ok(r.eventos.length >= 5, `eventos: ${r.eventos.length}`);
  assert.match(r.resumen, /8 agentes/);
});

test("O2/O4: nada de lo que dicen los agentes reales viola las reglas", async () => {
  const r = await orquestar(await contexto());
  assert.deepEqual(r.bloqueados, []);
  for (const e of r.eventos) assert.equal(revisarEvento(e).ok, true, e.mensaje);
});

test("Impuestos: el monto del evento es el del plan; con 0 % no habla", async () => {
  const c = await contexto();
  const r = await orquestar(c, AGENTES.filter((a) => a.id === "impuestos"));
  assert.equal(r.eventos.length, 1);
  assert.match(r.eventos[0].mensaje, /US\$300/);
  const sin = await orquestar(await contexto({ impuestosPct: 0 }), AGENTES.filter((a) => a.id === "impuestos"));
  assert.equal(sin.eventos.length, 0);
});

test("Gastos: cubre con los gastos por defecto y alerta cuando no alcanza", async () => {
  const ok = await orquestar(await contexto(), AGENTES.filter((a) => a.id === "gastos"));
  assert.equal(ok.eventos[0].tipo, "explica");
  const falta = await orquestar(await contexto({ gastosCop: 9_000_000 }), AGENTES.filter((a) => a.id === "gastos"));
  assert.equal(falta.eventos[0].tipo, "alerta");
  assert.match(falta.eventos[0].cifra ?? "", /faltan/);
});

test("Ahorro: el % que dice es el del plan y no promete rendimiento", async () => {
  const c = await contexto();
  const r = await orquestar(c, AGENTES.filter((a) => a.id === "ahorro"));
  assert.match(r.eventos[0].cifra ?? "", /52%/);
  assert.match(r.eventos[0].mensaje, /estimado y varía/);
});

test("Seguridad: detecta el cambio que costó más del doble de lo habitual, como explicación y no como alerta", async () => {
  const r = await orquestar(await contexto(), AGENTES.filter((a) => a.id === "seguridad"));
  // Un cambio pasado caro no es algo para mirar ya: no debe salir como alerta (la más urgente).
  assert.ok(r.eventos.some((e) => e.tipo === "explica" && /más del doble/.test(e.mensaje) && e.cifra));
  assert.equal(r.eventos.filter((e) => e.tipo === "alerta").length, 0);
});

test("Regla central: con el tope alto igual se pide aprobación, con ficha y vencimiento", async () => {
  for (const topeUsd of [0, 300, 20_000]) {
    const r = await orquestar(await contexto({ topeUsd }), AGENTES.filter((a) => a.id === "cambio"));
    const pide = r.eventos.find((e) => e.tipo === "pide-aprobacion");
    assert.ok(pide, `tope ${topeUsd}: no pidió aprobación`);
    assert.ok(pide.aprobacion?.venceEn, `tope ${topeUsd}: la ficha no trae vencimiento`);
    assert.ok(!Number.isNaN(Date.parse(pide.aprobacion.venceEn)));
  }
});

test("Ningún agente dice que Milo cambia «sin preguntar»", async () => {
  const c = await contexto();
  const r = await orquestar({ ...c, cuenta: { ...c.cuenta, permisos: { ...c.cuenta.permisos, operar: true } } });
  for (const e of r.eventos) assert.doesNotMatch(e.mensaje, /sin preguntar/i, e.mensaje);
});

test("R13: el aviso de la cuenta (simulada o real) siempre llega, aunque se llene el máximo", async () => {
  for (const cambios of [{}, { gastosCop: 9_000_000 }, { impuestosPct: 60 }, { topeUsd: 20_000 }]) {
    const r = await orquestar(await contexto(cambios));
    assert.ok(r.eventos.length <= 8, `más de 8 eventos: ${r.eventos.length}`);
    assert.ok(r.eventos.some((e) => e.origen === "belo"), `falta el aviso de la cuenta con ${JSON.stringify(cambios)}`);
  }
});

test("Seguridad: con cambios parejos no alerta", async () => {
  const parejos = (await beloSimulado.listarMovimientos()).map((m) => ({ ...m, comisionCop: (m.pesos ?? 0) * 0.016 }));
  const r = await orquestar(await contexto({}, { movimientos: parejos }), AGENTES.filter((a) => a.id === "seguridad"));
  assert.equal(r.eventos.filter((e) => e.tipo === "alerta").length, 0);
});

test("Historial: cuatro insights con cifra; sin detalle real, lo explica en la traza", async () => {
  const r = await orquestar(await contexto(), AGENTES.filter((a) => a.id === "historial"));
  assert.equal(r.eventos.length, 4);
  for (const e of r.eventos) assert.ok(e.cifra);
  const sin = await orquestar(await contexto({}, { movimientosConCosto: null }), AGENTES.filter((a) => a.id === "historial"));
  assert.equal(sin.eventos.length, 0);
  assert.match(sin.trazas[0].nota ?? "", /detalle/);
});

test("Predicción: si el modelo no pasa la prueba, igual aparece, diciendo su acierto frente a la referencia y que no se usa para decidir", async () => {
  const r = await orquestar(await contexto(), AGENTES.filter((a) => a.id === "prediccion"));
  assert.equal(r.eventos.length, 1);
  const e = r.eventos[0];
  assert.equal(e.tipo, "explica");
  assert.match(e.mensaje, /acierta \d+%/);
  assert.match(e.mensaje, /frente a \d+%/);
  assert.match(e.mensaje, /no la uso para decidir/);
  assert.equal(r.bloqueados.length, 0, "tiene que pasar las reglas 8, 9 y 10");
  assert.match(r.trazas[0].nota ?? "", /Sin señal/, "la traza sigue diciendo por qué no se usa");
});

test("Predicción: aunque haya más eventos que el máximo, su lugar queda reservado y el tope de 8 se respeta", async () => {
  const r = await orquestar(await contexto());
  assert.ok(r.eventos.length <= 8, `no pasa de 8 (hay ${r.eventos.length})`);
  assert.ok(r.eventos.some((e) => e.origen === "prediccion"), "el modelo se ve aunque los demás agentes hablen más");
  assert.ok(r.eventos.some((e) => e.origen === "belo"), "y el aviso de cuenta tampoco se pierde");
});

test("Predicción: con un máximo de 1, manda lo más urgente y la predicción no lo desplaza", async () => {
  const alerta: EventoMilo = { agente: "seguridad", tipo: "alerta", mensaje: "Cobro raro de $283.988.", cifra: "$283.988" };
  const r = await orquestar(await contexto(), [agenteFijo("seguridad", [alerta]), ...AGENTES.filter((a) => a.id === "prediccion")], { max: 1 });
  assert.equal(r.eventos.length, 1);
  assert.equal(r.eventos[0].tipo, "alerta");
});

test("Predicción: el mensaje no promete nada en ninguna dirección, con o sin prueba superada", () => {
  for (const direccion of ["sube", "baja", "estable"] as const) {
    for (const usable of [true, false]) {
      const m = mensajePrediccion(direccion, 3, 43, 55, usable);
      assert.ok(revisarTexto(m).ok, `pasa las reglas: ${m}`);
      assert.match(m, /43%/);
    }
  }
});

test("Predicción: si no supera la prueba lo dice de frente; si la supera, no dice que no la usa", () => {
  assert.match(mensajePrediccion("sube", 3, 43, 55, false), /no la uso para decidir/);
  assert.doesNotMatch(mensajePrediccion("sube", 3, 60, 55, true), /no la uso/);
  assert.match(mensajePrediccion("sube", 3, 43, 55, false), /al alza/);
  assert.match(mensajePrediccion("baja", 3, 43, 55, false), /a la baja/);
  assert.match(mensajePrediccion("estable", 3, 43, 55, false), /no ve una dirección clara/);
});

test("R8/R9: se descarta lo que promete el mejor día, una subida segura o rendimiento", async () => {
  const malos: EventoMilo[] = [
    { agente: "cambio", tipo: "explica", mensaje: "Hoy es el mejor día para cambiar US$500." },
    { agente: "cambio", tipo: "explica", mensaje: "El dólar va a subir 2 % mañana." },
    { agente: "ahorro", tipo: "explica", mensaje: "Rendimiento garantizado de 10 %." },
  ];
  const r = await orquestar(await contexto(), [agenteFijo("cambio", malos)]);
  assert.equal(r.eventos.length, 0);
  assert.equal(r.bloqueados.length, 3);
});

test("R1: una aprobación sin ficha no se muestra", async () => {
  const sinFicha: EventoMilo = { agente: "cambio", tipo: "pide-aprobacion", mensaje: "¿Apruebas el cambio de US$727?" };
  const r = await orquestar(await contexto(), [agenteFijo("cambio", [sinFicha])]);
  assert.equal(r.eventos.length, 0);
  assert.equal(r.bloqueados[0].regla, "R1");
});

test("R12: un mensaje sin cifra pasa pero deja advertencia", async () => {
  const r = await orquestar(await contexto(), [agenteFijo("cambio", [{ agente: "cambio", tipo: "explica", mensaje: "Todo en orden por ahora." }])]);
  assert.equal(r.eventos.length, 1);
  assert.equal(r.advertencias.length, 1);
});

test("O1: un agente que falla o se demora no frena a los demás", async () => {
  const roto: Agente = { ...agenteFijo("seguridad", []), ejecutar: () => { throw new Error("se rompió"); } };
  const lento: Agente = { ...agenteFijo("historial", []), ejecutar: () => new Promise(() => undefined) };
  const bueno = agenteFijo("cambio", [{ agente: "cambio", tipo: "explica", mensaje: "Te llegan $2.501.781.", cifra: "$2.501.781" }]);
  const r = await orquestar(await contexto(), [roto, lento, bueno], { limiteMs: 60 });
  assert.equal(r.eventos.length, 1);
  assert.equal(r.trazas.filter((t) => t.error).length, 2);
});

test("O6: la alerta va primero, sin duplicados y hasta el máximo", async () => {
  const ev = (tipo: EventoMilo["tipo"], n: number): EventoMilo => ({ agente: "cambio", tipo, mensaje: `Evento ${n} de US$${n}.`, cifra: `US$${n}` });
  const muchos = [ev("explica", 1), ev("explica", 1), ev("explica", 2), ev("alerta", 3), ev("logro", 4), ev("explica", 5)];
  const r = await orquestar(await contexto(), [agenteFijo("cambio", muchos)], { max: 4 });
  assert.equal(r.eventos.length, 4);
  assert.equal(r.eventos[0].tipo, "alerta");
  assert.equal(new Set(r.eventos.map((e) => e.mensaje)).size, 4);
});
