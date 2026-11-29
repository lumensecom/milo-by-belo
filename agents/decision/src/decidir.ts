// La capa que decide: cuánto cambiar, por dónde y si conviene esperar.
// Es determinista: las reglas de la persona mandan; la predicción es solo una señal.
import type {
  Accion,
  Decision,
  EntradaDecision,
  EstadoMilo,
  Motivo,
  PlanPago,
  Prediccion,
  Reglas,
  Ruta,
  UsoPrediccion,
} from "./tipos.ts";
import { compararRutas, cotizar, usdParaPesos } from "./rutas.ts";
import { analizarDia } from "./dia-raro.ts";
import { cop, diasEntre, hoyIso, pct, tasa, usd as fUsd } from "./formato.ts";

const VERBO = { sube: "sube", baja: "baja", estable: "se queda igual" } as const;

/** Decide si la predicción del compañero se toma en cuenta, y por qué. */
export function evaluarPrediccion(p: Prediccion, reglas: Reglas, diasHastaLimite: number): UsoPrediccion {
  const confMin = reglas.confianzaMinimaPrediccion ?? 0.6;
  const aciertoMin = reglas.aciertoMinimoPct ?? 55;
  const prob = pct(p.probabilidad * 100, 0);
  const dice = `«${p.modelo}» dice que el dólar ${VERBO[p.direccion]} en los próximos ${p.horizonteDias} días, con ${prob} de probabilidad`;
  if (p.aciertoPruebaPct === undefined) {
    return { usada: false, prediccion: p, porque: `${dice}, pero no trae su acierto en una prueba con meses que no vio. Sin ese dato, Milo no la usa.` };
  }
  if (p.aciertoPruebaPct < aciertoMin) {
    return { usada: false, prediccion: p, porque: `${dice}, pero en su prueba acertó ${pct(p.aciertoPruebaPct, 0)} y el mínimo es ${pct(aciertoMin, 0)}. Milo no la usa.` };
  }
  if (p.probabilidad < confMin) {
    return { usada: false, prediccion: p, porque: `${dice}. Es menos que el mínimo de ${pct(confMin * 100, 0)}, así que Milo no la usa.` };
  }
  if (p.direccion === "sube" && diasHastaLimite <= p.horizonteDias) {
    return { usada: false, prediccion: p, porque: `${dice}, pero necesitas los pesos en ${diasHastaLimite} días. Tu fecha límite manda.` };
  }
  return { usada: true, prediccion: p, porque: `${dice} (acertó ${pct(p.aciertoPruebaPct, 0)} en su prueba). No es seguro.` };
}

function filtrarRutas(rutas: Ruta[], reglas: Reglas): Ruta[] {
  return reglas.rutasPermitidas ? rutas.filter((r) => reglas.rutasPermitidas!.includes(r.id)) : rutas;
}

