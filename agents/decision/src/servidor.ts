// API HTTP mínima para conectar la capa de decisión desde cualquier stack (front, bot de Telegram, modelo en Python).
// Uso: node src/servidor.ts   (PORT=8787 por defecto)
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { EntradaDecision, Ejecucion, Decision, Modo, Prediccion, Reglas, Ruta, PuntoTrm } from "./tipos.ts";
import { decidir } from "./decidir.ts";
import { generarRecibo } from "./recibo.ts";
import { aplicarCotizaciones, rutasDeEjemplo } from "./rutas.ts";
import { historialHasta, historialTrm, trmVigente } from "./trm.ts";
import { conPrecioBelo } from "./precios-belo.ts";
import { hoyIso } from "./formato.ts";

let cache: { puntos: PuntoTrm[]; fuente: string; cuando: number } | null = null;
async function trmDatos() {
  if (!cache || Date.now() - cache.cuando > 3_600_000) {
    const h = await historialTrm({ desde: "2025-01-01" });
    cache = { ...h, cuando: Date.now() };
  }
  return cache;
}

interface Cuerpo {
  reglas: Reglas;
  saldoUsd: number;
  prediccion?: Prediccion;
  modo?: Modo;
  hoy?: string;
  /** Tasa que la persona vio hoy en cada app, por id de ruta (COP por USD). */
  cotizaciones?: Record<string, number>;
  rutas?: Ruta[];
  /** Para /recibo */
  decision?: Decision;
  ejecucion?: Ejecucion;
}

async function armarEntrada(c: Cuerpo): Promise<EntradaDecision> {
  const hoy = c.hoy ?? hoyIso();
  const { puntos } = await trmDatos();
  const trm = trmVigente(puntos, hoy).valor;
  const { rutas } = await conPrecioBelo(aplicarCotizaciones(c.rutas ?? rutasDeEjemplo, c.cotizaciones ?? {}, trm), trm);
  return {
    reglas: c.reglas,
    saldoUsd: c.saldoUsd,
    trm,
    rutas,
    historialTrm: historialHasta(puntos, hoy),
    prediccion: c.prediccion,
    modo: c.modo,
    hoy,
  };
}

function enviar(res: ServerResponse, codigo: number, datos: unknown) {
  res.writeHead(codigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(datos, null, 2));
}

async function leer(req: IncomingMessage): Promise<Cuerpo> {
  const partes: Buffer[] = [];
  for await (const p of req) partes.push(p as Buffer);
  return JSON.parse(Buffer.concat(partes).toString("utf8") || "{}") as Cuerpo;
}

const servidor = createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") return enviar(res, 204, {});
    const ruta = new URL(req.url ?? "/", "http://x").pathname;
    if (req.method === "GET" && ruta === "/trm") {
      const { puntos, fuente } = await trmDatos();
      return enviar(res, 200, { ...trmVigente(puntos, hoyIso()), fuente });
    }
    if (req.method === "GET" && ruta === "/rutas") return enviar(res, 200, rutasDeEjemplo);
    if (req.method === "POST" && ruta === "/decidir") {
      const c = await leer(req);
      if (!c.reglas || typeof c.saldoUsd !== "number") return enviar(res, 400, { error: "Faltan reglas o saldoUsd" });
      return enviar(res, 200, decidir(await armarEntrada(c)));
    }
    if (req.method === "POST" && ruta === "/recibo") {
      const c = await leer(req);
      if (!c.reglas || !c.decision || !c.ejecucion) return enviar(res, 400, { error: "Faltan reglas, decision o ejecucion" });
      return enviar(res, 200, generarRecibo(await armarEntrada(c), c.decision, c.ejecucion));
    }
    enviar(res, 404, { error: "No existe", rutas: ["GET /trm", "GET /rutas", "POST /decidir", "POST /recibo"] });
  } catch (e) {
    enviar(res, 500, { error: (e as Error).message });
  }
});

const puerto = Number(process.env.PORT ?? 8787);
servidor.listen(puerto, () => console.log(`Milo escuchando en http://localhost:${puerto}`));
