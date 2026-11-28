import { calcularPlan } from "@/lib/plan";

export const dynamic = "force-dynamic";

/** POST { pagoUsd, gastosCop, impuestosPct, topeUsd } → el plan del pago con las cifras de hoy. No mueve plata. */
export async function POST(req: Request) {
  const cuerpo = await req.json().catch(() => ({}));
  return Response.json(await calcularPlan(cuerpo ?? {}));
}

/** GET → el plan con los valores por defecto (US$1.500, $2,5 M de gastos, 20 % de impuestos). */
export async function GET() {
  return Response.json(await calcularPlan());
}
