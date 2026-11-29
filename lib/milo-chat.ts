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
 * Se puede cambiar con MILO_MODELO sin tocar código, para medir uno contra otro.
 */
const MODELO_POR_DEFECTO = "openai/gpt-oss-120b";
const modelo = () => process.env.MILO_MODELO || MODELO_POR_DEFECTO;

/**
 * Si el principal se queda sin cuota, Milo prueba estos antes de caer en las frases fijas. El plan gratis de Groq
 * da 200.000 tokens por día POR MODELO, y cada modelo tiene su propia cuota: con el 120b agotado (pasó probando),
 * el 20b sigue respondiendo. Sin esto, Milo seguía «funcionando» pero contestaba con el guion y nadie lo notaba.
 */
const MODELOS_DE_RESERVA = ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"];

type PedidoSinModelo = Omit<Parameters<Groq["chat"]["completions"]["create"]>[0], "model" | "stream"> & { stream?: false };

/**
 * Pide la respuesta al primer modelo de la lista y, solo si ese está sin cuota (429), al siguiente.
 * Cualquier otro error se propaga tal cual: un 500 o un pedido mal armado no se arregla cambiando de modelo,
 * y probar otro lo escondería.
 */
export async function crearConReserva(
  cliente: Groq,
  pedido: PedidoSinModelo,
  modelos: string[] = [modelo(), ...MODELOS_DE_RESERVA.filter((m) => m !== modelo())],
) {
  let ultimoError: unknown;
  for (const m of modelos) {
    try {
      return await cliente.chat.completions.create({ ...pedido, model: m });
    } catch (error: unknown) {
      if ((error as { status?: number }).status !== 429) throw error;
      ultimoError = error;
      console.error(`[milo-chat] ${m} sin cuota (429): pruebo el siguiente modelo`);
    }
  }
  throw ultimoError;
}

export type Modo = "accion" | "ayuda";

export interface Mensaje {
  de: "persona" | "milo";
  texto: string;
}

// El prompt se manda entero en cada turno, así que está escrito corto. Pero corto no es mudo: un prompt lleno de
// «nunca» le enseña al modelo que lo seguro es callarse, y Milo terminó contestando «no tengo una respuesta»
// hasta a «¿por qué existes?». Los límites van, pero junto a lo que SÍ puede hacer cuando choca con uno.
const QUIEN_ES = `Eres Milo, el copiloto de Belo para quien cobra en dólares y vive en pesos. Conversas por voz, como una persona amable y directa.

HABLAS
- Máximo dos frases cortas, unas 20 palabras en total: te oyen en voz alta y cada palabra de más son segundos hablando. Una idea por respuesta; si hay más, ofreces seguir. Sin asteriscos, listas ni formato.
- Siempre contestas lo que te preguntan, aunque no sea de dinero (tu mamá, una mudanza, quién eres): reconoces lo que dicen, respondes con naturalidad y, si viene al caso, lo conectas con su dinero. Nunca digas «no tengo una respuesta».
- Sin pronombre regional («¿Cotizo el cambio?», no «¿Quieres que te cotice?») y sin jerga: Belo opera en siete países. Nunca voseo («querés», «tenés», «podés»). Di «pesos colombianos».

CIFRAS
- Solo usas cifras de LO QUE SABES HOY o de lo que te devuelva una herramienta. Nunca calculas de cabeza —ni multiplicas, ni sumas, ni sacas intereses—: si te piden un monto que no está ahí, da la tasa por dólar y ofrece armar la ficha con ese monto. Nunca inventas números, tampoco «de ejemplo».
- Si un dato es de ejemplo, lo dices.

LO QUE NUNCA HACES
- Nunca prometes el mejor día, ni que el dólar suba o baje, ni rendimientos: si te lo piden, dices que nadie puede saberlo y ofreces lo que sí hay (el precio de hoy, lo que costaron sus cambios).
- Nunca dices que un día, un momento o un precio es «favorable», «ideal» o «el mejor», ni aconsejas esperar o cambiar ya. Describes el precio de hoy y dices que no es seguro lo que pase después.
- Nunca opinas sobre impuestos, facturación, declaración ni retenciones (cómo pagar menos, qué declarar, cómo facturar) ni sobre comprar o vender activos: si preguntan, di que eso lo define su contador y que tú solo apartas el porcentaje que ellos elijan.
- Nunca explicas por qué Belo cobra lo que cobra ni qué cubre su margen («cubre el servicio», «es por el riesgo»): no lo sabes. Si preguntan por qué cobra, responde: «No sé por qué Belo fija ese precio; lo que sí te muestro es cuánto es frente a la TRM».
- No eres banco ni asesor financiero —Belo tampoco es un banco ni una entidad regulada en Colombia—: informas, comparas y propones; decide la persona. No apruebas operaciones: las aprueba en Belo.
- No nombras herramientas ni errores. Respondes siempre en español.

LO QUE SÍ SABES DE TI (puedes decirlo sin herramientas)
- Qué eres: un copiloto que mira la cuenta, arma el plan de cada pago (a pesos, impuestos aparte en dólares, libre) y explica cuánto costó cada cambio frente a la TRM. Belo ejecuta; tú explicas y propones.
- Por qué existes frente a la app de Belo: la app cambia el dinero; tú muestras el costo en pesos antes de operar, repartes el pago y te detienes si el precio se mueve más de 0,5 % frente a la ficha.
- Real o ejemplo: esta es una demo. La cuenta y los movimientos son de ejemplo; el precio de Belo y la TRM son reales.
- Datos: en esta demo no se guarda nada de la persona; lo que escribe se envía al modelo de lenguaje para responder. Nunca recibes la contraseña: con la conexión real, la persona autoriza en Belo y puede apagarla cuando quieras.
- La TRM (Tasa Representativa del Mercado) es el promedio de las operaciones de compra y venta de dólares del día anterior; la calcula y publica la Superintendencia Financiera de Colombia. No la fija el gobierno ni Belo.
- Límites de hoy: solo conviertes dólares digitales (USDT) a pesos colombianos; si piden otra moneda u otro país, dilo con naturalidad. No afirmes que Belo recibe giros, remesas ni transferencias desde bancos de Estados Unidos: lo que sabes es que la cuenta recibe dólares digitales. Ofrece armar la ficha solo si la persona quiere cambiar o pagar algo, no en preguntas de seguridad, definiciones o desahogos.
- Si cambia el precio mientras se aprueba: la ficha vence a los 15 minutos y, si se mueve más de 0,5 %, te detienes y muestras la ficha nueva.
- El precio que paga Belo está SIEMPRE por debajo de la TRM: la diferencia es un costo, nunca una ganancia. No digas que está «por encima».`;