export function decidir(entrada: EntradaDecision): Decision {
  const { reglas, trm } = entrada;
  const modo = entrada.modo ?? "agente";
  const hoy = entrada.hoy ?? hoyIso();
  const rutas = filtrarRutas(entrada.rutas, reglas);
  const dias = diasEntre(hoy, reglas.fechaLimite);
  const aviso = entrada.historialTrm ? analizarDia(entrada.historialTrm) : null;
  const faltaCop = Math.max(0, reglas.necesidadCopMes - reglas.copDisponible);
  const colchon = reglas.colchonUsd ?? 0;
  const pago = entrada.pagoUsd ?? entrada.saldoUsd;
  // Lo de impuestos se aparta primero y no se cambia: es plata de la persona que ya tiene destino.
  const impuestosUsd = reglas.apartarImpuestosPct ? Math.min(entrada.saldoUsd, Math.round(pago * reglas.apartarImpuestosPct) / 100) : 0;
  const disponible = Math.max(0, entrada.saldoUsd - colchon - impuestosUsd);
  const ejecutaLaPersona = modo === "recomendar";
  const motivos: Motivo[] = [];

  const base = {
    faltaCop,
    ejecutaLaPersona,
    aviso,
    diasHastaLimite: dias,
    trm,
    mensajeAprobacion: null as string | null,
    estadoMilo: "idle" as EstadoMilo,
    plan: armarPlan(entrada, 0, 0, impuestosUsd),
  };

  if (faltaCop === 0) {
    return {
      ...base,
      accion: "nada",
      usdAhora: 0,
      usdDespues: 0,
      ruta: null,
      alternativas: [],
      requiereAprobacion: false,
      motivos: ["sin_necesidad"],
      prediccion: null,
      explicacion:
        reglas.necesidadCopMes <= 0
          ? "No pusiste gastos para este mes, así que no hace falta cambiar: todo se queda en dólares."
          : `Ya tienes los pesos del mes (${cop(reglas.copDisponible)} de ${cop(reglas.necesidadCopMes)}). No hace falta cambiar.`,
    };
  }

  // La mejor ruta es la que pide menos dólares para los pesos que faltan.
  let mejor: { ruta: Ruta; usd: number } | null = null;
  const candidatas = entrada.rutaEjecucion ? rutas.filter((r) => r.id === entrada.rutaEjecucion) : rutas;
  for (const r of candidatas) {
    const u = usdParaPesos(r, faltaCop, trm);
    if (u !== null && (mejor === null || u < mejor.usd)) mejor = { ruta: r, usd: u };
  }
  if (mejor === null) {
    const aprox = Math.ceil(faltaCop / trm);
    return {
      ...base,
      accion: "nada",
      usdAhora: 0,
      usdDespues: 0,
      ruta: null,
      alternativas: compararRutas(rutas, aprox, trm),
      requiereAprobacion: false,
      motivos: ["sin_ruta_comparable"],
      prediccion: null,
      explicacion:
        "Ninguna de tus rutas publica cuánto cobra frente a la TRM. Pégame la tasa que te muestra cada app hoy y te digo por dónde te llegan más pesos.",
    };
  }

  motivos.push("solo_lo_del_mes");
  if (impuestosUsd > 0) motivos.push("aparta_impuestos");
  let usdPlan = mejor.usd;
  if (usdPlan > disponible) {
    usdPlan = Math.floor(disponible);
    motivos.push("no_alcanza_el_saldo");
    if (colchon > 0) motivos.push("respeta_colchon");
  }

  let accion: Accion = usdPlan > 0 ? "cambiar" : "nada";
  let usdAhora = usdPlan;
  let usdDespues = 0;
  let forzarAprobacion = false;
  let usoPred: UsoPrediccion | null = entrada.prediccion ? evaluarPrediccion(entrada.prediccion, reglas, dias) : null;
  const tasaHoy = cotizar(mejor.ruta, Math.max(usdPlan, 1), trm).tasaEfectiva ?? 0;

  if (accion !== "nada" && reglas.tasaObjetivo && tasaHoy < reglas.tasaObjetivo) {
    // Regla de la persona: solo cambiar cuando la tasa llegue a su objetivo.
    motivos.push("tasa_objetivo_no_llega");
    if (dias > 0) {
      accion = "esperar";
      usdAhora = 0;
      usdDespues = usdPlan;
    } else {
      motivos.push("fecha_limite_manda");
      forzarAprobacion = true;
    }
    if (usoPred) usoPred = { ...usoPred, usada: false, porque: `${usoPred.porque} Tu tasa objetivo manda sobre la predicción.` };
  } else if (accion !== "nada" && usoPred?.usada) {
    if (usoPred.prediccion.direccion === "sube") {
      const f = reglas.fraccionAhoraSiSube ?? 0.5;
      usdAhora = Math.ceil(usdPlan * f);
      usdDespues = usdPlan - usdAhora;
      accion = "cambiar_parte";
      motivos.push("prediccion_sube_parte");
    } else if (usoPred.prediccion.direccion === "baja") {
      motivos.push("prediccion_baja_no_esperar");
    }
  }

  const montoCotizado = usdAhora > 0 ? usdAhora : usdPlan;
  const ruta = cotizar(mejor.ruta, montoCotizado, trm);
  const alternativas = compararRutas(rutas, montoCotizado, trm);

  let requiereAprobacion = false;
  if (!ejecutaLaPersona && usdAhora > 0) {
    if (usdAhora > reglas.topeSinAprobacionUsd) {
      requiereAprobacion = true;
      motivos.push("pasa_el_tope");
    }
    if (forzarAprobacion) requiereAprobacion = true;
  }

  const d: Decision = {
    ...base,
    accion,
    usdAhora,
    usdDespues,
    ruta,
    alternativas,
    requiereAprobacion,
    motivos,
    prediccion: usoPred,
    explicacion: "",
    plan: armarPlan(entrada, usdAhora, usdDespues, impuestosUsd),
  };
  d.explicacion = explicar(d, entrada);
  d.mensajeAprobacion = requiereAprobacion ? mensajeAprobacion(d, entrada) : null;
  d.estadoMilo = estadoParaMilo(d, entrada);
  return d;
}

