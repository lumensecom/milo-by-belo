// PuertoBelo con el MCP REAL de Belo. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Estado: leerCuenta, listarMovimientos y cotizarSwap LEEN el MCP real. confirmarSwap deja la operación «esperando aprobación» en Belo
// y estadoOperacion la sigue; solo funcionan si la persona concedió convertir (swaps:execute), y la aprobación la da ella en su app. Autenticación: login con Belo en el navegador (belo-oauth.ts, rutas /api/belo/*), o BELO_MCP_TOKEN (bearer) puesto a mano.
//
// Qué hay que saber (docs/belo/referencia_belo-mcp.md):
//  - URL del MCP: https://b2b.belo.app/mcp, por HTTP con OAuth. El cliente se registra solo: no hay client ID ni secreto.
//  - Una app web DESPLEGADA no puede conectarse: Belo solo acepta direcciones de vuelta http en loopback (localhost) o hosts https permitidos.
//    Por eso esto corre en LOCAL (BELO_MODO=mcp, http://localhost:3000) y la web desplegada usa belo-simulado.ts.
//  - Herramientas (cuenta personal): belo_get_balances, belo_list_transactions, belo_get_transaction, belo_list_vaults,
//    belo_get_deposit_addresses, belo_preview_swap, belo_confirm_swap (y las de transferencias y pix).
//  - Convertir USD a COP: belo_preview_swap con par USDT/COLt, type SELL y el monto en USDT como texto («10.00»). COLt no tiene decimales.
//  - Para ver el precio real hace falta saldo de USDT en la cuenta (red Avalanche para fondear).
//  - belo_confirm_swap deja la operación «esperando aprobación»; la persona aprueba en la app de Belo. Después se consulta
//    belo_get_transaction hasta que diga success o failed. La conversión es irreversible. Montos chicos.
//  - A la persona nunca se le muestran nombres de herramientas ni códigos de error.
//
// Pasos sugeridos:
//  1. OAuth con registro dinámico y redirect http://localhost:3000/api/belo/callback (crear esa ruta), guardando el token solo en memoria o en .env.local.
//  2. Un cliente MCP con @modelcontextprotocol/sdk (StreamableHTTPClientTransport) hacia https://b2b.belo.app/mcp.
//  3. Implementar los 5 métodos de abajo con esas herramientas y devolver los tipos de ./tipos.ts.
//  4. Probar con BELO_MODO=mcp npm run dev. Si falta el detalle de cada cambio en belo_list_transactions, dejar `simulado: true` en esos movimientos.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { crearProveedor, estaConectado, NoConectado, puedeOperar, scopesConcedidos, URL_MCP } from "./belo-oauth.ts";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { ErrorEntrada, type Alcancia, type CotizacionSwap, type CuentaBelo, type EstadoOperacion, type MovimientoBelo, type PuertoBelo, type Saldo } from "./tipos.ts";

export const URL_MCP_BELO = URL_MCP;

/** Lo mínimo que se usa de un cliente MCP; se puede inyectar uno falso en las pruebas. */
export interface LectorMcp {
  llamar(herramienta: string, args?: Record<string, unknown>): Promise<unknown>;
  /** Los permisos que Belo concedió, si se saben. Sin esto se supone solo consulta. */
  scopes?(): string[] | null;
}

/** Lecturas que se pueden repetir sin riesgo: se guardan unos segundos. Cotizar y confirmar nunca. */
const SOLO_LECTURA = new Set(["belo_get_balances", "belo_list_vaults", "belo_list_transactions", "belo_get_transaction"]);
const VIDA_CACHE_MS = 5000;

