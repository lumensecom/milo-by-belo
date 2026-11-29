// La voz de Milo, en audio. Capa sobre lib/milo-voz.ts: el texto lo escribe `voz()`, aquí solo se sintetiza.
//
// Proveedor: Sol (https://api.buildsol.ai), text-to-speech con acentos de América Latina.
// La llave vive en SOL_API_KEY, del lado servidor. Nunca va en el bundle del navegador ni en el repo:
// esta función corre en una ruta de app/api, nunca en un componente.
//
// Si no hay llave, `sintetizar` devuelve null y la app sigue mostrando el texto. La voz es un extra,
// nunca un requisito: la demo no se rompe sin ella.
import { voz, type DatosVoz, type Momento } from "./milo-voz.ts";

/** Voz elegida para Milo: masculina joven, dicción neutra para toda la región. */
export const VOZ_MILO = "v_rrp36wbxq2f3u7";

/** Emoción de Sol para cada momento. Se escribe dentro del texto, entre corchetes, y cuenta como caracteres. */
const EMOCION: Record<Momento, string> = {
  bienvenida: "cálido",
  "pago-llego": "emocionado",
  ficha: "normal",
  plan: "normal",
  tope: "tranquilo",
  aprobacion: "cálido",
  deriva: "tranquilo",
  "link-vencido": "tranquilo",
  aprobado: "feliz",
  recibo: "normal",
  insight: "curioso",
  garantias: "cálido",
  "mi-plata": "normal",
  recorrido: "normal",
};

export interface OpcionesAudio {
  /** 0.5 a 2.0. Por debajo de 1 Milo suena pesado; por encima de 1.1, atropellado. */
  velocidad?: number;
  /** mp3 pesa menos y basta para la web; wav solo si hay que editar el clip. */
  formato?: "mp3" | "wav";
}

/**
 * Convierte un momento de Milo en audio. Devuelve los bytes del clip, o null si no hay llave
 * o si Sol falló: quien llama debe seguir mostrando el texto igual.
 *
 * Solo para el servidor (rutas de app/api). Nunca importar desde un componente de cliente.
 */
export async function sintetizar(
  momento: Momento,
  datos: DatosVoz = {},
  opciones: OpcionesAudio = {},
): Promise<{ audio: ReadableStream<Uint8Array>; tipo: string; texto: string } | null> {
  const llave = process.env.SOL_API_KEY;
  if (!llave) return null;

  const { dice } = voz(momento, datos);
  const texto = `[${EMOCION[momento]}] ${dice}`;
  const formato = opciones.formato ?? "mp3";

  try {
    const respuesta = await fetch("https://api.buildsol.ai/v1/text-to-speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${llave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: texto,
        voice_id: VOZ_MILO,
        speed: opciones.velocidad ?? 1.0,
        output_format: formato,
      }),
    });

    // Sol responde JSON cuando falla antes de mandar audio, y en ese caso no cobra.
    if (!respuesta.ok || !respuesta.body) return null;

    // El cuerpo se devuelve sin leerlo entero: así el navegador empieza a reproducir con los primeros
    // bytes en vez de esperar el archivo completo. Sobre una frase son uno o dos segundos menos.
    return {
      audio: respuesta.body,
      tipo: formato === "wav" ? "audio/wav" : "audio/mpeg",
      texto: dice,
    };
  } catch {
    // Sin red o Sol caído: la app sigue con el texto.
    return null;
  }
}

/** Cuántos caracteres cuesta un momento. Sol cobra uno por carácter, etiquetas incluidas. */
export function costoEnCaracteres(momento: Momento, datos: DatosVoz = {}): number {
  return `[${EMOCION[momento]}] ${voz(momento, datos).dice}`.length;
}
