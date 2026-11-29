// PUERTO DEL AGENTE DE CONVERSACIÓN. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Lo que Milo contesta cuando la persona escribe o habla, o toca una opción del panel. Esta versión es por reglas (palabras clave)
// para que la demo funcione sin un modelo; Santiago D la reemplaza por el agente real (modelo + agentes de agents/decision)
// manteniendo la firma de `responder`. Regla de estilo: respuestas cortas (una o dos frases), con una cifra y, si ayuda,
// UN botón de acción. Nunca promete el mejor día ni rendimiento; no da asesoría financiera.
import { cop, pct, tasa, usd } from "../agents/decision/src/formato.ts";
import { cifrasInventadas, sinCifrasInventadas } from "./cifras.ts";
import { aTonoNeutro } from "./milo-voz.ts";

export type AccionId = "plan" | "historial" | "confianza" | "alcancias" | "dinero" | "inicio";

export interface Respuesta {
  texto: string;
  cifra?: string;
  accion?: { id: AccionId; etiqueta: string };
}

export interface ContextoChat {
  pagoUsd: number;
  aPesosUsd: number;
  impuestosUsd: number;
  libresUsd: number;
  /** Lo que Belo paga por un dólar digital y la TRM de hoy. */
  compra: number | null;
  trm: number | null;
  costoCop: number | null;
  rendimientoAnualPct: number | null;
  bonoCampanaPct: number | null;
  insight: { titulo: string; cifra: string } | null;
}

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export const SUGERENCIAS = ["Plan del pago", "¿Cuánto me llega?", "Impuestos", "Mis cambios", "Garantías"];

export function responder(entrada: string, c: ContextoChat): Respuesta {
  const t = norm(entrada);
  const frente = c.compra && c.trm ? (1 - c.compra / c.trm) * 100 : null;

  if (/impuest|dian|apart/.test(t)) {
    return { texto: `Aparto ${usd(c.impuestosUsd)} para impuestos, en dólares. Belo no los bloquea.`, cifra: usd(c.impuestosUsd), accion: { id: "plan", etiqueta: "Ajustar el plan" } };
  }
  if (/plan|pago|llego|cambiar|convertir|repart/.test(t)) {
    return { texto: `Armé el plan de tu pago de ${usd(c.pagoUsd)}: ${usd(c.aPesosUsd)} a pesos, ${usd(c.impuestosUsd)} para impuestos y ${usd(c.libresUsd)} libres.`, cifra: `${usd(c.aPesosUsd)} a pesos`, accion: { id: "plan", etiqueta: "Ver el plan" } };
  }
  if (/cuanto me llega|tasa|dolar|precio|trm|cuesta|cobra|comision/.test(t)) {
    if (c.compra && c.trm && frente != null) {
      return { texto: `Belo paga ${tasa(c.compra)} por dólar. Es ${pct(frente, 2)} menos que la TRM.`, cifra: c.costoCop != null ? `−${cop(c.costoCop)} en tu cambio` : undefined, accion: { id: "plan", etiqueta: "Ver la ficha completa" } };
    }
    return { texto: "No pude leer el precio de Belo ahora. Intenta en un momento." };
  }
  if (/historial|costo|cambios|ruta|caro|gaste|insight/.test(t)) {
    return c.insight
      ? { texto: `${c.insight.titulo}. Son datos de ejemplo.`, cifra: c.insight.cifra, accion: { id: "historial", etiqueta: "Ver todo" } }
      : { texto: "Todavía estoy revisando tus movimientos.", accion: { id: "historial", etiqueta: "Ver historial" } };
  }
  if (/garant|segur|confi|control|aprob|permiso|desconect/.test(t)) {
    return { texto: "No muevo plata sin tu aprobación en Belo. Y me desconectas cuando quieras.", accion: { id: "confianza", etiqueta: "Ver mis garantías" } };
  }
  if (/ahorr|alcanc|meta/.test(t)) {
    return { texto: "Las alcancías las creas en Belo. Yo solo las veo.", accion: { id: "alcancias", etiqueta: "Ver alcancías" } };
  }
  if (/rendimiento|interes|gano|crece|rinde/.test(t)) {
    return c.rendimientoAnualPct != null
      ? { texto: `Tu cuenta muestra ${pct(c.rendimientoAnualPct, 2)} en USDT${c.bonoCampanaPct ? `; ${pct(c.bonoCampanaPct, 2)} es bono de campaña` : ""}. Varía y no lo prometo.`, cifra: pct(c.rendimientoAnualPct, 2), accion: { id: "dinero", etiqueta: "Ver mi dinero" } }
      : { texto: "No veo rendimientos en tu cuenta ahora.", accion: { id: "dinero", etiqueta: "Ver mi dinero" } };
  }
  if (/hola|buenas|ayuda|que puedes|que haces/.test(t)) {
    return { texto: "Puedo armar el plan de tu pago, mostrarte lo que cuesta cada cambio y cuidar tus reglas." };
  }
  return { texto: "No te entendí del todo. Prueba con una de estas opciones." };
}

