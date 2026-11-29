// Agente de Historial e insights (versión de demo).
// Con el permiso «Consultar», el agente real leerá los movimientos de la cuenta y calculará cuánto costó cada
// conversión frente a la TRM de ese día. Falta probar si el MCP trae ese detalle, así que aquí los movimientos son
// de EJEMPLO (los montos están inventados). La TRM de cada fecha y la cuenta de cuánto costó son reales.
import { cotizar, rutasDeEjemplo } from "../agents/decision/src/rutas.ts";
import { trmDelArchivo, trmVigente } from "./trm.ts";
import type { PuntoTrm } from "../agents/decision/src/tipos.ts";
import type { MovimientoBelo } from "./puertos/tipos.ts";

export interface Movimiento {
  fecha: string;
  usd: number;
  rutaId: string;
  rutaNombre: string;
  trm: number;
  pesos: number;
  costoVsTrmCop: number;
  costoVsTrmPct: number;
  /** true si es un cambio de la cuenta real de belo; si no, es de ejemplo. */
  real?: boolean;
  sentido?: "venta" | "compra";
}

export interface Insight {
  id: string;
  titulo: string;
  texto: string;
  cifra: string;
}

const EJEMPLO: { fecha: string; usd: number; rutaId: string }[] = [
  { fecha: "2026-06-03", usd: 1200, rutaId: "paypal-nequi" },
  { fecha: "2026-07-02", usd: 1500, rutaId: "payoneer-banco" },
  { fecha: "2026-08-04", usd: 1500, rutaId: "payoneer-banco" },
  { fecha: "2026-09-02", usd: 1400, rutaId: "paypal-nequi" },
  { fecha: "2026-10-02", usd: 1500, rutaId: "belo" },
  { fecha: "2026-11-03", usd: 1500, rutaId: "belo" },
];

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export function movimientosDeEjemplo(): Movimiento[] {
  const puntos = trmDelArchivo("2026-01-01");
  return EJEMPLO.map((m) => {
    const ruta = rutasDeEjemplo.find((r) => r.id === m.rutaId)!;
    const trm = trmVigente(puntos, m.fecha).valor;
    const c = cotizar(ruta, m.usd, trm);
    return {
      fecha: m.fecha,
      usd: m.usd,
      rutaId: m.rutaId,
      rutaNombre: ruta.nombre,
      trm,
      pesos: c.pesos ?? 0,
      costoVsTrmCop: c.costoVsTrmCop ?? 0,
      costoVsTrmPct: c.costoVsTrmPct ?? 0,
    };
  });
}

export function insightsDe(movs: Movimiento[]): Insight[] {
  const total = movs.reduce((s, m) => s + m.costoVsTrmCop, 0);
  const porRuta = new Map<string, { nombre: string; cop: number; usd: number }>();
  for (const m of movs) {
    const a = porRuta.get(m.rutaId) ?? { nombre: m.rutaNombre, cop: 0, usd: 0 };
    a.cop += m.costoVsTrmCop;
    a.usd += m.usd;
    porRuta.set(m.rutaId, a);
  }
  const rutas = [...porRuta.values()].map((r) => ({ ...r, pct: r.usd ? (r.cop / (r.usd * (movs.reduce((s, m) => s + m.trm, 0) / movs.length))) * 100 : 0 }));
  const cara = rutas.reduce((a, b) => (b.pct > a.pct ? b : a));
  const barata = rutas.reduce((a, b) => (b.pct < a.pct ? b : a));
  const peorMes = movs.reduce((a, b) => (b.costoVsTrmCop > a.costoVsTrmCop ? b : a));
  const mes = MESES[Number(peorMes.fecha.slice(5, 7)) - 1];
  // Lo que habrías recibido de más si todo hubiera ido por la ruta más barata (en % sobre la TRM de cada día).
  const conBarata = movs.reduce((s, m) => s + m.usd * m.trm * (barata.pct / 100), 0);
  const ahorro = total - conBarata;
  return [
    {
      id: "total",
      titulo: "Lo que te costaron tus cambios",
      texto: `En ${movs.length} cambios, frente a convertir cada dólar a la TRM del día, te llegaron menos pesos.`,
      cifra: `${cop(total)} menos`,
    },
    {
      id: "ruta-cara",
      titulo: "Tu ruta más cara",
      texto: `${cara.nombre} te costó ${cara.pct.toLocaleString("es-CO", { maximumFractionDigits: 1 })} % frente a la TRM. La más barata fue ${barata.nombre}, con ${barata.pct.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %.`,
      cifra: `${cara.pct.toLocaleString("es-CO", { maximumFractionDigits: 1 })} % frente a la TRM`,
    },
    {
      id: "mes-caro",
      titulo: "Tu mes más caro",
      texto: `En ${mes} cambiaste US$${peorMes.usd.toLocaleString("es-CO")} por ${peorMes.rutaNombre} y se fueron ${cop(peorMes.costoVsTrmCop)} frente a la TRM.`,
      cifra: cop(peorMes.costoVsTrmCop),
    },
    {
      id: "ahorro",
      titulo: "Si hubieras usado siempre la más barata",
      texto: `Con ${barata.nombre} en todos los cambios te habrían llegado más pesos. Es un cálculo con la tasa de esa ruta, no una promesa.`,
      cifra: `${cop(Math.max(0, ahorro))} más`,
    },
  ];
}
