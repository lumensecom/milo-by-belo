import { NoImplementado } from "./puertos/tipos.ts";

/** Envuelve una ruta: si el puerto todavía no está implementado, responde 501 con un mensaje claro en vez de romper. */
export async function manejar(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn());
  } catch (e) {
    if (e instanceof NoImplementado) return Response.json({ error: e.message, noImplementado: true }, { status: 501 });
    return Response.json({ error: e instanceof Error ? e.message : "Error inesperado." }, { status: 500 });
  }
}
