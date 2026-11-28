// Tasas de cambio de Belo frente al peso colombiano (COLt), de su API pública. Es la sección «Tasas de cambio» del inicio de la app de Belo.
// «Vendes a» es lo que Belo paga por la moneda que vendes; «Compras a» es lo que cobra por la que compras.
const API = "https://api.belo.app/public/price";

interface Fila {
  pairCode: string;
  bid: string;
  ask: string;
}

export interface Tasa {
  base: string;
  /** COLt que recibes por cada unidad que vendes. */
  vendes: number;
  /** COLt que pagas por cada unidad que compras. */
  compras: number;
}

const BASES = ["USDT", "ARGt", "BRAt", "MEXt", "CHLt", "PERt"];

export async function tasasContraCop(): Promise<Tasa[] | null> {
  try {
    const r = await fetch(API, { signal: AbortSignal.timeout(8000), next: { revalidate: 60 } } as RequestInit);
    if (!r.ok) return null;
    const filas = (await r.json()) as Fila[];
    const por = new Map(filas.map((f) => [f.pairCode, f]));
    const out: Tasa[] = [];
    for (const base of BASES) {
      const directa = por.get(`${base}/COLt`);
      const inversa = por.get(`COLt/${base}`);
      if (directa) out.push({ base, vendes: Number(directa.bid), compras: Number(directa.ask) });
      else if (inversa) out.push({ base, vendes: 1 / Number(inversa.ask), compras: 1 / Number(inversa.bid) });
    }
    return out.filter((t) => t.vendes > 0 && t.compras > 0);
  } catch {
    return null;
  }
}
