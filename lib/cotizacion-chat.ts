// LA COTIZACIÓN DICHA POR MILO. Cuando la persona pide cotizar un monto («cotízame 200 dólares»), el panel la pide al puerto de
// Belo (POST /api/cotizar: el MCP real en local, el precio público en la web) y Milo la dice con ESTE texto, armado por código.
// No pasa por el modelo: la cifra no se redacta, se lee (regla 3), y no gasta cuota. Puro: no hace red.
import { cop, tasa, usd } from "../agents/decision/src/formato.ts";
import type { CotizacionSwap, EstadoOperacion } from "./puertos/tipos.ts";

/** Lo máximo y lo mínimo que acepta /api/cotizar. */
const MINIMO_USD = 1;
const MAXIMO_USD = 20_000;

export const PREGUNTA_MONTO = "¿Cuántos dólares quieres cotizar?";
export const PREGUNTA_CONFIRMAR = "¿La dejo lista para que la apruebes?";
export const TEXTO_CANCELADA = "Listo, no hice nada.";
export const TEXTO_VENCIDA = "Esa cotización ya venció. Pídeme una nueva.";
export const TEXTO_SIN_NOTICIA = "No supe si la aprobaste. Míralo en tu app de Belo.";

export const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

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
 * y que nada se mueve hasta que la persona apruebe en Belo; cierra preguntando si la deja lista para esa aprobación.
 */
export function mensajeCotizacion(c: CotizacionSwap, trm: number | null): { texto: string; cifra: string } {
  const llega = `por ${usd(c.usd)} te llegarían ${cop(c.recibeCop)}, a ${tasa(c.tasa)} por dólar.`;
  const primera = c.origen === "mcp" ? llega.replace(/^./, (l) => l.toUpperCase()) : `Con el precio público de Belo, ${llega}`;
  const costo = trm ? c.usd * trm - c.recibeCop : 0;
  const segunda = costo >= 1
    ? `Frente a la TRM cuesta ${cop(costo)}; nada se mueve hasta que apruebes en Belo.`
    : "Nada se mueve hasta que apruebes en Belo.";
  return { texto: `${primera} ${segunda} ${PREGUNTA_CONFIRMAR}`, cifra: cop(c.recibeCop) };
}

const palabras = (t: string) => sinTildes(t).replace(/[¿?¡!,.;:]/g, " ").split(/\s+/).filter(Boolean);
const todas = (p: string[], permitidas: Set<string>) => p.length > 0 && p.length <= 6 && p.every((w) => permitidas.has(w));

const SI_FUERTE = new Set(["si", "sip", "dale", "claro", "ok", "okay", "listo", "hazlo", "confirma", "confirmala", "confirmalo", "dejala", "dejalo", "adelante", "vale", "perfecto"]);
const SI_RELLENO = new Set([...SI_FUERTE, "de", "una", "por", "favor", "lista", "lo", "la", "ya", "gracias", "y", "que", "sea", "ahora"]);
const NO_FUERTE = new Set(["no", "cancela", "cancelala", "cancelalo", "olvidalo", "olvidala"]);
const NO_RELLENO = new Set([...NO_FUERTE, "gracias", "mejor", "nada", "hagas", "la", "lo", "asi", "ya", "por", "ahora", "deja", "esta", "bien"]);

/**
 * ¿Es un sí a «¿la dejo lista?». Solo un sí corto y limpio: «sí, pero cámbiale el monto» no lo es, porque dejar una operación
 * pendiente en la cuenta de alguien se hace con una confirmación clara, no con la mejor suposición.
 */
export function esConfirmacion(entrada: string): boolean {
  const p = palabras(entrada);
  return todas(p, SI_RELLENO) && (p.some((w) => SI_FUERTE.has(w)) || p.join(" ").includes("de una"));
}

/** ¿Es un no a «¿la dejo lista?». */
export function esNegacion(entrada: string): boolean {
  const p = palabras(entrada);
  return todas(p, NO_RELLENO) && p.some((w) => NO_FUERTE.has(w));
}

/** Lo que Milo dice cuando la operación quedó esperando la aprobación. En la demo (precio público) no hay aprobación real. */
export function mensajeConfirmada(demo: boolean): string {
  return demo
    ? "Listo. Es una demostración: aquí te llegaría la aprobación a Belo y no se mueve dinero."
    : "Listo, te llegó la aprobación a tu app de Belo. Apruébala allá y te aviso.";
}

/** Cómo terminó. Solo usa el monto en dólares de la cotización: lo que Belo liquide al final lo muestra Belo, no Milo. */
export function mensajeFinal(estado: Exclude<EstadoOperacion, "esperando-aprobacion">, c: CotizacionSwap): string {
  if (estado === "exitosa") return c.origen === "mcp" ? `Belo ya hizo el cambio de ${usd(c.usd)}. Mira el monto final en tu app.` : "Aprobada. Fue una demostración: no se movió dinero.";
  if (estado === "vencida") return "La aprobación venció y no se movió nada.";
  return "No se aprobó el cambio y no se movió nada.";
}
