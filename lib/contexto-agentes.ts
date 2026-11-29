// Arma el contexto que reciben los agentes: el plan de hoy, la cuenta y los movimientos del puerto de Belo y el historial de la TRM.
// Es la única parte del orquestador que hace red; el resto es puro y se prueba sin conexión.
import { calcularPlan, limpiarConAvisos, type ParametrosPlan } from "./plan.ts";
import { movimientosDeEjemplo } from "./historial.ts";
import { getBelo } from "./puertos/index.ts";
import { trmDelArchivo } from "./trm.ts";
import type { ContextoAgentes } from "./agentes/tipos.ts";

export async function contextoDe(entrada: Partial<ParametrosPlan> = {}): Promise<ContextoAgentes> {
  const { params, ajustes } = limpiarConAvisos(entrada);
  const belo = getBelo();
  const [plan, cuenta, movimientos] = await Promise.all([calcularPlan(params), belo.leerCuenta(), belo.listarMovimientos().catch(() => [])]);
  return {
    hoy: plan.hoy,
    params,
    plan,
    cuenta,
    movimientos,
    // El detalle de costo solo existe para los movimientos de ejemplo; con el MCP real hay que probar si lo trae.
    movimientosConCosto: cuenta.modo === "simulado" ? movimientosDeEjemplo() : null,
    historialTrm: trmDelArchivo("2021-01-01"),
    ajustes,
  };
}