/** Reparte el pago: a pesos, apartado para impuestos y lo que queda libre en dólares. */
export function armarPlan(e: EntradaDecision, usdAhora: number, usdDespues: number, impuestosUsd: number): PlanPago {
  const aPesos = usdAhora + usdDespues;
  const quedaEnDolares = Math.max(0, e.saldoUsd - aPesos);
  const tasaDolares = e.rendimientos?.dolaresAnualPct;
  return {
    pagoUsd: e.pagoUsd ?? e.saldoUsd,
    aPesosUsd: aPesos,
    aPesosHoyUsd: usdAhora,
    impuestosUsd,
    libresUsd: Math.max(0, quedaEnDolares - impuestosUsd),
    quedaEnDolaresUsd: quedaEnDolares,
    quedaEnDolaresPct: e.saldoUsd > 0 ? (quedaEnDolares / e.saldoUsd) * 100 : 0,
    rendimientoMesUsd: tasaDolares !== undefined ? (quedaEnDolares * tasaDolares) / 100 / 12 : null,
  };
}

/**
 * Qué cara pone Milo. «hoy-conviene» solo cuando hay razón de verdad (día raro con el dólar alto,
 * o la tasa llegó al objetivo de la persona); cambiar lo del mes en un día normal no es «hoy conviene».
 */
export function estadoParaMilo(d: Decision, e: EntradaDecision): EstadoMilo {
  if (d.requiereAprobacion) return "tu-manejas";
  if (d.accion === "esperar") return "mejor-espera";
  if (d.accion === "nada") return "idle";
  const llegoObjetivo = !!e.reglas.tasaObjetivo && (d.ruta?.tasaEfectiva ?? 0) >= e.reglas.tasaObjetivo;
  if (d.aviso?.sentido === "alto" || llegoObjetivo) return "hoy-conviene";
  return "hablando";
}

/** La ruta comparable que menos pesos da, para decir «por aquí te llegarían $X menos». */
export function peorComparable(d: Decision) {
  const comp = d.alternativas.filter((a) => a.comparable && a.rutaId !== d.ruta?.rutaId);
  return comp.length ? comp[comp.length - 1] : null;
}

function lineaRuta(d: Decision): string {
  const r = d.ruta!;
  const sim = r.origen === "simulado" ? " (simulado)" : "";
  return `por ${r.nombre}${sim}: te llegan ${cop(r.pesos!)}, a ${tasa(r.tasaEfectiva!)} por dólar. Frente a la TRM (${tasa(d.trm)}), te cuesta ${cop(r.costoVsTrmCop!)} (${pct(r.costoVsTrmPct!)})`;
}

