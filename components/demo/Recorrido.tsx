"use client";

// El recorrido de la demo: siete pasos que cuentan la historia de una freelancer que recibe un pago en dólares.
// Todo lo que se calcula sale de /api/plan (servidor). Nada de esto mueve plata: la aprobación es simulada y los datos de ejemplo van marcados.

import { useCallback, useEffect, useRef, useState } from "react";
import { Milo, type EstadoMilo } from "@/components/milo/Milo";
import { NOMBRE_AGENTE } from "@/components/milo/eventos";
import { useVozMilo } from "@/components/milo/useVozMilo";
import { cop, pct, tasa, usd } from "@/agents/decision/src/formato";
import { REGLAS, UMBRAL_DERIVA_PCT, VIDA_LINK_MS, estadoLink, guardiaDeriva, preguntaAntesDeCotizar } from "@/lib/reglas";
import type { ResultadoPlan } from "@/lib/plan";
import type { Insight, Movimiento } from "@/lib/historial";

type Params = { pagoUsd: number; gastosCop: number; impuestosPct: number; topeUsd: number };
const POR_DEFECTO: Params = { pagoUsd: 1500, gastosCop: 2_500_000, impuestosPct: 20, topeUsd: 300 };

const PASOS = ["Solo mirar", "Tu ruta", "El plan del pago", "Aprobación", "Recibo", "Lo que no veías", "Garantías"];

type Historial = { aviso: string; movimientos: Movimiento[]; insights: Insight[] };

/** Cifra que se cuenta hasta su valor (y se queda quieta si la persona prefiere menos movimiento). */
function Num({ valor, formato, className = "num" }: { valor: number; formato: (n: number) => string; className?: string }) {
  const [v, setV] = useState(valor);
  const desde = useRef(valor);
  useEffect(() => {
    const quieto = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) { setV(valor); desde.current = valor; return; }
    const a = desde.current;
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (valor - a) * e);
      if (k < 1) raf = requestAnimationFrame(paso);
      else desde.current = valor;
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <span className={className}>{formato(v)}</span>;
}

