// Precio real de belo sin login: la API pública de precios (https://api.belo.app/public/price).
// Sirve para mostrar el costo real frente a la TRM sin tener saldo. La cotización final del MCP puede variar un poco.
import type { Ruta } from "./tipos.ts";

const API = "https://api.belo.app/public/price";

interface FilaPrecio {
  pairCode: string;
  bid: string; // lo que belo paga por la moneda base (vender USDT → recibir COLt)
  ask: string; // lo que belo cobra por la moneda base
  spread: string;
}

export interface PrecioBelo {
  par: string;
  /** Pesos que belo paga por cada dólar digital que vendes. */
  compra: number;
  /** Pesos que belo cobra por cada dólar digital que compras. */
  venta: number;
  spreadPct: number;
  leidoEn: string; // ISO
}

let cache: { precios: FilaPrecio[]; cuando: number } | null = null;
let enVuelo: Promise<void> | null = null;

const FRESCO_MS = 5 * 60_000;
/** Si la API de belo no responde (responde 429 si se le pide mucho), se sigue con el último precio bueno hasta una hora; `leidoEn` dice de cuándo es. */
const VIEJO_MAX_MS = 60 * 60_000;

async function leer(): Promise<void> {
  try {
    const r = await fetch(API, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return;
    cache = { precios: (await r.json()) as FilaPrecio[], cuando: Date.now() };
  } catch {
    // se queda el último precio bueno, si lo hay
  }
}

/** El precio de un par en la API pública de belo, o null si no responde y no hay uno reciente. Guarda 5 minutos y una sola lectura a la vez. */
export async function precioBelo(par = "USDT/COLt"): Promise<PrecioBelo | null> {
  try {
    if (!cache || Date.now() - cache.cuando > FRESCO_MS) {
      enVuelo ??= leer().finally(() => { enVuelo = null; });
      await enVuelo;
    }
    if (!cache || Date.now() - cache.cuando > VIEJO_MAX_MS) return null;
    const f = cache.precios.find((x) => x.pairCode === par);
    if (!f) return null;
    const compra = Number(f.bid);
    const venta = Number(f.ask);
    if (!(compra > 0)) return null;
    return { par, compra, venta, spreadPct: Number(f.spread), leidoEn: new Date(cache.cuando).toISOString() };
  } catch {
    return null;
  }
}

/** La ruta «belo» con el precio publicado de ahora. */
export function rutaBeloPublicada(base: Ruta, precio: PrecioBelo, trm: number): Ruta {
  return {
    ...base,
    origen: "publicado",
    costo: { margenSobreTrmPct: (1 - precio.compra / trm) * 100 },
    costoAlto: undefined,
    fuente: { texto: `API pública de precios de belo: compra ${precio.par} a ${precio.compra}`, url: API, fecha: precio.leidoEn.slice(0, 10) },
    nota: "Precio publicado por belo ahora. La cotización final puede variar un poco.",
  };
}

/**
 * Reemplaza la ruta «belo» por su precio publicado, si la API responde.
 * Si no responde, deja la ruta como venía (simulada) y lo dice en su nota.
 */
export async function conPrecioBelo(rutas: Ruta[], trm: number): Promise<{ rutas: Ruta[]; precio: PrecioBelo | null }> {
  const precio = await precioBelo("USDT/COLt");
  if (!precio) return { rutas, precio: null };
  return { rutas: rutas.map((r) => (r.id === "belo" && r.origen !== "cotizacion" ? rutaBeloPublicada(r, precio, trm) : r)), precio };
}
