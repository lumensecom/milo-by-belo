// El contrato de los agentes de Milo. Un agente recibe un contexto y devuelve eventos (EventoMilo); no pinta la interfaz ni mueve plata.
// Requerimientos de cada uno: docs/agentes/requerimientos.md.
import type { EventoMilo } from "../../components/milo/eventos.ts";
import type { PuntoTrm } from "../../agents/decision/src/tipos.ts";
import type { Movimiento } from "../historial.ts";
import type { ParametrosPlan, ResultadoPlan } from "../plan.ts";
import type { CuentaBelo, MovimientoBelo } from "../puertos/tipos.ts";

export type IdAgente = "cambio" | "gastos" | "impuestos" | "ahorro" | "seguridad" | "historial" | "prediccion" | "belo";

/** activo: datos reales de precio y TRM. simulado: datos de ejemplo marcados. puerto: el cuerpo lo pone otra persona. */
export type EstadoAgente = "activo" | "simulado" | "puerto";

export interface ContextoAgentes {
  hoy: string;
  params: ParametrosPlan;
  plan: ResultadoPlan;
  cuenta: CuentaBelo;
  movimientos: MovimientoBelo[];
  /** Los movimientos con su costo frente a la TRM, solo cuando son de ejemplo. Con el MCP real hace falta el detalle de cada cambio. */
  movimientosConCosto: Movimiento[] | null;
  /** Historial diario de la TRM desde 2021, para evaluar modelos. */
  historialTrm: PuntoTrm[];
  /** Lo que se ajustó de la entrada para quedar en rango (por ejemplo, un pago de 0 pasa a US$50). */
  ajustes?: string[];
}

export interface RespuestaAgente {
  eventos: EventoMilo[];
  /** Algo que explicar en la traza aunque no haya eventos (por ejemplo, por qué la predicción no se usa). */
  nota?: string;
}

export interface Agente {
  id: IdAgente;
  nombre: string;
  estado: EstadoAgente;
  duenio: string;
  resuelve: string;
  /** El nombre con el que sus eventos viajan en el contrato EventoMilo. */
  agenteEvento: EventoMilo["agente"];
  ejecutar(ctx: ContextoAgentes): Promise<RespuestaAgente | EventoMilo[]> | RespuestaAgente | EventoMilo[];
}

export type { EventoMilo };
