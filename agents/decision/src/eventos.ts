// Puente con la mascota de Diego (milo/eventos.ts del repo): convierte una Decision o un Recibo en `EventoMilo`.
// El tipo se copia aquí con la misma forma para no depender de la carpeta de la mascota.
import type { Decision, Recibo } from "./tipos.ts";
import { cop, pct, tasa, usd as fUsd } from "./formato.ts";

export type TipoEvento = "trabajando" | "explica" | "pide-aprobacion" | "oportunidad" | "dia-raro" | "alerta" | "logro" | "todo-bien";

export interface EventoMilo {
  agente: "cambio" | "prediccion";
  tipo: TipoEvento;
  mensaje: string;
  cifra?: string;
  sticker?: [string, string];
  aprobacion?: { monto: string; recibe: string; tasa: string; comision: string; desde: string; venceEn: string; url?: string };
  tema?: "ahorro" | "meta" | "cobro" | "impuestos" | "presupuesto";
}

/** Los eventos de una decisión, en el orden en que Milo los muestra. */
export function eventosDeDecision(d: Decision): EventoMilo[] {
  const ev: EventoMilo[] = [];
  if (d.aviso?.raro) {
    const signo = d.aviso.desviacionPct >= 0 ? "+" : "−";
    ev.push({
      agente: "cambio",
      tipo: d.aviso.sentido === "alto" ? "oportunidad" : "dia-raro",
      mensaje: d.aviso.texto,
      cifra: `${signo}${pct(Math.abs(d.aviso.desviacionPct))} sobre el promedio de 20 días`,
    });
  }
  if (d.prediccion) ev.push({ agente: "prediccion", tipo: "explica", mensaje: d.prediccion.porque });

  const p = d.plan;
  const plan = `Plan: ${fUsd(p.aPesosUsd)} a pesos${p.impuestosUsd > 0 ? `, ${fUsd(p.impuestosUsd)} para impuestos` : ""} y ${fUsd(p.libresUsd)} libres en dólares.`;
  if (d.accion === "nada") {
    ev.push({ agente: "cambio", tipo: "todo-bien", mensaje: d.explicacion });
  } else if (d.accion === "esperar") {
    ev.push({ agente: "cambio", tipo: "explica", mensaje: d.explicacion });
  } else if (d.ruta?.pesos) {
    // Regla del reto: la persona aprueba CADA operación. El tope solo decide si Milo avisa antes de
    // cotizar (requiereAprobacion / «pasa_el_tope»); nunca si se pide aprobación.
    const r = d.ruta;
    ev.push({
      agente: "cambio",
      tipo: "pide-aprobacion",
      mensaje: `${plan} ¿Apruebas el cambio?`,
      cifra: `${cop(r.pesos!)} a pesos`,
      aprobacion: {
        monto: `${fUsd(d.usdAhora).replace("US$", "")} dólares digitales`,
        recibe: `${cop(r.pesos!)} pesos`,
        tasa: `${tasa(r.tasaEfectiva!)} por dólar`,
        comision: `frente a la TRM: ${cop(r.costoVsTrmCop!)} (${pct(r.costoVsTrmPct!)})`,
        desde: "tu saldo en dólares digitales",
        // La cotización de belo vence a los 15 minutos.
        venceEn: new Date(Date.now() + 15 * 60_000).toISOString(),
      },
    });
  } else {
    ev.push({ agente: "cambio", tipo: "explica", mensaje: `${plan} ${d.explicacion}` });
  }
  return ev;
}

/** Los eventos después de ejecutar: el recibo y, si se apartó algo, el logro de impuestos. */
export function eventosDeRecibo(r: Recibo, d: Decision): EventoMilo[] {
  const ev: EventoMilo[] = [{ agente: "cambio", tipo: "explica", mensaje: r.texto }];
  if (d.plan.impuestosUsd > 0) {
    ev.push({ agente: "cambio", tipo: "logro", tema: "impuestos", mensaje: `Quedaron ${fUsd(d.plan.impuestosUsd)} apartados para impuestos, en dólares.` });
  }
  return ev;
}
