// PUERTO DEL AGENTE DE CONVERSACIÓN. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Lo que Milo contesta cuando la persona escribe o habla, o toca una opción del panel. Esta versión es por reglas (palabras clave)
// para que la demo funcione sin un modelo; Santiago D la reemplaza por el agente real (modelo + agentes de agents/decision)
// manteniendo la firma de `responder`. Regla de estilo: respuestas cortas (una o dos frases), con una cifra y, si ayuda,
// UN botón de acción. Nunca promete el mejor día ni rendimiento; no da asesoría financiera.
import { cop, pct, tasa, usd } from "../agents/decision/src/formato.ts";
import { cifrasSinRespaldo, numerosEn } from "./cifras.ts";
import { revisarTexto } from "./reglas-texto.ts";

export type AccionId = "plan" | "historial" | "confianza" | "alcancias" | "dinero" | "inicio";

export interface Respuesta {
  texto: string;
  cifra?: string;
  accion?: { id: AccionId; etiqueta: string };
  /** Solo para diagnóstico: por qué se descartó lo que dijo el modelo. No se manda a la pantalla. */
  guarda?: string;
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
  if (/real|simul|ejemplo|verdad|demo|de mentira/.test(t)) {
    return { texto: "Es una demo: la cuenta y los movimientos son de ejemplo. El precio de Belo y la TRM sí son reales." };
  }
  if (/dato|contrasena|clave|privacidad|guarda|almacen/.test(t)) {
    return { texto: "En esta demo no guardo nada tuyo, y nunca recibo tu contraseña. Belo autoriza la conexión y la apagas cuando quieras.", accion: { id: "confianza", etiqueta: "Ver mis garantías" } };
  }
  if (/diferen|por que (usar|necesito|deberia)|y no (la )?(app|belo)|para que sirves|que aportas|que ganas/.test(t)) {
    return { texto: "Belo cambia tu dinero. Yo te muestro cuánto cuesta antes de operar, reparto tu pago y me detengo si el precio se mueve. Nunca apruebo yo.", accion: { id: "plan", etiqueta: "Ver el plan" } };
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
/** «Por encima de la TRM» dicho del precio de Belo. */
export const DIRECCION_TRM_MALA = /(?:por encima|superior|m[aá]s alto|sobre)[^.]{0,30}\bTRM/i;

export async function responderConModelo(entrada: string, c: ContextoChat, antes: TurnoChat[] = []): Promise<Respuesta> {
  const { conversar } = await import("./milo-chat.ts");
  const respaldo = responder(entrada, c);

  const salida = await conversar("accion", [
    ...antes.map((t) => ({ de: (t.de === "yo" ? "persona" : "milo") as "persona" | "milo", texto: t.texto })),
    { de: "persona" as const, texto: entrada },
  ]);

  if (salida.sinLlave || salida.falla || !salida.dice) return respaldo;

  // Regla 3: toda cifra tiene que venir del código o de lo que la persona escribió; si el modelo calculó algo, no se muestra.
  const fuentes = [
    ...numerosEn(salida.fuentes),
    ...numerosEn(c),
    ...numerosEn(entrada),
    ...numerosEn(antes.map((t) => t.texto)),
  ];
  const sinRespaldo = cifrasSinRespaldo(salida.dice, fuentes);
  if (sinRespaldo.length > 0) {
    // Si la persona pidió una cuenta, se le dice; si no, es el modelo quien se pasó y se responde con la versión fija.
    if (/\d|cu[aá]nto|calcul|si (cambio|dejo|ahorro|pago)/i.test(entrada)) {
      return { texto: "Esa cuenta no la hago de cabeza. Armo el plan con ese monto y te muestro la cifra exacta.", accion: { id: "plan", etiqueta: "Ver el plan" }, guarda: `cifras:${sinRespaldo.join(",")}` };
    }
    return { ...respaldo, guarda: `cifras:${sinRespaldo.join(",")}` };
  }
  // Dirección del precio: Belo paga por debajo de la TRM, siempre. Decir que está «por encima» es un error que engaña.
  if (DIRECCION_TRM_MALA.test(salida.dice)) return { ...respaldo, guarda: "direccion-trm" };
  // Reglas 8, 9 y 10: el chat pasa por el mismo filtro que los agentes.
  if (!revisarTexto(salida.dice).ok) return { ...respaldo, guarda: "reglas" };
  // La acción la sigue eligiendo el código: el botón lleva a una pantalla real, y eso no se improvisa.
  return { texto: salida.dice, cifra: respaldo.cifra, accion: respaldo.accion };
}
