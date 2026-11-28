// Rutas para pasar USD a COP y cuánto te llega por cada una.
import type { Costo, Cotizacion, Ruta } from "./tipos.ts";

const IVA = 0.19;

/**
 * Rutas de ejemplo, con su origen. Cifras al 27-nov-2026 (paso 4 del análisis del dolor).
 * - "publicado": tarifa que aparece en una página abierta ese día.
 * - "simulado": no hay tarifa pública; cifra inventada para la demo y marcada como tal.
 * Las rutas sin margen publicado quedan "no comparables" hasta que la persona pegue la cotización del día.
 */
export const rutasDeEjemplo: Ruta[] = [
  {
    id: "belo",
    nombre: "Belo",
    origen: "simulado",
    costo: { margenSobreTrmPct: 1.64 },
    nota: "Si la API de precios de belo no responde, se usa el último margen leído: 1,64% bajo la TRM (28-nov-2026). Con saldo, la cotización real sale del MCP.",
  },
  {
    id: "paypal-nequi",
    nombre: "PayPal → Nequi",
    origen: "publicado",
    costo: {
      margenSobreTrmPct: 3.5,
      tramos: [
        { hastaUsd: 150, pct: 6 },
        { hastaUsd: 300, pct: 4 },
        { hastaUsd: 2000, pct: 2.5 },
      ],
      ivaSobreComision: true,
    },
    fuente: {
      texto: "Plenti: conversión 3,5% sobre la tasa base de PayPal; retiro a Nequi 6%, 4% o 2,5% + IVA según el monto (tarifas del 28-sep-2026)",
      url: "https://www.plenti.com.co/blog-post/como-retirar-dinero-de-paypal-en-colombia",
      fecha: "2026-10-05",
    },
    nota: "Se supone que la tasa base de PayPal es la TRM [supuesto].",
  },
  {
    id: "payoneer-banco",
    nombre: "Payoneer → banco",
    origen: "publicado",
    costo: { margenSobreTrmPct: 0, comisionPct: 1 },
    costoAlto: { margenSobreTrmPct: 0, comisionPct: 4 },
    fuente: {
      texto: "Payoneer: retiro en otra moneda «1 a 4% del monto»",
      url: "https://www.payoneer.com/es/withdraw-funds/",
      fecha: "2026-11-27",
    },
    nota: "Payoneer da un rango (1 a 4%); se compara con el punto medio.",
  },
  {
    id: "littio",
    nombre: "Littio",
    origen: "publicado",
    costo: { margenSobreTrmPct: null, comisionFijaUsd: 2.99 },
    fuente: {
      texto: "Littio: recibir por ACH 2,99 USDc; convertir «$0» con «tasa de referencia, basada en la TRM»",
      url: "https://littio.co/",
      fecha: "2026-11-27",
    },
    nota: "No publica su margen sobre la TRM. Pega la tasa que te muestra la app hoy y Milo la compara.",
  },
  {
    id: "bancolombia-giro",
    nombre: "Giro a Bancolombia",
    origen: "publicado",
    costo: { margenSobreTrmPct: null },
    fuente: {
      texto: "Bancolombia: «tasa de política … diferente a la TRM del día»; los bancos intermediarios descuentan su parte",
      url: "https://www.bancolombia.com/empresas/productos-servicios/cash-management/giros-internacionales/desde-exterior",
      fecha: "2026-11-27",
    },
    nota: "No publica su tasa. Pega la tasa que te dieron y Milo la compara.",
  },
];

/**
 * Aplica la tasa que la persona vio hoy en una app (COP por USD, ya con el margen).
 * Convierte la ruta en comparable con origen "cotizacion".
 */
export function aplicarCotizaciones(rutas: Ruta[], cotizaciones: Record<string, number>, trm: number): Ruta[] {
  return rutas.map((r) => {
    const t = cotizaciones[r.id];
    if (!t) return r;
    const margen = (1 - t / trm) * 100;
    return {
      ...r,
      origen: "cotizacion",
      costo: { ...r.costo, margenSobreTrmPct: margen },
      costoAlto: undefined,
      nota: `Con la tasa que pegaste hoy: ${t.toFixed(2)} por dólar.`,
    };
  });
}

