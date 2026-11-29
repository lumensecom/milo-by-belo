// PUERTOS: los puntos donde el equipo enchufa su parte sin tocar el resto de la app.
//
//   PuertoBelo        → Santiago D: el MCP real de Belo (cuenta, cotización, aprobación, movimientos).
//   PuertoPrediccion  → Santiago B: el modelo de regresión de la tasa de cambio.
//   Milo (voz y cara) → Diego y Santiago D: components/milo/ y lib/milo-voz.ts.
//
// La app y las rutas de app/api solo hablan con estas interfaces. Cada puerto trae una versión simulada que ya funciona,
// así la demo nunca se rompe: se cambia por la real cuando esté lista. Guía: docs/integracion/README.md.
import type { Prediccion, PuntoTrm } from "../../agents/decision/src/tipos.ts";

export type Moneda = "USDT" | "USDC" | "COLt";

export interface Saldo {
  moneda: Moneda;
  monto: number;
  /** Rendimiento anual que muestra la cuenta, en %. */
  rendimientoAnualPct?: number;
  /** Parte del rendimiento que es un bono de campaña (puede acabar). */
  bonoCampanaPct?: number;
}

export interface Alcancia {
  nombre: string;
  montoCop: number;
}

export interface CuentaBelo {
  /** El belotag. */
  tag: string;
  /** "simulado" en la web desplegada; "mcp" cuando está conectado el MCP real (solo en local). */
  modo: "simulado" | "mcp";
  permisos: { consultar: boolean; operar: boolean };
  saldos: Saldo[];
  /** Las alcancías solo se pueden leer: el MCP no mueve plata hacia ellas. */
  alcancias: Alcancia[];
}

export interface MovimientoBelo {
  fecha: string; // YYYY-MM-DD
  tipo: "swap" | "deposito" | "transferencia" | "otro";
  descripcion: string;
  /** Dólares digitales que salieron, si fue un cambio. */
  usd?: number;
  /** Pesos que llegaron, si fue un cambio. */
  pesos?: number;
  /** Tasa a la que se cambió (COP por USD), si se sabe. */
  tasa?: number;
  /** Comisión en pesos, si el detalle la trae. */
  comisionCop?: number;
  /** «venta»: dólares digitales a pesos (el caso de Milo). «compra»: pesos a dólares digitales. */
  sentido?: "venta" | "compra";
  /** true si el dato es de ejemplo. */
  simulado: boolean;
}

export interface CotizacionSwap {
  id: string;
  par: "USDT/COLt";
  tipo: "SELL";
  usd: number;
  /** Pesos que recibes. */
  recibeCop: number;
  /** Pesos por dólar. */
  tasa: number;
  comisionCop: number | null;
  /** ISO. La cotización vence a los 15 minutos. */
  venceEn: string;
  /** Link de Belo para aprobar, cuando lo hay (en la cuenta propia se aprueba desde la notificación de la app). */
  aprobacionUrl?: string;
  /** De dónde sale la cotización. */
  origen: "precio-publico" | "mcp";
}

export type EstadoOperacion = "esperando-aprobacion" | "exitosa" | "fallida" | "vencida";

export interface PuertoBelo {
  modo: "simulado" | "mcp";
  leerCuenta(): Promise<CuentaBelo>;
  listarMovimientos(): Promise<MovimientoBelo[]>;
  /** Pide una cotización. NO mueve plata. */
  cotizarSwap(usd: number): Promise<CotizacionSwap>;
  /** Deja la operación «esperando aprobación» en Belo. La persona aprueba allá; Milo nunca aprueba. */
  confirmarSwap(id: string): Promise<{ id: string; estado: EstadoOperacion; aprobacionUrl?: string }>;
  estadoOperacion(id: string): Promise<{ id: string; estado: EstadoOperacion }>;
}

/** Un pedido que no se puede atender por lo que trae (id inventado, monto fuera de rango). La API responde con `status`. */
export class ErrorEntrada extends Error {
  readonly status: number;
  constructor(mensaje: string, status = 400) {
    super(mensaje);
    this.name = "ErrorEntrada";
    this.status = status;
  }
}

export class NoImplementado extends Error {
  constructor(que: string) {
    super(`${que} todavía no está implementado.`);
    this.name = "NoImplementado";
  }
}

/** Lo que un modelo de predicción recibe y devuelve. Detalle de campos en agents/decision/src/tipos.ts (Prediccion). */
export interface PuertoPrediccion {
  nombre: string;
  /** Con el historial diario de la TRM hasta hoy, la predicción a `horizonteDias`, o null si no se atreve. */
  predecir(historial: PuntoTrm[], horizonteDias: number): Promise<Prediccion | null> | Prediccion | null;
}
