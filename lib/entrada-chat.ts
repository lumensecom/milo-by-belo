// Lo que el navegador manda a Milo, validado y recortado. Es un límite del sistema: nada de lo que llega
// por aquí se confía. Lo usan las dos rutas de conversación (/api/chat y /api/conversar); vive en lib/ porque
// una ruta de Next no puede exportar ayudantes, y copiarlo en las dos dejaría dos validaciones que se separan.
import type { ContextoChat, TurnoChat } from "./agente-chat.ts";

/** Lo que cabe en una conversación de demo. Más que esto, se corta por el final. */
const MAX_TURNOS = 12;
const MAX_LARGO = 600;

export interface Hallazgo {
  mensaje: string;
  cifra?: string;
}

export interface EntradaChat {
  entrada: string;
  contexto: ContextoChat;
  antes: TurnoChat[];
  hallazgos: Hallazgo[];
}

const numeroOcero = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const numeroOnulo = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function limpiarContexto(v: unknown): ContextoChat {
  const c = (v ?? {}) as Record<string, unknown>;
  const insight = c.insight as Record<string, unknown> | null | undefined;
  return {
    pagoUsd: numeroOcero(c.pagoUsd),
    aPesosUsd: numeroOcero(c.aPesosUsd),
    impuestosUsd: numeroOcero(c.impuestosUsd),
    libresUsd: numeroOcero(c.libresUsd),
    compra: numeroOnulo(c.compra),
    trm: numeroOnulo(c.trm),
    costoCop: numeroOnulo(c.costoCop),
    rendimientoAnualPct: numeroOnulo(c.rendimientoAnualPct),
    bonoCampanaPct: numeroOnulo(c.bonoCampanaPct),
    insight:
      insight && typeof insight.titulo === "string" && typeof insight.cifra === "string"
        ? { titulo: insight.titulo, cifra: insight.cifra }
        : null,
  };
}

function limpiarAntes(v: unknown): TurnoChat[] {
  if (!Array.isArray(v)) return [];
  const turnos: TurnoChat[] = [];
  for (const t of v.slice(-MAX_TURNOS)) {
    if (typeof t !== "object" || t === null) continue;
    const { de, texto } = t as Record<string, unknown>;
    if ((de !== "yo" && de !== "milo") || typeof texto !== "string" || !texto.trim()) continue;
    turnos.push({ de, texto: texto.slice(0, MAX_LARGO) });
  }
  return turnos;
}

/** Lo que los agentes encontraron, recortado a lo que el modelo necesita leer. */
function limpiarHallazgos(v: unknown): Hallazgo[] {
  if (!Array.isArray(v)) return [];
  const limpios: Hallazgo[] = [];
  for (const h of v.slice(0, 12)) {
    if (typeof h !== "object" || h === null) continue;
    const { mensaje, cifra } = h as Record<string, unknown>;
    if (typeof mensaje !== "string" || !mensaje.trim()) continue;
    limpios.push({ mensaje: mensaje.slice(0, 400), cifra: typeof cifra === "string" ? cifra.slice(0, 80) : undefined });
  }
  return limpios;
}

/** Valida el cuerpo de una petición de conversación. Devuelve null si falta la pregunta. */
export function leerEntrada(cuerpo: unknown): EntradaChat | null {
  const { entrada, contexto, antes, hallazgos } = (cuerpo ?? {}) as Record<string, unknown>;
  if (typeof entrada !== "string" || !entrada.trim()) return null;
  return {
    entrada: entrada.slice(0, MAX_LARGO),
    contexto: limpiarContexto(contexto),
    antes: limpiarAntes(antes),
    hallazgos: limpiarHallazgos(hallazgos),
  };
}
