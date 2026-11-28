// El recibo explicado: qué hizo, qué regla aplicó y cuánto costó en pesos frente a la TRM.
import type { Decision, Ejecucion, EntradaDecision, Motivo, Recibo } from "./tipos.ts";
import { compararRutas, cotizar } from "./rutas.ts";
import { cop, hora, pct, tasa, usd as fUsd } from "./formato.ts";

function porQue(motivos: Motivo[], e: EntradaDecision): string {
  const r: string[] = [];
  const citas: string[] = [];
  if (motivos.includes("solo_lo_del_mes")) citas.push(`«solo lo que necesito este mes: ${cop(e.reglas.necesidadCopMes)}»`);
  if (motivos.includes("aparta_impuestos")) citas.push(`«aparta el ${e.reglas.apartarImpuestosPct}% de cada pago para impuestos»`);
  if (citas.length) r.push(`${citas.length > 1 ? "tus reglas dicen" : "tu regla dice"} ${citas.join(" y ")}`);
  if (motivos.includes("prediccion_sube_parte")) r.push("la predicción dice que el dólar puede subir, así que se cambió solo una parte");
  if (motivos.includes("prediccion_baja_no_esperar")) r.push("la predicción dice que el dólar puede bajar, así que no se esperó");
  if (motivos.includes("fecha_limite_manda")) r.push("llegó tu fecha límite aunque la tasa no llegó a tu objetivo");
  if (motivos.includes("no_alcanza_el_saldo")) r.push("tu saldo no alcanzaba para todo el mes");
  return r.length ? r.join("; ") : "lo pediste tú";
}

export function generarRecibo(entrada: EntradaDecision, decision: Decision, ej: Ejecucion): Recibo {
  const ruta = entrada.rutas.find((r) => r.id === ej.rutaId);
  if (!ruta) throw new Error(`No existe la ruta ${ej.rutaId}`);
  const trm = entrada.trm;
  const cot = cotizar(ruta, ej.usd, trm);
  const pesos = ej.pesosRecibidos ?? cot.pesos;
  if (pesos === null || pesos === undefined) throw new Error("Falta cuántos pesos llegaron: la ruta no publica su margen.");

  const tasaEfectiva = pesos / ej.usd;
  const costoCop = ej.usd * trm - pesos;
  const costoPct = (costoCop / (ej.usd * trm)) * 100;
  const usdQueQuedan = entrada.saldoUsd - ej.usd;

  const otras = compararRutas(entrada.rutas, ej.usd, trm).filter((c) => c.comparable && c.rutaId !== ruta.id);
  const peor = otras.length ? otras[otras.length - 1] : null;
  const frente = peor && peor.pesos !== null ? { nombre: peor.nombre, diferenciaCop: pesos - peor.pesos } : null;

  const sim = ruta.origen === "simulado" ? " (simulado)" : "";
  const lineas = [
    `Cambiaste ${fUsd(ej.usd)} a pesos por ${ruta.nombre}${sim}.`,
    `Recibiste ${cop(pesos)}, a ${tasa(tasaEfectiva)} por dólar.`,
    `La TRM de hoy es ${tasa(trm)}: frente a la TRM, este cambio te costó ${cop(costoCop)} (${pct(costoPct)}).`,
  ];
  if (frente && frente.diferenciaCop > 0) lineas.push(`Por ${frente.nombre} te habrían llegado ${cop(frente.diferenciaCop)} menos.`);
  lineas.push(`Por qué: ${porQue(decision.motivos, entrada)}.`);
  if (ej.aprobadoPor) {
    // hora() ya termina en «a. m.» o «p. m.», así que no lleva punto final
    lineas.push(`Quién lo aprobó: ${ej.aprobadoPor}, a las ${hora(ej.fechaHora)}`);
  } else if (decision.ejecutaLaPersona) {
    lineas.push(`Lo hiciste tú en tu app, a las ${hora(ej.fechaHora)}`);
  } else {
    lineas.push(`No necesitaba aprobación: está por debajo de tu tope de ${fUsd(entrada.reglas.topeSinAprobacionUsd)}.`);
  }
  if (decision.usdDespues > 0) lineas.push(`Pendiente: ${fUsd(decision.usdDespues)} para cambiar antes del ${entrada.reglas.fechaLimite}.`);
  const imp = decision.plan.impuestosUsd;
  if (imp > 0) {
    lineas.push(`Apartado para impuestos: ${fUsd(imp)}, en dólares.`);
    lineas.push(`Lo que sigue en dólares: ${fUsd(usdQueQuedan)} (${fUsd(imp)} de impuestos y ${fUsd(Math.max(0, usdQueQuedan - imp))} libres).`);
  } else {
    lineas.push(`Lo que sigue en dólares: ${fUsd(usdQueQuedan)}.`);
  }

  return {
    texto: lineas.join("\n"),
    usd: ej.usd,
    pesos,
    tasaEfectiva,
    trm,
    costoVsTrmCop: costoCop,
    costoVsTrmPct: costoPct,
    frenteAPeorRuta: frente,
    usdQueQuedan,
  };
}
