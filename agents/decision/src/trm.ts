// La TRM oficial: del API abierto de datos.gov.co (Superfinanciera) o, si no hay red, del archivo local.
import { readFile } from "node:fs/promises";
import type { PuntoTrm } from "./tipos.ts";

const API = "https://www.datos.gov.co/resource/32sa-8pi3.json";
const ARCHIVO = new URL("../datos/trm_2021_2026.json", import.meta.url);

interface FilaApi {
  valor: string;
  vigenciadesde: string;
}

function parsear(filas: FilaApi[]): PuntoTrm[] {
  return filas
    .map((f) => ({ fecha: f.vigenciadesde.slice(0, 10), valor: Number(f.valor) }))
    .filter((p) => Number.isFinite(p.valor) && p.valor > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export async function historialTrm(opciones: { desde?: string; enVivo?: boolean } = {}): Promise<{ puntos: PuntoTrm[]; fuente: "api" | "archivo" }> {
  const desde = opciones.desde ?? "2021-01-01";
  if (opciones.enVivo !== false) {
    try {
      const url = new URL(API);
      url.searchParams.set("$select", "valor,vigenciadesde");
      url.searchParams.set("$where", `vigenciadesde >= '${desde}T00:00:00'`);
      url.searchParams.set("$order", "vigenciadesde ASC");
      url.searchParams.set("$limit", "5000");
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (r.ok) {
        const puntos = parsear((await r.json()) as FilaApi[]);
        if (puntos.length) return { puntos, fuente: "api" };
      }
    } catch {
      // sin red: se usa el archivo
    }
  }
  const filas = JSON.parse(await readFile(ARCHIVO, "utf8")) as FilaApi[];
  return { puntos: parsear(filas).filter((p) => p.fecha >= desde), fuente: "archivo" };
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
