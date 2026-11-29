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
import { ajustar, LIMITES, type CampoLimitado } from "./limites.ts";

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
  return limpiarConAvisos(p).params;
}

/** Igual que limpiarParametros, pero dice qué tuvo que ajustar (para no ajustar en silencio). */
export function limpiarConAvisos(p: Partial<ParametrosPlan> | null | undefined): { params: ParametrosPlan; ajustes: string[] } {
  const entrada = p && typeof p === "object" && !Array.isArray(p) ? p : {};
  const d = PARAMETROS_POR_DEFECTO;
  const ajustes: string[] = [];
  const params = {} as ParametrosPlan;
  for (const campo of Object.keys(LIMITES) as CampoLimitado[]) {
    const r = ajustar(campo, entrada[campo], d[campo]);
    params[campo] = r.valor;
    if (r.aviso) ajustes.push(r.aviso.charAt(0).toUpperCase() + r.aviso.slice(1));
  }
  return { params, ajustes };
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
  // Un monto muy chico (p. ej. un pago de US$1) puede quedar fuera de las tarifas verificadas:
  // sin pesos no hay recibo que armar, y eso no debe tumbar el plan entero.
  let recibo: ReturnType<typeof generarRecibo> | null = null;
  if (decision.ruta && decision.usdAhora > 0) {
    try {
      recibo = generarRecibo(base, decision, {
        rutaId: decision.ruta.rutaId,
        usd: decision.usdAhora,
        fechaHora: new Date().toISOString(),
        // Con la cuenta real (BELO_MODO=mcp) la aprueba la persona de verdad en la app de belo; si no, es de demostración.
        aprobadoPor: process.env.BELO_MODO === "mcp" ? "tú, en la app de belo" : "tú, en la app de belo (simulado)",
      });
    } catch {
      recibo = null;
    }
  }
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
  const { params, ajustes } = limpiarConAvisos(entrada);
  const { puntos, fuente } = await historialTrmWeb("2025-01-01");
  const precio = await precioBelo("USDT/COLt");
  // `ajustes`: lo que se movió para quedar en rango (por ejemplo, un pago de 0 pasa al mínimo de US$50). Nunca en silencio.
  return { ...planDesdeDatos(params, { hoy: hoyIso(), puntos, fuenteTrm: fuente, precio }), ajustes };
}

export type ResultadoPlan = ReturnType<typeof planDesdeDatos>;
