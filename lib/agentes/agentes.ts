// Los agentes de Milo. Cada uno es una función del contexto a eventos: sin llaves, sin estado y con cifras que salen de código.
// Requerimientos y criterios de aceptación: docs/agentes/requerimientos.md. La voz fina (tono, variantes) se afina en lib/milo-voz.ts.
import { cop, pct, tasa, usd } from "../../agents/decision/src/formato.ts";
import { evaluarModelo } from "../prediccion/evaluar.ts";
import { getPrediccion } from "../prediccion/index.ts";
import { insightsDe } from "../historial.ts";
import type { Agente, ContextoAgentes, EventoMilo } from "./tipos.ts";

const fechaLarga = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const mediana = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Cambio y ruta: la capa de decisión de agents/decision (ficha, día raro, aprobación). */
export const cambio: Agente = {
  id: "cambio",
  nombre: "Cambio y ruta",
  estado: "activo",
  duenio: "Carlos",
  resuelve: "Cuánto te llega: ficha, costo frente a la TRM, día raro y aprobación",
  agenteEvento: "cambio",
  ejecutar: (c) => c.plan.eventos,
};

/** Gastos: lo del mes queda cubierto o se dice cuánto falta. */
export const gastos: Agente = {
  id: "gastos",
  nombre: "Gastos",
  estado: "activo",
  duenio: "Felipe",
  resuelve: "Que lo del mes quede cubierto y se note si no alcanza",
  agenteEvento: "gastos",
  ejecutar: (c) => {
    const d = c.plan.decision;
    const necesidad = c.params.gastosCop;
    if (necesidad <= 0) {
      // Sin gastos no hay nada que cubrir: no se dice «tus gastos de $0 están cubiertos».
      return [{ agente: "gastos", tipo: "todo-bien", mensaje: `No pusiste gastos para este mes, así que no hace falta pasar nada a pesos.`, cifra: cop(0) }];
    }
    if (!d.ruta || d.usdAhora <= 0) {
      return [{ agente: "gastos", tipo: "todo-bien", mensaje: `Hoy no hace falta cambiar: tus gastos del mes de ${cop(necesidad)} ya están cubiertos.`, cifra: cop(necesidad) }];
    }
    const pesos = d.ruta.pesos ?? 0;
    const falta = necesidad - pesos;
    if (falta > necesidad * 0.005) {
      // «Después de este cambio»: la capa de cambio dice cuánto falta ANTES de cambiar; aquí es lo que queda faltando.
      return [{ agente: "gastos", tipo: "alerta", tema: "presupuesto", mensaje: `Después de este cambio te faltan ${cop(falta)} para tus gastos del mes de ${cop(necesidad)}.`, cifra: `faltan ${cop(falta)}` }];
    }
    return [{ agente: "gastos", tipo: "explica", mensaje: `Con este cambio quedan cubiertos tus gastos del mes de ${cop(necesidad)}.`, cifra: `${cop(pesos)} a pesos` }];
  },
};

/** Impuestos: aparta el % que la persona fijó. No calcula impuestos ni da asesoría (regla 10). */
export const impuestos: Agente = {
  id: "impuestos",
  nombre: "Impuestos",
  estado: "activo",
  duenio: "Felipe",
  resuelve: "Separar el % que tú decides para impuestos",
  agenteEvento: "impuestos",
  ejecutar: (c) => {
    const imp = c.plan.decision.plan.impuestosUsd;
    if (imp <= 0) return [];
    return [{ agente: "impuestos", tipo: "logro", tema: "impuestos", mensaje: `Aparté ${usd(imp)} para impuestos (${c.params.impuestosPct}%), en dólares. Belo no los bloquea y yo no calculo impuestos.`, cifra: usd(imp) }];
  },
};