// ─── El agente real (Santiago D) ────────────────────────────────────────────
//
// `responder` de arriba es la versión por palabras clave y se queda: es el respaldo. Si el modelo no contesta
// —sin llave, sin red, o pasado el límite del plan gratis— Milo responde igual con ella. En una demo eso importa
// más que la elegancia: el panel nunca se queda mudo.
//
// `responderConModelo` es la misma pregunta, pero con un modelo que elige qué cifras pedir. Las cifras siguen
// saliendo del código (regla 3): el modelo solo decide cuál herramienta llamar y cómo redactar. Corre en el
// servidor, por /api/agente, porque la llave nunca puede salir al navegador.

/** Lo que el panel le manda al servidor: lo dicho hasta ahora, para que Milo no repregunte lo que ya sabe. */
export interface TurnoChat {
  de: "yo" | "milo";
  texto: string;
}

/**
 * Milo responde con el modelo. Si algo falla, cae en `responder` (palabras clave) y nadie se entera.
 * Solo para el servidor: usa la llave del entorno.
 */
/** Los montos para los que Milo ya trae la cuenta hecha. Para cualquier otro, el modelo usa la herramienta. */
const MONTOS_USD = [100, 250, 500, 1000, 1500];

/**
 * Lo que Milo sabe hoy, escrito para que el modelo lo lea: el precio de Belo, la TRM, una tabla de montos
 * con lo que llega y lo que cuesta, lo que encontraron los agentes. Todo lo calcula el código aquí; el modelo
 * solo lo lee. Con esto la mayoría de las preguntas se contestan en un solo viaje al modelo, sin herramientas,
 * y es la diferencia entre responder en 1 s o en 3 s.
 */
/**
 * Los montos en dólares que la persona mencionó, para calcularles la fila antes de llamar al modelo.
 * Es lo que permite que «¿cuánto me llega si cambio 730?» se conteste con una cuenta hecha por el código
 * y no de cabeza: el modelo nunca multiplica. Entiende «500», «1.200» y «1,200»; ignora lo que no parece
 * un monto en dólares (años, porcentajes chicos, millones de pesos).
 */
export function montosDe(entrada: string): number[] {
  const encontrados: number[] = [];
  for (const crudo of entrada.match(/\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d{1,2})?/g) ?? []) {
    const miles = /^\d{1,3}(?:[.,]\d{3})+$/.test(crudo);
    const n = Number(miles ? crudo.replace(/[.,]/g, "") : crudo.replace(",", "."));
    if (Number.isFinite(n) && n >= 10 && n <= 100_000 && !MONTOS_USD.includes(n) && !encontrados.includes(n)) encontrados.push(n);
  }
  return encontrados.slice(0, 3);
}

