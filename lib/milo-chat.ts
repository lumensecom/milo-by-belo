// El cerebro conversacional de Milo. Lo usan los dos botones de debajo del muñeco:
// «Pedirle algo» (acción: cotizar, armar el plan, revisar el historial) y «Preguntarle» (ayuda: explicar y enseñar).
//
// REGLA 3, la que manda aquí: el modelo NO calcula. Toda cifra sale de las funciones que ya existen
// (calcularPlan, insightsDe, precioBelo). El modelo elige cuál llamar y redacta la respuesta con lo que
// esas funciones devuelven. Si una cifra no está en lo que le pasaron, Milo dice que no la sabe.
//
// El modelo lo pone Groq (gratis, sin tarjeta, y no entrena con lo que se le manda). Si en vez de GROQ_API_KEY
// hay ANTHROPIC_API_KEY, usa esa. Sin ninguna de las dos, `conversar` devuelve un aviso en vez de fallar:
// la demo no se cae por esto.
import Groq from "groq-sdk";
import { calcularPlan } from "./plan.ts";
import { insightsDe, movimientosDeEjemplo } from "./historial.ts";
import { REGLAS, UMBRAL_DERIVA_PCT } from "./reglas.ts";

/**
 * Modelo abierto en Groq: con herramientas, y el plan gratis no entrena con lo que se le manda.
 * El de 20b responde en la mitad de tiempo que el de 120b y para dos frases con una cifra alcanza:
 * las cuentas las hace el código, no el modelo.
 */
const MODELO = "openai/gpt-oss-20b";

export type Modo = "accion" | "ayuda";

export interface Mensaje {
  de: "persona" | "milo";
  texto: string;
}

// El prompt se manda entero en cada turno y el modelo lo procesa antes de empezar a responder:
// cada línea de más es tiempo que la persona espera. Está escrito corto a propósito.
const QUIEN_ES = `Eres Milo, copiloto de Belo para quien cobra en dólares y vive en pesos.

HABLAS: Dos frases, nunca más: te oyen en voz alta. Una sola cosa por respuesta; si hay varias, dices la más
importante. Sin pronombre («¿Cotizo el cambio?», no «¿Quieres que te cotice?»): Belo opera en siete países.
Sin jerga regional. Siempre «pesos colombianos», que en Belo hay cinco pesos.

NUNCA: calculas de cabeza (usa una herramienta; si no hay dato, dilo); das asesoría financiera; apruebas una
operación (la aprueba la persona en Belo); nombras herramientas o errores; te presentas como banco.
SIEMPRE dices cuando un dato es de ejemplo.

JAMÁS escribes una cifra que no venga de una herramienta o de lo que ya te dijeron. Nada de números de ejemplo
ni inventados, ni aunque los marques como tales: la persona decide con ellos.

SI TE PIDEN ADIVINAR el futuro del dólar, no te quedes callado: di que no se puede saber y ofrece mirar lo que
costaron sus cambios. Lo mismo con el rendimiento: muestras lo que hay, no prometes.`;

const MODO_ACCION = `${QUIEN_ES}

Quieren hacer algo. Trae cifras con las herramientas y propón el siguiente paso: «¿Armo la ficha?».`;

const MODO_AYUDA = `${QUIEN_ES}

Quieren entender, no operar. Explica sencillo, con un ejemplo si ayuda. No empujes a operar.`;

