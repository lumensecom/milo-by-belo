// El plan de un pago, calculado con las cifras de hoy: TRM oficial, precio publicado de Belo y la capa de decisión.
// `planDesdeDatos` es puro (sin red) para poder probarlo; `calcularPlan` le trae los datos del día. Nada de esto mueve plata.
import { decidir } from "../agents/decision/src/decidir.ts";
import { generarRecibo } from "../agents/decision/src/recibo.ts";
import { rutasDeEjemplo } from "../agents/decision/src/rutas.ts";
import { precioBelo, rutaBeloPublicada, type PrecioBelo } from "../agents/decision/src/precios-belo.ts";
import { eventosDeDecision, eventosDeRecibo } from "../agents/decision/src/eventos.ts";
import { hoyIso } from "../agents/decision/src/formato.ts";
import type { EntradaDecision, PuntoTrm, Reglas } from "../agents/decision/src/tipos.ts";
import { historialHasta, historialTrmWeb, trmVigente } from "./trm.ts";

export interface ParametrosPlan {
  /** El pago que llegó, en dólares. */
  pagoUsd: number;
  /** Pesos que necesita este mes. */
  gastosCop: number;
  /** % del pago que aparta para impuestos. */
  impuestosPct: number;
  /** Cambios sobre este monto piden aprobación antes de cotizar. */
  topeUsd: number;
}

export const PARAMETROS_POR_DEFECTO: ParametrosPlan = { pagoUsd: 1500, gastosCop: 2_500_000, impuestosPct: 20, topeUsd: 300 };

export function limpiarParametros(p: Partial<ParametrosPlan>): ParametrosPlan {
  const n = (v: unknown, d: number, min: number, max: number) => {
    const x = Number(v);
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d;
  };
  const d = PARAMETROS_POR_DEFECTO;
  return {
    pagoUsd: n(p.pagoUsd, d.pagoUsd, 50, 20_000),
    gastosCop: n(p.gastosCop, d.gastosCop, 0, 100_000_000),
    impuestosPct: n(p.impuestosPct, d.impuestosPct, 0, 60),
    topeUsd: n(p.topeUsd, d.topeUsd, 0, 20_000),
  };
}

export interface DatosDelDia {
  hoy: string;
  puntos: PuntoTrm[];
  fuenteTrm: "api" | "archivo";
  precio: PrecioBelo | null;
}

/** El plan a partir de datos ya leídos. Puro: mismo dato, mismo plan. */
export function planDesdeDatos(params: ParametrosPlan, datos: DatosDelDia) {
  const { hoy, puntos, fuenteTrm, precio } = datos;
  const trm = trmVigente(puntos, hoy);
  const rutas = precio ? rutasDeEjemplo.map((r) => (r.id === "belo" && r.origen !== "cotizacion" ? rutaBeloPublicada(r, precio, trm.valor) : r)) : rutasDeEjemplo;

  const reglas: Reglas = {
    necesidadCopMes: params.gastosCop,
    copDisponible: 0,
    fechaLimite: new Date(Date.parse(hoy + "T00:00:00Z") + 7 * 86_400_000).toISOString().slice(0, 10),
    topeSinAprobacionUsd: params.topeUsd,
    apartarImpuestosPct: params.impuestosPct,
  };
  const base: EntradaDecision = {
    reglas,
    saldoUsd: params.pagoUsd,
    pagoUsd: params.pagoUsd,
    // Lo que mostró la cuenta de Belo el 28-nov-2026. El USDT incluye un bono de campaña que puede acabar.
    rendimientos: { dolaresAnualPct: 10, pesosAnualPct: 14.23 },
    trm: trm.valor,
    rutas,
    rutaEjecucion: "belo",
    historialTrm: historialHasta(puntos, hoy),
    hoy,
  };

  const decision = decidir(base);
  const eventos = eventosDeDecision(decision);
  const recibo = decision.ruta
    ? generarRecibo(base, decision, {
        rutaId: decision.ruta.rutaId,
        usd: decision.usdAhora,
        fechaHora: new Date().toISOString(),
        aprobadoPor: "tú, en la app de belo (simulado)",
      })
    : null;
  const eventosRecibo = recibo ? eventosDeRecibo(recibo, decision) : [];

  return {
    hoy,
    params,
    trm: { valor: trm.valor, desde: trm.fecha, fuente: fuenteTrm },
    precioBelo: precio,
    decision,
    eventos,
    recibo,
    eventosRecibo,
    /** Todo lo que sale de aquí es una cuenta; la operación real solo la puede aprobar la persona en Belo. */
    simulado: true as const,
  };
}

export async function calcularPlan(entrada: Partial<ParametrosPlan> = {}) {
  const params = limpiarParametros(entrada);
  const { puntos, fuente } = await historialTrmWeb("2025-01-01");
  const precio = await precioBelo("USDT/COLt");
  return planDesdeDatos(params, { hoy: hoyIso(), puntos, fuenteTrm: fuente, precio });
}

export type ResultadoPlan = ReturnType<typeof planDesdeDatos>;
