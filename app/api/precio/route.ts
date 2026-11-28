import { precioBelo } from "@/agents/decision/src/precios-belo";
import { hoyIso } from "@/agents/decision/src/formato";
import { historialTrmWeb, trmVigente } from "@/lib/trm";

export const dynamic = "force-dynamic";

/** GET → el precio publicado de Belo (USDT → COLt) frente a la TRM de hoy. Sin login; no mueve plata. */
export async function GET() {
  const hoy = hoyIso();
  const { puntos, fuente } = await historialTrmWeb("2025-01-01");
  const trm = trmVigente(puntos, hoy);
  const precio = await precioBelo("USDT/COLt");
  const frenteATrmPct = precio ? (1 - precio.compra / trm.valor) * 100 : null;
  return Response.json({
    hoy,
    trm: { valor: trm.valor, desde: trm.fecha, fuente },
    precioBelo: precio,
    /** % por debajo de la TRM al que Belo te compra el dólar digital. */
    frenteATrmPct,
    fuentePrecio: "https://api.belo.app/public/price",
    nota: "Es el precio publicado; la cotización final del MCP de Belo puede variar un poco.",
  });
}
