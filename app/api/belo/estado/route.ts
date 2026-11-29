import { estaConectado } from "@/lib/puertos/belo-oauth";

export const dynamic = "force-dynamic";

/** GET → si el modo real está activo y si la persona ya conectó su cuenta. No devuelve nada del token. */
export async function GET() {
  const activo = process.env.BELO_MODO === "mcp";
  return Response.json({ activo, conectado: activo && (estaConectado() || !!process.env.BELO_MCP_TOKEN) });
}
