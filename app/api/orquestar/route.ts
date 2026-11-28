import { manejar } from "@/lib/api";
import { contextoDe } from "@/lib/contexto-agentes";
import { orquestar } from "@/lib/orquestador";

export const dynamic = "force-dynamic";

/** GET → Milo corre a todos sus agentes con los valores por defecto y devuelve los eventos que se pueden mostrar, la traza de cada agente y lo que las reglas bloquearon. */
export async function GET() {
  return manejar(async () => orquestar(await contextoDe()));
}

/** POST { pagoUsd, gastosCop, impuestosPct, topeUsd } → lo mismo, para el pago que se indique. */
export async function POST(req: Request) {
  const cuerpo = await req.json().catch(() => ({}));
  return manejar(async () => orquestar(await contextoDe(cuerpo ?? {})));
}
