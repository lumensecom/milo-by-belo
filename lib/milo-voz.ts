// La voz de Milo. ← AQUÍ ENCHUFAN DIEGO Y SANTIAGO D.
//
// Un solo lugar con las frases por momento. La app llama a `voz(momento, datos)`; cambiar el tono o escribir variantes
// no obliga a tocar las pantallas. Reglas (docs/producto/decision_agentes-y-reglas.md): frases cortas, una cifra en pesos
// en cada mensaje, sin nombres de herramientas ni códigos de error, y nunca prometer el mejor día ni rendimiento.
//
// CÓMO HABLA MILO (si escribes una frase nueva, respeta esto):
//
// 1. Sin pronombre regional. Belo opera en siete países: «tú» chirría en Buenos Aires y «vos» en Bogotá.
//    Se escribe en primera persona del verbo y se esquiva el pronombre.
//      ✗ «¿Quieres que te cotice?»     ✓ «¿Cotizo el cambio?»
//      ✗ «Tu pago llegó»               ✓ «Llegó un pago de US$1.500»
//    Cuando la segunda persona es inevitable, se usa el imperativo neutro («mira», «decide»), que vale en todos lados.
//
// 2. Sin regionalismos de dinero. Nada de parcero, che, güey, pana, chévere, bacano, lana, guita.
//    Dinero, pago, saldo, cambio, cuenta. «Pesos colombianos», nunca «pesos» a secas: en el catálogo de Belo hay cinco.
//
// 3. Una cifra por frase (regla 12), y va primero cuando es la noticia.
//
// 4. Mala noticia: directa, con la salida en la misma frase. Nunca culpa a la persona ni dramatiza.
//
// 5. Nunca promete (reglas 8 y 9). Describe lo que pasó, nunca lo que va a pasar.
//      ✗ «Mañana va a subir»           ✓ «Está 1,4 % abajo de su promedio de 20 días. No es seguro que suba.»
//
// 6. Lo simulado se dice en la misma frase, no en una nota al pie (regla 13).
//
// 7. De 12 a 20 palabras. Estas frases se oyen en voz alta: si no se dicen de un respiro, son largas.
export type Momento =
  | "bienvenida"
  | "pago-llego"
  | "ficha"
  | "plan"
  | "tope"
  | "aprobacion"
  | "deriva"
  | "link-vencido"
  | "aprobado"
  | "recibo"
  | "insight"
  | "garantias"
  | "mi-plata"
  /** Una frase que la pantalla ya armó con sus cifras. Milo solo la dice: llega en `texto`. */
  | "recorrido";

export interface DatosVoz {
  usd?: string;
  pesos?: string;
  tasa?: string;
  frenteTrm?: string;
  tope?: string;
  cifra?: string;
  texto?: string;
}

export function voz(momento: Momento, d: DatosVoz = {}): { dice: string; cifra?: string } {
  switch (momento) {
    case "bienvenida":
      return { dice: "Hola, soy Milo. Por ahora solo miro la cuenta: no muevo nada sin permiso." };
    case "pago-llego":
      return { dice: `Llegó un pago de ${d.usd}. Ya armé el plan; la decisión es tuya.`, cifra: d.cifra };
    case "ficha":
      return { dice: `Belo paga ${d.tasa} por dólar digital. Es ${d.frenteTrm} menos que la TRM de hoy.`, cifra: d.cifra };
    case "plan":
      return { dice: d.texto ?? "A pesos va solo lo del mes. Lo de impuestos queda aparte, en dólares.", cifra: d.cifra };
    case "tope":
      return { dice: `Pasa del tope de ${d.tope}. Pregunto antes de pedir la cotización.` };
    case "aprobacion":
      return { dice: "Este es el cambio que propongo. Se aprueba en Belo: yo no puedo." };
    case "deriva":
      return { dice: d.texto ?? "El precio se movió desde la ficha. Me detengo y muestro la nueva.", cifra: d.cifra };
    case "link-vencido":
      return { dice: "Pasaron los 15 minutos y el link venció. Pido otra cotización." };
    case "aprobado":
      return { dice: "Aprobado en Belo. Aquí está el recibo, con lo que costó de verdad." };
    case "recibo":
      return { dice: "Así quedó el cambio, con su costo frente a la TRM.", cifra: d.cifra };
    case "insight":
      return { dice: d.texto ?? "Esto no se ve a primera vista. Son movimientos de ejemplo, no reales.", cifra: d.cifra };
    case "garantias":
      return { dice: "Esto cumplo hoy, y esto todavía no. Prefiero decirlo de frente." };
    case "mi-plata":
      return { dice: "Esto hay en la cuenta. Solo lo miro; lo de impuestos lo aparto en dólares." };
    case "recorrido":
      // La pantalla ya la armó con sus cifras; aquí no se reescribe.
      return { dice: d.texto ?? "", cifra: d.cifra };
  }
}

/**
 * Las formas de voseo que un modelo se le escapa aunque el prompt lo prohíba, y su forma neutra.
 * Milo habla para siete países: «querés» es natural en Buenos Aires y raro en Bogotá, así que la regla
 * es no usarlo, y se hace cumplir con código y no con un «por favor» al modelo.
 */
const VOSEO: Record<string, string> = {
  querés: "quieres", tenés: "tienes", podés: "puedes", sabés: "sabes", necesitás: "necesitas",
  preferís: "prefieres", decís: "dices", hacés: "haces", vivís: "vives", pensás: "piensas",
  sentís: "sientes", mirá: "mira", fijate: "fíjate", vení: "ven", contame: "cuéntame", decime: "dime",
};

/** Cambia el voseo por su forma neutra, conservando la mayúscula inicial. Lo que ya es neutro no se toca. */
export function aTonoNeutro(texto: string): string {
  // Lookarounds con \p{L} y no \b: «querés» termina en una letra con tilde y \b no la cuenta como palabra.
  return texto.replace(new RegExp(`(?<![\p{L}])(${Object.keys(VOSEO).join("|")})(?![\p{L}])`, "giu"), (hallada) => {
    const neutra = VOSEO[hallada.toLowerCase()];
    return hallada[0] === hallada[0].toUpperCase() ? neutra[0].toUpperCase() + neutra.slice(1) : neutra;
  });
}