export function Recorrido() {
  const [paso, setPaso] = useState(0);
  const [params, setParams] = useState<Params>(POR_DEFECTO);
  const [plan, setPlan] = useState<ResultadoPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [operar, setOperar] = useState(false);
  const [confirmoTope, setConfirmoTope] = useState(false);
  const [venceEn, setVenceEn] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [bajaSimulada, setBajaSimulada] = useState(false);
  const [fichaNueva, setFichaNueva] = useState<number | null>(null);
  const [fase, setFase] = useState<"esperando" | "aprobando" | "aprobado">("esperando");
  const [historial, setHistorial] = useState<Historial | null>(null);
  const voz = useVozMilo();
  const pedido = useRef(0);

  // El plan: se pide al servidor al cargar y cada vez que cambian los controles.
  const pedirPlan = useCallback(async (p: Params) => {
    const id = ++pedido.current;
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
      if (!r.ok) throw new Error(String(r.status));
      const data = (await r.json()) as ResultadoPlan;
      if (id === pedido.current) { setPlan(data); setError(null); }
    } catch {
      if (id === pedido.current) setError("No pude calcular con las cifras de hoy. Intenta de nuevo en un momento.");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => pedirPlan(params), plan ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, pedirPlan]);

  // La cuenta regresiva del link de aprobación (R7).
  useEffect(() => {
    if (paso !== 3) return;
    const i = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(i);
  }, [paso]);

  useEffect(() => {
    if (paso === 3 && !venceEn) setVenceEn(new Date(Date.now() + VIDA_LINK_MS).toISOString());
  }, [paso, venceEn]);

  useEffect(() => {
    if (paso === 5 && !historial) {
      fetch("/api/historial").then((r) => r.json()).then(setHistorial).catch(() => setError("No pude cargar el historial de ejemplo."));
    }
  }, [paso, historial]);

  const d = plan?.decision ?? null;
  const ruta = d?.ruta ?? null;
  const hayCambio = !!ruta && (d?.usdAhora ?? 0) > 0 && ruta.pesos != null;
  const pb = plan?.precioBelo ?? null;
  const frenteTrm = pb && plan ? (1 - pb.compra / plan.trm.valor) * 100 : null;

  // La ficha que se muestra en la aprobación: la de la cotización, o la nueva si el precio se movió.
  const tasaFicha = ruta?.tasaEfectiva ?? 0;
  const tasaActual = bajaSimulada ? tasaFicha * 0.99 : tasaFicha;
  const deriva = guardiaDeriva(tasaFicha, tasaActual);
  const tasaMostrada = fichaNueva ?? tasaFicha;
  const pesosMostrados = hayCambio ? (d!.usdAhora * tasaMostrada) : 0;
  const costoMostrado = hayCambio && plan ? d!.usdAhora * plan.trm.valor - pesosMostrados : 0;
  const link = venceEn ? estadoLink(venceEn, ahora) : { vigente: true, segundos: 900 };
  const mm = String(Math.floor(link.segundos / 60)).padStart(2, "0");
  const ss = String(link.segundos % 60).padStart(2, "0");
  const preguntaTope = hayCambio && preguntaAntesDeCotizar(d!.usdAhora, params.topeUsd) && !confirmoTope;

  // Qué cara pone Milo y qué dice, según el paso.
  let estado: EstadoMilo = "idle";
  let quien = "Milo";
  let dice = "Hola, soy Milo. Hoy solo miro tu cuenta de Belo: no puedo mover nada hasta que tú me lo permitas.";
  let cifra: string | undefined;
  let sticker: [string, string] | undefined;
  if (error) { estado = "alerta"; dice = error; }
  else if (paso === 1 && plan && frenteTrm != null && pb) {
    estado = d?.aviso?.sentido === "alto" ? "hoy-conviene" : d?.aviso?.sentido === "bajo" ? "mejor-espera" : "hablando"; quien = NOMBRE_AGENTE.cambio;
    dice = `Belo te paga ${tasa(pb.compra)} por cada dólar digital. Eso es ${pct(frenteTrm, 2)} menos que la TRM de hoy.`;
    if (hayCambio) cifra = `${cop(ruta!.costoVsTrmCop ?? 0)} menos por ${usd(d!.usdAhora)}`;
  } else if (paso === 2 && d) {
    estado = "hablando"; quien = NOMBRE_AGENTE.cambio;
    dice = `De ${usd(d.plan.pagoUsd)}: ${usd(d.plan.aPesosUsd)} a pesos, ${usd(d.plan.impuestosUsd)} para impuestos y ${usd(d.plan.libresUsd)} libres en dólares.`;
    cifra = `Se queda en dólares el ${pct(d.plan.quedaEnDolaresPct, 0)}`;
  } else if (paso === 3) {
    quien = "Operación en belo";
    if (fase === "aprobado") { estado = "impuestos"; dice = "Aprobado en Belo. Ya tienes tu recibo explicado."; }
    else if (!link.vigente) { estado = "alerta"; sticker = ["Link", "vencido"]; dice = "El link venció a los 15 minutos. Pido otra cotización y te muestro la ficha de nuevo."; }
    else if (bajaSimulada && deriva.frena && fichaNueva == null) { estado = "alerta"; quien = "Alertas"; dice = deriva.texto; cifra = `${pct(Math.abs(deriva.derivaPct), 1)} menos que en la ficha`; }
    else if (preguntaTope) { estado = "tu-manejas"; dice = `Es más que tu tope de ${usd(params.topeUsd)}. Te pregunto antes de pedir la cotización.`; }
    else { estado = "tu-manejas"; dice = "Te propongo este cambio. Tú decides en Belo: yo no puedo aprobarlo."; }
  } else if (paso === 4) {
    estado = "impuestos"; quien = NOMBRE_AGENTE.cambio; dice = "Listo. Así quedó todo, con el costo frente a la TRM."; cifra = plan?.recibo ? `${pct(plan.recibo.costoVsTrmPct, 2)} frente a la TRM` : undefined;
  } else if (paso === 5) {
    estado = historial ? "hablando" : "pensando"; quien = "Historial";
    dice = historial ? "Mira lo que no se ve a primera vista. Estos movimientos son de ejemplo." : "Reviso tus movimientos…";
  } else if (paso === 6) {
    estado = "todo-bajo-control"; quien = "Milo";
    dice = "Esto te prometo, y esto todavía no cumplo. Prefiero decírtelo.";
  }

  // Milo dice en voz alta lo que acaba de aparecer en su burbuja. Se sintetiza en el momento,
  // con las cifras de esta pantalla: no son clips grabados. Si la voz está apagada, `decir` no hace nada.
  useEffect(() => {
    if (dice) voz.decir("recorrido", { texto: dice, cifra });
    // Solo al cambiar lo que dice: si se incluyera `voz`, hablaría de nuevo en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dice, cifra]);

  const reiniciar = () => {
    setPaso(0); setOperar(false); setConfirmoTope(false); setVenceEn(null); setBajaSimulada(false); setFichaNueva(null); setFase("esperando");
  };
  const aprobar = () => {
    setFase("aprobando");
    setTimeout(() => setFase("aprobado"), 1400);
  };
  const otraCotizacion = () => { setVenceEn(new Date(Date.now() + VIDA_LINK_MS).toISOString()); setAhora(Date.now()); setBajaSimulada(false); setFichaNueva(null); };
  const verFichaNueva = () => { setFichaNueva(tasaActual); setVenceEn(new Date(Date.now() + VIDA_LINK_MS).toISOString()); setAhora(Date.now()); };

  const cambiar = (k: keyof Params, v: number) => setParams((p) => ({ ...p, [k]: v }));

  return (
    <div className="shell">
      <header className="top">
        <div className="marca">
          Milo <small>by belo · demo del reto Banca agéntica</small>
        </div>
        <div className="acciones">
          <button
            type="button"
            className={`pastilla ${voz.activa ? "morado" : "menta"}`}
            onClick={voz.activar}
            aria-pressed={voz.activa}
            title="Los navegadores callan el audio hasta que alguien toca algo. Un toque y Milo habla solo."
          >
            {voz.activa ? (voz.hablando ? "Milo habla…" : "Silenciar a Milo") : "Oír a Milo"}
          </button>
          <span className="pastilla ambar">Demo: no mueve plata</span>
          <span className={`pastilla ${operar ? "morado" : "menta"}`}>{operar ? "Permiso: operar con tope" : "Permiso: solo mirar"}</span>
        </div>
      </header>

      <nav className="pasos" aria-label="Pasos de la demo">
        {PASOS.map((t, i) => (
          <button key={t} className={`paso-chip ${i === paso ? "activo" : i < paso ? "hecho" : ""}`} onClick={() => setPaso(i)} aria-current={i === paso ? "step" : undefined}>
            <b>{i < paso ? "✓" : i + 1}</b>
            {t}
          </button>
        ))}
      </nav>

      <div className="cuerpo">
        <aside className="milo-panel">
          <Milo estado={estado} ancho={paso === 6 ? 170 : 210} texto={sticker} />
          <div className="burbuja" aria-live="polite">
            <div className="quien">{quien}</div>
            <div>{dice}</div>
            {cifra && <div className="cifra">{cifra}</div>}
          </div>
        </aside>

        <main key={paso} className="escena">
          {paso === 0 && (
            <>
              <header>
                <span className="pastilla menta">Paso 1 · sin riesgo</span>
                <h1>Tu pago llegó.<br />Primero, solo miro.</h1>
                <p className="bajada">Milo empieza con el permiso de consultar. Puede leer tu cuenta, pero no puede mover nada. Operar queda apagado hasta que tú lo enciendas.</p>
              </header>
              <div className="card">
                <div className="etiqueta">Lo que Milo puede hacer hoy</div>
                <div className="permisos">
                  <div className="permiso on"><i className="interruptor" /><div><b>Consultar</b><span>Saldos, movimientos y rendimientos de tu cuenta.</span></div></div>
                  <div className={`permiso ${operar ? "on" : ""}`}><i className="interruptor" /><div><b>Operar</b><span>Convertir monedas. Cada operación la apruebas tú en Belo.</span></div></div>
                </div>
                <p className="nota">Ejemplo: llegó un pago de {usd(params.pagoUsd)} de un cliente en EE. UU. a tu cuenta de Belo.</p>
              </div>
              <div className="acciones"><button className="boton" onClick={() => setPaso(1)} disabled={!plan}>{plan ? "Ver cuánto me llega de verdad" : "Cargando las cifras de hoy…"}</button></div>
            </>
          )}

          {paso === 1 && (
            <>
              <header>
                <span className="pastilla menta">Paso 2 · la ficha de tu ruta</span>
                <h2>Esto es lo que te llega, con cifras de hoy</h2>
                <p className="bajada">No te digo cuándo cambiar. Te digo cuánto cuesta hoy y frente a qué lo comparo.</p>
              </header>
              {!plan || !d ? <div className="card"><span className="girando" /> Leyendo el precio de Belo y la TRM…</div> : (
                <>
                  <div className="rejilla">
                    <div className="card morada"><div className="etiqueta">Belo te paga por dólar</div>{pb ? <Num valor={pb.compra} formato={tasa} className="num" /> : <span className="num">—</span>}<span className="nota">Precio publicado por Belo, leído ahora.</span></div>
                    <div className="card"><div className="etiqueta">TRM oficial de hoy</div><Num valor={plan.trm.valor} formato={tasa} className="num" /><span className="nota">{plan.trm.fuente === "api" ? "datos.gov.co, en vivo." : "Archivo local: no pude leer datos.gov.co."}</span></div>
                    <div className="card"><div className="etiqueta">La diferencia</div>{frenteTrm != null ? <Num valor={frenteTrm} formato={(n) => `${pct(n, 2)}`} className="num rojo" /> : <span className="num">—</span>}<span className="nota">por debajo de la TRM.</span></div>
                  </div>
                  <div className="card">
                    <div className="fila"><div className="etiqueta">Cuánto cuesta cada ruta para US${Math.round(d.usdAhora || params.pagoUsd).toLocaleString("es-CO")}</div><span className="pastilla">de la que más pesos da a la que menos</span></div>
                    <div className="rutas">
                      {d.alternativas.map((a) => (
                        <div key={a.rutaId} className={`ruta ${a.rutaId === "belo" ? "es-belo" : ""}`}>
                          <div className="nombre">{a.nombre}<span className={`pastilla ${a.rutaId === "belo" ? "menta" : a.origen === "publicado" ? "" : "ambar"}`}>{a.rutaId === "belo" ? "precio en vivo" : a.origen === "publicado" ? "tarifa publicada" : "simulado"}</span></div>
                          <div className="monto">{a.pesos != null ? cop(a.pesos) : "—"}</div>
                          <div className={`costo ${a.costoVsTrmCop == null ? "sin" : ""}`}>{a.costoVsTrmCop != null ? `−${cop(a.costoVsTrmCop).replace("$", "$")} (${pct(a.costoVsTrmPct ?? 0)})` : "sin tarifa publicada"}</div>
                        </div>
                      ))}
                    </div>
                    <p className="nota">Cada fila dice de dónde sale su cifra. La cotización final de Belo puede variar un poco; la del MCP trae la comisión exacta.</p>
                  </div>
                  <div className="acciones"><button className="boton" onClick={() => setPaso(2)}>Armar el plan de este pago</button><button className="boton fantasma" onClick={() => setPaso(0)}>Atrás</button></div>
                </>
              )}
            </>
          )}

          {paso === 2 && (
            <>
              <header>
                <span className="pastilla menta">Paso 3 · el plan del pago</span>
                <h2>Una sola aprobación para todo el pago</h2>
                <p className="bajada">Solo lo del mes va a pesos. Lo de impuestos se aparta en dólares. El resto queda libre y rindiendo.</p>
              </header>
              <div className="card">
                <div className="control"><label htmlFor="pago">Pago que llegó <output>{usd(params.pagoUsd)}</output></label><input id="pago" type="range" min={200} max={5000} step={50} value={params.pagoUsd} onChange={(e) => cambiar("pagoUsd", Number(e.target.value))} /></div>
                <div className="control"><label htmlFor="gastos">Pesos que necesitas este mes <output>{cop(params.gastosCop)}</output></label><input id="gastos" type="range" min={500000} max={8000000} step={100000} value={params.gastosCop} onChange={(e) => cambiar("gastosCop", Number(e.target.value))} /></div>
                <div className="control"><label htmlFor="imp">Apartar para impuestos <output>{params.impuestosPct} %</output></label><input id="imp" type="range" min={0} max={40} step={1} value={params.impuestosPct} onChange={(e) => cambiar("impuestosPct", Number(e.target.value))} /></div>
              </div>
              {d && (
                <div className="card">
                  <div className="barra" role="img" aria-label="Reparto del pago">
                    <div className="pesos" style={{ flex: `${Math.max(d.plan.aPesosUsd, 0.01)} 1 0` }}>{d.plan.aPesosUsd > 80 ? usd(d.plan.aPesosUsd) : ""}</div>
                    <div className="impuestos" style={{ flex: `${Math.max(d.plan.impuestosUsd, 0.01)} 1 0` }}>{d.plan.impuestosUsd > 80 ? usd(d.plan.impuestosUsd) : ""}</div>
                    <div className="libre" style={{ flex: `${Math.max(d.plan.libresUsd, 0.01)} 1 0` }}>{d.plan.libresUsd > 80 ? usd(d.plan.libresUsd) : ""}</div>
                  </div>
                  <div className="leyenda">
                    <div><span className="punto" style={{ background: "var(--azul)" }} /><b>A pesos</b><div className="nota">{usd(d.plan.aPesosUsd)} para tus gastos del mes</div></div>
                    <div><span className="punto" style={{ background: "var(--ambar)" }} /><b>Impuestos</b><div className="nota">{usd(d.plan.impuestosUsd)} apartados en dólares (los separa Milo; Belo no los bloquea)</div></div>
                    <div><span className="punto" style={{ background: "var(--menta)" }} /><b>Libre</b><div className="nota">{usd(d.plan.libresUsd)} rindiendo en tu cuenta</div></div>
                  </div>
                  <div className="rejilla">
                    <div><div className="etiqueta">Se queda en tu cuenta</div><Num valor={d.plan.quedaEnDolaresPct} formato={(n) => pct(n, 0)} className="num menta" /></div>
                    <div><div className="etiqueta">Rendiría al mes (estimado)</div>{d.plan.rendimientoMesUsd != null ? <Num valor={d.plan.rendimientoMesUsd} formato={(n) => usd(Math.round(n * 100) / 100)} className="num" /> : <span className="num">—</span>}<div className="nota">Tasa que mostró la cuenta; varía y parte es un bono de campaña. No es una promesa.</div></div>
                  </div>
                </div>
              )}
              {plan && plan.eventos.length > 0 && (
                <div className="card">
                  <div className="etiqueta">Lo que dicen los agentes</div>
                  {plan.eventos.map((e, i) => (<p key={i}><b>{NOMBRE_AGENTE[e.agente]}:</b> {e.mensaje}{e.cifra ? ` (${e.cifra})` : ""}</p>))}
                </div>
              )}
              <div className="acciones">
                <button className="boton" onClick={() => { setOperar(true); setPaso(3); }} disabled={!hayCambio}>{hayCambio ? `Dejar que Milo prepare el cambio (tú lo apruebas en Belo)` : "Hoy no hace falta cambiar"}</button>
                <button className="boton fantasma" onClick={() => setPaso(1)}>Atrás</button>
              </div>
            </>
          )}

          {paso === 3 && (
            <>
              <header>
                <span className="pastilla morado">Paso 4 · aprobación (simulada)</span>
                <h2>Milo propone. Tú decides.</h2>
                <p className="bajada">En la app real, Belo te manda un link y un código por correo. Aquí lo simulamos para mostrar cómo se ve y qué reglas se hacen cumplir.</p>
              </header>
              {!hayCambio || !d || !plan ? (
                <div className="card"><p>{d?.explicacion ?? "Cargando…"}</p></div>
              ) : preguntaTope ? (
                <div className="card morada">
                  <div className="etiqueta">Tu tope</div>
                  <h3>¿Pido la cotización de {usd(d.usdAhora)}?</h3>
                  <p>Pasa tu tope de {usd(params.topeUsd)}, así que te pregunto antes. Si dices que sí, pido la cotización; recién ahí la apruebas en Belo.</p>
                  <div className="acciones"><button className="boton" onClick={() => setConfirmoTope(true)}>Sí, pide la cotización</button><button className="boton fantasma" onClick={() => setPaso(2)}>Cambiar el plan</button></div>
                </div>
              ) : (
                <>
                  {bajaSimulada && deriva.frena && fichaNueva == null && (
                    <div className="card alerta">
                      <div className="etiqueta">Guardia de precio</div>
                      <h3>Milo se detuvo</h3>
                      <p>{deriva.texto}</p>
                      <div className="acciones"><button className="boton" onClick={verFichaNueva}>Ver la ficha nueva</button></div>
                    </div>
                  )}
                  <div className={`card ${fase === "aprobado" ? "ok" : "morada"}`}>
                    <div className="fila"><div className="etiqueta">Ficha de la operación</div><span className="pastilla ambar">Simulado</span></div>
                    <div>
                      <div className="recibo-linea"><span>Cambias</span><b>{usd(d.usdAhora)} en dólares digitales</b></div>
                      <div className="recibo-linea"><span>Recibes</span><b>{cop(pesosMostrados)} pesos</b></div>
                      <div className="recibo-linea"><span>Tasa</span><b>{tasa(tasaMostrada)} por dólar</b></div>
                      <div className="recibo-linea"><span>Frente a la TRM ({tasa(plan.trm.valor)})</span><b style={{ color: "var(--rojo)" }}>−{cop(costoMostrado)} ({pct((costoMostrado / (d.usdAhora * plan.trm.valor)) * 100, 2)})</b></div>
                      <div className="recibo-linea"><span>Sale de</span><b>tu saldo en dólares digitales</b></div>
                      <div className="recibo-linea"><span>El link vence en</span><span className={`cuenta ${link.segundos < 180 ? "poco" : ""}`}>{mm}:{ss}</span></div>
                    </div>
                    {!link.vigente ? (
                      <div className="acciones"><button className="boton" onClick={otraCotizacion}>Pedir otra cotización</button></div>
                    ) : fase === "esperando" ? (
                      <div className="acciones">
                        <button className="boton blanco" onClick={aprobar} disabled={bajaSimulada && deriva.frena && fichaNueva == null}>Aprobar en Belo (simulado)</button>
                        <button className="boton fantasma" onClick={() => setBajaSimulada(true)} disabled={bajaSimulada}>Probar: el precio baja 1 % antes de aprobar</button>
                      </div>
                    ) : fase === "aprobando" ? (
                      <div className="fila"><span className="girando" /> Esperando tu código de Belo…</div>
                    ) : (
                      <div className="acciones"><button className="boton" onClick={() => setPaso(4)}>Ver el recibo explicado</button></div>
                    )}
                    <p className="nota">Milo no puede aprobar: la aprobación es tuya, en Belo. El link vence a los 15 minutos y Milo vuelve a cotizar. Si el precio se mueve más de {String(UMBRAL_DERIVA_PCT).replace(".", ",")} % frente a la ficha, Milo se detiene.</p>
                  </div>
                </>
              )}
            </>
          )}

          {paso === 4 && (
            <>
              <header>
                <span className="pastilla menta">Paso 5 · el recibo</span>
                <h2>Cada movimiento queda explicado</h2>
                <p className="bajada">Qué cambiaste, a qué tasa, cuánto costó frente a la TRM y qué queda. Si Milo no puede explicarlo, no lo propone.</p>
              </header>
              {plan?.recibo ? (
                <>
                  <div className="rejilla">
                    <div className="card"><div className="etiqueta">Cambiaste</div><span className="num">{usd(plan.recibo.usd)}</span></div>
                    <div className="card"><div className="etiqueta">Te llegaron</div><span className="num menta">{cop(plan.recibo.pesos)}</span></div>
                    <div className="card"><div className="etiqueta">Costo frente a la TRM</div><span className="num rojo">{cop(plan.recibo.costoVsTrmCop)}</span><span className="nota">{pct(plan.recibo.costoVsTrmPct, 2)}</span></div>
                  </div>
                  <div className="card"><div className="fila"><div className="etiqueta">Recibo explicado</div><span className="pastilla ambar">Simulado</span></div><div className="texto-recibo">{plan.recibo.texto}</div></div>
                  {plan.eventosRecibo.filter((e) => e.tipo === "logro").map((e, i) => (<div key={i} className="card ok"><b>{e.mensaje}</b></div>))}
                </>
              ) : <div className="card">No hubo cambio en este plan, así que no hay recibo.</div>}
              <div className="acciones"><button className="boton" onClick={() => setPaso(5)}>Ver lo que no veías</button><button className="boton fantasma" onClick={() => setPaso(3)}>Atrás</button></div>
            </>
          )}

          {paso === 5 && (
            <>
              <header>
                <span className="pastilla menta">Paso 6 · historial e insights</span>
                <h2>Lo que no se ve a primera vista</h2>
                <p className="bajada">Con solo el permiso de consultar, Milo revisa tus movimientos y te muestra cuánto te costó cada cambio frente a la TRM de ese día.</p>
              </header>
              {!historial ? <div className="card"><span className="girando" /> Revisando tus movimientos…</div> : (
                <>
                  <div className="card"><div className="fila"><span className="pastilla ambar">Datos de ejemplo</span><span className="nota">{historial.aviso}</span></div></div>
                  <div className="rejilla">
                    {historial.insights.map((i) => (
                      <div key={i.id} className="card insight"><div className="etiqueta">{i.titulo}</div><span className="num menta">{i.cifra}</span><p className="nota">{i.texto}</p></div>
                    ))}
                  </div>
                  <div className="card">
                    <div className="etiqueta">Los cambios revisados</div>
                    <div className="rutas">
                      {historial.movimientos.map((m) => (
                        <div key={m.fecha} className="ruta"><div className="nombre">{m.fecha} · {m.rutaNombre}</div><div className="monto">{usd(m.usd)} → {cop(m.pesos)}</div><div className="costo">−{cop(m.costoVsTrmCop)} ({pct(m.costoVsTrmPct)})</div></div>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <div className="acciones"><button className="boton" onClick={() => setPaso(6)}>Ver las garantías</button><button className="boton fantasma" onClick={() => setPaso(4)}>Atrás</button></div>
            </>
          )}

          {paso === 6 && (
            <>
              <header>
                <span className="pastilla menta">Paso 7 · garantías</span>
                <h2>Lo que Milo te garantiza</h2>
                <p className="bajada">Son tres promesas que Milo puede cumplir con código. No promete devolver plata: no es suya.</p>
              </header>
              <div className="rejilla">
                <div className="card ok"><h3>De la ficha</h3><p>Ves el neto antes de operar. Si el precio se aleja más de {UMBRAL_DERIVA_PCT} % de la ficha, Milo se detiene y te muestra la nueva.</p></div>
                <div className="card ok"><h3>De control</h3><p>Milo no mueve plata sin tu aprobación en Belo, y puedes desconectarlo cuando quieras.</p></div>
                <div className="card ok"><h3>De explicación</h3><p>Cada movimiento sale con su recibo frente a la TRM. Si no puede explicarlo, no lo propone.</p></div>
              </div>
              <div className="card">
                <div className="fila"><div className="etiqueta">Las 13 reglas y cuánto cumple esta demo hoy</div></div>
                <div className="reglas">
                  {REGLAS.map((r) => (
                    <div key={r.id} className="regla">
                      <span className="n">{r.id}</span>
                      <div><div>{r.texto}</div><div className="nota">{r.nota}</div></div>
                      <span className={`pastilla ${r.estado === "cumple" ? "menta" : r.estado === "parcial" ? "ambar" : "rojo"}`}>{r.estado === "cumple" ? "Cumple" : r.estado === "parcial" ? "En parte" : "Falta"}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="acciones"><button className="boton" onClick={reiniciar}>Volver a empezar</button><button className="boton fantasma" onClick={() => setPaso(5)}>Atrás</button></div>
            </>
          )}
        </main>
      </div>

      <footer className="pie">
        <p>Demo del Hackathon 30X, reto Banca agéntica. Milo no es un banco ni asesor financiero. Belo informa que es una plataforma de activos digitales que opera desde el exterior y que no es una entidad del sistema financiero regulado de Colombia.</p>
        <p>Las cifras de precio vienen de la API pública de Belo y de la TRM de datos.gov.co. La aprobación es simulada y los movimientos del historial son de ejemplo, como dice cada etiqueta. El detalle está en la carpeta docs del repositorio.</p>
      </footer>
    </div>
  );
}
