// Banco de pruebas para el modelo de predicción (Santiago B).
// Prueba «hacia adelante»: para cada día se le da al modelo SOLO el historial hasta ese día y se compara su dirección con lo que pasó
// `horizonteDias` después. Se mide contra el azar y contra la clase que más se repite. Si no le gana, Milo no lo usa.
import type { PuntoTrm } from "../../agents/decision/src/tipos.ts";
import type { PuertoPrediccion } from "../puertos/tipos.ts";

export interface Evaluacion {
  modelo: string;
  horizonteDias: number;
  /** Días evaluados en los que el modelo se atrevió a predecir una dirección. */
  n: number;
  /** % de esos días en que acertó la dirección. null si no predijo ninguna. */
  aciertoPct: number | null;
  /** Qué parte de los días evaluados el modelo se atrevió a predecir (0 a 100). */
  coberturaPct: number;
  /** % de acierto que tendría «siempre la dirección que más se repitió». Es la vara que hay que superar. */
  baselineMayoriaPct: number;
  /** Lo mínimo que exige Milo para usar la predicción (agents/decision, aciertoMinimoPct por defecto). */
  minimoPct: number;
  /** true si el acierto supera el mínimo y la vara de la mayoría, con suficientes días. */
  usable: boolean;
  nota: string;
}

const UMBRAL_ESTABLE_PCT = 0.1;

export async function evaluarModelo(
  modelo: PuertoPrediccion,
  puntos: PuntoTrm[],
  horizonteDias: number,
  opciones: { ultimosDias?: number; minimoPct?: number; minimoN?: number } = {},
): Promise<Evaluacion> {
  const ultimos = opciones.ultimosDias ?? 730;
  const minimoPct = opciones.minimoPct ?? 55;
  const minimoN = opciones.minimoN ?? 100;
  const ini = Math.max(60, puntos.length - horizonteDias - ultimos);
  let evaluados = 0;
  let predichos = 0;
  let aciertos = 0;
  let sube = 0;
  let baja = 0;
  for (let i = ini; i < puntos.length - horizonteDias; i++) {
    const hoy = puntos[i].valor;
    const despues = puntos[i + horizonteDias].valor;
    const cambio = ((despues - hoy) / hoy) * 100;
    const real = Math.abs(cambio) < UMBRAL_ESTABLE_PCT ? "estable" : cambio > 0 ? "sube" : "baja";
    evaluados++;
    if (real === "sube") sube++;
    if (real === "baja") baja++;
    const p = await modelo.predecir(puntos.slice(0, i + 1), horizonteDias);
    if (!p || p.direccion === "estable") continue;
    predichos++;
    if (p.direccion === real) aciertos++;
  }
  const aciertoPct = predichos ? (aciertos / predichos) * 100 : null;
  const baselineMayoriaPct = sube + baja ? (Math.max(sube, baja) / (sube + baja)) * 100 : 50;
  const usable = aciertoPct != null && predichos >= minimoN && aciertoPct >= minimoPct && aciertoPct > baselineMayoriaPct;
  return {
    modelo: modelo.nombre,
    horizonteDias,
    n: predichos,
    aciertoPct,
    coberturaPct: evaluados ? (predichos / evaluados) * 100 : 0,
    baselineMayoriaPct,
    minimoPct,
    usable,
    nota: usable
      ? "Le gana a la clase mayoritaria y pasa el mínimo: Milo puede usarlo como una señal más, con su nivel de acierto a la vista."
      : "No supera la vara: Milo no usa esta predicción. La TRM es un promedio del día anterior, así que su correlación de un día puede ser un artefacto.",
  };
}