function comisionPct(costo: Costo, usd: number): number | null {
  if (costo.tramos && costo.tramos.length) {
    const t = costo.tramos.find((x) => usd <= x.hastaUsd);
    return t ? t.pct : null; // fuera de los tramos conocidos
  }
  return costo.comisionPct ?? 0;
}

function pesosCon(costo: Costo, usd: number, trm: number): { pesos: number | null; nota?: string } {
  const p = comisionPct(costo, usd);
  if (p === null) return { pesos: null, nota: "El monto está fuera de las tarifas que se pudieron verificar." };
  if (costo.margenSobreTrmPct === null) return { pesos: null, nota: "No publica su margen sobre la TRM." };
  const comisionUsd = (usd * p) / 100 * (costo.ivaSobreComision ? 1 + IVA : 1) + (costo.comisionFijaUsd ?? 0);
  const usdNeto = Math.max(0, usd - comisionUsd);
  return { pesos: usdNeto * trm * (1 - costo.margenSobreTrmPct / 100) };
}

/** Cuántos pesos te llegan por una ruta si entregas `usd` dólares. */
export function cotizar(ruta: Ruta, usd: number, trm: number): Cotizacion {
  const notas: string[] = [];
  if (ruta.nota) notas.push(ruta.nota);
  const bajo = pesosCon(ruta.costo, usd, trm);
  const alto = ruta.costoAlto ? pesosCon(ruta.costoAlto, usd, trm) : null;
  if (bajo.nota) notas.unshift(bajo.nota);

  let pesos: number | null = bajo.pesos;
  let pesosMin: number | undefined;
  let pesosMax: number | undefined;
  if (bajo.pesos !== null && alto && alto.pesos !== null) {
    pesosMax = bajo.pesos;
    pesosMin = alto.pesos;
    pesos = (pesosMax + pesosMin) / 2;
  }
  const comparable = pesos !== null && usd > 0;
  const valorTrm = usd * trm;
  return {
    rutaId: ruta.id,
    nombre: ruta.nombre,
    origen: ruta.origen,
    usd,
    comparable,
    pesos: comparable ? pesos : null,
    pesosMin,
    pesosMax,
    tasaEfectiva: comparable && pesos !== null ? pesos / usd : null,
    costoVsTrmCop: comparable && pesos !== null ? valorTrm - pesos : null,
    costoVsTrmPct: comparable && pesos !== null ? ((valorTrm - pesos) / valorTrm) * 100 : null,
    notas,
  };
}

/** Dólares que hay que entregar por una ruta para que lleguen `pesosObjetivo`. Redondea hacia arriba al dólar. */
export function usdParaPesos(ruta: Ruta, pesosObjetivo: number, trm: number, maxUsd = 1_000_000): number | null {
  if (pesosObjetivo <= 0) return 0;
  // Con tramos, solo se conocen las tarifas hasta el último tramo.
  const tramos = ruta.costo.tramos;
  const limite = tramos && tramos.length ? Math.min(maxUsd, tramos[tramos.length - 1].hastaUsd) : maxUsd;
  const tope = cotizar(ruta, limite, trm);
  if (!tope.comparable || tope.pesos === null || tope.pesos < pesosObjetivo) return null;
  let lo = 0;
  let hi = limite;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const c = cotizar(ruta, mid, trm);
    if (c.pesos !== null && c.pesos >= pesosObjetivo) hi = mid;
    else lo = mid;
  }
  let usd = Math.ceil(hi - 1e-9);
  // al redondear al dólar se ajusta hacia arriba hasta que alcance
  while (usd <= limite) {
    const c = cotizar(ruta, usd, trm);
    if (c.pesos !== null && c.pesos >= pesosObjetivo) return usd;
    usd += 1;
  }
  return null;
}

/** Cotiza todas las rutas para el mismo monto y las ordena: primero las que más pesos dan. */
export function compararRutas(rutas: Ruta[], usd: number, trm: number): Cotizacion[] {
  return rutas
    .map((r) => cotizar(r, usd, trm))
    .sort((a, b) => {
      if (a.comparable !== b.comparable) return a.comparable ? -1 : 1;
      return (b.pesos ?? 0) - (a.pesos ?? 0);
    });
}
