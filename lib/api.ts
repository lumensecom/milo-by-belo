import { NoConectado } from "./puertos/belo-oauth.ts";
import { ErrorEntrada, NoImplementado } from "./puertos/tipos.ts";

/** Envuelve una ruta: si el puerto todavía no está implementado, responde 501; si el pedido trae algo inválido, 400/404 con el motivo. */
export async function manejar(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn());
  } catch (e) {
    if (e instanceof ErrorEntrada) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof NoConectado) return Response.json({ error: e.message, noConectado: true, conectar: "/api/belo/conectar" }, { status: 401 });
    if (e instanceof NoImplementado) return Response.json({ error: e.message, noImplementado: true }, { status: 501 });
    return Response.json({ error: e instanceof Error ? e.message : "Error inesperado." }, { status: 500 });
  }
}
