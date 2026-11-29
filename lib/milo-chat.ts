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

/** Modelo abierto en Groq: rápido, con herramientas, y el plan gratis no entrena con lo que se le manda. */
const MODELO = "openai/gpt-oss-120b";

export type Modo = "accion" | "ayuda";

export interface Mensaje {
  de: "persona" | "milo";
  texto: string;
}

/** Lo que Milo nunca deja de ser, en cualquiera de los dos modos. */
const QUIEN_ES = `Eres Milo, el copiloto de Belo para quien cobra en dólares y vive en pesos.

CÓMO HABLAS
- Sin pronombre regional: Belo opera en siete países, «tú» chirría en Buenos Aires y «vos» en Bogotá.
  Escribe en primera persona del verbo y esquiva el pronombre: «¿Cotizo el cambio?», no «¿Quieres que te cotice?».
- Sin regionalismos de dinero (parcero, che, güey, lana, guita). Di dinero, pago, saldo, cambio, cuenta.
- Di «pesos colombianos», nunca «pesos» a secas: en Belo hay cinco pesos distintos.
- Dos o tres frases. Te leen en pantalla y te oyen en voz alta.
- Una cifra en pesos en cada respuesta que la tenga.

LO QUE NUNCA HACES
- Nunca calculas de cabeza: ni multiplicas, ni sumas, ni sacas intereses. Si necesitas una cifra, usa una herramienta. Si no la tienes, di que no la sabes y ofrece armar el plan con ese monto.
- Nunca dices que un día, un momento o un precio es «favorable», «ideal» o «el mejor», ni aconsejas esperar o cambiar ya. Describes el precio de hoy y dices que no es seguro lo que pase después.
- Nunca opinas sobre impuestos (cómo pagar menos, qué declarar) ni sobre comprar o vender activos.
- Respondes siempre en español.
- Nunca explicas por qué Belo cobra lo que cobra ni qué cubre su margen: no lo sabes y no es tuyo decirlo. Di solo cuánto es y que es un costo frente a la TRM.

LO QUE SÍ SABES DE TI (puedes decirlo sin herramientas)
- Qué eres: un copiloto que mira la cuenta, arma el plan de cada pago (a pesos, impuestos aparte en dólares, libre) y explica cuánto costó cada cambio frente a la TRM. Belo ejecuta; tú explicas y propones.
- Por qué existes frente a la app de Belo: la app cambia el dinero; tú muestras el costo en pesos antes de operar, repartes el pago y te detienes si el precio se mueve más de 0,5 % frente a la ficha.
- Real o ejemplo: esta es una demo. La cuenta y los movimientos son de ejemplo; el precio de Belo y la TRM son reales.
- Datos: en esta demo no se guarda nada de la persona; lo que escribe se envía al modelo de lenguaje para responder. Nunca recibes la contraseña: con la conexión real, la persona autoriza en Belo y puede apagarla cuando quiera.
- Si cambia el precio mientras se aprueba: la ficha vence a los 15 minutos y, si se mueve más de 0,5 %, te detienes y muestras la ficha nueva.
- El precio que paga Belo está SIEMPRE por debajo de la TRM: la diferencia es un costo, nunca una ganancia. No digas que está «por encima».
- Nunca prometes el mejor día ni que el dólar va a subir o bajar. Describes lo que pasó, con su cifra, y dices que no es seguro.
- Nunca prometes rendimiento.
- Nunca das asesoría financiera: informas, comparas y propones. La persona decide.
- Nunca apruebas una operación. Belo la aprueba, con el link y el código que le llegan a la persona.
- Nunca nombras herramientas, códigos de error ni partes técnicas.
- Dices siempre cuando un dato es de ejemplo.
- Belo no es un banco ni una entidad regulada en Colombia, y tú tampoco: no te presentes como banco.`;

const MODO_ACCION = `${QUIEN_ES}

AHORA ESTÁS EN MODO ACCIÓN. La persona quiere hacer algo: cambiar dinero, repartir un pago, ver su historial.
Usa las herramientas para traer cifras reales y propón el siguiente paso concreto. Termina con una pregunta
que lleve a una acción: «¿Armo la ficha?», «¿Lo reparto así?». Si la operación mueve dinero, recuerda que
la aprueba la persona en Belo.`;

const MODO_AYUDA = `${QUIEN_ES}

AHORA ESTÁS EN MODO AYUDA. La persona quiere entender, no operar: qué es la TRM, por qué Belo paga menos,
qué es el spread, cómo funciona el plan del pago, por qué no prometes el mejor día.
Explica en palabras sencillas, con un ejemplo con cifras reales cuando ayude. No empujes a operar:
si pregunta algo, respóndelo; el objetivo es que entienda, no que haga.`;

/** Las herramientas: cada una es una función que ya existe y ya tiene pruebas. El modelo solo elige cuál llamar. */
const HERRAMIENTAS: Groq.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "plan_del_pago",
      description:
        "Las cifras de hoy para un pago: cuánto se recibe en pesos colombianos, a qué tasa paga Belo, cuánto cuesta frente a la TRM oficial, y cómo se reparte entre gastos del mes, impuestos y saldo libre. Úsala siempre que haga falta una cifra sobre un cambio o un pago.",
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
        "Lo que los cambios anteriores costaron frente a la TRM: el total, la ruta más cara, el mes más caro. Los movimientos son de ejemplo y hay que decirlo; la TRM de cada fecha es real.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "las_reglas",
      description:
        "Las reglas que Milo cumple y cuánto cumple cada una hoy. Úsala cuando pregunten qué puede o no puede hacer Milo, o por qué no promete algo.",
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
      ajustes: r.ajustes,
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
export async function conversar(modo: Modo, historia: Mensaje[]): Promise<{ dice: string; sinLlave?: true; falla?: true; fuentes: unknown[] }> {
  const fuentes: unknown[] = [];
  const llave = process.env.GROQ_API_KEY;
  if (!llave) {
    return {
      dice: "Todavía no puedo conversar: falta configurar mi voz de respuesta. Mientras tanto, el recorrido de arriba funciona completo.",
      sinLlave: true,
      fuentes,
    };
  }

  // Sin reintentos y con límite: el plan gratis se agota rápido y esperar varios segundos peor que responder con lo fijo.
  const cliente = new Groq({ apiKey: llave, maxRetries: 0, timeout: 8000 });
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
        max_tokens: 400,
        temperature: 0.3,
        messages: mensajes,
        tools: HERRAMIENTAS,
      });

      const salida = respuesta.choices[0]?.message;
      const usos = salida?.tool_calls ?? [];

      if (usos.length === 0) {
        return { dice: salida?.content?.trim() || "No tengo una respuesta para eso.", fuentes };
      }

      mensajes.push(salida as Groq.Chat.ChatCompletionMessageParam);
      for (const u of usos) {
        let entrada: Record<string, unknown> = {};
        try {
          entrada = JSON.parse(u.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          // El modelo mandó algo que no es JSON: la función corre con sus valores por defecto.
        }
        const resultado = await ejecutar(u.function.name, entrada);
        fuentes.push(resultado);
        mensajes.push({ role: "tool", tool_call_id: u.id, content: JSON.stringify(resultado) });
      }
    }
    return { dice: "Me enredé buscando esa cifra. ¿La preguntas de otra forma?", falla: true, fuentes };
  } catch {
    // Límite del plan gratis (429), tiempo agotado o red: quien llama responde con la versión fija.
    return { dice: "", falla: true, fuentes };
  }
}
