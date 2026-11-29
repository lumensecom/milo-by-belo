import { iniciarConexion } from "@/lib/puertos/belo-oauth";

export const dynamic = "force-dynamic";

/** GET → manda a la persona al login de Belo. Solo en local y con BELO_MODO=mcp. */
export async function GET(req: Request) {
  if (process.env.BELO_MODO !== "mcp") return Response.json({ error: "El MCP real de Belo no está activado (BELO_MODO=mcp)." }, { status: 404 });
  try {
    const destino = await iniciarConexion();
    return Response.redirect(destino ?? new URL("/?belo=conectado", req.url), 302);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "No pude empezar el login con Belo." }, { status: 400 });
  }
}