function lectorReal(): LectorMcp {
  let cliente: Promise<Client> | undefined;
  // Belo responde con error si le llegan varias consultas a la vez (la app pide cuenta, alcancías y movimientos juntas):
  // se hacen de una en una y las repetidas de los últimos segundos se contestan con lo que ya se leyó.
  let cola: Promise<unknown> = Promise.resolve();
  const cache = new Map<string, { hasta: number; valor: Promise<unknown> }>();
  const conectar = () => {
    const token = process.env.BELO_MCP_TOKEN;
    // Un token puesto a mano manda; si no, se usa el login con Belo (belo-oauth.ts).
    if (!token && !estaConectado()) throw new NoConectado();
    const c = new Client({ name: "milo-by-belo", version: "0.1.0" });
    const url = new URL(process.env.BELO_MCP_URL ?? URL_MCP_BELO);
    const transporte = new StreamableHTTPClientTransport(
      url,
      token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : { authProvider: crearProveedor() },
    );
    return c.connect(transporte).then(() => c);
  };
  return {
    scopes: () => (process.env.BELO_MCP_TOKEN ? null : scopesConcedidos()),
    async llamar(herramienta, args = {}) {
      const clave = `${herramienta}:${JSON.stringify(args)}`;
      const guardada = cache.get(clave);
      if (SOLO_LECTURA.has(herramienta) && guardada && guardada.hasta > Date.now()) return guardada.valor;
      const hacer = async () => {
        try {
          cliente ??= Promise.resolve().then(conectar);
          const r = await (await cliente).callTool({ name: herramienta, arguments: args });
          const texto = (r.content as { type: string; text?: string }[] | undefined)?.find((c) => c.type === "text")?.text;
          if (r.isError) throw new Error(texto ?? "Belo no pudo atender la consulta.");
          return texto ? JSON.parse(texto) : r.structuredContent;
        } catch (e) {
          cliente = undefined; // la próxima vez se vuelve a conectar (token vencido, login nuevo)
          if (e instanceof UnauthorizedError) throw new NoConectado();
          throw e;
        }
      };
      const turno = cola.then(hacer, hacer);
      cola = turno.catch(() => undefined);
      if (SOLO_LECTURA.has(herramienta)) {
        cache.set(clave, { hasta: Date.now() + VIDA_CACHE_MS, valor: turno });
        turno.catch(() => cache.delete(clave)); // un fallo no se guarda
      }
      return turno;
    },
  };
}

