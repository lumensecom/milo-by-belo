// PUERTO DEL AGENTE DE CONVERSACIÓN. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Lo que Milo contesta cuando la persona escribe o habla, o toca una opción del panel. Esta versión es por reglas (palabras clave)
// para que la demo funcione sin un modelo; Santiago D la reemplaza por el agente real (modelo + agentes de agents/decision)
// manteniendo la firma de `responder`. Regla de estilo: respuestas cortas (una o dos frases), con una cifra y, si ayuda,
// UN botón de acción. Nunca promete el mejor día ni rendimiento; no da asesoría financiera.
import { cop, pct, tasa, usd } from "../agents/decision/src/formato.ts";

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
