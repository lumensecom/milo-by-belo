"use client";

// La hoja de Milo: el plan del pago → la aprobación → el recibo. Habla con los puertos por las rutas de app/api:
//   POST /api/plan (agentes: cifras de hoy), POST /api/cotizar y POST/GET /api/confirmar (PuertoBelo: simulado o MCP real).
// Nada de aquí mueve plata: la aprobación la hace la persona en Belo.
import { useEffect, useRef, useState } from "react";
import type { EstadoMilo } from "@/components/milo/Milo";
import { cop, pct, tasa, usd } from "@/agents/decision/src/formato";
import { UMBRAL_DERIVA_PCT, estadoLink, guardiaDeriva, preguntaAntesDeCotizar } from "@/lib/reglas";
import { voz } from "@/lib/milo-voz";
import type { CotizacionSwap } from "@/lib/puertos/tipos";
import type { ResultadoPlan } from "@/lib/plan";
import { MiloZona } from "./MiloSlot";
import { Chip, Icono, Num } from "./ui";
import type { Hecho } from "./pantallas";

export type Params = { pagoUsd: number; gastosCop: number; impuestosPct: number; topeUsd: number };

interface Props {
  /** Dólares digitales (USDT) que hay en la cuenta. El plan no puede cambiar más de lo que hay. null si no se sabe. */
  saldoUsd?: number | null;
  /** Para abrir directo en el recibo cuando el pago ya se repartió. */
  pasoInicial?: number;
  /** Avisa que la persona aprobó, para que el resto de la app lo refleje. */
  alAprobar?: (hecho: Hecho) => void;
  /** El cambio ya aprobado, si lo hay: el recibo se arma con lo aprobado, no con el plan. */
  hecho?: Hecho | null;
  plan: ResultadoPlan | null;
  params: Params;
  setParams: (f: (p: Params) => Params) => void;
  setOperar: (v: boolean) => void;
  cerrar: () => void;
}

