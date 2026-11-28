// Milo como servidor MCP (stdio): la capa que decide y explica, para usarla junto al MCP de belo.
// Registro en Claude Code:  claude mcp add --scope user milo -- node <ruta>/milo/src/mcp.ts
// Las herramientas no mueven plata: deciden, cotizan frente a la TRM y escriben el recibo.
// Mover plata es del MCP de belo (preview y confirm), siempre con la aprobación de la persona.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { EntradaDecision, PuntoTrm, Ruta } from "./tipos.ts";
import { decidir } from "./decidir.ts";
import { generarRecibo } from "./recibo.ts";
import { analizarDia } from "./dia-raro.ts";
import { rutasDeEjemplo } from "./rutas.ts";
import { historialHasta, historialTrm, trmVigente } from "./trm.ts";
import { conPrecioBelo, precioBelo } from "./precios-belo.ts";
import { hoyIso } from "./formato.ts";

// ---------- TRM con caché ----------
let cache: { puntos: PuntoTrm[]; fuente: string; cuando: number } | null = null;
async function trmDatos() {
  if (!cache || Date.now() - cache.cuando > 3_600_000) {
    const h = await historialTrm({ desde: "2025-01-01" });
    cache = { ...h, cuando: Date.now() };
  }
  return cache;
}

// ---------- Validación ----------
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Reglas = z.object({
  necesidadCopMes: z.number().nonnegative(),
  copDisponible: z.number().nonnegative(),
  fechaLimite: fecha,
  topeSinAprobacionUsd: z.number().nonnegative(),
  tasaObjetivo: z.number().positive().optional(),
  colchonUsd: z.number().nonnegative().optional(),
  apartarImpuestosPct: z.number().min(0).max(100).optional(),
});
const Prediccion = z.object({
  fecha,
  horizonteDias: z.number().int().positive(),
  direccion: z.enum(["sube", "baja", "estable"]),
  probabilidad: z.number().min(0).max(1),
  cambioEsperadoPct: z.number().optional(),
  modelo: z.string(),
  aciertoPruebaPct: z.number().min(0).max(100).optional(),
});
const Base = z.object({
  reglas: Reglas,
  saldoUsd: z.number().nonnegative(),
  pagoUsd: z.number().positive().optional(),
  modo: z.enum(["agente", "recomendar"]).optional(),
  tasaBelo: z.number().positive().optional(),
  rendimientos: z.object({ dolaresAnualPct: z.number().optional(), pesosAnualPct: z.number().optional() }).optional(),
  prediccion: Prediccion.optional(),
  hoy: fecha.optional(),
});
const Recibo = Base.extend({
  ejecucion: z.object({
    usd: z.number().positive(),
    pesosRecibidos: z.number().positive().optional(),
    fechaHora: z.string(),
    aprobadoPor: z.string().optional(),
  }),
});

// ---------- JSON Schema que ve el modelo ----------
const esquemaReglas = {
  type: "object",
  description: "Las reglas que la persona escribió. Mandan sobre cualquier predicción.",
  properties: {
    necesidadCopMes: { type: "number", description: "Pesos colombianos que necesita este mes." },
    copDisponible: { type: "number", description: "Pesos que ya tiene (saldo COLt en belo más lo que tenga por fuera, si lo dice)." },
    fechaLimite: { type: "string", description: "Día en que necesita los pesos, YYYY-MM-DD." },
    topeSinAprobacionUsd: { type: "number", description: "Cambios por encima de este monto en dólares los propone preguntando primero." },
    tasaObjetivo: { type: "number", description: "Opcional. Solo cambiar si la tasa llega a estos pesos por dólar." },
    colchonUsd: { type: "number", description: "Opcional. Dólares que nunca se cambian." },
    apartarImpuestosPct: {
      type: "number",
      description: "Opcional. % de cada pago que la persona aparta para impuestos (lo decide ella; Milo no calcula impuestos). Se queda en dólares y no se cambia.",
    },
  },
  required: ["necesidadCopMes", "copDisponible", "fechaLimite", "topeSinAprobacionUsd"],
};
const propsBase = {
  reglas: esquemaReglas,
  saldoUsd: { type: "number", description: "Dólares disponibles en belo: USDT más USDC del saldo." },
  pagoUsd: { type: "number", description: "Opcional. El pago que acaba de llegar, en dólares. Sobre él se calcula lo de impuestos. Por defecto, saldoUsd." },
  modo: { type: "string", enum: ["agente", "recomendar"], description: "agente: Milo pide la cotización y la persona aprueba en belo. recomendar: la persona hace el cambio sola." },
  tasaBelo: {
    type: "number",
    description: "Pesos por cada dólar según la cotización real de belo: monto en COLt ÷ monto en USDT de la cotización. Sin esto, Milo usa un margen simulado de 1%.",
  },
  rendimientos: {
    type: "object",
    description: "Opcional. Rendimiento anual que muestra la cuenta, en % (número).",
    properties: { dolaresAnualPct: { type: "number" }, pesosAnualPct: { type: "number" } },
  },
  prediccion: {
    type: "object",
    description: "Opcional. Predicción del modelo del equipo. Sin aciertoPruebaPct, Milo no la usa.",
    properties: {
      fecha: { type: "string" },
      horizonteDias: { type: "number" },
      direccion: { type: "string", enum: ["sube", "baja", "estable"] },
      probabilidad: { type: "number" },
      cambioEsperadoPct: { type: "number" },
      modelo: { type: "string" },
      aciertoPruebaPct: { type: "number" },
    },
    required: ["fecha", "horizonteDias", "direccion", "probabilidad", "modelo"],
  },
  hoy: { type: "string", description: "Opcional. YYYY-MM-DD; por defecto hoy." },
};

