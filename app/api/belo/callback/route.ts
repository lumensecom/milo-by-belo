import { terminarConexion } from "@/lib/puertos/belo-oauth";

export const dynamic = "force-dynamic";

/** Belo devuelve aquí a la persona, con un código de un solo uso. Se cambia por el token y se guarda sin salir del servidor. */
export async function GET(req: Request) {
  if (process.env.BELO_MODO !== "mcp") return Response.json({ error: "El MCP real de Belo no está activado (BELO_MODO=mcp)." }, { status: 404 });
  const q = new URL(req.url).searchParams;
  if (q.get("error")) return Response.redirect(new URL("/?belo=no-autorizado", req.url), 302);
  const codigo = q.get("code");
  if (!codigo) return Response.json({ error: "Belo no devolvió ningún código." }, { status: 400 });
  try {
    await terminarConexion(codigo, q.get("state"));
    return Response.redirect(new URL("/?belo=conectado", req.url), 302);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No pude terminar el login con Belo." }, { status: 400 });
  }
}
