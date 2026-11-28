import { manejar } from "@/lib/api";
import { getBelo } from "@/lib/puertos";

export const dynamic = "force-dynamic";

/** GET → la cuenta de Belo (saldos, rendimientos, alcancías, permisos). Simulada salvo que BELO_MODO=mcp. */
export async function GET() {
  return manejar(() => getBelo().leerCuenta());
}
