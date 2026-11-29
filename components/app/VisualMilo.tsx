"use client";

// Lo que Milo muestra además de decir: la tarjeta de una cotización, la gráfica de la TRM y la de lo que proyecta el modelo.
// Las cifras ya vienen calculadas (lib/visual-chat.ts, lib/cotizacion-chat.ts): aquí solo se dibujan.
import type { ReactNode } from "react";
import { cop, hora, pct, tasa, usd } from "@/agents/decision/src/formato";
import type { Visual } from "@/lib/visual-chat";
import { PREGUNTA_CONFIRMAR } from "@/lib/cotizacion-chat";
import { fechaCorta, GraficaTRM } from "./GraficaTRM";

const firmado = (n: number, decimales = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${pct(Math.abs(n), decimales)}`;

/** `apagada`: la cifra está, pero no es una en la que Milo se apoye, así que no se pinta como la protagonista. */
function Tarjeta({ etiqueta, cifra, nota, apagada = false, children }: { etiqueta: string; cifra: string; nota?: string; apagada?: boolean; children: ReactNode }) {
  return (
    <section className="v-card" aria-label={etiqueta}>
      <p className="v-etq">{etiqueta}</p>
      <p className={apagada ? "v-hero apagado" : "v-hero"}>{cifra}</p>
      {nota && <p className="v-sub">{nota}</p>}
      {children}
    </section>
  );
}

export function VisualMilo({ v }: { v: Visual }) {
  if (v.tipo === "cotizacion") {
    const { cot, trm } = v;
    const costo = trm ? cot.usd * trm - cot.recibeCop : 0;
    return (
      <Tarjeta etiqueta="Recibirías" cifra={cop(cot.recibeCop)} nota={`por ${usd(cot.usd)}`}>
        <dl className="v-filas">
          <div><dt>Precio por dólar</dt><dd>{tasa(cot.tasa)}</dd></div>
          {trm && <div><dt>TRM de hoy</dt><dd>{tasa(trm)}</dd></div>}
          {costo >= 1 && trm && <div><dt>Cuesta frente a la TRM</dt><dd>{cop(costo)} · {pct((costo / (cot.usd * trm)) * 100, 2)}</dd></div>}
        </dl>
        <p className="v-pie">
          <span className="v-chip">{cot.origen === "mcp" ? "Cotización real de Belo" : "Precio público · demostración"}</span>
          <span>Vence a las {hora(cot.venceEn)}</span>
        </p>
        <p className="v-pregunta">{PREGUNTA_CONFIRMAR}</p>
      </Tarjeta>
    );
  }

  const primero = v.puntos[0];
  const ultimo = v.puntos[v.puntos.length - 1];
  const cambio = primero && ultimo ? (ultimo.valor / primero.valor - 1) * 100 : 0;

  if (v.tipo === "trm") {
    return (
      <Tarjeta etiqueta={`TRM · desde el ${fechaCorta(primero.fecha)}`} cifra={tasa(ultimo.valor)} nota={`${firmado(cambio)} en el período · pesos por dólar`}>
        <GraficaTRM puntos={v.puntos} />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta
      etiqueta={`Lo que ve el modelo · en ${v.dias} días`}
      cifra={tasa(v.proyectado)}
      nota={`${firmado(v.cambioPct)} frente al último dato`}
      apagada={!v.usable}
    >
      {/* El veredicto va antes que el dibujo: lo primero que se lee es si el modelo merece confianza. */}
      {v.usable ? (
        <p className="v-chip v-ok"><span aria-hidden>✓</span> Pasó la prueba: acierta {pct(v.aciertoPct, 0)} frente a {pct(v.referenciaPct, 0)} de repetir lo más común. No es seguro.</p>
      ) : (
        <p className="v-chip v-aviso"><span aria-hidden>⚠</span> Sin señal: acierta {pct(v.aciertoPct, 0)} frente a {pct(v.referenciaPct, 0)} de repetir lo más común. No la uso para decidir.</p>
      )}
      <GraficaTRM puntos={v.puntos} proyeccion={{ dias: v.dias, valor: v.proyectado, usable: v.usable }} />
    </Tarjeta>
  );
}
