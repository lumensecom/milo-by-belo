// PuertoBelo simulado: lo que usa la web desplegada. Una app web no puede conectarse al MCP real de Belo
// (OAuth solo acepta loopback o hosts permitidos), así que aquí la cuenta y el historial son de ejemplo y
// la cotización sale del precio público de Belo. Nada mueve plata.
import { precioBelo } from "../../agents/decision/src/precios-belo.ts";
import { movimientosDeEjemplo } from "../historial.ts";
import { ErrorEntrada, type CotizacionSwap, type CuentaBelo, type EstadoOperacion, type MovimientoBelo, type PuertoBelo } from "./tipos.ts";

const VIDA_MS = 15 * 60_000;

export const beloSimulado: PuertoBelo = {
  modo: "simulado",

  async leerCuenta(): Promise<CuentaBelo> {
    return {
      tag: "$demo",
      modo: "simulado",
      permisos: { consultar: true, operar: false },
      // Tasas que mostró una cuenta real el 28-nov-2026. El bono de USDT es de campaña y puede acabar.
      saldos: [
        { moneda: "USDT", monto: 1500, rendimientoAnualPct: 3.32, bonoCampanaPct: 6.67 },
        { moneda: "USDC", monto: 0, rendimientoAnualPct: 2.32 },
        { moneda: "COLt", monto: 0, rendimientoAnualPct: 14.23 },
      ],
      alcancias: [{ nombre: "Ahorro", montoCop: 0 }],
    };
  },

  async listarMovimientos(): Promise<MovimientoBelo[]> {
    return movimientosDeEjemplo().map((m) => ({
      fecha: m.fecha,
      tipo: "swap" as const,
      descripcion: `Cambio por ${m.rutaNombre}`,
      usd: m.usd,
      pesos: m.pesos,
      tasa: m.pesos / m.usd,
      comisionCop: m.costoVsTrmCop,
      simulado: true,
    }));
  },

  async cotizarSwap(usd: number): Promise<CotizacionSwap> {
    const precio = await precioBelo("USDT/COLt");
    if (!precio) throw new Error("No pude leer el precio de Belo en este momento.");
    const ahora = Date.now();
    return {
      id: `sim-${ahora.toString(36)}`,
      par: "USDT/COLt",
      tipo: "SELL",
      usd,
      recibeCop: Math.round(usd * precio.compra * 100) / 100,
      tasa: precio.compra,
      comisionCop: null,
      venceEn: new Date(ahora + VIDA_MS).toISOString(),
      origen: "precio-publico",
    };
  },

  async confirmarSwap(id: string) {
    const op = leerId(id);
    if (op.aprobadaEn != null) throw new ErrorEntrada("Esa operación ya está en Belo esperando tu aprobación.", 409);
    if (Date.now() - op.cotizadaEn > VIDA_MS) return { id, estado: "vencida" as EstadoOperacion };
    // El id que sigue lleva la hora de envío: así cualquier servidor sabe en qué va, sin memoria compartida.
    return { id: `${id}.c${Date.now().toString(36)}`, estado: "esperando-aprobacion" as EstadoOperacion };
  },

  async estadoOperacion(id: string) {
    const op = leerId(id);
    const ahora = Date.now();
    let estado: EstadoOperacion;
    if (op.aprobadaEn == null) {
      // Cotizada pero todavía no enviada a Belo.
      estado = ahora - op.cotizadaEn > VIDA_MS ? "vencida" : "esperando-aprobacion";
    } else {
      // Simulado: a los 2 segundos de enviarla, «la persona aprobó en Belo».
      estado = ahora - op.aprobadaEn > 2000 ? "exitosa" : "esperando-aprobacion";
    }
    return { id, estado };
  },
};

/**
 * El simulado no guarda nada en memoria (en Vercel cada pedido puede caer en otro servidor):
 * el id dice cuándo se cotizó y, si ya se envió a Belo, cuándo. Formato: sim-<cotizada>[.c<enviada>], en base 36.
 */
function leerId(id: unknown): { cotizadaEn: number; aprobadaEn: number | null } {
  const m = typeof id === "string" ? /^sim-([0-9a-z]{6,12})(?:\.c([0-9a-z]{6,12}))?$/.exec(id) : null;
  if (!m) throw new ErrorEntrada("No encuentro esa cotización. Pide una nueva.", 404);
  const cotizadaEn = parseInt(m[1], 36);
  const aprobadaEn = m[2] ? parseInt(m[2], 36) : null;
  const ahora = Date.now();
  // Una cotización «del futuro» o de hace más de un día no es nuestra.
  if (cotizadaEn > ahora + 60_000 || ahora - cotizadaEn > 86_400_000 || (aprobadaEn != null && (aprobadaEn < cotizadaEn || aprobadaEn > ahora + 60_000))) {
    throw new ErrorEntrada("No encuentro esa cotización. Pide una nueva.", 404);
  }
  return { cotizadaEn, aprobadaEn };
}
