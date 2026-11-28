// La voz de Milo. ← AQUÍ ENCHUFAN DIEGO Y SANTIAGO D.
//
// Un solo lugar con las frases por momento. La app llama a `voz(momento, datos)`; cambiar el tono o escribir variantes
// no obliga a tocar las pantallas. Reglas (docs/producto/decision_agentes-y-reglas.md): frases cortas, una cifra en pesos
// en cada mensaje, sin nombres de herramientas ni códigos de error, y nunca prometer el mejor día ni rendimiento.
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
  | "mi-plata";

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
      return { dice: "Hola, soy Milo. Por ahora solo miro tu cuenta: no puedo mover plata hasta que tú me lo permitas." };
    case "pago-llego":
      return { dice: `Te llegó un pago de ${d.usd}. Ya armé el plan para que decidas.`, cifra: d.cifra };
    case "ficha":
      return { dice: `Belo te paga ${d.tasa} por cada dólar digital. Es ${d.frenteTrm} menos que la TRM de hoy.`, cifra: d.cifra };
    case "plan":
      return { dice: d.texto ?? "Solo lo del mes va a pesos. Lo de impuestos queda aparte, en dólares.", cifra: d.cifra };
    case "tope":
      return { dice: `Es más que tu tope de ${d.tope}. Te pregunto antes de pedir la cotización.` };
    case "aprobacion":
      return { dice: "Te propongo este cambio. Tú decides en Belo: yo no puedo aprobarlo." };
    case "deriva":
      return { dice: d.texto ?? "El precio se movió desde la ficha. No avanzo; te muestro la nueva.", cifra: d.cifra };
    case "link-vencido":
      return { dice: "El link venció a los 15 minutos. Pido otra cotización y te la muestro." };
    case "aprobado":
      return { dice: "Aprobado en Belo. Ya tienes tu recibo explicado." };
    case "recibo":
      return { dice: "Listo. Así quedó todo, con el costo frente a la TRM.", cifra: d.cifra };
    case "insight":
      return { dice: d.texto ?? "Mira lo que no se ve a primera vista. Estos movimientos son de ejemplo.", cifra: d.cifra };
    case "garantias":
      return { dice: "Esto te prometo, y esto todavía no cumplo. Prefiero decírtelo." };
    case "mi-plata":
      return { dice: "Esto es lo que tienes. Yo solo lo veo; lo de impuestos lo aparto yo en dólares, Belo no lo bloquea." };
  }
}
