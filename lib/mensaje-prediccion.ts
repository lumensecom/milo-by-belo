// Lo que Milo dice de la predicción, con su prueba a la vista. Puro y sin dependencias de servidor: lo usan el agente de predicción
// (lib/agentes/agentes.ts) y el panel, que lo dice junto a la gráfica sin pasar por el modelo de lenguaje.
import { pct } from "../agents/decision/src/formato.ts";

/**
 * Lo que dice el agente de predicción, con su prueba a la vista. La señal SIEMPRE aparece, pero Milo nunca la hace pasar
 * por más de lo que es: si el modelo no le gana a «repetir la dirección que más se repite», lo dice con las dos cifras y
 * aclara que no la usa para decidir. Así se ve el modelo y se ve su honestidad, y no se promete nada (reglas 8 y 9).
 */
export function mensajePrediccion(direccion: "sube" | "baja" | "estable", dias: number, aciertoPct: number, referenciaPct: number, usable: boolean): string {
  const acierto = pct(aciertoPct, 0);
  if (usable) {
    if (direccion === "estable") return `El modelo no ve una dirección clara en ${dias} días, con ${acierto} de acierto en su prueba. No es seguro.`;
    const sentido = direccion === "sube" ? "al alza" : "a la baja";
    return `El modelo ve una tendencia ${sentido} en ${dias} días, con ${acierto} de acierto en su prueba. No es seguro.`;
  }
  const prueba = `acierta ${acierto} frente a ${pct(referenciaPct, 0)} de repetir la dirección más común: no la uso para decidir. No es seguro.`;
  if (direccion === "estable") return `Mi modelo de tendencia no ve una dirección clara en ${dias} días y ${prueba}`;
  const sentido = direccion === "sube" ? "al alza" : "a la baja";
  return `Mi modelo de tendencia ve la tasa ${sentido} en ${dias} días, pero ${prueba}`;
}
