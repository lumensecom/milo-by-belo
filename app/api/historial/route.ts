import { insightsDe, movimientosDeEjemplo } from "@/lib/historial";
import { insightsReales, movimientosRealesConCosto } from "@/lib/historial-real";
import { getBelo } from "@/lib/puertos";
import { trmDelArchivo } from "@/lib/trm";

export const dynamic = "force-dynamic";

/**
 * GET → los cambios de la cuenta con lo que costó cada uno frente a la TRM de su día.
 * Con el MCP real y al menos un cambio hecho, son los REALES. Si no hay ninguno (o no hay conexión), son de ejemplo y se dice.
 */
export async function GET() {
  const belo = getBelo();
  if (belo.modo === "mcp") {
    try {
      const reales = movimientosRealesConCosto(await belo.listarMovimientos(), trmDelArchivo("2021-01-01"));
      if (reales.length > 0) {
        return Response.json({
          simulado: false,
          real: true,
          aviso: "Son cambios de tu cuenta de belo. La TRM de cada fecha es la oficial.",
          movimientos: reales,
          insights: insightsReales(reales),
        });
      }
    } catch {
      // sin conexión con belo: se muestran los de ejemplo, diciéndolo
    }
  }
  const movimientos = movimientosDeEjemplo();
  return Response.json({
    simulado: true,
    real: false,
    aviso:
      belo.modo === "mcp"
        ? "Tu cuenta todavía no tiene cambios: estos son de ejemplo, con montos inventados."
        : "Movimientos de ejemplo: los montos están inventados. La TRM de cada fecha y la cuenta de cuánto costó cada cambio son reales.",
    movimientos,
    insights: insightsDe(movimientos),
  });
}
