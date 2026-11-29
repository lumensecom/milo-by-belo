// La capa de reglas: lo que Milo hace cumplir con código, sin depender de que el modelo se porte bien.
// Cada regla tiene su prueba en tests/reglas.test.ts. La lista completa y su porqué está en docs/decision_agentes-y-reglas.md.

/** R5: hasta cuánto puede alejarse la cotización de la ficha antes de que Milo se detenga. Propuesta, falta justificarlo con datos. */
export const UMBRAL_DERIVA_PCT = 0.5;

/** R7: lo que dura el link de aprobación de belo. */
export const VIDA_LINK_MS = 15 * 60_000;

export interface Deriva {
  /** % que cambió la tasa entre la ficha y la cotización (negativo = te llega menos). */
  derivaPct: number;
  frena: boolean;
  texto: string;
}

/** R5. Si la cotización final es peor que la ficha por más del umbral, Milo no avanza. Si mejora, solo avisa. */
export function guardiaDeriva(tasaFicha: number, tasaCotizada: number, umbralPct = UMBRAL_DERIVA_PCT): Deriva {
  const derivaPct = ((tasaCotizada - tasaFicha) / tasaFicha) * 100;
  const abs = Math.abs(derivaPct).toLocaleString("es-CO", { maximumFractionDigits: 1 });
  if (derivaPct < 0 && -derivaPct > umbralPct) {
    return {
      derivaPct,
      frena: true,
      texto: `El precio bajó ${abs} % desde la ficha. Mi límite es ${umbralPct.toLocaleString("es-CO")} %, así que no avanzo. Te muestro la ficha nueva.`,
    };
  }
  if (derivaPct > 0 && derivaPct > umbralPct) {
    return { derivaPct, frena: false, texto: `El precio mejoró ${abs} % desde la ficha. Puedes seguir; te muestro la ficha nueva.` };
  }
  return { derivaPct, frena: false, texto: "El precio sigue igual que en la ficha." };
}

/** R6. Sobre el tope de la persona, Milo pregunta antes de pedir la cotización. */
export function preguntaAntesDeCotizar(usd: number, topeSinAprobacionUsd: number): boolean {
  return usd > topeSinAprobacionUsd;
}

/** R7. El link de belo vence a los 15 minutos; después hay que pedir otra cotización. */
export function estadoLink(venceEnIso: string, ahoraMs = Date.now()): { vigente: boolean; segundos: number } {
  const segundos = Math.max(0, Math.round((new Date(venceEnIso).getTime() - ahoraMs) / 1000));
  return { vigente: segundos > 0, segundos };
}

export type EstadoRegla = "cumple" | "parcial" | "pendiente";

export interface Regla {
  id: number;
  texto: string;
  estado: EstadoRegla;
  /** Dónde se cumple o qué falta. */
  nota: string;
}

/** Las 13 reglas y cuánto cumple esta demo hoy. Se actualiza a mano; si no está probado, no dice «cumple». */
export const REGLAS: Regla[] = [
  { id: 1, texto: "Nunca ejecuta sin la aprobación de Belo.", estado: "parcial", nota: "En la demo la aprobación es simulada. Con el MCP real la pone Belo (link y código por correo)." },
  { id: 2, texto: "Arranca en «solo mirar».", estado: "cumple", nota: "El recorrido empieza sin permiso de operar." },
  { id: 3, texto: "Todo número sale de código, no del modelo.", estado: "cumple", nota: "Las cifras salen del cálculo del plan y de los precios de Belo y la TRM." },
  { id: 4, texto: "Toda propuesta lleva su ficha.", estado: "cumple", nota: "Monto, tasa, costo frente a la TRM, vencimiento y de qué saldo sale." },
  { id: 5, texto: "Guardia de deriva: si el precio se aleja de la ficha, no avanza.", estado: "cumple", nota: "Umbral de 0,5 % (propuesta). Se puede probar en el paso de aprobación." },
  { id: 6, texto: "Tope de la persona: sobre ese monto, pregunta antes.", estado: "cumple", nota: "Se aplica antes de pedir la cotización." },
  { id: 7, texto: "La cotización vence y Milo vuelve a pedir otra.", estado: "cumple", nota: "Cuenta regresiva en la ficha: 15 minutos en la demo y alrededor de 1 minuto con Belo real." },
  { id: 8, texto: "Nunca promete el mejor día.", estado: "cumple", nota: "Los avisos llevan una cifra frente al promedio de 20 días." },
  { id: 9, texto: "No promete rendimiento.", estado: "parcial", nota: "El rendimiento se muestra como estimado y variable; el bono de campaña no está garantizado." },
  { id: 10, texto: "No da asesoría financiera.", estado: "parcial", nota: "Informa y propone; falta revisar el texto con alguien que sepa de regulación." },
  { id: 11, texto: "Si no puede explicar un movimiento, no lo propone.", estado: "pendiente", nota: "Falta la prueba que lo haga cumplir." },
  { id: 12, texto: "Habla como persona, con una cifra en pesos.", estado: "parcial", nota: "Falta el banco de frases final de Diego y Santiago D." },
  { id: 13, texto: "Dice cuándo algo es simulado.", estado: "cumple", nota: "Cada dato de ejemplo lleva su etiqueta." },
];
