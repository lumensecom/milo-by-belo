import { sintetizar } from "@/lib/milo-audio";
import type { DatosVoz, Momento } from "@/lib/milo-voz";

export const dynamic = "force-dynamic";

const MOMENTOS: Momento[] = [
  "bienvenida",
  "pago-llego",
  "ficha",
  "plan",
  "tope",
  "aprobacion",
  "deriva",
  "link-vencido",
  "aprobado",
  "recibo",
  "insight",
  "garantias",
  "mi-plata",
  "recorrido",
];

function esMomento(valor: string | null): valor is Momento {
  return valor !== null && (MOMENTOS as string[]).includes(valor);
}

/**
 * GET /api/voz?momento=ficha&tasa=$3.492&frenteTrm=1,64 %
 *
 * Devuelve a Milo diciendo ese momento, en mp3. Si no hay llave de voz configurada responde 204:
 * la app debe seguir mostrando el texto igual. No mueve plata ni toca la cuenta.
 */
export async function GET(peticion: Request) {
  const params = new URL(peticion.url).searchParams;
  const momento = params.get("momento");

  if (!esMomento(momento)) {
    return Response.json({ error: "Falta el momento o no es uno de los que Milo dice." }, { status: 400 });
  }

  const datos: DatosVoz = {
    usd: params.get("usd") ?? undefined,
    pesos: params.get("pesos") ?? undefined,
    tasa: params.get("tasa") ?? undefined,
    frenteTrm: params.get("frenteTrm") ?? undefined,
    tope: params.get("tope") ?? undefined,
    cifra: params.get("cifra") ?? undefined,
    texto: params.get("texto") ?? undefined,
  };

  const clip = await sintetizar(momento, datos);
  // Sin llave o con Sol caído: 204 y la app se queda solo con el texto.
  if (!clip) return new Response(null, { status: 204 });

  // El cuerpo va tal cual llega de Sol: el navegador empieza a reproducir con los primeros bytes
  // en vez de esperar el archivo entero. En una conversación hablada eso se nota.
  return new Response(clip.audio, {
    headers: {
      "Content-Type": clip.tipo,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