export function SheetMilo({ plan, params, setParams, setOperar, cerrar, pasoInicial = 0, alAprobar, hecho = null, saldoUsd = null }: Props) {
  const [paso, setPaso] = useState(pasoInicial);
  const [confirmoTope, setConfirmoTope] = useState(false);
  const [cot, setCot] = useState<CotizacionSwap | null>(null);
  const [errCot, setErrCot] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [baja, setBaja] = useState(false);
  const [fichaNueva, setFichaNueva] = useState<number | null>(null);
  const [fase, setFase] = useState<"esperando" | "aprobando" | "aprobado">("esperando");
  const [errAprob, setErrAprob] = useState<string | null>(null);
  const venceOverride = useRef<string | null>(null);
  const [vence, setVence] = useState<string | null>(null);

  const d = plan?.decision ?? null;
  const hayCambio = !!d?.ruta && (d?.usdAhora ?? 0) > 0;
  const preguntaTope = hayCambio && preguntaAntesDeCotizar(d!.usdAhora, params.topeUsd) && !confirmoTope;

  // Pide la cotización al puerto de Belo cuando se llega a la aprobación (y la persona ya contestó lo del tope).
  const pedirCotizacion = async () => {
    if (!d) return;
    setErrCot(null);
    setCot(null);
    try {
      const r = await fetch("/api/cotizar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ usd: d.usdAhora }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "No pude pedir la cotización.");
      setCot(j as CotizacionSwap);
      setVence((j as CotizacionSwap).venceEn);
      setBaja(false);
      setFichaNueva(null);
      setFase("esperando");
    } catch (e) {
      setErrCot(e instanceof Error ? e.message : "No pude pedir la cotización.");
    }
  };
  useEffect(() => {
    if (paso === 1 && hayCambio && !preguntaTope && !cot && !errCot) void pedirCotizacion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, preguntaTope, hayCambio]);

  useEffect(() => {
    if (paso !== 1) return;
    const i = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(i);
  }, [paso]);

  const tasaFicha = cot?.tasa ?? 0;
  const tasaActual = baja ? tasaFicha * 0.99 : tasaFicha;
  const deriva = guardiaDeriva(tasaFicha || 1, tasaActual || 1);
  const tasaMostrada = fichaNueva ?? tasaFicha;
  const trm = plan?.trm.valor ?? 0;
  const pesos = d && cot ? d.usdAhora * tasaMostrada : 0;
  const costo = d && cot ? d.usdAhora * trm - pesos : 0;
  const link = vence ? estadoLink(vence, ahora) : { vigente: true, segundos: 900 };
  const frenado = baja && deriva.frena && fichaNueva == null;
  const mm = String(Math.floor(link.segundos / 60)).padStart(2, "0");
  const ss = String(link.segundos % 60).padStart(2, "0");

  const aprobar = async () => {
    if (!cot) return;
    setFase("aprobando");
    setErrAprob(null);
    try {
      const r = await fetch("/api/confirmar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: cot.id }) });
      const enviada = await r.json();
      if (!r.ok) throw new Error(enviada.error ?? "No pude dejar la operación en Belo.");
      if (enviada.estado === "vencida") throw new Error("La cotización venció. Pide una nueva.");
      // La operación se sigue con el id que devuelve Belo (puede ser distinto al de la cotización).
      const idOperacion: string = enviada.id ?? cot.id;
      // En la cuenta real, la persona aprueba a mano en la app de Belo (con su código): se espera hasta unos 15 minutos.
      const real = cot.origen === "mcp";
      for (let i = 0; i < (real ? 450 : 90); i++) {
        await new Promise((ok) => setTimeout(ok, real ? 2000 : 800));
        const s = await (await fetch(`/api/confirmar?id=${encodeURIComponent(idOperacion)}`)).json();
        if (s.estado === "exitosa") { setFase("aprobado"); alAprobar?.({ usd: d?.usdAhora ?? 0, pesos, impuestosUsd: d?.plan.impuestosUsd ?? 0, hora: new Date().toISOString(), tasa: tasaMostrada, costoCop: costo, costoPct: d && d.usdAhora > 0 && trm > 0 ? (costo / (d.usdAhora * trm)) * 100 : 0 }); return; }
        if (s.estado === "fallida" || s.estado === "vencida") throw new Error("Belo no aprobó la operación.");
      }
      throw new Error("Se acabó el tiempo esperando tu aprobación en Belo.");
    } catch (e) {
      setErrAprob(e instanceof Error ? e.message : "Algo salió mal.");
      setFase("esperando");
    }
  };

  // Lo que se puede cambiar nunca pasa de lo que hay en la cuenta: el «pago» ya está en el saldo.
  const saldoConocido = saldoUsd != null;
  const sinSaldo = saldoConocido && saldoUsd < 1;
  const maxBruto = saldoConocido ? Math.max(1, Math.min(5000, Math.floor(saldoUsd))) : 5000;
  // Con montos grandes el slider avanza de 10 en 10 y arranca en 10, para que el máximo se pueda alcanzar; con montos chicos, de 1 en 1.
  const pasoPago = maxBruto <= 300 ? 1 : 10;
  const maxPago = pasoPago === 1 ? maxBruto : Math.floor(maxBruto / 10) * 10;
  useEffect(() => {
    // Solo mientras se arma el plan: después de aprobar, el saldo baja y el recibo tiene que seguir mostrando lo que se aprobó.
    if (paso === 0 && fase === "esperando" && saldoConocido && !sinSaldo && params.pagoUsd > maxPago) setParams((p) => ({ ...p, pagoUsd: maxPago }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saldoUsd, maxPago, paso, fase]);

  const ver = (p: number) => { setPaso(p); };
  /** Volver al plan para cambiarlo: se suelta todo lo del paso anterior, para que la cotización nueva sea del monto nuevo. */
  const volverAlPlan = () => {
    venceOverride.current = null;
    setCot(null); setErrCot(null); setConfirmoTope(false); setFase("esperando"); setBaja(false); setFichaNueva(null); setErrAprob(null);
    setPaso(0);
  };
  const nuevaCot = () => { venceOverride.current = null; void pedirCotizacion(); };
  const verFichaNueva = () => { setFichaNueva(tasaActual); setVence(new Date(Date.now() + 15 * 60_000).toISOString()); setAhora(Date.now()); };

  // Qué dice y qué cara pone Milo.
  // El recibo muestra lo que SE APROBÓ (la ficha aceptada), no el plan: si la guardia de precio mostró una ficha nueva, el recibo lleva esos números.
  const rb = plan?.recibo ?? null;
  const rec = rb
    ? hecho?.tasa != null && hecho.costoCop != null && hecho.costoPct != null
      ? {
          usd: hecho.usd,
          pesos: hecho.pesos,
          tasa: hecho.tasa,
          costoCop: hecho.costoCop,
          costoPct: hecho.costoPct,
          // Lo que habría llegado por la peor ruta no depende del precio de belo: se compara lo aprobado con eso.
          frente: rb.frenteAPeorRuta ? { nombre: rb.frenteAPeorRuta.nombre, diferenciaCop: hecho.pesos - (rb.pesos - rb.frenteAPeorRuta.diferenciaCop) } : null,
          detalle: [
            `Cambiaste ${usd(hecho.usd)} a pesos por Belo (simulado).`,
            `Recibiste ${cop(hecho.pesos)}, a ${tasa(hecho.tasa)} por dólar.`,
            `La TRM de hoy es ${tasa(rb.trm)}: frente a la TRM, este cambio te costó ${cop(hecho.costoCop)} (${pct(hecho.costoPct, 1)}).`,
            ...(rb.texto.split("\n").filter((l) => l.startsWith("Por qué:") || l.startsWith("Quién lo aprobó:"))),
          ].join("\n"),
        }
      : { usd: rb.usd, pesos: rb.pesos, tasa: rb.tasaEfectiva, costoCop: rb.costoVsTrmCop, costoPct: rb.costoVsTrmPct, frente: rb.frenteAPeorRuta, detalle: rb.texto }
    : null;

  let estado: EstadoMilo = "hablando";
  let momento = voz("plan", { cifra: d ? `Se queda en dólares el ${pct(d.plan.quedaEnDolaresPct, 0)}` : undefined, texto: d ? `De ${usd(d.plan.pagoUsd)}: ${usd(d.plan.aPesosUsd)} a pesos, ${usd(d.plan.impuestosUsd)} para impuestos y ${usd(d.plan.libresUsd)} libres.` : undefined });
  let quien = "Cambio de dólares";
  let sticker: [string, string] | undefined;
  if (paso === 1) {
    quien = "Operación en Belo"; estado = "tu-manejas"; momento = voz("aprobacion");
    if (preguntaTope) momento = voz("tope", { tope: usd(params.topeUsd) });
    else if (fase === "aprobado") { estado = "impuestos"; momento = voz("aprobado"); }
    else if (!link.vigente && cot) { estado = "alerta"; sticker = ["Link", "vencido"]; momento = voz("link-vencido"); }
    else if (frenado) { estado = "alerta"; quien = "Alertas"; momento = voz("deriva", { texto: deriva.texto, cifra: `${pct(Math.abs(deriva.derivaPct), 1)} menos que en la ficha` }); }
  } else if (paso === 2) {
    estado = "impuestos"; momento = voz("recibo", { cifra: rec ? `${pct(rec.costoPct, 2)} frente a la TRM` : undefined });
  }

  return (
    <div className="cel-hoja" role="dialog" aria-label="Milo: el plan de tu pago">
      <div className="cel-hoja-top">
        {paso === 1 && fase === "esperando" ? <button className="cel-atras" onClick={volverAlPlan} aria-label="Volver al plan"><span style={{ display: "inline-block", transform: "rotate(180deg)", lineHeight: 0 }}><Icono n="flecha" tam={18} /></span> Atrás</button> : <span />}
        <div className="cel-puntos" aria-label={`Paso ${paso + 1} de 3`}>{[0, 1, 2].map((i) => <i key={i} className={i <= paso ? "on" : ""} />)}</div>
        <button className="cel-ico-btn" onClick={cerrar} aria-label="Cerrar"><Icono n="cerrar" /></button>
      </div>
      <div className="cel-hoja-cuerpo">
        <MiloZona estado={estado} sticker={sticker} quien={quien} dice={momento.dice} cifra={momento.cifra} />

        {paso === 0 && (
          <div key="p0" className="cel-enter">
            {sinSaldo && (
              <section className="cel-card alerta">
                <h3>Sin dólares en tu cuenta</h3>
                <p>Milo arma el plan con los dólares digitales que tienes en Belo, y hoy son {usd(saldoUsd ?? 0)}. Cuando llegue un pago, vuelve aquí.</p>
              </section>
            )}
            {!sinSaldo && <section className="cel-card">
              <div className="cel-ctl"><label htmlFor="pago">Pago que llegó <output>{usd(params.pagoUsd)}</output></label><input id="pago" type="range" min={pasoPago} max={maxPago} step={pasoPago} value={params.pagoUsd} onChange={(e) => setParams((p) => ({ ...p, pagoUsd: Number(e.target.value) }))} /></div>
              <div className="cel-ctl"><label htmlFor="gastos">Pesos que necesitas este mes <output>{cop(params.gastosCop)}</output></label><input id="gastos" type="range" min={500000} max={8000000} step={100000} value={params.gastosCop} onChange={(e) => setParams((p) => ({ ...p, gastosCop: Number(e.target.value) }))} /></div>
              <div className="cel-ctl"><label htmlFor="imp">Apartar para impuestos <output>{params.impuestosPct} %</output></label><input id="imp" type="range" min={0} max={40} step={1} value={params.impuestosPct} onChange={(e) => setParams((p) => ({ ...p, impuestosPct: Number(e.target.value) }))} /></div>
              {saldoConocido && <p className="cel-nota">Máximo: lo que tienes en dólares digitales ({usd(Math.floor(saldoUsd ?? 0))}).</p>}
            </section>}
            {d && !sinSaldo && (
              <section className="cel-card">
                <div className="cel-barra" role="img" aria-label="Reparto del pago">
                  <div className="p" style={{ flex: `${Math.max(d.plan.aPesosUsd, 0.01)} 1 0` }}>{d.plan.aPesosUsd > 90 ? usd(d.plan.aPesosUsd) : ""}</div>
                  <div className="i" style={{ flex: `${Math.max(d.plan.impuestosUsd, 0.01)} 1 0` }}>{d.plan.impuestosUsd > 90 ? usd(d.plan.impuestosUsd) : ""}</div>
                  <div className="l" style={{ flex: `${Math.max(d.plan.libresUsd, 0.01)} 1 0` }}>{d.plan.libresUsd > 90 ? usd(d.plan.libresUsd) : ""}</div>
                </div>
                <div className="cel-ley">
                  <div><i className="pt" style={{ background: "#8ec5ff" }} /><span><b>A pesos</b> · {usd(d.plan.aPesosUsd)}</span></div>
                  <div><i className="pt" style={{ background: "#ffd27a" }} /><span><b>Impuestos</b> · {usd(d.plan.impuestosUsd)}, en dólares</span></div>
                  <div><i className="pt" style={{ background: "#6be3b8" }} /><span><b>Libre</b> · {usd(d.plan.libresUsd)}, rindiendo</span></div>
                </div>
                <div className="cel-fila" style={{ alignItems: "flex-end" }}>
                  <div><span className="cel-et">Se queda en tu cuenta</span><br /><Num valor={d.plan.quedaEnDolaresPct} formato={(n) => pct(n, 0)} className="cel-num m" /></div>
                  <div style={{ textAlign: "right" }}><span className="cel-et">Rendiría al mes</span><br />{d.plan.rendimientoMesUsd != null ? <Num valor={d.plan.rendimientoMesUsd} formato={(n) => usd(Math.round(n * 100) / 100)} className="cel-num s" /> : "—"}</div>
                </div>
                <p className="cel-nota">Estimado: varía y no es una promesa.</p>
              </section>
            )}
            <div className="cel-btns">
              <button className="cel-btn" disabled={!hayCambio || sinSaldo} onClick={() => { setOperar(true); ver(1); }}>{sinSaldo ? "Sin dólares para cambiar" : hayCambio ? `Preparar el cambio (${usd(d!.usdAhora)})` : "Hoy no hace falta cambiar"}</button>
              <button className="cel-btn fantasma" onClick={cerrar}>Ahora no</button>
            </div>
          </div>
        )}

        {paso === 1 && d && (
          <div key="p1" className="cel-enter">
            {!hayCambio ? <section className="cel-card"><p>{d.explicacion}</p></section> : preguntaTope ? (
              <section className="cel-card morada">
                <span className="cel-et">Tu tope</span>
                <h2>¿Pido la cotización de {usd(d.usdAhora)}?</h2>
                <p>Pasa tu tope de {usd(params.topeUsd)}. La cotización no mueve plata: aprobarla es en Belo.</p>
                <div className="cel-btns"><button className="cel-btn blanco" onClick={() => setConfirmoTope(true)}>Sí, pide la cotización</button><button className="cel-btn fantasma" onClick={volverAlPlan}>Cambiar el plan</button></div>
              </section>
            ) : errCot ? (
              <section className="cel-card alerta"><h3>No pude pedir la cotización</h3><p>{errCot}</p><div className="cel-btns"><button className="cel-btn" onClick={nuevaCot}>Intentar de nuevo</button><button className="cel-btn fantasma" onClick={volverAlPlan}>Cambiar el plan</button></div></section>
            ) : !cot ? (
              <section className="cel-card"><div className="cel-fila" style={{ justifyContent: "flex-start", gap: 12 }}><span className="cel-gira" />Pidiendo la cotización a Belo…</div></section>
            ) : (
              <>
                {frenado && (
                  <section className="cel-card alerta">
                    <span className="cel-et" style={{ color: "var(--c-rojo)" }}>Guardia de precio</span>
                    <h3>Milo se detuvo</h3>
                    <p>Bajó {pct(Math.abs(deriva.derivaPct), 1)} desde la ficha y mi límite es {String(UMBRAL_DERIVA_PCT).replace(".", ",")} %.</p>
                    <button className="cel-btn" onClick={verFichaNueva}>Ver la ficha nueva</button>
                  </section>
                )}
                <section className={`cel-card ${fase === "aprobado" ? "ok" : ""}`}>
                  <div className="cel-fila"><span className="cel-et">Ficha de la operación</span><Chip tono="ambar">{cot.origen === "mcp" ? "Cotización de Belo" : "Simulada"}</Chip></div>
                  <div>
                    <div className="cel-linea"><span>Cambias</span><b>{usd(d.usdAhora)} digitales</b></div>
                    <div className="cel-linea"><span>Recibes</span><b>{cop(pesos)}</b></div>
                    <div className="cel-linea"><span>Tasa</span><b>{tasa(tasaMostrada)}</b></div>
                    <div className="cel-linea"><span>Frente a la TRM ({tasa(trm)})</span><b style={{ color: "var(--c-rojo)" }}>−{cop(costo)} ({pct((costo / (d.usdAhora * trm)) * 100, 2)})</b></div>
                    <div className="cel-linea"><span>Sale de</span><b>tu saldo en dólares</b></div>
                    {fase === "aprobado" ? <div className="cel-linea"><span>Estado</span><b>Aprobada</b></div> : <div className="cel-linea"><span>{cot.origen === "mcp" ? "La cotización vence en" : "El link vence en"}</span><span className={`cel-cuenta ${link.segundos < 180 ? "poco" : ""}`}>{mm}:{ss}</span></div>}
                  </div>
                  {errAprob && <p style={{ color: "var(--c-rojo)", fontWeight: 600 }}>{errAprob}</p>}
                  {!link.vigente && fase === "esperando" ? (
                    <button className="cel-btn" onClick={nuevaCot}>Pedir otra cotización</button>
                  ) : fase === "esperando" ? (
                    <div className="cel-btns">
                      <button className="cel-btn" onClick={aprobar} disabled={frenado}>{cot.origen === "mcp" ? "Pedir aprobación en Belo" : "Aprobar en Belo (simulado)"}</button>
                      <button className="cel-btn fantasma" onClick={() => setBaja(true)} disabled={baja}>Demo: simular baja de 1 %</button>
                    </div>
                  ) : fase === "aprobando" ? (
                    <div className="cel-fila" style={{ justifyContent: "flex-start", gap: 12 }}><span className="cel-gira" />{cot.origen === "mcp" ? "Abre la app de Belo y aprueba el cambio con tu código." : "Esperando tu aprobación en Belo…"}</div>
                  ) : (
                    <button className="cel-btn" onClick={() => ver(2)}>Ver el recibo explicado</button>
                  )}
                  <p className="cel-nota">Milo no aprueba: eso es tuyo, en Belo. {cot.origen === "mcp" ? "La cotización dura poco: si vence, pido otra." : "La ficha vence a los 15 minutos."}</p>
                </section>
              </>
            )}
          </div>
        )}

        {paso === 2 && (
          <div key="p2" className="cel-enter">
            {plan?.recibo ? (
              <>
                <section className="cel-card morada">
                  <span className="cel-et">Te llegaron</span>
                  <Num valor={rec!.pesos} formato={cop} className="cel-num" />
                  <div className="cel-fila"><Chip>{usd(rec!.usd)} cambiados</Chip><Chip>{pct(rec!.costoPct, 2)} bajo la TRM</Chip></div>
                </section>
                <section className="cel-card cel-resumen">
                  <div className="cel-fila"><span className="cel-et">Lo esencial</span><Chip tono="ambar">{cot?.origen === "mcp" ? "Cotización de Belo" : "Simulado"}</Chip></div>
                  <div>
                    <div className="cel-linea"><span>Cambiaste</span><b>{usd(rec!.usd)}</b></div>
                    <div className="cel-linea"><span>A este precio</span><b>{tasa(rec!.tasa)}</b></div>
                    <div className="cel-linea"><span>Costo frente a la TRM</span><b style={{ color: "var(--c-rojo)" }}>−{cop(rec!.costoCop)} ({pct(rec!.costoPct, 1)})</b></div>
                    {rec!.frente && rec!.frente.diferenciaCop > 0 && (
                      <div className="cel-linea"><span>Frente a {rec!.frente.nombre}</span><b className="ahorro">+{cop(rec!.frente.diferenciaCop)}</b></div>
                    )}
                    {d && d.plan.impuestosUsd > 0 && <div className="cel-linea"><span>Apartado para impuestos</span><b>{usd(d.plan.impuestosUsd)}</b></div>}
                    <div className="cel-linea"><span>De este pago te quedan</span><b>{usd(Math.max(0, plan.recibo.usdQueQuedan))}</b></div>
                  </div>
                  <details className="cel-detalle">
                    <summary>Ver el detalle</summary>
                    <p>{rec!.detalle}</p>
                  </details>
                </section>
              </>
            ) : <section className="cel-card"><p>No hubo cambio en este plan, así que no hay recibo.</p></section>}
            <button className="cel-btn" onClick={cerrar}>Listo</button>
          </div>
        )}
      </div>
    </div>
  );
}