function explicar(d: Decision, e: EntradaDecision): string {
  const reglas = e.reglas;
  const partes: string[] = [];
  const queda = e.saldoUsd - d.usdAhora;
  partes.push(`Te faltan ${cop(d.faltaCop)} para el mes.`);

  if (d.accion === "cambiar") {
    partes.push(`Te propongo cambiar ${fUsd(d.usdAhora)} ${lineaRuta(d)}.`);
  } else if (d.accion === "cambiar_parte") {
    partes.push(
      `Te propongo cambiar ${fUsd(d.usdAhora)} hoy ${lineaRuta(d)}. Los otros ${fUsd(d.usdDespues)} (calculado con la tasa de hoy) se cambian después, antes del ${reglas.fechaLimite}.`,
    );
  } else if (d.accion === "esperar") {
    partes.push(
      `Tu tasa objetivo es ${tasa(reglas.tasaObjetivo!)} y hoy lo mejor es ${d.ruta!.nombre}, con ${tasa(d.ruta!.tasaEfectiva!)}. Faltan ${d.diasHastaLimite} días para tu fecha límite, así que esperamos. Te aviso si llega a tu objetivo. Si no llega, el ${reglas.fechaLimite} te pido aprobación para cambiar igual.`,
    );
  } else {
    partes.push("No hay dólares disponibles para cambiar.");
  }

  if (d.motivos.includes("no_alcanza_el_saldo")) {
    const sinTocar: string[] = [];
    if (reglas.colchonUsd) sinTocar.push(`tu colchón de ${fUsd(reglas.colchonUsd)}`);
    if (d.plan.impuestosUsd > 0) sinTocar.push(`lo apartado para impuestos`);
    partes.push(`Tu saldo no alcanza para todo el mes${sinTocar.length ? ` sin tocar ${sinTocar.join(" ni ")}` : ""}: se cambia lo que hay.`);
  }
  if (d.motivos.includes("fecha_limite_manda")) {
    partes.push("Llegó tu fecha límite y la tasa no llegó a tu objetivo, así que te pido aprobación para cambiar igual.");
  }
  const p = d.plan;
  const desglose = p.impuestosUsd > 0 ? ` (${fUsd(p.impuestosUsd)} apartados para impuestos y ${fUsd(Math.max(0, queda - p.impuestosUsd))} libres)` : "";
  if (d.accion === "cambiar") {
    partes.push(`Lo demás se queda en dólares en tu cuenta: ${fUsd(queda)}${desglose}.`);
  } else if (d.accion === "cambiar_parte") {
    partes.push(`Mientras tanto quedan en dólares ${fUsd(queda)}${desglose}, incluidos los ${fUsd(d.usdDespues)} pendientes.`);
  } else if (d.accion === "esperar" && p.impuestosUsd > 0) {
    partes.push(`Mientras tanto, ${fUsd(p.impuestosUsd)} quedan apartados para impuestos.`);
  }
  if ((d.accion === "cambiar" || d.accion === "cambiar_parte") && queda > 0) {
    partes.push(`Así, el ${pct(p.quedaEnDolaresPct, 0)} de tus dólares se queda en tu cuenta.`);
  }
  const rend = e.rendimientos;
  if (rend && (d.accion === "cambiar" || d.accion === "cambiar_parte" || d.accion === "esperar")) {
    const r: string[] = [];
    if (rend.dolaresAnualPct !== undefined) r.push(`los dólares ${pct(rend.dolaresAnualPct)}`);
    if (rend.pesosAnualPct !== undefined) r.push(`los pesos ${pct(rend.pesosAnualPct)}`);
    if (r.length) {
      const mes = p.rendimientoMesUsd !== null && p.quedaEnDolaresUsd > 0 ? ` Lo que se queda en dólares daría unos ${fUsd(Math.round(p.rendimientoMesUsd * 100) / 100)} en un mes.` : "";
      partes.push(`En tu cuenta, ${r.join(" y ")} rinden al año (estimado, puede variar).${mes}`);
    }
  }

  if (d.ruta?.pesos && d.accion !== "esperar") {
    // Honestidad: si otra ruta da más pesos que por donde se ejecuta, se dice.
    const mejorAlt = d.alternativas.find((a) => a.comparable && a.rutaId !== d.ruta!.rutaId && (a.pesos ?? 0) > d.ruta!.pesos!);
    if (mejorAlt && mejorAlt.pesos !== null) {
      partes.push(`Ojo: por ${mejorAlt.nombre} te llegarían ${cop(mejorAlt.pesos - d.ruta.pesos)} más.`);
    }
    const peor = peorComparable(d);
    if (peor && peor.pesos !== null && peor.rutaId !== mejorAlt?.rutaId) {
      const dif = d.ruta.pesos - peor.pesos;
      if (dif > 0) partes.push(`Por ${peor.nombre} te llegarían ${cop(dif)} menos.`);
    }
  }
  if (d.ruta && d.ruta.rutaId === "belo" && d.ruta.origen === "publicado" && d.accion !== "nada") {
    partes.push("Precio publicado por belo ahora; la cotización final puede variar un poco.");
  }
  const noComparables = d.alternativas.filter((a) => !a.comparable).map((a) => a.nombre);
  if (noComparables.length) {
    const una = noComparables.length === 1;
    partes.push(
      `No puedo comparar ${noComparables.join(" ni ")}: ${una ? "no publica" : "no publican"} su margen sobre la TRM. Si me pegas su tasa de hoy, ${una ? "la comparo" : "las comparo"}.`,
    );
  }

  if (d.aviso) partes.push(d.aviso.texto);
  if (d.prediccion) {
    let efecto = "";
    if (d.prediccion.usada && d.motivos.includes("prediccion_sube_parte")) efecto = " Por eso te propongo cambiar solo una parte hoy.";
    if (d.prediccion.usada && d.motivos.includes("prediccion_baja_no_esperar")) efecto = " Por eso no conviene esperar.";
    partes.push(d.prediccion.porque + efecto);
  }

  if (d.ejecutaLaPersona) {
    partes.push("Tú haces el cambio en tu app; Milo no mueve tu plata.");
  } else if (d.requiereAprobacion && d.motivos.includes("pasa_el_tope")) {
    partes.push(`Como pasa tu tope de ${fUsd(reglas.topeSinAprobacionUsd)}, te pregunto antes de pedir la cotización. El cambio lo apruebas tú en belo.`);
  }
  return partes.join(" ");
}

