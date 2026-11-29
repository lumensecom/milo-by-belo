// Regla 3 aplicada al chat: todo número que Milo dice tiene que venir del código o de lo que la persona escribió.
// Si el modelo escribe una cifra que no está en sus fuentes (una multiplicación de cabeza, un interés inventado),
// la respuesta no se muestra y Milo responde con la versión fija.

const TOKEN = /\d{1,3}(?:[   .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g;

export interface Cifra {
  valor: number;
  decimales: number;
}

function leer(token: string): Cifra | null {
  let t = token.replace(/[   ]/g, "");
  let decimales = 0;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) {
    t = t.replace(/\./g, "");
    if (t.includes(",")) { decimales = t.split(",")[1].length; t = t.replace(",", "."); }
  } else if (/^\d+,\d+$/.test(t)) {
    decimales = t.split(",")[1].length; t = t.replace(",", ".");
  } else if (/^\d+\.\d+$/.test(t)) {
    decimales = t.split(".")[1].length;
  }
  const valor = Number(t);
  return Number.isFinite(valor) ? { valor, decimales } : null;
}

/** Los números que aparecen escritos en un texto. */
export function cifrasDe(texto: string): Cifra[] {
  const salida: Cifra[] = [];
  for (const m of texto.matchAll(TOKEN)) {
    const c = leer(m[0]);
    if (c) salida.push(c);
  }
  return salida;
}

/** Todos los números que hay dentro de un valor cualquiera (números sueltos y números dentro de textos). */
export function numerosEn(valor: unknown, acc: number[] = []): number[] {
  if (typeof valor === "number" && Number.isFinite(valor)) acc.push(valor);
  else if (typeof valor === "string") for (const c of cifrasDe(valor)) acc.push(c.valor);
  else if (Array.isArray(valor)) for (const v of valor) numerosEn(v, acc);
  else if (valor && typeof valor === "object") for (const v of Object.values(valor)) numerosEn(v, acc);
  return acc;
}

const ESCALA_CHICA = 31; // días del mes, «3 frases», «2 rutas»
const CONSTANTES = new Set([0.5, 13, 15, 20, 100]); // umbral de deriva, reglas, minutos del link, días del promedio, porcentaje

/**
 * Devuelve las cifras del texto que NO están respaldadas por las fuentes. Una cifra está respaldada si coincide
 * con alguna fuente (con el redondeo que ella misma muestra), si es un entero chico o un año, o una constante conocida.
 */
export function cifrasSinRespaldo(texto: string, fuentes: number[]): string[] {
  const malas: string[] = [];
  for (const c of cifrasDe(texto)) {
    const { valor, decimales } = c;
    if (decimales === 0 && Number.isInteger(valor) && valor <= ESCALA_CHICA) continue;
    if (decimales === 0 && valor >= 2020 && valor <= 2035) continue;
    if (CONSTANTES.has(valor)) continue;
    const unidad = 10 ** -decimales;
    const ok = fuentes.some((f) => Math.abs(f - valor) <= unidad * 1.0001 || Math.abs(f - valor) <= Math.abs(f) * 0.0005);
    if (!ok) malas.push(String(valor));
  }
  return malas;
}
