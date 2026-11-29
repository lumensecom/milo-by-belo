import { dirDe, permitir } from "@/lib/limite-uso";
import { revisarTexto } from "@/lib/reglas-texto";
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

  // La voz de Milo solo dice lo que la app arma: las cifras cortas se aceptan con su forma y el texto libre pasa por las reglas.
  // Un enlace armado a mano no puede ponerle a Milo palabras que prometen o aconsejan.
  const invalidos: string[] = [];
  const cifra = (k: string) => {
    const v = params.get(k);
    if (v === null) return undefined;
    if (/^[\d.,\s$%US−+-]{1,24}$/.test(v)) return v;
    invalidos.push(k);
    return undefined;
  };
  const texto = params.get("texto") ?? undefined;
  if (texto !== undefined && (texto.length > 420 || /https?:|www\.|[<>{}]/.test(texto) || !revisarTexto(texto).ok)) {
    return Response.json({ error: "Ese texto no lo dice Milo." }, { status: 400 });
  }
  const datosCifras = { usd: cifra("usd"), pesos: cifra("pesos"), tasa: cifra("tasa"), frenteTrm: cifra("frenteTrm"), tope: cifra("tope"), cifra: cifra("cifra") };
  if (invalidos.length) return Response.json({ error: "Esos datos no son cifras." }, { status: 400 });
  if (!permitir(`voz:${dirDe(peticion)}`, 30)) return new Response(null, { status: 429, headers: { "Retry-After": "30" } });

  const datos: DatosVoz = { ...datosCifras, texto };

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
