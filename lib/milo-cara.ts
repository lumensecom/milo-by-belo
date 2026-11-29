// Qué cara pone Milo en la app de celular, aparte de las que mandan los agentes.
// Dos reglas: la cara sigue al tema de lo que se habla, y el relleno nunca celebra un logro ni opina de la tasa
// (esas caras son de eventos reales: ver docs/mascota/expresiones-milo.md).
import type { EstadoMilo } from "../components/milo/Milo";

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// El orden importa: «impuestos» gana sobre «apartar», porque apartar plata para la DIAN es de impuestos.
const TEMAS: [RegExp, EstadoMilo][] = [
  [/impuesto|dian|contador/, "impuestos"],
  [/alcanc|ahorr|rinde|rendimiento/, "ahorre"],
  [/aprueb|aprobar|aprobacion|garanti|contrasena|seguro/, "tu-manejas"],
  [/historial|recibo|gasto|presupuesto|tus cambios/, "presupuesto"],
];

/** La cara que va con lo que Milo está diciendo, o null si el tema no es claro. */
export function caraPorTema(texto: string): EstadoMilo | null {
  const t = sinTildes(texto);
  return TEMAS.find(([re]) => re.test(t))?.[1] ?? null;
}

/** Caras de relleno para que Milo no se quede en una sola. Sin sticker y sin logros. */
export const REPERTORIO_MENU: readonly EstadoMilo[] = ["hablando", "tu-manejas", "presupuesto", "todo-bajo-control"];
export const REPERTORIO_CHAT: readonly EstadoMilo[] = ["idle", "hablando", "presupuesto", "tu-manejas", "todo-bajo-control"];

/** Lo que hace Milo cuando se apunta a una opción del menú. Los stickers nombran el tema, no prometen nada hecho. */
export const STICKER_OPCION: Record<string, { cara: EstadoMilo; sticker: [string, string] }> = {
  "Plan del pago": { cara: "tu-manejas", sticker: ["Tú", "decides"] },
  "¿Cuánto me llega?": { cara: "hablando", sticker: ["", ""] },
  Impuestos: { cara: "impuestos", sticker: ["Tus", "impuestos"] },
  "Mis cambios": { cara: "presupuesto", sticker: ["Tus", "cambios"] },
  Garantías: { cara: "todo-bajo-control", sticker: ["Tú", "apruebas"] },
  Alcancías: { cara: "ahorre", sticker: ["Tus", "alcancías"] },
};
