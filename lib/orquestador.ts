// MILO, EL ORQUESTADOR. Corre a los agentes, pasa lo que dicen por la capa de reglas y entrega a la persona solo lo que se puede mostrar.
// Requerimientos O1 a O8: docs/agentes/requerimientos.md. Puro: no hace red; el contexto se arma en lib/contexto-agentes.ts.
import { PRIORIDAD } from "../components/milo/eventos.ts";
import { AGENTES } from "./agentes/agentes.ts";
import { PROHIBIDO } from "./reglas-texto.ts";
import type { Agente, ContextoAgentes, EstadoAgente, EventoMilo, IdAgente, RespuestaAgente } from "./agentes/tipos.ts";

export interface Traza {
  agente: IdAgente;
  nombre: string;
  estado: EstadoAgente;
  duenio: string;
  resuelve: string;
  ms: number;
  eventos: number;
  error?: string;
  nota?: string;
}

export interface Bloqueo {
  agente: IdAgente;
  regla: string;
  motivo: string;
  mensaje: string;
}

export type EventoOrquestado = EventoMilo & { origen: IdAgente };

export interface ResultadoOrquestacion {
  eventos: EventoOrquestado[];
  trazas: Traza[];
  bloqueados: Bloqueo[];
  advertencias: string[];
  resumen: string;
}

export { PROHIBIDO };

export interface VeredictoRegla {
  ok: boolean;
  regla?: string;
  motivo?: string;
  advertencia?: string;
}

/** La capa de reglas sobre un evento. */
export function revisarEvento(e: EventoMilo): VeredictoRegla {
  // R1: una operación sin ficha no se muestra.
  if (e.tipo === "pide-aprobacion" && !e.aprobacion) return { ok: false, regla: "R1", motivo: "Pide aprobación sin ficha de la operación." };
  // R8 y R9.
  if (PROHIBIDO.test(e.mensaje) || (e.cifra && PROHIBIDO.test(e.cifra))) return { ok: false, regla: "R8/R9", motivo: "Promete el mejor día, una subida segura o un rendimiento." };
  // R12: una cifra por mensaje. No se descarta: queda la advertencia.
  const conCifra = !!e.cifra || /\d/.test(e.mensaje);
  if (!conCifra && e.tipo !== "trabajando") return { ok: true, advertencia: "R12: el mensaje no lleva una cifra." };
  return { ok: true };
}

const conLimite = <T,>(p: Promise<T> | T, ms: number): Promise<T> => {
  let t: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<T>((_, no) => {
    t = setTimeout(() => no(new Error(`Pasó el límite de ${ms / 1000} s.`)), ms);
  });
  // El temporizador se limpia apenas el agente responde, para no dejar uno vivo por agente en cada pedido.
  return Promise.race([Promise.resolve(p), limite]).finally(() => clearTimeout(t));
};

function normalizar(r: RespuestaAgente | EventoMilo[]): RespuestaAgente {
  return Array.isArray(r) ? { eventos: r } : r;
}

export async function orquestar(
  ctx: ContextoAgentes,
  agentes: Agente[] = AGENTES,
  opciones: { limiteMs?: number; max?: number } = {},
): Promise<ResultadoOrquestacion> {
  const limite = opciones.limiteMs ?? 5000;
  const max = opciones.max ?? 8; // O6: como máximo 8 eventos
  const trazas: Traza[] = [];
  const bloqueados: Bloqueo[] = [];
  const advertencias: string[] = [];
  const todos: EventoOrquestado[] = [];

  // O1: todos en paralelo; una falla no frena a los demás.
  await Promise.all(
    agentes.map(async (a) => {
      const t0 = Date.now();
      const base = { agente: a.id, nombre: a.nombre, estado: a.estado, duenio: a.duenio, resuelve: a.resuelve };
      try {
        const r = normalizar(await conLimite(a.ejecutar(ctx), limite));
        let aceptados = 0;
        for (const e of r.eventos) {
          const v = revisarEvento(e);
          if (!v.ok) {
            bloqueados.push({ agente: a.id, regla: v.regla ?? "?", motivo: v.motivo ?? "", mensaje: e.mensaje });
            continue;
          }
          if (v.advertencia) advertencias.push(`${a.nombre}: ${v.advertencia}`);
          todos.push({ ...e, origen: a.id });
          aceptados++;
        }
        trazas.push({ ...base, ms: Date.now() - t0, eventos: aceptados, nota: r.nota });
      } catch (err) {
        trazas.push({ ...base, ms: Date.now() - t0, eventos: 0, error: err instanceof Error ? err.message : "Falló." });
      }
    }),
  );

  // O6: por urgencia, sin duplicados, hasta el máximo.
  const visto = new Set<string>();
  const unicos = todos.filter((e) => {
    const k = `${e.agente}|${e.tipo}|${e.mensaje}`;
    if (visto.has(k)) return false;
    visto.add(k);
    return true;
  });
  const orden = new Map(agentes.map((a, i) => [a.id, i]));
  unicos.sort((x, y) => PRIORIDAD[y.tipo] - PRIORIDAD[x.tipo] || (orden.get(x.origen) ?? 0) - (orden.get(y.origen) ?? 0));
  const eventos = unicos.slice(0, max);
  // R13: lo simulado se dice. El aviso del agente Belo (cuenta de ejemplo o real) tiene prioridad baja,
  // pero no puede quedar fuera por el máximo: si se cortó, reemplaza al último evento.
  const avisoCuenta = unicos.find((e) => e.origen === "belo");
  if (avisoCuenta && max > 0 && !eventos.includes(avisoCuenta)) {
    eventos[Math.min(eventos.length, max) - 1] = avisoCuenta;
  }
  // La predicción también tiene su lugar: es de las de menor urgencia y el máximo la dejaba siempre fuera, aunque lo que
  // dice es justo su prueba («acierta 46 % frente a 55 %: no la uso para decidir»). Reemplaza al último evento que no sea
  // el aviso de cuenta, y solo si hay más de un lugar: con max 1, manda lo más urgente.
  const avisoPrediccion = unicos.find((e) => e.origen === "prediccion");
  if (avisoPrediccion && max > 1 && !eventos.includes(avisoPrediccion)) {
    let i = Math.min(eventos.length, max) - 1;
    while (i >= 0 && eventos[i] === avisoCuenta) i--;
    if (i >= 0) eventos[i] = avisoPrediccion;
  }

  trazas.sort((x, y) => (orden.get(x.agente) ?? 0) - (orden.get(y.agente) ?? 0));
  const fallaron = trazas.filter((t) => t.error).length;
  const resumen = `Milo coordinó ${agentes.length} agentes: ${eventos.length} eventos para mostrar, ${bloqueados.length} bloqueados por las reglas y ${fallaron} con falla.`;
  return { eventos, trazas, bloqueados, advertencias, resumen };
}
