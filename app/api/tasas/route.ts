import { tasasContraCop } from "@/lib/tasas";

export const dynamic = "force-dynamic";

/** GET → las tasas de cambio de Belo frente al peso colombiano (COLt), como en el inicio de su app. Sin login; no mueve plata. */
export async function GET() {
  const tasas = await tasasContraCop();
  if (!tasas) return Response.json({ error: "No pude leer las tasas de Belo ahora." }, { status: 502 });
  return Response.json({ moneda: "COLt", fuente: "https://api.belo.app/public/price", tasas });
}
