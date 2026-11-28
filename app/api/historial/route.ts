import { insightsDe, movimientosDeEjemplo } from "@/lib/historial";

export const dynamic = "force-dynamic";

/** GET → los movimientos de EJEMPLO y los insights que sacaría el agente de Historial. Los montos están inventados. */
export async function GET() {
  const movimientos = movimientosDeEjemplo();
  return Response.json({
    simulado: true,
    aviso: "Movimientos de ejemplo: los montos están inventados. La TRM de cada fecha y la cuenta de cuánto costó cada cambio son reales.",
    movimientos,
    insights: insightsDe(movimientos),
  });
}