const herramientas = [
  {
    name: "milo_trm",
    description: "La TRM oficial vigente (Superfinanciera, datos.gov.co) y si hoy es un día raro frente a su promedio de 20 días. No mueve plata.",
    inputSchema: { type: "object", properties: { hoy: { type: "string", description: "Opcional. YYYY-MM-DD." } } },
  },
  {
    name: "milo_decidir",
    description:
      "Decide cuánto cambiar de dólares a pesos según las reglas de la persona: solo lo del mes, respetando su fecha límite, tasa objetivo, tope y colchón. Compara belo con PayPal → Nequi y Payoneer frente a la TRM, avisa si hoy es un día raro y devuelve la explicación en español, el mensaje para pedir aprobación y el estado de la mascota. No mueve plata. Úsala antes de cotizar en belo y otra vez con tasaBelo después de la cotización real.",
    inputSchema: { type: "object", properties: propsBase, required: ["reglas", "saldoUsd"] },
  },
  {
    name: "milo_simular_cambio",
    description:
      "MODO DEMO, sin plata real. Imita la cotización y la ejecución de un cambio de USDT a pesos (COLt) en belo, con el margen simulado de Milo (1% bajo la TRM). fase «cotizar» devuelve una cotización con id que vence en 15 minutos. fase «ejecutar» la marca como hecha y solo se usa después de que la persona apruebe explícitamente esa cotización. Todo lo que devuelve es simulado y hay que decírselo a la persona. No toca la cuenta de belo.",
    inputSchema: {
      type: "object",
      properties: {
        fase: { type: "string", enum: ["cotizar", "ejecutar"] },
        usd: { type: "string", description: "Fase cotizar: dólares a cambiar, como texto (por ejemplo «722.00»)." },
        id: { type: "string", description: "Fase ejecutar: el id de la cotización." },
      },
      required: ["fase"],
    },
  },
  {
    name: "milo_recibo",
    description:
      "Escribe el recibo explicado de un cambio ya hecho en belo: qué cambió, a qué tasa, cuánto costó frente a la TRM, qué regla aplicó, quién aprobó y cuánto queda en dólares. Usa los mismos datos que milo_decidir (con el saldo de antes del cambio) más los datos reales de la ejecución.",
    inputSchema: {
      type: "object",
      properties: {
        ...propsBase,
        ejecucion: {
          type: "object",
          properties: {
            usd: { type: "number", description: "Dólares (USDT) que salieron." },
            pesosRecibidos: { type: "number", description: "Pesos (COLt) que llegaron según belo." },
            fechaHora: { type: "string", description: "ISO 8601." },
            aprobadoPor: { type: "string", description: "Por ejemplo: «tú, en la app de belo»." },
          },
          required: ["usd", "fechaHora"],
        },
      },
      required: ["reglas", "saldoUsd", "ejecucion"],
    },
  },
];

// ---------- Armar la entrada ----------
const COMPARAR = ["belo", "paypal-nequi", "payoneer-banco"];

async function armar(a: z.infer<typeof Base>): Promise<EntradaDecision> {
  const hoy = a.hoy ?? hoyIso();
  const { puntos } = await trmDatos();
  const trm = trmVigente(puntos, hoy).valor;
  let rutas: Ruta[] = rutasDeEjemplo
    .filter((r) => COMPARAR.includes(r.id))
    .map((r) =>
      r.id === "belo" && a.tasaBelo
        ? {
            ...r,
            origen: "cotizacion" as const,
            costo: { margenSobreTrmPct: (1 - a.tasaBelo / trm) * 100 },
            nota: "Cotización real de belo de hoy (se toma 1 USDT = 1 dólar).",
          }
        : r,
    );
  // Sin cotización del MCP, se usa el precio publicado de belo (API pública, sin login).
  if (!a.tasaBelo) rutas = (await conPrecioBelo(rutas, trm)).rutas;
  return {
    reglas: a.reglas,
    saldoUsd: a.saldoUsd,
    trm,
    rutas,
    historialTrm: historialHasta(puntos, hoy),
    prediccion: a.prediccion,
    modo: a.modo,
    hoy,
    rutaEjecucion: "belo",
    rendimientos: a.rendimientos,
    pagoUsd: a.pagoUsd,
  };
}

