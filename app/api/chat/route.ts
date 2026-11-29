import { responderConModelo } from "@/lib/agente-chat";
import { leerEntrada } from "@/lib/entrada-chat";

export const dynamic = "force-dynamic";

/**
 * POST /api/chat  { entrada, contexto, antes?, hallazgos? }
 *
 * Milo responde con el modelo, de una sola vez (es la que usa el chat escrito). Si el modelo no está o falla,
 * cae en la versión por palabras clave y responde igual. Las cifras salen del código, nunca del modelo.
 * No mueve dinero ni aprueba nada. La versión que habla frase por frase es /api/conversar.
 */
export async function POST(peticion: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await peticion.json();
  } catch {
    return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });
  }

  const datos = leerEntrada(cuerpo);
  if (!datos) return Response.json({ texto: "No entendí la pregunta." }, { status: 400 });

  return Response.json(await responderConModelo(datos.entrada, datos.contexto, datos.antes, datos.hallazgos));
}
