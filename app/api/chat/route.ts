import { dirDe, permitir } from "@/lib/limite-uso";
import { responderConModelo } from "@/lib/agente-chat";
import { leerEntrada } from "@/lib/entrada-chat";

export const dynamic = "force-dynamic";

/**
 * POST /api/chat  { entrada, contexto, antes?, hallazgos? }
 *
 * Milo responde con el modelo, de una sola vez (es la que usa el chat y el modo voz). Si el modelo no está o
 * falla, cae en la versión por palabras clave y responde igual. Las cifras salen del código, nunca del modelo.
 * No mueve dinero ni aprueba nada.
 */
export async function POST(peticion: Request) {
  if (!permitir(`chat:${dirDe(peticion)}`, 12)) {
    return Response.json({ texto: "Vamos muy rápido. Dame unos segundos y vuelve a preguntar." }, { status: 429, headers: { "Retry-After": "30" } });
  }
  let cuerpo: unknown;
  try {
    cuerpo = await peticion.json();
  } catch {
    return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });
  }

  const datos = leerEntrada(cuerpo);
  if (!datos) return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });

  const respuesta = await responderConModelo(datos.entrada, datos.contexto, datos.antes, datos.hallazgos);
  // `guarda` es solo diagnóstico (por qué se descartó lo que dijo el modelo): va en una cabecera, no a la pantalla.
  const { guarda, ...visible } = respuesta;
  return Response.json(visible, guarda ? { headers: { "x-milo-guarda": guarda } } : undefined);
}
