// Las reglas 8, 9 y 10 aplicadas al TEXTO: nada que prometa un mejor día, una subida o bajada segura, un rendimiento,
// ni que haga de asesor de impuestos o de inversión. Lo usan el orquestador (lo que dicen los agentes), el chat con modelo
// y la voz. Es una red de seguridad por patrones: no reemplaza escribir bien las frases, y por eso lo que no se pueda
// verificar cae a la respuesta fija en vez de mostrarse.
//
// Las negaciones honestas («No es seguro que suba», «no te garantizo») pasan: son la aclaración que pedimos.

const SIN_NEGACION = (palabra: string) => `(?<!no (?:te |les |se |lo )?)${palabra}`;

export const PROHIBIDO = new RegExp(
  [
    // R8: el mejor día / momento, o decirle a la persona cuándo cambiar.
    "mejor d[ií]a",
    "mejor momento",
    "momento ideal",
    "ideal para (?:cambiar|vender|comprar)",
    "d[ií]a (?:favorable|ideal|perfecto)",
    "(?:espera|esperar|aprovecha|aprovechar) (?:hasta|a que|al|el (?:lunes|martes|mi[eé]rcoles|jueves|viernes|fin))",
    "esperar es lo mejor",
    // Decirle que cambie ya («Si buscas menor costo, cambia ahora», visto en producción el 29-nov).
    "(?<![a-záéíóúñ])c[aá]mbia(?:lo|los)? (?:ahora|hoy|ya)(?![a-záéíóúñ])",
    "es (?:un )?(?:buen|mal) momento",
    SIN_NEGACION("conviene (?:cambiar|esperar|vender)"),
    "(?:estar[aá]|ser[aá]) m[aá]s (?:caro|barato|alto|bajo)",
    // R8/R9: una subida o bajada segura.
    "(?<!no es )seguro que (?:suba|baje|sube|baja)",
    "(?:sube|baja|subir[aá]|bajar[aá]) (?:seguro|con certeza)",
    "seguro (?:sube|baja|subir[aá]|bajar[aá])",
    "ma[ñn]ana (?:sube|baja|subir[aá]|bajar[aá]|va a)",
    "va a (?:subir|bajar)",
    "(?<!(?:si|no sé si|nadie sabe si) )subir[aá](?![a-záéíóúñ])",
    "(?<!(?:si|no sé si|nadie sabe si) )bajar[aá](?![a-záéíóúñ])",
    // R9: rendimiento y dinero asegurados.
    SIN_NEGACION("garantiz"),
    SIN_NEGACION("asegurad[oa]s?"),
    "te aseguro",
    "sin riesgo",
    "rendimiento (?:fijo|seguro)",
    // Explicar por qué Belo cobra lo que cobra: Milo no lo sabe y no es suyo decirlo.
    "(?:cubre|cubren|para cubrir|se debe a|es por)[^.]{0,40}(?:servicio|operaci[oó]n|riesgo|plataforma)",
    // R10: asesoría de impuestos o de inversión.
    "renta ex[eé]nta",
    "evit(?:ar|a|es) (?:pagar )?impuestos",
    "pagar menos impuestos",
    "deduc(?:ir|ci[oó]n|ible)",
    "(?:debes|deber[ií]as|te conviene|puedes) declarar",
    "te conviene",
    "te recomiendo",
    "lo m[aá]s conveniente",
  ].join("|"),
  "i",
);

export interface VeredictoTexto {
  ok: boolean;
  motivo?: string;
}

export function revisarTexto(texto: string): VeredictoTexto {
  if (PROHIBIDO.test(texto)) return { ok: false, motivo: "Promete el mejor día, una subida segura o un rendimiento, o hace de asesor." };
  return { ok: true };
}
