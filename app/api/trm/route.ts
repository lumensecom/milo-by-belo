import { historialTrmWeb, trmDelArchivo } from "@/lib/trm";

export const dynamic = "force-dynamic";

/**
 * GET /api/trm?desde=2021-01-01&formato=json|csv
 * El historial diario de la TRM oficial (datos.gov.co) para entrenar y probar modelos. En vivo si responde; si no, el archivo del repo.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(q.get("desde") ?? "") ? q.get("desde")! : "2021-01-01";
  let puntos = trmDelArchivo(desde);
  let fuente: "api" | "archivo" = "archivo";
  const vivo = await historialTrmWeb(desde);
  if (vivo.fuente === "api" && vivo.puntos.length >= puntos.length) {
    puntos = vivo.puntos;
    fuente = "api";
  }
  if (q.get("formato") === "csv") {
    const csv = "fecha,trm\n" + puntos.map((p) => `${p.fecha},${p.valor}`).join("\n") + "\n";
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "x-fuente": fuente } });
  }
  return Response.json({
    fuente,
    unidad: "COP por USD",
    nota: "La TRM es un promedio de las operaciones del día anterior: sus movimientos de un día pueden ser un artefacto del promedio.",
    n: puntos.length,
    puntos,
  });
}
