// Historial con los cambios REALES de la cuenta de belo (por el MCP), con lo que costó cada uno frente a la TRM de su día.
// Los montos y la tasa salen de belo; la TRM de cada fecha es la oficial (datos.gov.co). Sin «datos de ejemplo».
import type { PuntoTrm } from "../agents/decision/src/tipos.ts";
import type { Insight, Movimiento } from "./historial.ts";
import type { MovimientoBelo } from "./puertos/tipos.ts";
import { trmVigente } from "./trm.ts";

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
const pct1 = (n: number) => `${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;
const usdTxt = (n: number) => `US$${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;

/**
 * Los cambios reales (dólares digitales ↔ pesos) con su costo frente a la TRM de ese día.
 * En una venta el costo es lo que dejó de llegar; en una compra, lo que se pagó de más.
 */
export function movimientosRealesConCosto(movs: MovimientoBelo[], puntos: PuntoTrm[]): Movimiento[] {
  const salida: Movimiento[] = [];
  for (const m of movs) {
    if (m.tipo !== "swap" || m.simulado || !m.usd || !m.pesos || !m.sentido) continue;
    const trm = trmVigente(puntos, m.fecha).valor;
    const aTrm = m.usd * trm;
    const costo = m.sentido === "venta" ? aTrm - m.pesos : m.pesos - aTrm;
    salida.push({
      fecha: m.fecha,
      usd: m.usd,
      rutaId: "belo",
      rutaNombre: m.sentido === "venta" ? "Belo · venta de USDT" : "Belo · compra de USDT",
      trm,
      pesos: m.pesos,
      costoVsTrmCop: costo,
      costoVsTrmPct: (costo / aTrm) * 100,
      real: true,
      sentido: m.sentido,
    });
  }
  return salida.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Uno por cambio (los 3 últimos) y, si hay más de uno, el total. */
export function insightsReales(movs: Movimiento[]): Insight[] {
  const out: Insight[] = movs.slice(0, 3).map((m, i) => {
    const dif = cop(Math.abs(m.costoVsTrmCop));
    const p = pct1(Math.abs(m.costoVsTrmPct));
    const caro = m.costoVsTrmCop >= 0;
    return {
      id: `real-${m.fecha}-${i}`,
      titulo: m.sentido === "compra" ? "Tu compra de USDT" : "Tu venta de dólares",
      texto:
        m.sentido === "compra"
          ? `Compraste ${usdTxt(m.usd)} con ${cop(m.pesos)}. Frente a la TRM de ese día pagaste ${dif} ${caro ? "de más" : "de menos"} (${p}).`
          : `Vendiste ${usdTxt(m.usd)} y recibiste ${cop(m.pesos)}. Frente a la TRM de ese día ${caro ? "dejaron de llegar" : "llegaron de más"} ${dif} (${p}).`,
      cifra: `${caro ? "−" : "+"}${dif} frente a la TRM`,
    };
  });
  if (movs.length > 1) {
    const total = movs.reduce((s, m) => s + m.costoVsTrmCop, 0);
    out.unshift({ id: "real-total", titulo: "Lo que te costaron tus cambios", texto: `En ${movs.length} cambios reales, frente a la TRM de cada día.`, cifra: `${cop(total)} en total` });
  }
  return out;
}
