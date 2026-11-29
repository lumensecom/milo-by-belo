// PUERTO DEL AGENTE DE CONVERSACIÓN. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Lo que Milo contesta cuando la persona escribe o habla, o toca una opción del panel. Esta versión es por reglas (palabras clave)
// para que la demo funcione sin un modelo; Santiago D la reemplaza por el agente real (modelo + agentes de agents/decision)
// manteniendo la firma de `responder`. Regla de estilo: respuestas cortas (una o dos frases), con una cifra y, si ayuda,
// UN botón de acción. Nunca promete el mejor día ni rendimiento; no da asesoría financiera.
import { cop, pct, tasa, usd } from "../agents/decision/src/formato.ts";
import { cifrasSinRespaldo, numerosEn } from "./cifras.ts";
import { revisarTexto } from "./reglas-texto.ts";
import { aTonoNeutro } from "./milo-voz.ts";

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

/**
 * Lo que dice `responder` cuando ninguna palabra clave encaja. NO es una respuesta: el panel no la muestra como tal (parecería que Milo solo
 * entiende opciones), y espera al modelo, que conversa libre. Si el modelo no contesta, se dice `SIN_MODELO`, que es la verdad.
 */
export const NO_ENTENDI = "No te entendí del todo. Prueba con una de estas opciones.";
export const SIN_MODELO = "Ahora no te puedo responder eso. Prueba con una de estas opciones.";

export const SUGERENCIAS = ["Plan del pago", "¿Cuánto me llega?", "Impuestos", "Mis cambios", "Garantías"];

