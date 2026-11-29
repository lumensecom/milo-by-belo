import { manejar } from "@/lib/api";
import { ErrorEntrada, getBelo } from "@/lib/puertos";

export const dynamic = "force-dynamic";

/** POST { usd } → cotización de USDT → COLt. No mueve plata: la cotización vence a los 15 minutos. */
export async function POST(req: Request) {
  const { usd } = (await req.json().catch(() => ({}))) as { usd?: unknown };
  const monto = typeof usd === "number" || typeof usd === "string" ? Number(usd) : NaN;
  if (!Number.isFinite(monto) || monto < 1 || monto > 20_000) {
    return Response.json({ error: "El monto tiene que ser de al menos 1 dólar y hasta 20.000 dólares." }, { status: 400 });
  }
  return manejar(async () => {
    const belo = getBelo();
    // No se cotiza más de lo que hay: la cotización tiene que poder aprobarse.
    const cuenta = await belo.leerCuenta();
    const saldo = cuenta.saldos.find((s) => s.moneda === "USDT")?.monto ?? 0;
    if (monto > saldo) {
      throw new ErrorEntrada(`Tu saldo es de ${saldo.toLocaleString("es-CO", { maximumFractionDigits: 2 })} dólares digitales: no puedo cotizar más que eso.`);
    }
    return belo.cotizarSwap(Math.round(monto * 100) / 100);
  });
}
