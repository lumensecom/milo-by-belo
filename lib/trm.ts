// La TRM oficial para la web: del API abierto de datos.gov.co y, si no responde, del archivo incluido en el repo.
// (La versión de agents/decision/src/trm.ts lee el archivo con node:fs y solo sirve en la terminal.)
import type { PuntoTrm } from "../agents/decision/src/tipos.ts";
import archivo from "../data/trm_2021_2026.json" with { type: "json" };

const API = "https://www.datos.gov.co/resource/32sa-8pi3.json";

interface Fila {
  valor: string;
  vigenciadesde: string;
}

function parsear(filas: Fila[]): PuntoTrm[] {
  return filas
    .map((f) => ({ fecha: f.vigenciadesde.slice(0, 10), valor: Number(f.valor) }))
    .filter((p) => Number.isFinite(p.valor) && p.valor > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** La TRM vigente en una fecha: el último dato publicado con vigencia desde esa fecha o antes. */
export function trmVigente(puntos: PuntoTrm[], fecha: string): PuntoTrm {
  let elegido: PuntoTrm | null = null;
  for (const p of puntos) {
    if (p.fecha <= fecha) elegido = p;
    else break;
  }
  if (!elegido) throw new Error(`No hay TRM para ${fecha}`);
  return elegido;
}

/** El historial hasta una fecha (incluida), para el aviso de día raro. */
export function historialHasta(puntos: PuntoTrm[], fecha: string): PuntoTrm[] {
  return puntos.filter((p) => p.fecha <= fecha);
}

/** Todo el historial incluido en el repo (2021 a nov. 2026). */
export function trmDelArchivo(desde = "2021-01-01"): PuntoTrm[] {
  return parsear(archivo as Fila[]).filter((p) => p.fecha >= desde);
}

/** La TRM desde una fecha: en vivo si se puede, del archivo si no. Dice de dónde salió. */
export async function historialTrmWeb(desde = "2025-01-01"): Promise<{ puntos: PuntoTrm[]; fuente: "api" | "archivo" }> {
  try {
    const url = new URL(API);
    url.searchParams.set("$select", "valor,vigenciadesde");
    url.searchParams.set("$where", `vigenciadesde >= '${desde}T00:00:00'`);
    url.searchParams.set("$order", "vigenciadesde ASC");
    url.searchParams.set("$limit", "5000");
    const r = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } } as RequestInit);
    if (r.ok) {
      const puntos = parsear((await r.json()) as Fila[]);
      if (puntos.length) return { puntos, fuente: "api" };
    }
  } catch {
    // sin red: se usa el archivo
  }
  return { puntos: trmDelArchivo(desde), fuente: "archivo" };
}