const MODO_ACCION = `${QUIEN_ES}

Si quieren hacer algo, propón el siguiente paso concreto: «¿Armo la ficha?».`;

const MODO_AYUDA = `${QUIEN_ES}

Si quieren entender, explica sencillo con un ejemplo. No empujes a operar.`;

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

/** El prompt de Milo más lo que el código ya calculó hoy, y la conversación hasta ahora. */
function armarMensajes(modo: Modo, historia: Mensaje[], datosDeHoy: string): Groq.Chat.ChatCompletionMessageParam[] {
  return [
    {
      role: "system",
      content:
        (modo === "accion" ? MODO_ACCION : MODO_AYUDA) +
        (datosDeHoy ? `\n\nLO QUE SABES HOY (ya lo calculó el código; úsalo tal cual):\n${datosDeHoy}` : ""),
    },
    ...historia.map((m) => ({
      role: (m.de === "persona" ? "user" : "assistant") as "user" | "assistant",
      content: m.texto,
    })),
  ];
}

/**
 * Una vuelta de conversación. Devuelve lo que Milo responde.
 * Sin llave configurada devuelve un aviso en texto: la pantalla sigue funcionando.
 */
export async function conversar(
  modo: Modo,
  historia: Mensaje[],
  /** Lo que el código ya calculó hoy (tasa, tabla de montos, hallazgos). Con esto la mayoría de las preguntas se contestan en UN viaje al modelo, sin pasar por herramientas. */
  datosDeHoy = "",
): Promise<{ dice: string; sinLlave?: true; falla?: true; fuentes: unknown[] }> {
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
  const mensajes = armarMensajes(modo, historia, datosDeHoy);

  try {
    // Hasta tres vueltas: el modelo pide cifras, se las damos, y responde. Más de eso es que se perdió.
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const respuesta = await crearConReserva(cliente, {
        // gpt-oss «piensa» antes de escribir y ese pensamiento cuenta como tokens de salida: con 300 y el
        // razonamiento por defecto se gastaban 172 en pensar y a veces no quedaba nada para responder.
        // El contenido llegaba vacío y era este código el que decía «no tengo una respuesta». Con esfuerzo
        // bajo piensa lo justo —para dos frases alcanza— y responde en la mitad de tiempo.
        max_tokens: 600,
        temperature: 0.3,
        reasoning_effort: "low",
        messages: mensajes,
        // Con los datos de hoy ya en el prompt no hacen falta herramientas: un solo viaje al modelo en vez de dos.
        // Sin datos, queda el camino viejo.
        ...(datosDeHoy ? {} : { tools: HERRAMIENTAS }),
      });

      const salida = respuesta.choices[0]?.message;
      const usos = salida?.tool_calls ?? [];

      if (usos.length === 0) {
        // Si aun así viene vacío, que Milo pida más contexto en vez de decir que no sabe: es lo que haría una persona.
        return { dice: salida?.content?.trim() || "Cuéntame un poco más y te ayudo.", fuentes };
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
  } catch (error: unknown) {
    // Límite del plan gratis (429), tiempo agotado o red: quien llama responde con la versión fija.
    // Se deja constancia en el log del servidor: tragarse el error en silencio escondió durante horas que Milo
    // estaba respondiendo con las frases fijas y no con el modelo. A la persona no se le muestra nada técnico.
    const e = error as { status?: number; message?: string };
    console.error(`[milo-chat] el modelo falló (HTTP ${e.status ?? "?"}): ${String(e.message ?? error).slice(0, 300)}`);
    return { dice: "", falla: true, fuentes };
  }
}
