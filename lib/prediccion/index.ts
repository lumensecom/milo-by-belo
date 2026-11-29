import type { PuertoPrediccion } from "../puertos/tipos.ts";
import { regresionEjemplo } from "./regresion.ts";
import { regresionHistorica } from "./regresion-historica.ts";

/** Los modelos disponibles. Santiago B agrega el suyo aquí y lo elige con PREDICCION_MODELO. */
export const MODELOS: Record<string, PuertoPrediccion> = {
  "regresion-ejemplo": regresionEjemplo,
  "regresion-historica": regresionHistorica,
};

export function getPrediccion(): PuertoPrediccion {
  return MODELOS[process.env.PREDICCION_MODELO ?? "regresion-ejemplo"] ?? regresionEjemplo;
}