/** Ahorro: cuánto se queda en la cuenta y qué rendiría, estimado y sin prometerlo (regla 9). */
export const ahorro: Agente = {
  id: "ahorro",
  nombre: "Ahorro",
  estado: "activo",
  duenio: "Felipe",
  resuelve: "Cuánto del pago se queda en tu cuenta y qué podría rendir",
  agenteEvento: "ahorro",
  ejecutar: (c) => {
    const p = c.plan.decision.plan;
    const rend = p.rendimientoMesUsd != null ? ` Podrían rendir unos ${usd(Math.round(p.rendimientoMesUsd * 100) / 100)} al mes; es un estimado y varía.` : "";
    return [{ agente: "ahorro", tipo: "logro", tema: "ahorro", mensaje: `Se quedan ${usd(p.quedaEnDolaresUsd)} en tu cuenta, el ${pct(p.quedaEnDolaresPct, 0)} del pago.${rend}`, cifra: `${pct(p.quedaEnDolaresPct, 0)} se queda` }];
  },
};

/** Seguridad: cambios que costaron mucho más que lo habitual y permisos abiertos. */
export const seguridad: Agente = {
  id: "seguridad",
  nombre: "Seguridad",
  estado: "simulado",
  duenio: "Felipe",
  resuelve: "Cobros raros y permisos abiertos",
  agenteEvento: "seguridad",
  ejecutar: (c) => {
    const ev: EventoMilo[] = [];
    const cambios = c.movimientos.filter((m) => m.tipo === "swap" && m.usd && m.pesos && m.comisionCop != null);
    if (cambios.length >= 3) {
      const pcts = cambios.map((m) => (m.comisionCop! / (m.pesos! + m.comisionCop!)) * 100);
      const med = mediana(pcts);
      let peor = 0;
      pcts.forEach((x, i) => { if (x > pcts[peor]) peor = i; });
      if (pcts[peor] > med * 2 && pcts[peor] > 2) {
        const m = cambios[peor];
        // Es un cambio pasado que salió caro, no un fraude ni algo para mirar ya: va como explicación,
        // no como alerta (la alerta es lo más urgente y pone a Milo asustado; ver docs/mascota/expresiones-milo.md).
        ev.push({ agente: "seguridad", tipo: "explica", mensaje:`El ${fechaLarga(m.fecha)} un cambio (${m.descripcion.replace("Cambio por ", "")}) costó ${pct(pcts[peor], 1)} frente a la TRM, más del doble de lo habitual${m.simulado ? ". Es un dato de ejemplo" : ""}.`, cifra: `−${cop(m.comisionCop!)}` });
      }
    }
    if (c.cuenta.permisos.operar) {
      ev.push({ agente: "seguridad", tipo: "explica", mensaje: `Operar está encendido: Milo puede pedir cotizaciones; cada cambio lo apruebas tú en belo. Hasta ${usd(c.params.topeUsd)} no te avisa antes de cotizar.`, cifra: usd(c.params.topeUsd) });
    }
    return ev;
  },
};

/** Historial: lo que no se ve a primera vista. Con datos de ejemplo lo dice (regla 13). */
export const historial: Agente = {
  id: "historial",
  nombre: "Historial",
  estado: "simulado",
  duenio: "Felipe (con Carlos)",
  resuelve: "Cuánto te costó cada cambio frente a la TRM",
  // Sus datos son de cambios de dólares, así que viajan con la etiqueta de «cambio», no de «gastos».
  agenteEvento: "cambio",
  ejecutar: (c) => {
    if (!c.movimientosConCosto) {
      return { eventos: [], nota: "Falta el detalle de cada cambio en el MCP: sin él no calculo lo que costaron." };
    }
    return insightsDe(c.movimientosConCosto).map<EventoMilo>((i) => ({
      agente: "cambio",
      tipo: "explica",
      mensaje: `${i.titulo}: ${i.texto} Son datos de ejemplo.`,
      cifra: i.cifra,
    }));
  },
};