function mensajeAprobacion(d: Decision, e: EntradaDecision): string {
  const r = d.ruta!;
  const lineas = [
    `Milo quiere cambiar ${fUsd(d.usdAhora)} a pesos por ${r.nombre}${r.origen === "simulado" ? " (simulado)" : ""}.`,
    `Te llegan ${cop(r.pesos!)} (a ${tasa(r.tasaEfectiva!)} por dólar).`,
    `Costo frente a la TRM de hoy (${tasa(d.trm)}): ${cop(r.costoVsTrmCop!)} (${pct(r.costoVsTrmPct!)}).`,
    `Regla: solo lo que necesitas este mes (${cop(e.reglas.necesidadCopMes)}).`,
  ];
  if (d.plan.impuestosUsd > 0) {
    lineas.push(`En dólares quedan ${fUsd(d.plan.impuestosUsd)} apartados para impuestos y ${fUsd(d.plan.libresUsd)} libres.`);
  }
  if (d.motivos.includes("pasa_el_tope")) lineas.push(`Pasa tu tope de ${fUsd(e.reglas.topeSinAprobacionUsd)}: por eso te pregunté antes de cotizar.`);
  if (d.motivos.includes("fecha_limite_manda")) lineas.push("La tasa no llegó a tu objetivo, pero hoy es tu fecha límite.");
  lineas.push("¿Apruebas?");
  return lineas.join("\n");
}
