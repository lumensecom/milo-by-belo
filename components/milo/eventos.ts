// Milo by belo · el idioma con el que los agentes le hablan a Milo.
//
// Milo es la cara de TODOS los agentes del MVP (cambio de divisas, gastos,
// ahorro, impuestos, seguridad, operaciones con belo). Ningún agente pinta la
// interfaz: cada uno emite un `EventoMilo` y Milo decide cara, texto y orden.
//
// Regla del reto: un agente nunca mueve plata solo. Toda operación sale como
// `pide-aprobacion` y la persona la aprueba en belo (link + código por correo).

import type { EstadoMilo } from "./Milo";

/** Quién está trabajando por detrás. Se muestra como etiqueta pequeña, nunca como otro personaje. */
export type AgenteMilo =
  | "cambio" //    cuánto cambiar, por dónde, día raro, recibo (capa de Carlos)
  | "prediccion" // señal de la tasa, con su probabilidad
  | "gastos" //    suscripciones, cobros raros, presupuesto
  | "ahorro" //    apartar un % de cada ingreso, metas
  | "impuestos" // guardar la plata de la DIAN
  | "seguridad" // fraude en el momento
  | "belo"; //     operaciones reales por el MCP de belo

export type TipoEvento =
  | "trabajando" //      está calculando o consultando
  | "explica" //         redacta una explicación o un recibo
  | "pide-aprobacion" // propone una operación: la persona decide
  | "oportunidad" //     algo bueno fuera de lo normal (tasa alta, ruta más barata)
  | "dia-raro" //        la tasa está fuera de su rango normal, hacia el lado malo
  | "alerta" //          posible fraude, cobro raro, tope o retención
  | "logro" //           ahorro hecho, meta cumplida, cobro frenado
  | "todo-bien"; //      resumen sin novedades

export type EventoMilo = {
  agente: AgenteMilo;
  tipo: TipoEvento;
  /** Lo que Milo dice, en español simple, sin jerga cripto. Una o dos frases. */
  mensaje: string;
  /** Cifra que respalda el mensaje, p. ej. "+1,2 % sobre el promedio de 20 días". Obligatoria en oportunidad y dia-raro. */
  cifra?: string;
  /** Cambia el texto del sticker (dos líneas). Si no viene, se usa el del estado. */
  sticker?: [string, string];
  /**
   * Solo en pide-aprobacion. Belo pide mostrar SIEMPRE, antes de confirmar:
   * monto, comisión, tasa, vencimiento y de qué saldo sale. Nunca nombres de
   * herramientas ni códigos de error. La conversión es irreversible.
   * - `url`: el link de belo, cuando lo hay. En la cuenta propia no hay link:
   *   la persona aprueba desde la notificación de la app de belo.
   */
  aprobacion?: {
    monto: string; //     "200 dólares digitales"
    recibe: string; //    "$698.400 pesos"
    tasa: string; //      "$3.492 por dólar"
    comision: string; //  "$3.100"
    desde: string; //     "tu saldo en dólares digitales"
    venceEn: string; //   ISO; la cotización vence a los 15 min
    url?: string;
  };
  /** Pista para elegir pose en logro y alerta. */
  tema?: "ahorro" | "meta" | "cobro" | "impuestos" | "presupuesto";
};

/** Qué cara pone Milo para cada evento. */
export function estadoParaEvento(e: EventoMilo): EstadoMilo {
  switch (e.tipo) {
    case "trabajando":
      return "pensando";
    case "explica":
      return "hablando";
    case "pide-aprobacion":
      return "tu-manejas";
    case "oportunidad":
      return "hoy-conviene";
    case "dia-raro":
      return "mejor-espera";
    case "alerta":
      if (e.tema === "presupuesto") return "presupuesto";
      return "alerta";
    case "logro":
      if (e.tema === "meta") return "meta-cumplida";
      if (e.tema === "cobro") return "cero-deudas";
      if (e.tema === "impuestos") return "impuestos";
      return "ahorre";
    case "todo-bien":
      return "todo-bajo-control";
  }
}

/** Más alto = más urgente. Un evento urgente interrumpe a uno menos urgente. */
export const PRIORIDAD: Record<TipoEvento, number> = {
  alerta: 5,
  "pide-aprobacion": 4,
  "dia-raro": 3,
  oportunidad: 3,
  logro: 2,
  explica: 1,
  "todo-bien": 1,
  trabajando: 0,
};

/** Nombre visible de cada agente (la etiqueta pequeña sobre la burbuja). */
export const NOMBRE_AGENTE: Record<AgenteMilo, string> = {
  cambio: "Cambio de dólares",
  prediccion: "Tasa del día",
  gastos: "Tus gastos",
  ahorro: "Ahorro",
  impuestos: "Impuestos",
  seguridad: "Seguridad",
  belo: "Operación en belo",
};
