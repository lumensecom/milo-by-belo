// Modelo de Santiago B (rama modelo_r, models/Taza/main.py), portado a TypeScript para que corra en la app y pase por el banco de pruebas.
//
// Es su misma cuenta: una recta y = a + b·t ajustada por mínimos cuadrados sobre TODA la serie que se le dé (t = 0, 1, …, n−1) y
// extrapolada `horizonteDias` hacia adelante. El script de Python sigue en models/Taza como referencia; esto da el mismo número
// con la misma serie (pruebas en tests/prediccion.test.ts).
//
// Cómo la usa Milo: se compara el valor extrapolado con el último dato y de ahí sale la dirección. Si el banco de pruebas
// (evaluar.ts) dice que no le gana a la dirección que más se repite, Milo no la muestra: es la regla de predicción honesta.
import type { Prediccion, PuntoTrm } from "../../agents/decision/src/tipos.ts";
import type { PuertoPrediccion } from "../puertos/tipos.ts";

const UMBRAL_PCT = 0.1;

/** El valor que la recta de mínimos cuadrados da `diasAdelante` días después del último dato (1 = mañana). */
export function extrapolarRecta(valores: number[], diasAdelante: number): number | null {
  const n = valores.length;
  if (n === 0) return null;
  if (n === 1 || diasAdelante <= 0) return valores[n - 1];
  const sumT = (n * (n - 1)) / 2;
  const sumT2 = ((n - 1) * n * (2 * n - 1)) / 6;
  const sumY = valores.reduce((s, y) => s + y, 0);
  let sumTY = 0;
  for (let i = 0; i < n; i++) sumTY += i * valores[i];
  const den = n * sumT2 - sumT * sumT;
  const pendiente = den === 0 ? 0 : (n * sumTY - sumT * sumY) / den;
  const intercepto = (sumY - pendiente * sumT) / n;
  return intercepto + pendiente * (n + diasAdelante - 1);
}

export const regresionHistorica: PuertoPrediccion = {
  nombre: "regresion-historica-v1",
  predecir(historial: PuntoTrm[], horizonteDias: number): Prediccion | null {
    if (historial.length < 60) return null;
    const futuro = extrapolarRecta(historial.map((p) => p.valor), horizonteDias);
    const hoy = historial[historial.length - 1];
    if (futuro == null) return null;
    const cambioEsperadoPct = ((futuro - hoy.valor) / hoy.valor) * 100;
    const direccion = Math.abs(cambioEsperadoPct) < UMBRAL_PCT ? "estable" : cambioEsperadoPct > 0 ? "sube" : "baja";
    return { fecha: hoy.fecha, horizonteDias, direccion, probabilidad: 0.5, cambioEsperadoPct, modelo: "regresion-historica-v1" };
  },
};