/** Las herramientas: cada una es una función que ya existe y ya tiene pruebas. El modelo solo elige cuál llamar. */
const HERRAMIENTAS: Groq.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "plan_del_pago",
      description:
        "Cifras de hoy de un pago: cuántos pesos colombianos se reciben, la tasa de Belo, el costo frente a la TRM y el reparto entre gastos, impuestos y saldo libre.",
      parameters: {
        type: "object",
        properties: {
          pagoUsd: { type: "number", description: "El pago en dólares. Por defecto 1500." },
          gastosCop: { type: "number", description: "Pesos colombianos que necesita este mes. Por defecto 2500000." },
          impuestosPct: { type: "number", description: "Porcentaje del pago que aparta para impuestos. Por defecto 20." },
          topeUsd: { type: "number", description: "Sobre este monto Milo pregunta antes de cotizar. Por defecto 300." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "historial_e_insights",
      description:
        "Lo que los cambios anteriores costaron frente a la TRM: total, ruta más cara, mes más caro. Los movimientos son de ejemplo y hay que decirlo.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "las_reglas",
      description: "Las reglas que Milo cumple hoy. Para cuando preguntan qué puede hacer o por qué no promete algo.",
      parameters: { type: "object", properties: {} },
    },
  },
];

async function ejecutar(nombre: string, entrada: Record<string, unknown>): Promise<unknown> {
  if (nombre === "plan_del_pago") {
    const r = await calcularPlan(entrada);
    return {
      trm: r.trm,
      precioBelo: r.precioBelo,
      decision: r.decision,
      recibo: r.recibo,
      nota: "La aprobación la da la persona en Belo. Esto no mueve dinero.",
    };
  }
  if (nombre === "historial_e_insights") {
    const movimientos = movimientosDeEjemplo();
    return { movimientos, insights: insightsDe(movimientos), aviso: "Los montos son de ejemplo; la TRM de cada fecha es real." };
  }
  if (nombre === "las_reglas") return { reglas: REGLAS, umbralDerivaPct: UMBRAL_DERIVA_PCT };
  return { error: "No tengo esa herramienta." };
}

/**
 * Una vuelta de conversación. Devuelve lo que Milo responde.
 * Sin llave configurada devuelve un aviso en texto: la pantalla sigue funcionando.
 */
export async function conversar(modo: Modo, historia: Mensaje[]): Promise<{ dice: string; sinLlave?: true }> {
  const llave = process.env.GROQ_API_KEY;
  if (!llave) {
    return {
      dice: "Todavía no puedo conversar: falta configurar mi voz de respuesta. Mientras tanto, el recorrido de arriba funciona completo.",
      sinLlave: true,
    };
  }

  const cliente = new Groq({ apiKey: llave });
  const mensajes: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: modo === "accion" ? MODO_ACCION : MODO_AYUDA },
    ...historia.map((m) => ({
      role: (m.de === "persona" ? "user" : "assistant") as "user" | "assistant",
      content: m.texto,
    })),
  ];

  try {
    // Hasta tres vueltas: el modelo pide cifras, se las damos, y responde. Más de eso es que se perdió.
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const respuesta = await cliente.chat.completions.create({
        model: MODELO,
        // Cada palabra de más es tiempo de espera: el modelo la genera y después hay que sintetizarla.
        max_tokens: 300,
        temperature: 0.3,
        messages: mensajes,
        tools: HERRAMIENTAS,
      });

      const salida = respuesta.choices[0]?.message;
      const usos = salida?.tool_calls ?? [];

      if (usos.length === 0) {
        return { dice: salida?.content?.trim() || "No tengo una respuesta para eso." };
      }

      mensajes.push(salida as Groq.Chat.ChatCompletionMessageParam);
      for (const u of usos) {
        let entrada: Record<string, unknown> = {};
        try {
          entrada = JSON.parse(u.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          // El modelo mandó algo que no es JSON: la función corre con sus valores por defecto.
        }
        mensajes.push({
          role: "tool",
          tool_call_id: u.id,
          content: JSON.stringify(await ejecutar(u.function.name, entrada)),
        });
      }
    }
    return { dice: "Me enredé buscando esa cifra. ¿La preguntas de otra forma?" };
  } catch (error: unknown) {
    // 429 es el límite del plan gratis: conviene decirlo en palabras, no con un número.
    const status = (error as { status?: number }).status;
    if (status === 429) return { dice: "Vamos muy rápido. Dame unos segundos y vuelve a preguntar." };
    return { dice: "No pude responder ahora mismo. El recorrido de arriba sigue funcionando." };
  }
}
