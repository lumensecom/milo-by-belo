// Arma el contexto que reciben los agentes: el plan de hoy, la cuenta y los movimientos del puerto de Belo y el historial de la TRM.
// Es la única parte del orquestador que hace red; el resto es puro y se prueba sin conexión.
import { calcularPlan, limpiarConAvisos, type ParametrosPlan } from "./plan.ts";
import { movimientosDeEjemplo } from "./historial.ts";
import { movimientosRealesConCosto } from "./historial-real.ts";
import { getBelo } from "./puertos/index.ts";
import { trmDelArchivo } from "./trm.ts";
import type { ContextoAgentes } from "./agentes/tipos.ts";

export async function contextoDe(entrada: Partial<ParametrosPlan> = {}): Promise<ContextoAgentes> {
  const { params, ajustes } = limpiarConAvisos(entrada);
  const belo = getBelo();
  const [plan, cuenta, movimientos] = await Promise.all([calcularPlan(params), belo.leerCuenta(), belo.listarMovimientos().catch(() => [])]);
  const reales = movimientosRealesConCosto(movimientos, trmDelArchivo("2021-01-01"));
  return {
    hoy: plan.hoy,
    params,
    plan,
    cuenta,
    movimientos,
    // Cuenta de ejemplo: movimientos de ejemplo. MCP real: solo los cambios REALES (si no hay ninguno, no hay nada que decir).
    movimientosConCosto: cuenta.modo === "simulado" ? movimientosDeEjemplo() : reales.length ? reales : null,
    historialTrm: trmDelArchivo("2021-01-01"),
    ajustes,
  };
}