export function datosDeHoy(c: ContextoChat, hallazgos: { mensaje: string; cifra?: string }[] = [], entrada = ""): string {
  const lineas: string[] = [];

  if (c.compra && c.trm) {
    const frente = (1 - c.compra / c.trm) * 100;
    lineas.push(`- Belo paga ${tasa(c.compra)} por dólar digital; la TRM de hoy es ${tasa(c.trm)}. Belo paga ${pct(frente, 2)} menos que la TRM.`);
    lineas.push("- Por cada monto, esto llega en pesos colombianos y esto cuesta frente a la TRM:");
    for (const monto of [...MONTOS_USD, ...montosDe(entrada)].sort((a, b) => a - b)) {
      lineas.push(`  · ${usd(monto)} → llegan ${cop(monto * c.compra)}; cuesta ${cop(monto * (c.trm - c.compra))} frente a la TRM`);
    }
  } else {
    lineas.push("- No pude leer el precio de Belo ahora: no des cifras de cambio.");
  }

  if (c.pagoUsd) {
    lineas.push(`- Su pago de hoy es de ${usd(c.pagoUsd)}: ${usd(c.aPesosUsd)} a pesos, ${usd(c.impuestosUsd)} para impuestos y ${usd(c.libresUsd)} libres en dólares.`);
  }
  if (c.rendimientoAnualPct != null) {
    const bono = c.bonoCampanaPct ? `, de los cuales ${pct(c.bonoCampanaPct, 2)} son bono de campaña` : "";
    lineas.push(`- Su cuenta muestra ${pct(c.rendimientoAnualPct, 2)} anual en USDT${bono}. Varía; no se promete.`);
  }
  if (c.insight) lineas.push(`- Lo que más llama la atención de su historial (datos de ejemplo): ${c.insight.titulo} (${c.insight.cifra}).`);

  if (hallazgos.length) {
    lineas.push("- Lo que ya encontraron tus agentes hoy:");
    for (const h of hallazgos) lineas.push(`  · ${h.mensaje}${h.cifra ? ` (${h.cifra})` : ""}`);
  }

  // Qué puede y qué no puede Milo: así «¿qué haces?» o «¿por qué no me dices cuándo cambiar?» se contestan sin herramienta.
  lineas.push("- Puedes: decir cuánto llega y cuánto cuesta un cambio frente a la TRM, repartir un pago entre gastos, impuestos y saldo libre, revisar el historial, avisar de días raros.");
  lineas.push("- No puedes: mover dinero ni aprobar nada (lo aprueba la persona en Belo), ni adivinar el dólar de mañana: lo mides contra su promedio de 20 días y dices que no es seguro.");
  return lineas.join("\n");
}

export async function responderConModelo(
  entrada: string,
  c: ContextoChat,
  antes: TurnoChat[] = [],
  hallazgos: { mensaje: string; cifra?: string }[] = [],
): Promise<Respuesta> {
  const { conversar } = await import("./milo-chat.ts");
  const respaldo = responder(entrada, c);

  const datos = datosDeHoy(c, hallazgos, entrada);
  const turnos = [
    ...antes.map((t) => ({ de: (t.de === "yo" ? "persona" : "milo") as "persona" | "milo", texto: t.texto })),
    { de: "persona" as const, texto: entrada },
  ];
  // Lo que Milo ya dijo antes pasó por este mismo guardia, así que sus cifras cuentan como conocidas.
  const conocido = [datos, ...antes.map((t) => t.texto)].join("\n");

  let salida = await conversar("accion", turnos, datos);
  if (salida.sinLlave || !salida.dice) return respaldo;

  // REGLA 3, con código y no con un «por favor»: cada cifra de la respuesta tiene que salir de los datos que
  // calculó el código. Si el modelo calculó de cabeza (y se equivocó), se le pide una vez más, con el aviso.
  if (cifrasInventadas(salida.dice, conocido, entrada).length) {
    const aviso = `${entrada}\n(Usa solo las cifras de LO QUE SABES HOY. No calcules ni redondees otras: si no está, no la digas.)`;
    salida = await conversar("accion", [...turnos.slice(0, -1), { de: "persona" as const, texto: aviso }], datos);
    if (!salida.dice) return respaldo;
  }

  // Si insiste, se descarta solo la frase con la cifra mala y se conserva el resto; si no queda nada, el respaldo.
  const limpia = sinCifrasInventadas(salida.dice, conocido, entrada);
  if (limpia.length < 12) return respaldo;

  // La acción la sigue eligiendo el código: el botón lleva a una pantalla real, y eso no se improvisa.
  // Sin asteriscos ni comillas invertidas: en pantalla estorban y la voz podría leerlos.
  return { texto: aTonoNeutro(limpia.replace(/[*`]/g, "")), cifra: respaldo.cifra, accion: respaldo.accion };
}
