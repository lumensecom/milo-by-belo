import { manejar } from "@/lib/api";
import { getBelo } from "@/lib/puertos";

export const dynamic = "force-dynamic";

/** POST { id } → deja la operación «esperando aprobación» en Belo. Milo nunca aprueba: la aprueba la persona. */
export async function POST(req: Request) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id) return Response.json({ error: "Falta el id de la cotización." }, { status: 400 });
  return manejar(() => getBelo().confirmarSwap(id));
}

/** GET ?id=… → en qué va la operación (esperando-aprobacion, exitosa, fallida, vencida). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "Falta el id." }, { status: 400 });
  return manejar(() => getBelo().estadoOperacion(id));
}
