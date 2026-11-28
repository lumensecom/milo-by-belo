// PuertoBelo simulado: lo que usa la web desplegada. Una app web no puede conectarse al MCP real de Belo
// (OAuth solo acepta loopback o hosts permitidos), así que aquí la cuenta y el historial son de ejemplo y
// la cotización sale del precio público de Belo. Nada mueve plata.
import { precioBelo } from "../../agents/decision/src/precios-belo.ts";
import { movimientosDeEjemplo } from "../historial.ts";
import type { CotizacionSwap, CuentaBelo, EstadoOperacion, MovimientoBelo, PuertoBelo } from "./tipos.ts";

const VIDA_MS = 15 * 60_000;
const aprobadas = new Map<string, number>();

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
    return {
      id: `sim-${Date.now().toString(36)}`,
      par: "USDT/COLt",
      tipo: "SELL",
      usd,
      recibeCop: usd * precio.compra,
      tasa: precio.compra,
      comisionCop: null,
      venceEn: new Date(Date.now() + VIDA_MS).toISOString(),
      origen: "precio-publico",
    };
  },

  async confirmarSwap(id: string) {
    aprobadas.set(id, Date.now());
    return { id, estado: "esperando-aprobacion" as EstadoOperacion };
  },

  async estadoOperacion(id: string) {
    const t = aprobadas.get(id);
    // Simulado: a los 2 segundos «la persona aprobó en Belo».
    const estado: EstadoOperacion = t && Date.now() - t > 2000 ? "exitosa" : "esperando-aprobacion";
    return { id, estado };
  },
};
