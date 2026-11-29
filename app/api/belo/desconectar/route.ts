import { desconectar } from "@/lib/puertos/belo-oauth";

export const dynamic = "force-dynamic";

/** POST → borra el login guardado en este computador. Para cortar el acceso en Belo mismo, hay que quitarlo allá. */
export async function POST() {
  if (process.env.BELO_MODO !== "mcp") return Response.json({ error: "El MCP real de Belo no está activado." }, { status: 404 });
  desconectar();
  return Response.json({ conectado: false });
}
