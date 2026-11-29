// LA COTIZACIÓN DICHA POR MILO. Cuando la persona pide cotizar un monto («cotízame 200 dólares»), el panel la pide al puerto de
// Belo (POST /api/cotizar: el MCP real en local, el precio público en la web) y Milo la dice con ESTE texto, armado por código.
// No pasa por el modelo: la cifra no se redacta, se lee (regla 3), y no gasta cuota. Puro: no hace red.
import { cop, tasa, usd } from "../agents/decision/src/formato.ts";
import type { CotizacionSwap } from "./puertos/tipos.ts";

/** Lo máximo y lo mínimo que acepta /api/cotizar. */
const MINIMO_USD = 1;
const MAXIMO_USD = 20_000;

export const PREGUNTA_MONTO = "¿Cuántos dólares quieres cotizar?";

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** ¿La persona está pidiendo una cotización? Hace falta la palabra: «¿cuánto me llega con 730?» lo contesta la tabla de precios. */
export function pideCotizar(entrada: string): boolean {
  return /cotiz/.test(sinTildes(entrada));
}

/** El monto en dólares que quiere cotizar: «200», «1.200», «1,200», «12,5», «5 mil». null si no dijo uno que la ruta acepte. */
export function montoACotizar(entrada: string): number | null {
  const t = sinTildes(entrada);
  const enMiles = t.match(/(\d+(?:[.,]\d+)?)\s*mil\b/);
  if (enMiles) {
    const n = Number(enMiles[1].replace(",", ".")) * 1000;
    return n >= MINIMO_USD && n <= MAXIMO_USD ? n : null;
  }
  for (const crudo of t.match(/\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d{1,2})?/g) ?? []) {
    const conMiles = /^\d{1,3}(?:[.,]\d{3})+$/.test(crudo);
    const n = Number(conMiles ? crudo.replace(/[.,]/g, "") : crudo.replace(",", "."));
    if (Number.isFinite(n) && n >= MINIMO_USD && n <= MAXIMO_USD) return n;
  }
  return null;
}

/**
 * Lo que Milo dice de una cotización: cuánto llega y a cuánto, lo que cuesta frente a la TRM (si se sabe y es un costo)
 * y que nada se mueve hasta que la persona apruebe en Belo. Dos frases, una cifra a la vista.
 */
export function mensajeCotizacion(c: CotizacionSwap, trm: number | null): { texto: string; cifra: string } {
  const llega = `por ${usd(c.usd)} te llegarían ${cop(c.recibeCop)}, a ${tasa(c.tasa)} por dólar.`;
  const primera = c.origen === "mcp" ? llega.replace(/^./, (l) => l.toUpperCase()) : `Con el precio público de Belo, ${llega}`;
  const costo = trm ? c.usd * trm - c.recibeCop : 0;
  const segunda = costo >= 1
    ? `Frente a la TRM cuesta ${cop(costo)}; nada se mueve hasta que apruebes en Belo.`
    : "Nada se mueve hasta que apruebes en Belo.";
  return { texto: `${primera} ${segunda}`, cifra: cop(c.recibeCop) };
}