const pct = (t: unknown): number | undefined => {
  const n = Number.parseFloat(String(t ?? "").replace("%", ""));
  return Number.isFinite(n) ? n : undefined;
};
const num = (t: unknown): number | undefined => {
  if (t === null || t === undefined || t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

type Fila = Record<string, any>;

export function mapearCuenta(balances: { data?: Fila[] }, vaults: { data?: Fila[] }, tag = process.env.BELO_TAG ?? "", operar = false): CuentaBelo {
  const saldos: Saldo[] = [];
  for (const b of balances.data ?? []) {
    if (b.currencyCode !== "USDT" && b.currencyCode !== "USDC" && b.currencyCode !== "COLt") continue;
    const y = b.yield;
    saldos.push({
      moneda: b.currencyCode,
      monto: num(b.available) ?? 0,
      rendimientoAnualPct: pct(y?.totalYield ?? y?.rate),
      bonoCampanaPct: pct(y?.extraYield),
    });
  }
  const alcancias: Alcancia[] = (vaults.data ?? [])
    .filter((v) => v.currencyCode === "COLt")
    .map((v) => ({ nombre: String(v.details?.name ?? "Alcancía"), montoCop: num(v.balance) ?? 0 }));
  return { tag, modo: "mcp", permisos: { consultar: true, operar }, saldos, alcancias };
}

const TIPOS: Record<string, MovimientoBelo["tipo"]> = { swap: "swap", deposit: "deposito", transfer: "transferencia" };

export function mapearMovimiento(t: Fila): MovimientoBelo {
  const tipo = TIPOS[t.type] ?? "otro";
  const conv = t.receipt?.conversion;
  const m: MovimientoBelo = {
    fecha: String(t.createdAt ?? "").slice(0, 10),
    tipo,
    descripcion: tipo === "swap" ? `Cambio ${t.metadata?.pairCode ?? ""}`.trim() : String(t.type ?? "movimiento"),
    simulado: false,
  };
  if (tipo === "swap") {
    // El detalle exacto de receipt.conversion no está verificado con datos reales: se leen solo los campos que vengan.
    m.usd = num(conv?.fromAmount) ?? num(t.amount);
    m.pesos = num(conv?.toAmount);
    m.tasa = num(conv?.price);
    m.comisionCop = num(t.receipt?.fee);
  }
  return m;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Los estados de una operación en Belo, en los de Milo. «pending» es que la persona ya aprobó y Belo la está liquidando. */
const ESTADOS: Record<string, EstadoOperacion> = { awaiting_approval: "esperando-aprobacion", pending: "esperando-aprobacion", success: "exitosa", failed: "fallida" };

export function crearBeloMcp(lector: LectorMcp = lectorReal()): PuertoBelo {
  return {
    modo: "mcp",
    async leerCuenta() {
      const [balances, vaults] = await Promise.all([lector.llamar("belo_get_balances"), lector.llamar("belo_list_vaults")]);
      return mapearCuenta(balances as { data?: Fila[] }, vaults as { data?: Fila[] }, undefined, puedeOperar(lector.scopes?.() ?? null));
    },
    async listarMovimientos() {
      const todos: MovimientoBelo[] = [];
      for (let page = 1; page <= 50; page++) {
        const r = (await lector.llamar("belo_list_transactions", { page, limit: 100 })) as { data?: Fila[]; pagination?: { nextPage: number | null } };
        todos.push(...(r.data ?? []).filter((t) => t.status !== "failed").map(mapearMovimiento));
        if (!r.pagination?.nextPage) break;
      }
      return todos;
    },
    async cotizarSwap(usd: number): Promise<CotizacionSwap> {
      // belo_preview_swap solo cotiza: no mueve fondos. Los montos van como texto, nunca como número decimal.
      // Hace falta saldo de USDT: sin él Belo responde «insufficient_funds» y se le dice a la persona en sus palabras.
      const monto = usd.toFixed(2);
      let q: Fila;
      try {
        q = (await lector.llamar("belo_preview_swap", { pairCode: "USDT/COLt", quoteAmount: monto, quoteCurrency: "USDT", type: "SELL" })) as Fila;
      } catch (e) {
        if (e instanceof NoConectado) throw e;
        const motivo = e instanceof Error ? e.message : "";
        if (/insufficient/i.test(motivo)) throw new ErrorEntrada(`Tu saldo en dólares digitales no alcanza para ${usd.toLocaleString("es-CO", { maximumFractionDigits: 2 })}. Revisa tu saldo en Belo.`, 400);
        throw new ErrorEntrada("Belo no me dio la cotización en este momento. Intenta de nuevo.", 502);
      }
      const tasa = num(q.price);
      const recibe = num(q.quoteAmount);
      if (!q.id || tasa === undefined || recibe === undefined || !q.expiresAt) throw new ErrorEntrada("Belo respondió algo que no entiendo. Intenta de nuevo.", 502);
      // Belo nombra los montos por el PAR, no por la moneda en que se pidió: `baseAmount` son los USDT y `quoteAmount` los pesos (COLt).
      const dolares = num(q.baseAmount) ?? usd;
      // Si los números no cuadran entre sí, no se le muestra a la persona: una ficha con una cuenta rara es peor que no tener ficha.
      if (Math.abs(dolares * tasa - recibe) > Math.max(2, recibe * 0.01)) throw new ErrorEntrada("La cotización de Belo no cuadra. Intenta de nuevo.", 502);
      return { id: String(q.id), par: "USDT/COLt", tipo: "SELL", usd: dolares, recibeCop: recibe, tasa, comisionCop: null, venceEn: String(q.expiresAt), origen: "mcp" };
    },
    async confirmarSwap(id: string) {
      // Esto es lo único que puede mover plata de verdad, y aun así no mueve nada solo: Belo deja la operación «esperando
      // aprobación» y la persona la aprueba en su app. Un id que no es de una cotización de Belo ni se envía. Nunca se reintenta
      // a ciegas: si falla, se lee el estado antes de volver a pedir (lo dice la referencia de Belo).
      if (!UUID.test(id)) throw new ErrorEntrada("Esa cotización no existe. Pide una nueva.", 400);
      let r: Fila;
      try {
        r = (await lector.llamar("belo_confirm_swap", { transactionId: id })) as Fila;
      } catch (e) {
        if (e instanceof NoConectado) throw e;
        const motivo = e instanceof Error ? e.message : "";
        if (/expir/i.test(motivo)) return { id, estado: "vencida" as const };
        if (/permission|scope|forbidden|unauthori[sz]ed|swaps:execute/i.test(motivo)) {
          throw new ErrorEntrada("Tu conexión con Belo es solo de consulta. Vuelve a conectarla y autoriza los cambios.", 403);
        }
        throw new ErrorEntrada("Belo no pudo dejar la operación lista. Revisa tu app antes de intentar de nuevo.", 502);
      }
      const url = Object.entries(r ?? {}).find(([k, v]) => /url|link/i.test(k) && typeof v === "string" && v.startsWith("https://"))?.[1] as string | undefined;
      return { id: String(r?.id ?? id), estado: "esperando-aprobacion" as const, ...(url ? { aprobacionUrl: url } : {}) };
    },
    async estadoOperacion(id: string) {
      if (!UUID.test(id)) throw new ErrorEntrada("Esa operación no existe.", 404);
      let r: Fila;
      try {
        r = (await lector.llamar("belo_get_transaction", { transactionId: id })) as Fila;
      } catch (e) {
        if (e instanceof NoConectado) throw e;
        throw new ErrorEntrada("No pude leer cómo va la operación. Míralo en tu app de Belo.", 502);
      }
      const t: Fila = r?.data && !r.status ? r.data : r;
      const estado = ESTADOS[String(t?.status)];
      if (!estado) throw new ErrorEntrada("Belo respondió algo que no entiendo. Míralo en tu app.", 502);
      // Una aprobación que expiró no es una operación que falló: es una que nunca corrió.
      return { id, estado: estado === "fallida" && t.approval?.status === "expired" ? ("vencida" as const) : estado };
    },
  };
}

export const beloMcp: PuertoBelo = crearBeloMcp();
