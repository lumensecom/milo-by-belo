// El plan de un pago, calculado en el servidor con las cifras de hoy: TRM oficial, precio publicado de Belo y la capa de decisión.
// Lo usan la ruta /api/plan y la página. Nada de esto mueve plata.
import { decidir } from "../agents/decision/src/decidir.ts";
import { generarRecibo } from "../agents/decision/src/recibo.ts";
import { rutasDeEjemplo } from "../agents/decision/src/rutas.ts";
import { conPrecioBelo } from "../agents/decision/src/precios-belo.ts";
import { eventosDeDecision, eventosDeRecibo } from "../agents/decision/src/eventos.ts";
import { hoyIso } from "../agents/decision/src/formato.ts";
import type { EntradaDecision, Reglas } from "../agents/decision/src/tipos.ts";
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

function limpiar(p: Partial<ParametrosPlan>): ParametrosPlan {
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

export async function calcularPlan(entrada: Partial<ParametrosPlan> = {}) {
  const params = limpiar(entrada);
  const hoy = hoyIso();
  const { puntos, fuente } = await historialTrmWeb("2025-01-01");
  const trm = trmVigente(puntos, hoy);
  const { rutas, precio } = await conPrecioBelo(rutasDeEjemplo, trm.valor);

  const reglas: Reglas = {
    necesidadCopMes: params.gastosCop,
    copDisponible: 0,
    fechaLimite: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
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
    trm: { valor: trm.valor, desde: trm.fecha, fuente },
    precioBelo: precio,
    decision,
    eventos,
    recibo,
    eventosRecibo,
    /** Todo lo que sale de aquí es una cuenta; la operación real solo la puede aprobar la persona en Belo. */
    simulado: true as const,
  };
}

export type ResultadoPlan = Awaited<ReturnType<typeof calcularPlan>>;
