// Aviso de «día raro»: la TRM de hoy frente a su promedio de los 20 datos anteriores.
// Es informativo: un día raro no dice qué va a pasar mañana (ver la evaluación de viabilidad).
import type { AvisoDia, PuntoTrm } from "./tipos.ts";
import { pct, tasa } from "./formato.ts";

const VENTANA = 20;
/** Un día es raro si su diferencia con el promedio está en el 10% más extremo del historial. */
const PERCENTIL_RARO = 0.9;
/** Si el historial es corto, se usa este umbral fijo. */
const UMBRAL_FIJO_PCT = 2;

function desviaciones(historial: PuntoTrm[]): number[] {
  const out: number[] = [];
  for (let i = VENTANA; i < historial.length; i++) {
    let s = 0;
    for (let j = i - VENTANA; j < i; j++) s += historial[j].valor;
    const prom = s / VENTANA;
    out.push((historial[i].valor / prom - 1) * 100);
  }
  return out;
}

/**
 * Analiza el último dato del historial (ordenado del más viejo al más nuevo).
 * Devuelve null si hay menos de 21 datos.
 */
export function analizarDia(historial: PuntoTrm[]): AvisoDia | null {
  if (historial.length <= VENTANA) return null;
  const devs = desviaciones(historial);
  const hoy = historial[historial.length - 1];
  const dev = devs[devs.length - 1];
  const previos = historial.slice(-VENTANA - 1, -1);
  const promedio = previos.reduce((a, p) => a + p.valor, 0) / VENTANA;

  const abs = devs.map(Math.abs).sort((a, b) => a - b);
  const umbral = abs.length >= 60 ? abs[Math.floor(PERCENTIL_RARO * (abs.length - 1))] : UMBRAL_FIJO_PCT;
  const frecuencia = (abs.filter((x) => x >= Math.abs(dev)).length / abs.length) * 100;
  const raro = Math.abs(dev) >= umbral;
  const sentido = !raro ? "normal" : dev > 0 ? "alto" : "bajo";

  let texto: string;
  const dif = `${pct(Math.abs(dev))} ${dev >= 0 ? "más alto" : "más bajo"} que su promedio de los últimos 20 días (${tasa(promedio)})`;
  if (sentido === "alto") {
    // «Día raro» es el lado malo; cuando el dólar está alto, Milo lo llama «día bueno» (sticker «¡Día bueno!»).
    texto = `Hoy es un día bueno para cambiar: el dólar está ${dif}. Pasa en ${pct(frecuencia, 0)} de los días. Si necesitas pesos, hoy rinden más, pero nadie sabe si va a seguir subiendo.`;
  } else if (sentido === "bajo") {
    texto = `Hoy es un día raro: el dólar está ${dif}. Pasa en ${pct(frecuencia, 0)} de los días. Si no necesitas los pesos ya, puedes cambiar solo lo urgente y esperar el resto. No es seguro que suba.`;
  } else {
    texto = `Hoy es un día normal: el dólar está ${dif}.`;
  }
  return {
    fecha: hoy.fecha,
    trm: hoy.valor,
    promedio20: promedio,
    desviacionPct: dev,
    frecuenciaPct: frecuencia,
    raro,
    sentido,
    texto,
  };
}