// ---------- Modo demo: cambio simulado con la forma de belo ----------
const SimularCambio = z.discriminatedUnion("fase", [
  z.object({ fase: z.literal("cotizar"), usd: z.string().regex(/^\d+(\.\d+)?$/) }),
  z.object({ fase: z.literal("ejecutar"), id: z.string().uuid() }),
]);
const VIGENCIA_MS = 15 * 60_000;
const cotizacionesDemo = new Map<string, { usd: string; pesos: number; precio: number; vence: number; ejecutada: boolean }>();

async function simularCambio(a: z.infer<typeof SimularCambio>) {
  if (a.fase === "cotizar") {
    const { puntos } = await trmDatos();
    const trm = trmVigente(puntos, hoyIso()).valor;
    const margen = rutasDeEjemplo.find((r) => r.id === "belo")!.costo.margenSobreTrmPct ?? 1.64;
    const publicado = await precioBelo("USDT/COLt");
    const precio = publicado ? publicado.compra : trm * (1 - margen / 100);
    const pesos = Math.floor(Number(a.usd) * precio); // COLt no tiene decimales
    const id = randomUUID();
    const vence = Date.now() + VIGENCIA_MS;
    cotizacionesDemo.set(id, { usd: a.usd, pesos, precio, vence, ejecutada: false });
    return {
      simulado: true,
      id,
      par: "USDT/COLt",
      sale: { moneda: "USDT", monto: Number(a.usd).toFixed(2), desde: "saldo en dólares (simulado)" },
      llega: { moneda: "COLt", monto: String(pesos) },
      precio: precio.toFixed(2),
      comision: "0.00",
      venceA: new Date(vence).toISOString(),
      nota: publicado
        ? "Cotización SIMULADA con el precio publicado por belo ahora. Con saldo real, la cotización final la da belo."
        : `Cotización SIMULADA: margen de ${margen}% bajo la TRM (último precio leído). Con saldo real, la cotización la da belo.`,
    };
  }
  const c = cotizacionesDemo.get(a.id);
  if (!c) throw new Error("No existe esa cotización simulada. Pide una nueva.");
  if (c.ejecutada) throw new Error("Esa cotización simulada ya se ejecutó.");
  if (Date.now() > c.vence) throw new Error("La cotización simulada venció. Pide una nueva y vuelve a pedir aprobación.");
  c.ejecutada = true;
  return {
    simulado: true,
    id: a.id,
    estado: "success",
    sale: { moneda: "USDT", monto: Number(c.usd).toFixed(2) },
    llega: { moneda: "COLt", monto: String(c.pesos) },
    precio: c.precio.toFixed(2),
    fechaHora: new Date().toISOString(),
  };
}

// ---------- Servidor ----------
const server = new Server({ name: "milo", version: "0.1.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: herramientas }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const nombre = req.params.name;
  const args = req.params.arguments ?? {};
  try {
    let resultado: unknown;
    if (nombre === "milo_trm") {
      const hoy = typeof args.hoy === "string" ? args.hoy : hoyIso();
      const { puntos, fuente } = await trmDatos();
      const vig = trmVigente(puntos, hoy);
      resultado = { hoy, trm: vig.valor, vigenteDesde: vig.fecha, fuente, aviso: analizarDia(historialHasta(puntos, hoy)) };
    } else if (nombre === "milo_decidir") {
      resultado = decidir(await armar(Base.parse(args)));
    } else if (nombre === "milo_simular_cambio") {
      resultado = await simularCambio(SimularCambio.parse(args));
    } else if (nombre === "milo_recibo") {
      const a = Recibo.parse(args);
      const entrada = await armar(a);
      const d = decidir(entrada);
      resultado = generarRecibo(entrada, d, { rutaId: "belo", ...a.ejecucion });
    } else {
      return { isError: true, content: [{ type: "text", text: `No existe la herramienta ${nombre}` }] };
    }
    return { content: [{ type: "text", text: JSON.stringify(resultado, null, 2) }] };
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: `Error: ${(e as Error).message}` }] };
  }
});

await server.connect(new StdioServerTransport());
