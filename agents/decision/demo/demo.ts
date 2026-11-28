// Demo de punta a punta en la terminal, con la TRM real.
// Uso: node demo/demo.ts            (TRM del API de datos.gov.co; si no hay red, del archivo)
//      node demo/demo.ts --sin-red  (solo el archivo)
import { conPrecioBelo, decidir, generarRecibo, historialHasta, historialTrm, rutasDeEjemplo, trmVigente } from "../src/index.ts";
import type { EntradaDecision, Reglas } from "../src/index.ts";
import { hoyIso, pct, tasa } from "../src/formato.ts";

const enVivo = !process.argv.includes("--sin-red");
const { puntos, fuente } = await historialTrm({ desde: "2025-01-01", enVivo });
const hoy = hoyIso();
const trm = trmVigente(puntos, hoy);
const { rutas, precio } = enVivo ? await conPrecioBelo(rutasDeEjemplo, trm.valor) : { rutas: rutasDeEjemplo, precio: null };

const reglas: Reglas = {
  necesidadCopMes: 2_500_000,
  copDisponible: 0,
  fechaLimite: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  topeSinAprobacionUsd: 300,
  apartarImpuestosPct: 20,
};

const base: EntradaDecision = {
  reglas,
  saldoUsd: 1500,
  pagoUsd: 1500,
  // Rendimientos que mostró la cuenta de belo el 28-nov-2026 (USDT 10% con bono temporal; COLt 14,23%).
  rendimientos: { dolaresAnualPct: 10, pesosAnualPct: 14.23 },
  trm: trm.valor,
  rutas,
  rutaEjecucion: "belo",
  historialTrm: historialHasta(puntos, hoy),
  hoy,
};

const linea = (t: string) => console.log(`\n── ${t} ${"─".repeat(Math.max(0, 60 - t.length))}`);

console.log(`TRM vigente el ${hoy}: ${tasa(trm.valor)} (desde ${trm.fecha}; fuente: ${fuente === "api" ? "datos.gov.co" : "archivo local"})`);
console.log(
  precio
    ? `Precio publicado por belo ahora: ${tasa(precio.compra)} por USDT (${pct((1 - precio.compra / trm.valor) * 100, 2)} bajo la TRM).`
    : "Sin el precio publicado de belo: se usa el último margen leído (1,64% bajo la TRM).",
);
console.log("Llega un pago de US$1.500 de un cliente en EE.UU. (simulado). Necesitas $2.500.000 este mes y apartas 20% para impuestos.");

linea("1. Milo propone");
const d = decidir(base);
console.log(d.explicacion);

linea("2. Pide aprobación (en la app de belo)");
console.log(d.mensajeAprobacion ?? "(no hace falta)");

linea("3. Aprobado: recibo explicado");
const r = generarRecibo(base, d, {
  rutaId: d.ruta!.rutaId,
  usd: d.usdAhora,
  fechaHora: new Date().toISOString(),
  aprobadoPor: "tú, en la app de belo",
});
console.log(r.texto);

linea("4. Con una predicción del compañero (ejemplo)");
const conPred = decidir({
  ...base,
  prediccion: {
    fecha: hoy,
    horizonteDias: 3,
    direccion: "sube",
    probabilidad: 0.68,
    modelo: "predicción de ejemplo",
    aciertoPruebaPct: 58,
  },
});
console.log(conPred.explicacion);

linea("5. Modo «recomendar» (Plata sin fronteras: la persona ejecuta)");
console.log(decidir({ ...base, modo: "recomendar" }).explicacion);
