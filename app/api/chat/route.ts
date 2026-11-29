import { responderConModelo, type ContextoChat, type TurnoChat } from "@/lib/agente-chat";

export const dynamic = "force-dynamic";

/** Lo que cabe en una conversación de demo. Más que esto, se corta por el final. */
const MAX_TURNOS = 12;
const MAX_LARGO = 600;

function numeroOcero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function numeroOnulo(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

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
function limpiarHallazgos(v: unknown): { mensaje: string; cifra?: string }[] {
  if (!Array.isArray(v)) return [];
  const limpios: { mensaje: string; cifra?: string }[] = [];
  for (const h of v.slice(0, 12)) {
    if (typeof h !== "object" || h === null) continue;
    const { mensaje, cifra } = h as Record<string, unknown>;
    if (typeof mensaje !== "string" || !mensaje.trim()) continue;
    limpios.push({ mensaje: mensaje.slice(0, 400), cifra: typeof cifra === "string" ? cifra.slice(0, 80) : undefined });
  }
  return limpios;
}

/**
 * POST /api/chat  { entrada, contexto, antes?, hallazgos? }
 *
 * Milo responde con el modelo. Si el modelo no está o falla, cae en la versión por palabras clave
 * y responde igual. Las cifras salen del código, nunca del modelo. No mueve dinero ni aprueba nada.
 */
export async function POST(peticion: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await peticion.json();
  } catch {
    return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });
  }

  const { entrada, contexto, antes, hallazgos } = (cuerpo ?? {}) as Record<string, unknown>;
  if (typeof entrada !== "string" || !entrada.trim()) {
    return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });
  }

  const respuesta = await responderConModelo(
    entrada.slice(0, MAX_LARGO),
    limpiarContexto(contexto),
    limpiarAntes(antes),
    limpiarHallazgos(hallazgos),
  );
  return Response.json(respuesta);
}
