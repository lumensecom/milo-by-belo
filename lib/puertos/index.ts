import { beloMcp } from "./belo-mcp.ts";
import { beloSimulado } from "./belo-simulado.ts";
import type { PuertoBelo } from "./tipos.ts";

/**
 * El puerto de Belo que usa la app. Por defecto, el simulado (sirve en la web desplegada).
 * Con BELO_MODO=mcp (solo en local) usa el MCP real: lo implementa Santiago D en belo-mcp.ts.
 */
export function getBelo(): PuertoBelo {
  return process.env.BELO_MODO === "mcp" ? beloMcp : beloSimulado;
}

export * from "./tipos.ts";
