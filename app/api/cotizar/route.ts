import { manejar } from "@/lib/api";
import { getBelo } from "@/lib/puertos";

export const dynamic = "force-dynamic";

/** POST { usd } → cotización de USDT → COLt. No mueve plata: la cotización vence a los 15 minutos. */
export async function POST(req: Request) {
  const { usd } = (await req.json().catch(() => ({}))) as { usd?: number };
  const monto = Number(usd);
  if (!Number.isFinite(monto) || monto <= 0 || monto > 20_000) {
    return Response.json({ error: "El monto tiene que ser mayor que 0 y hasta 20.000 dólares." }, { status: 400 });
  }
  return manejar(() => getBelo().cotizarSwap(monto));
}
