// LO QUE MILO MUESTRA ADEMÁS DE DECIR. Cuando la pregunta lo pide (la cotización, la TRM, la predicción), la respuesta lleva una tarjeta
// o una gráfica. Se decide por código a partir de lo que la persona preguntó, no por el modelo: no cuesta cuota y no se inventa un dibujo.
// Aquí vive la parte pura (qué mostrar, qué datos y la geometría de la gráfica); el dibujo está en components/app/GraficaTRM.tsx.
import { sinTildes } from "./cotizacion-chat.ts";
import type { CotizacionSwap } from "./puertos/tipos.ts";

export interface Punto {
  /** YYYY-MM-DD. */
  fecha: string;
  valor: number;
}

export type Direccion = "sube" | "baja" | "estable";

export type Visual =
  | { tipo: "cotizacion"; cot: CotizacionSwap; trm: number | null }
  | { tipo: "trm"; puntos: Punto[] }
  | { tipo: "prediccion"; puntos: Punto[]; proyectado: number; dias: number; direccion: Direccion; cambioPct: number; aciertoPct: number; referenciaPct: number; usable: boolean };

const DIAS_TRM = 90;
const DIAS_PREDICCION = 30;
const MS_DIA = 86_400_000;

/** Qué gráfica pide la pregunta. Preguntar por el futuro gana sobre nombrar la TRM: «¿qué va a pasar con la TRM?» es una predicción. */
export function visualPedido(entrada: string): "trm" | "prediccion" | null {
  const t = sinTildes(entrada);
  if (/predic|pronostic|proyecc|que va a pasar|va a (subir|bajar)|subira|bajara|mejor dia|mejor momento|buen momento|una senal|conviene (esperar|cambiar)/.test(t)) return "prediccion";
  if (/(^|[^a-z])trm([^a-z]|$)|grafic|tendencia|como (va|esta|ha estado) (el|la) (dolar|trm)|dolar hoy|precio del dolar/.test(t)) return "trm";
  return null;
}

export function armarVisualTrm(puntos: Punto[]): Extract<Visual, { tipo: "trm" }> {
  return { tipo: "trm", puntos: puntos.slice(-DIAS_TRM) };
}

/** La predicción sobre los últimos 30 datos reales. El punto proyectado sale del último dato real y el cambio que dice el modelo. */
export function armarVisualPrediccion(
  puntos: Punto[],
  pred: { horizonteDias: number; direccion: Direccion; cambioEsperadoPct: number },
  prueba: { aciertoPct: number; baselineMayoriaPct: number; usable: boolean },
): Extract<Visual, { tipo: "prediccion" }> {
  const ventana = puntos.slice(-DIAS_PREDICCION);
  const ultimo = ventana[ventana.length - 1]?.valor ?? 0;
  return {
    tipo: "prediccion",
    puntos: ventana,
    proyectado: Math.round(ultimo * (1 + pred.cambioEsperadoPct / 100) * 100) / 100,
    dias: pred.horizonteDias,
    direccion: pred.direccion,
    cambioPct: pred.cambioEsperadoPct,
    aciertoPct: prueba.aciertoPct,
    referenciaPct: prueba.baselineMayoriaPct,
    usable: prueba.usable,
  };
}

// ─── Geometría ─────────────────────────────────────────────────────────────────

export interface Caja {
  ancho: number;
  alto: number;
  izq: number;
  der: number;
  arriba: number;
  abajo: number;
}

export interface Escala {
  x(t: number): number;
  y(v: number): number;
  ticksY: number[];
  v0: number;
  v1: number;
}

/** Un paso redondo (1, 2 o 5 por una potencia de diez) para que el eje diga 3.400, 3.500, 3.600 y no 3.412,6. */
function pasoRedondo(rango: number): number {
  const crudo = rango / 4;
  const mag = 10 ** Math.floor(Math.log10(crudo));
  return ([1, 2, 5, 10].map((m) => m * mag).find((p) => p >= crudo) ?? 10 * mag);
}

/**
 * La escala de una serie en una caja. `extra` estira el tiempo y el valor para que quepa una proyección: así el último dato real
 * deja lugar a lo que viene, en vez de pegarse al borde.
 */
export function crearEscala(puntos: Punto[], caja: Caja, extra?: { dias: number; valor: number }): Escala {
  const tiempos = puntos.map((p) => Date.parse(p.fecha));
  const t0 = tiempos[0];
  const t1 = tiempos[tiempos.length - 1] + (extra ? extra.dias * MS_DIA : 0);
  const valores = [...puntos.map((p) => p.valor), ...(extra ? [extra.valor] : [])];
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const aire = (max - min || 2) * 0.1;
  const v0 = min - aire;
  const v1 = max + aire;
  const utilX = caja.ancho - caja.izq - caja.der;
  const utilY = caja.alto - caja.arriba - caja.abajo;
  const paso = pasoRedondo(v1 - v0);
  const ticksY: number[] = [];
  for (let t = Math.ceil(v0 / paso) * paso; t <= v1 + 1e-9; t += paso) ticksY.push(Number(t.toFixed(6)));
  return {
    x: (t) => caja.izq + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * utilX),
    y: (v) => caja.arriba + (1 - (v - v0) / (v1 - v0)) * utilY,
    ticksY,
    v0,
    v1,
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** El trazo de la línea: M al primer punto y L a cada uno de los siguientes. */
export function caminoDe(puntos: Punto[], e: Escala): string {
  return puntos.map((p, i) => `${i === 0 ? "M" : "L"} ${r1(e.x(Date.parse(p.fecha)))} ${r1(e.y(p.valor))}`).join(" ");
}

/** El punto de la serie más cercano a una posición horizontal: lo que se señala con el dedo o el cursor. */
export function indiceMasCercano(puntos: Punto[], e: Escala, xPx: number): number {
  let mejor = 0;
  let distancia = Infinity;
  puntos.forEach((p, i) => {
    const d = Math.abs(e.x(Date.parse(p.fecha)) - xPx);
    if (d < distancia) {
      distancia = d;
      mejor = i;
    }
  });
  return mejor;
}