export function responder(entrada: string, c: ContextoChat): Respuesta {
  const t = norm(entrada);
  const frente = c.compra && c.trm ? (1 - c.compra / c.trm) * 100 : null;

  if (/impuest|dian|apart/.test(t)) {
    return { texto: `Aparto ${usd(c.impuestosUsd)} para impuestos, en dólares. Belo no los bloquea.`, cifra: usd(c.impuestosUsd), accion: { id: "plan", etiqueta: "Ajustar el plan" } };
  }
  // Preguntas por el futuro del precio: Milo no adivina (regla 8). Va antes del plan porque «mejor día para cambiar» también dice «cambiar».
  if (/(mejor|peor) (dia|momento|hora)|(dia|momento|hora) (es|sera|seria) (mejor|bueno|peor)|cuando (me |nos )?(cambi|conviene|es mejor)|(me )?conviene (cambiar|esperar|vender)|espero o|cambio (ya|hoy|ahora) o|(va a|vaya a|ira a) (subir|bajar)|\b(sube|subira|baja|bajara)\b|manana/.test(t)) {
    return { texto: `Nadie sabe qué día será mejor, y no voy a adivinar. Hoy Belo paga ${c.compra ? tasa(c.compra) : "lo que ves en la ficha"} por dólar.`, accion: { id: "plan", etiqueta: "Ver el plan" } };
  }
  // «Cotizar» es pedir la ficha de un cambio: se hace desde el plan, donde la persona ve el monto y la aprueba en Belo.
  if (/cotiz|ficha|aprob/.test(t) && !/garant|segur|confi|control|permiso/.test(t)) {
    return { texto: `Para cotizar armo primero el plan: ${usd(c.aPesosUsd)} a pesos. La cotización la pides ahí y la apruebas tú en Belo.`, cifra: `${usd(c.aPesosUsd)} a pesos`, accion: { id: "plan", etiqueta: "Cotizar ahora" } };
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
  return { texto: NO_ENTENDI };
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

/** «Por encima de la TRM» dicho del precio de Belo. */
export const DIRECCION_TRM_MALA = /(?:por encima|superior|m[aá]s alto|sobre)[^.]{0,30}\bTRM/i;

/** Los montos para los que Milo ya trae la cuenta hecha. Para cualquier otro, da la tasa por dólar y ofrece armar la ficha. */
const MONTOS_USD = [100, 250, 500, 1000, 1500];

/**
 * Los montos en dólares que la persona mencionó, para calcularles la fila antes de llamar al modelo.
 * Es lo que permite que «¿cuánto me llega si cambio 730?» se conteste con una cuenta hecha por el código
 * y no de cabeza: el modelo nunca multiplica. Entiende «500», «1.200» y «1,200»; ignora lo que no parece
 * un monto en dólares (años, porcentajes chicos, millones de pesos).
 */
export function montosDe(entrada: string): number[] {
  const encontrados: number[] = [];
  const agregar = (n: number) => {
    if (Number.isFinite(n) && n >= 10 && n <= 100_000 && !MONTOS_USD.includes(n) && !encontrados.includes(n)) encontrados.push(n);
  };
  // Lo dicho en pesos o en millones no es un monto en dólares; «5 mil» y «20 mil» sí: se leen como 5.000 y 20.000, no como 5 y 20.
  let resto = entrada.replace(/[0-9][0-9.,]*( mil| millon(es)?)?( de)? pesos/gi, " ").replace(/[0-9]+(?:[.,][0-9]+)? ?millon(?:es)?/gi, " ");
  resto = resto.replace(/([0-9]+(?:[.,][0-9]+)?) ?mil(?![a-z])/gi, (_m, g: string) => {
    agregar(Number(g.replace(",", ".")) * 1000);
    return " ";
  });
  for (const crudo of resto.match(/\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d{1,2})?/g) ?? []) {
    const miles = /^\d{1,3}(?:[.,]\d{3})+$/.test(crudo);
    const n = Number(miles ? crudo.replace(/[.,]/g, "") : crudo.replace(",", "."));
    agregar(n);
  }
  return encontrados.slice(0, 3);
}

/**
 * «¿Y cuánto cuesta eso frente a la TRM?» no trae monto: «eso» es el de hace un momento. Si la pregunta no dice uno, se le suma el último
 * monto de los últimos turnos de la persona, para que el código le calcule la fila al modelo y el modelo no tenga que calcular de cabeza.
 */
export function entradaConMonto(entrada: string, antes: { de: string; texto: string }[]): string {
  if (montosDe(entrada).length > 0) return entrada;
  const previo = antes.slice(-6).reverse().find((t) => t.de === "yo" && montosDe(t.texto).length > 0);
  return previo ? `${entrada} ${previo.texto}` : entrada;
}

/** Facturar, declarar y retener es de un contador. Si el modelo opina de eso (y lo hizo), no se muestra. */
export const TEXTO_IMPUESTOS = "De impuestos y facturación no opino: eso lo define tu contador. Yo solo aparto el porcentaje que tú elijas.";
export function opinaDeImpuestos(texto: string): boolean {
  return /factur|declar|retenci[oó]n|(^|[^a-z])renta([^a-z]|$)/i.test(texto);
}

/**
 * Lo que Milo sabe hoy, escrito para que el modelo lo lea: el precio de Belo, la TRM, una tabla de montos
 * con lo que llega y lo que cuesta, lo que encontraron los agentes. Todo lo calcula el código aquí; el modelo
 * solo lo lee. Con esto la mayoría de las preguntas se contestan en un solo viaje al modelo, sin herramientas,
 * y es la diferencia entre responder en 1 s o en 3 s.
 */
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

/**
 * Milo responde con el modelo. Si algo falla, cae en `responder` (palabras clave) y nadie se entera.
 * Solo para el servidor: usa la llave del entorno.
 */
export async function responderConModelo(
  entrada: string,
  c: ContextoChat,
  antes: TurnoChat[] = [],
  hallazgos: { mensaje: string; cifra?: string }[] = [],
): Promise<Respuesta> {
  const { conversar } = await import("./milo-chat.ts");
  const respaldo = responder(entrada, c);

  // Un solo viaje al modelo: lo que el código ya calculó hoy va en el prompt, no detrás de herramientas.
  const datos = datosDeHoy(c, hallazgos, entradaConMonto(entrada, antes));
  const salida = await conversar(
    "accion",
    [
      ...antes.map((t) => ({ de: (t.de === "yo" ? "persona" : "milo") as "persona" | "milo", texto: t.texto })),
      { de: "persona" as const, texto: entrada },
    ],
    datos,
  );
  if (salida.sinLlave || salida.falla || !salida.dice) return respaldo;

  // Regla 3: toda cifra tiene que venir del código o de lo que la persona escribió; si el modelo calculó algo, no se muestra.
  const fuentes = [
    ...numerosEn(salida.fuentes),
    ...numerosEn(datos), // la tasa, la tabla de montos y los hallazgos que el código acaba de armar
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
  if (opinaDeImpuestos(salida.dice)) return { texto: TEXTO_IMPUESTOS, guarda: "impuestos" };
  // Reglas 8, 9 y 10: el chat pasa por el mismo filtro que los agentes.
  if (!revisarTexto(salida.dice).ok) return { ...respaldo, guarda: "reglas" };

  // La acción la sigue eligiendo el código: el botón lleva a una pantalla real, y eso no se improvisa.
  // Sin asteriscos ni comillas invertidas (en pantalla estorban y la voz podría leerlos) y sin voseo: Milo es neutro.
  return { texto: aTonoNeutro(salida.dice.replace(/[*`]/g, "")), cifra: respaldo.cifra, accion: respaldo.accion };
}
