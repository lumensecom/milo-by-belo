// El guardia de la regla 3 («todo número sale de código»), aplicado a lo que ESCRIBE el modelo.
//
// Pedirle al modelo en el prompt que no invente cifras no alcanza: en las pruebas, el modelo grande dijo que
// 473 dólares «equivalen a ≈ $1.639» cuando son unos $1.627.000. Lo había calculado de cabeza y mal.
// Aquí se revisa, con código, que cada cifra de la respuesta salga de lo que el código le dio.
// Función pura: sin red, sin archivos; se prueba en tests/cifras.test.ts.

/**
 * Una cifra con sus separadores de miles y decimales, en cualquiera de las formas en que se escribe:
 * «1.720.620», «1 720 620», «3.498,46», «6,4», «730». El primer grupo exige bloques de 3 dígitos para no
 * pegar dos números que solo están separados por un espacio («500 1.200»).
 */
const CIFRA = /\d{1,3}(?:[  .,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g;

/** Los números chicos son conteos de la frase («2 frases», «20 días», «15 minutos»), no cifras de dinero. */
const LARGO_MINIMO = 3;

const soloDigitos = (s: string) => s.replace(/\D/g, "");

/** Los dígitos de cada cifra que aparece en un texto, sin separadores: «3.498,46» → «349846». */
function digitosDe(texto: string): string[] {
  return (texto.match(CIFRA) ?? []).map(soloDigitos);
}

/**
 * Las cifras de `respuesta` que NO salen de los datos del código ni de lo que la persona dijo.
 * Devuelve cada una tal como la escribió el modelo, para poder mostrarla en un aviso o en un reintento.
 *
 * Una cifra se acepta si:
 *  - es chica (menos de 3 dígitos): son conteos, no dinero;
 *  - aparece en los datos o en lo que dijo la persona, escrita con cualquier separador;
 *  - es el comienzo de una cifra conocida: redondear «1.720.620» a «1.720 mil» no inventa nada.
 */
export function cifrasInventadas(respuesta: string, datos: string, ...dichoPorLaPersona: string[]): string[] {
  const conocidas = digitosDe([datos, ...dichoPorLaPersona].join("\n"));
  const inventadas: string[] = [];

  for (const cruda of respuesta.match(CIFRA) ?? []) {
    const digitos = soloDigitos(cruda);
    if (digitos.length < LARGO_MINIMO) continue;
    if (conocidas.some((k) => k === digitos || k.startsWith(digitos))) continue;
    inventadas.push(cruda);
  }
  return inventadas;
}

/**
 * La respuesta sin las frases que traen una cifra inventada. Es lo que queda cuando el modelo insiste después
 * de un reintento: se pierde la frase mala y se conserva el resto, que suele seguir siendo una buena respuesta
 * («¡Qué lindo detalle! … ¿Armo la ficha?»). Si no queda nada, devuelve vacío y quien llama usa el respaldo.
 */
export function sinCifrasInventadas(respuesta: string, datos: string, ...dichoPorLaPersona: string[]): string {
  return respuesta
    .split(/(?<=[.!?])\s+/)
    .filter((frase) => cifrasInventadas(frase, datos, ...dichoPorLaPersona).length === 0)
    .join(" ")
    .trim();
}