/** Predicción: una señal más, nunca una promesa. Solo habla si el modelo pasa la prueba hacia adelante. */
/**
 * Lo que dice el agente de predicción, con su prueba a la vista. La señal SIEMPRE aparece, pero Milo nunca la hace pasar
 * por más de lo que es: si el modelo no le gana a «repetir la dirección que más se repite», lo dice con las dos cifras y
 * aclara que no la usa para decidir. Así se ve el modelo y se ve su honestidad, y no se promete nada (reglas 8 y 9).
 */
export function mensajePrediccion(direccion: "sube" | "baja" | "estable", dias: number, aciertoPct: number, referenciaPct: number, usable: boolean): string {
  const acierto = pct(aciertoPct, 0);
  if (usable) {
    if (direccion === "estable") return `El modelo no ve una dirección clara en ${dias} días, con ${acierto} de acierto en su prueba. No es seguro.`;
    const sentido = direccion === "sube" ? "al alza" : "a la baja";
    return `El modelo ve una tendencia ${sentido} en ${dias} días, con ${acierto} de acierto en su prueba. No es seguro.`;
  }
  const prueba = `acierta ${acierto} frente a ${pct(referenciaPct, 0)} de repetir la dirección más común: no la uso para decidir. No es seguro.`;
  if (direccion === "estable") return `Mi modelo de tendencia no ve una dirección clara en ${dias} días y ${prueba}`;
  const sentido = direccion === "sube" ? "al alza" : "a la baja";
  return `Mi modelo de tendencia ve la tasa ${sentido} en ${dias} días, pero ${prueba}`;
}

export const prediccion: Agente = {
  id: "prediccion",
  nombre: "Predicción",
  estado: "puerto",
  duenio: "Santiago B",
  resuelve: "Una señal sobre la tasa, con su prueba a la vista; solo cuenta para decidir si le gana a «cambiar el mismo día»",
  agenteEvento: "prediccion",
  ejecutar: async (c) => {
    const modelo = getPrediccion();
    const h = 3;
    const ev = await evaluarModelo(modelo, c.historialTrm, h);
    const p = await modelo.predecir(c.historialTrm, h);
    if (!p || ev.aciertoPct == null) return { eventos: [], nota: "El modelo no pudo dar una predicción con estos datos." };
    const nota = ev.usable ? undefined : `Sin señal: ${modelo.nombre} acierta ${pct(ev.aciertoPct, 0)} frente a ${pct(ev.baselineMayoriaPct, 0)} de la dirección que más se repite. No la uso para decidir.`;
    const mensaje = mensajePrediccion(p.direccion, h, ev.aciertoPct, ev.baselineMayoriaPct, ev.usable);
    const cifra = ev.usable ? `${pct(ev.aciertoPct, 0)} de acierto` : `${pct(ev.aciertoPct, 0)} frente a ${pct(ev.baselineMayoriaPct, 0)}`;
    return { eventos: [{ agente: "prediccion", tipo: "explica", mensaje, cifra }], nota };
  },
};

/** Belo: el estado de la conexión y de los permisos. El cuerpo real (MCP y belotag) lo pone Santiago D. */
export const belo: Agente = {
  id: "belo",
  nombre: "Belo",
  estado: "puerto",
  duenio: "Santiago D",
  resuelve: "Si la cuenta es real o de ejemplo y qué permiso tiene Milo",
  agenteEvento: "belo",
  ejecutar: (c) => [
    {
      agente: "belo",
      tipo: "todo-bien",
      mensaje: `Cuenta ${c.cuenta.modo === "mcp" ? "real de Belo" : "de ejemplo"} conectada. Permiso: ${c.cuenta.permisos.operar ? "operar" : "solo mirar"}; la TRM de hoy es ${tasa(c.plan.trm.valor)}.`,
      cifra: tasa(c.plan.trm.valor),
    },
  ],
};

export const AGENTES: Agente[] = [cambio, gastos, impuestos, ahorro, seguridad, historial, prediccion, belo];

export type { ContextoAgentes };
