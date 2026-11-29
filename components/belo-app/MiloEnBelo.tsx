"use client";

// Milo dentro de la app de belo: la misma lógica del recorrido (/api/plan, la capa de decisión y la mascota de Diego),
// con el estilo claro de la app móvil de belo. Lo simulado (el pago, el saldo y la ejecución) lleva el chip «Simulado».
// Nada aquí mueve plata: en belo, cada cambio se aprueba en su app con un código por correo.

import { useCallback, useEffect, useRef, useState } from "react";
import { Milo } from "@/components/milo/Milo";
import { useMilo } from "@/components/milo/useMilo";
import type { EventoMilo } from "@/components/milo/eventos";
import type { ResultadoPlan } from "@/lib/plan";
import { ajustar, LIMITES } from "@/lib/limites";
import { cop, hora, pct, tasa, usd } from "@/agents/decision/src/formato.ts";
import s from "./belo-app.module.css";

/** La hora con espacios que no se parten («4:33 p. m.» no se corta en dos líneas). */
const horaFija = (iso: string) => hora(iso).replace(/ /g, " ");

type Reglas = { pagoUsd: number; gastosCop: number; impuestosPct: number; topeUsd: number };
const POR_DEFECTO: Reglas = { pagoUsd: 1500, gastosCop: 2_500_000, impuestosPct: 20, topeUsd: 300 };
const CLAVE = "milo-en-belo:reglas";
const VIDA_COTIZACION_S = 15 * 60;

type Tab = "inicio" | "plata" | "recibos" | "reglas";
type Vista = { tipo: "tab" } | { tipo: "plan" } | { tipo: "recibo"; id: string };

interface ReciboGuardado {
  id: string;
  fecha: string;
  usd: number;
  pesos: number;
  tasa: number;
  trm: number;
  costoCop: number;
  costoPct: number;
  frente: { nombre: string; diferenciaCop: number } | null;
  porQue: string;
  impuestosUsd: number;
  libresUsd: number;
  quedaUsd: number;
}

function leerReglas(): Reglas {
  try {
    const r = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    return r ? enRango({ ...POR_DEFECTO, ...r }).reglas : POR_DEFECTO;
  } catch {
    return POR_DEFECTO;
  }
}

/** Deja las reglas en los rangos que acepta el plan (lib/limites.ts) y dice qué se ajustó. */
function enRango(r: Reglas): { reglas: Reglas; avisos: string[] } {
  const reglas = { ...r };
  const avisos: string[] = [];
  for (const k of Object.keys(LIMITES) as (keyof Reglas)[]) {
    const a = ajustar(k, r[k], POR_DEFECTO[k]);
    reglas[k] = a.valor;
    if (a.aviso) avisos.push(a.aviso.charAt(0).toUpperCase() + a.aviso.slice(1));
  }
  return { reglas, avisos };
}
function guardarReglas(r: Reglas) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(r));
  } catch {
    // sin almacenamiento: las reglas valen solo en esta sesión
  }
}

function Simulado() {
  return <span className={`${s.chip} ${s.chipLavanda}`}>Simulado</span>;
}

export function MiloEnBelo() {
  const milo = useMilo();
  const [reglas, setReglas] = useState<Reglas>(POR_DEFECTO);
  const [datos, setDatos] = useState<ResultadoPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("inicio");
  const [vista, setVista] = useState<Vista>({ tipo: "tab" });
  const [hoja, setHoja] = useState(false);
  const [restan, setRestan] = useState(VIDA_COTIZACION_S);
  const [recibos, setRecibos] = useState<ReciboGuardado[]>([]);
  const [saldo, setSaldo] = useState({ dolares: POR_DEFECTO.pagoUsd, pesos: 0, impuestos: 0 });
  // Un pago se reparte una sola vez: después de aprobar, no se puede volver a aprobar el mismo pago.
  const [repartido, setRepartido] = useState(false);
  const vidaS = useRef(VIDA_COTIZACION_S);

  const cargar = useCallback(
    async (r: Reglas) => {
      setError(null);
      milo.emitir({ agente: "cambio", tipo: "trabajando", mensaje: "Reviso la tasa de hoy…" });
      try {
        const res = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
        if (!res.ok) throw new Error(String(res.status));
        const d = (await res.json()) as ResultadoPlan;
        setDatos(d);
        milo.emitir({ agente: "cambio", tipo: "explica", mensaje: `Te llegó un pago de ${usd(d.params.pagoUsd)} de Cliente en EE. UU. ¿Armamos el plan?` });
      } catch {
        setError("No pude leer las cifras de hoy. Revisa la conexión e intenta otra vez.");
        milo.emitir({ agente: "cambio", tipo: "alerta", mensaje: "No pude leer las cifras de hoy." });
      }
    },
    // emitir es estable dentro de useMilo
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    const r = leerReglas();
    setReglas(r);
    setSaldo({ dolares: r.pagoUsd, pesos: 0, impuestos: 0 });
    // Parámetro de desarrollo: ?vence=10 acorta la vida de la cotización a 10 segundos.
    const v = Number(new URLSearchParams(window.location.search).get("vence"));
    if (Number.isFinite(v) && v > 0) vidaS.current = v;
    void cargar(r);
  }, [cargar]);

  // Cada pantalla nueva empieza arriba
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, vista]);

  // Cuenta regresiva de la cotización
  useEffect(() => {
    if (!hoja) return;
    if (restan <= 0) return;
    const t = setInterval(() => setRestan((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [hoja, restan]);
  useEffect(() => {
    if (hoja && restan === 0) {
      milo.resolverAprobacion();
      milo.emitir({ agente: "cambio", tipo: "alerta", mensaje: "La cotización venció. Pide otra y te muestro el precio nuevo.", cifra: "15 minutos" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoja, restan]);

  const d = datos?.decision;
  const plan = d?.plan;
  const ruta = d?.ruta;
  const trm = datos?.trm.valor ?? 0;
  const precioLeido = datos?.precioBelo ? `precio publicado por belo a las ${horaFija(datos.precioBelo.leidoEn)}` : "último precio conocido, sin conexión";

  function abrirPlan() {
    if (!datos) return;
    // Si el pago ya se repartió, se muestra el recibo en vez de volver a ofrecer el plan.
    if (repartido && recibos[0]) {
      setVista({ tipo: "recibo", id: recibos[0].id });
      return;
    }
    setVista({ tipo: "plan" });
    for (const e of datos.eventos) if (e.tipo !== "pide-aprobacion") milo.emitir(e as EventoMilo);
  }

  function abrirAprobacion() {
    if (repartido || !d || !ruta || ruta.pesos == null) return;
    setRestan(vidaS.current);
    setHoja(true);
    milo.emitir({
      agente: "cambio",
      tipo: "pide-aprobacion",
      mensaje: `¿Apruebas cambiar ${usd(d.usdAhora)} a pesos?`,
      aprobacion: {
        monto: `${usd(d.usdAhora).replace("US$", "")} dólares digitales`,
        recibe: `${cop(ruta.pesos)} pesos`,
        tasa: `${tasa(ruta.tasaEfectiva ?? 0)} por dólar`,
        comision: `frente a la TRM: ${cop(ruta.costoVsTrmCop ?? 0)} (${pct(ruta.costoVsTrmPct ?? 0)})`,
        desde: "tu saldo en dólares digitales",
        venceEn: new Date(Date.now() + vidaS.current * 1000).toISOString(),
      },
    });
  }

  function aprobar() {
    if (repartido || !datos?.recibo || !d || !plan) return;
    const r = datos.recibo;
    const linea = r.texto.split("\n").find((l) => l.startsWith("Por qué:"))?.replace("Por qué: ", "") ?? "";
    const porQue = linea.charAt(0).toUpperCase() + linea.slice(1);
    const id = `${Date.now()}`;
    const guardado: ReciboGuardado = {
      id,
      fecha: new Date().toISOString(),
      usd: r.usd,
      pesos: r.pesos,
      tasa: r.tasaEfectiva,
      trm: r.trm,
      costoCop: r.costoVsTrmCop,
      costoPct: r.costoVsTrmPct,
      frente: r.frenteAPeorRuta,
      porQue,
      impuestosUsd: plan.impuestosUsd,
      libresUsd: plan.libresUsd,
      quedaUsd: r.usdQueQuedan,
    };
    setRecibos((x) => [guardado, ...x]);
    // Saldo después de repartir este pago (no se acumula: un pago se reparte una sola vez).
    setSaldo({ dolares: plan.libresUsd, pesos: r.pesos, impuestos: plan.impuestosUsd });
    setRepartido(true);
    setHoja(false);
    milo.resolverAprobacion();
    milo.limpiar(); // lo que quedaba en cola (por ejemplo, el aviso del día) ya no aplica al recibo
    for (const e of datos.eventosRecibo) milo.emitir(e as EventoMilo);
    setVista({ tipo: "recibo", id });
  }

  function rechazar() {
    setHoja(false);
    milo.resolverAprobacion();
    milo.limpiar();
    milo.emitir({ agente: "cambio", tipo: "todo-bien", mensaje: "Listo, no se cambió nada." });
  }

  function pedirOtra() {
    setHoja(false);
    void cargar(reglas).then(() => abrirAprobacion());
  }

  function irTab(t: Tab) {
    setTab(t);
    setVista({ tipo: "tab" });
  }

  const mensaje = milo.evento?.mensaje;

  // ---------- Pantallas ----------

  const inicio = (
    <>
      <div className={s.topbar}>
        <div className={s.avatar} aria-hidden>
          T
        </div>
        <div className={s.belotag}>$tubelotag</div>
        <button className={s.redondo} aria-label="Ayuda">
          ?
        </button>
        <button className={s.redondo} aria-label="Notificaciones">
          🔔
        </button>
      </div>

      <div className={s.tarjeta}>
        <div className={s.saldoLinea}>
          <span>Saldo en dólares</span>
          <span className={s.moneda}>
            <span className={s.bandera}>₮</span> USD₮
          </span>
        </div>
        <div className={s.cifra}>{usd(saldo.dolares + saldo.impuestos).replace("US$", "")}</div>
        <div className={s.fila}>
          <span className={s.sube}>↗ Rinde 10 % al año (estimado)</span>
          <Simulado />
        </div>
      </div>

      <div className={`${s.tarjeta} ${s.seccion}`}>
        <div className={s.milo}>
          <Milo estado={milo.estado} ancho={104} texto={milo.evento?.sticker} />
          <div className={s.miloTexto}>
            <div className={s.miloAgente}>Milo</div>
            {repartido
              ? `Ya repartiste el pago de ${usd(datos?.params.pagoUsd ?? 0)}. Tu recibo está guardado.`
              : (mensaje ?? (datos ? `Te llegó un pago de ${usd(datos.params.pagoUsd)} de Cliente en EE. UU. ¿Armamos el plan?` : "Reviso la tasa de hoy…"))}
          </div>
        </div>
        {error && <div className={s.error}>{error}</div>}
        <button className={s.boton} onClick={error ? () => void cargar(reglas) : abrirPlan} disabled={!datos && !error}>
          {error ? "Intentar otra vez" : repartido ? "Ver el recibo ›" : datos ? "Ver mi plan ›" : "Cargando las cifras de hoy…"}
        </button>
      </div>

      <div className={s.seccion}>
        <div className={s.cabeza}>
          <h2>Tasa de hoy</h2>
        </div>
        <div className={s.tarjeta}>
          <div className={s.fila}>
            <span className={s.moneda}>
              <span className={s.bandera}>₮</span> Dólar digital
            </span>
            {d?.aviso?.raro && (
              <span className={`${s.chip} ${d.aviso.sentido === "alto" ? s.chipMenta : s.chipAviso}`}>
                {d.aviso.sentido === "alto" ? "Dólar alto" : "Día raro"}: {d.aviso.desviacionPct >= 0 ? "+" : "−"}
                {pct(Math.abs(d.aviso.desviacionPct))}
              </span>
            )}
          </div>
          <div className={s.tasa}>
            <div>
              <div className={`${s.gris} ${s.chica}`}>Vendes a</div>
              <span className={s.numTasa}>{datos?.precioBelo ? tasa(datos.precioBelo.compra).replace("$", "") : "—"}</span>
              <span className={s.unidad}>COLt</span>
            </div>
            <div className={s.divisor} />
            <div>
              <div className={`${s.gris} ${s.chica}`}>TRM de hoy</div>
              <span className={s.numTasa}>{trm ? tasa(trm).replace("$", "") : "—"}</span>
              <span className={s.unidad}>COP</span>
            </div>
          </div>
          {datos?.precioBelo && trm > 0 && (
            <p className={`${s.gris} ${s.chica}`} style={{ marginTop: 12 }}>
              {pct((1 - datos.precioBelo.compra / trm) * 100, 2)} bajo la TRM · {precioLeido}
            </p>
          )}
        </div>
      </div>

      <div className={s.seccion}>
        <div className={s.cabeza}>
          <h2>Atajos de Milo</h2>
        </div>
        <div className={s.atajos}>
          {[
            { t: "Mi plan", i: "🧭", f: abrirPlan },
            { t: "Mis reglas", i: "📝", f: () => irTab("reglas") },
            { t: "Recibos", i: "🧾", f: () => irTab("recibos") },
            { t: "Impuestos", i: "🏛️", f: () => irTab("reglas") },
          ].map((a) => (
            <button key={a.t} className={s.atajo} onClick={a.f}>
              <span className={s.atajoCuadro}>{a.i}</span>
              {a.t}
            </button>
          ))}
        </div>
      </div>
    </>
  );

  const pantallaPlan = d && plan && (
    <>
      <div className={s.back}>
        <button onClick={() => setVista({ tipo: "tab" })} aria-label="Volver">
          ‹
        </button>
      </div>
      <div className={s.fila}>
        <h1>Tu plan para este pago</h1>
        <Simulado />
      </div>
      <p className={s.subtitulo}>
        Llegaron {usd(plan.pagoUsd)} de Cliente en EE. UU. Así los reparte Milo con tus reglas.
      </p>

      {!hoja && (
        <div className={`${s.tarjeta} ${s.milo}`}>
          <Milo estado={milo.estado} ancho={84} texto={milo.evento?.sticker} />
          <div className={s.miloTexto}>{mensaje ?? "Te propongo pasar a pesos solo lo del mes. El resto se queda en tu cuenta."}</div>
        </div>
      )}

      {d.accion === "nada" || !ruta || ruta.pesos == null ? (
        <div className={`${s.tarjeta} ${s.seccion}`}>{d.explicacion}</div>
      ) : (
        <>
          <div className={s.partes}>
            <div className={s.parte}>
              <div className={s.parteLbl}>A pesos</div>
              <div className={s.parteNum}>{usd(plan.aPesosUsd)}</div>
              <div className={`${s.gris} ${s.chica}`}>→ {cop(ruta.pesos)}</div>
            </div>
            <div className={s.parte}>
              <div className={s.parteLbl}>Impuestos</div>
              <div className={s.parteNum}>{usd(plan.impuestosUsd)}</div>
              <div className={`${s.gris} ${s.chica}`}>en dólares</div>
            </div>
            <div className={s.parte}>
              <div className={s.parteLbl}>Libre</div>
              <div className={s.parteNum}>{usd(plan.libresUsd)}</div>
              <div className={`${s.gris} ${s.chica}`}>rindiendo</div>
            </div>
          </div>
          <div className={s.barra} role="img" aria-label={`A pesos ${pct((plan.aPesosUsd / plan.pagoUsd) * 100, 0)}, impuestos ${pct((plan.impuestosUsd / plan.pagoUsd) * 100, 0)}, libre ${pct((plan.libresUsd / plan.pagoUsd) * 100, 0)}`}>
            <div className={s.barraPesos} style={{ width: `${(plan.aPesosUsd / plan.pagoUsd) * 100}%` }} />
            <div className={s.barraImp} style={{ width: `${(plan.impuestosUsd / plan.pagoUsd) * 100}%` }} />
            <div className={s.barraLibre} style={{ width: `${(plan.libresUsd / plan.pagoUsd) * 100}%` }} />
          </div>
          <p className={s.grande}>El {pct(plan.quedaEnDolaresPct, 0)} de tus dólares se queda en tu cuenta.</p>
          {plan.rendimientoMesUsd != null && (
            <p className={`${s.gris} ${s.chica}`}>
              Daría unos {usd(Math.round(plan.rendimientoMesUsd * 100) / 100)} en un mes (estimado, puede variar; incluye un bono temporal).
            </p>
          )}

          <div className={`${s.tarjeta} ${s.seccion} ${s.lista}`}>
            <div>
              <h3>Cuánto te cuesta</h3>
              <p style={{ marginTop: 6 }}>
                {tasa(ruta.tasaEfectiva ?? 0)} por dólar frente a la TRM de {tasa(trm)}: <b>{cop(ruta.costoVsTrmCop ?? 0)}</b> ({pct(ruta.costoVsTrmPct ?? 0)}).
              </p>
              <p className={`${s.gris} ${s.chica}`} style={{ marginTop: 4 }}>
                Con el {precioLeido}
              </p>
            </div>
            {d.alternativas
              .filter((a) => a.comparable && a.rutaId !== ruta.rutaId && a.pesos != null)
              .map((a) => {
                const dif = (a.pesos ?? 0) - (ruta.pesos ?? 0);
                return (
                  <div key={a.rutaId} className={s.fila}>
                    <span>Por {a.nombre}</span>
                    <b style={{ color: dif < 0 ? "var(--text)" : "var(--warn-ink)" }}>
                      {dif < 0 ? `${cop(-dif)} menos` : `${cop(dif)} más`}
                    </b>
                  </div>
                );
              })}
          </div>

          {d.aviso?.raro && (
            <div className={`${s.tarjeta} ${s.seccion}`}>
              <span className={`${s.chip} ${d.aviso.sentido === "alto" ? s.chipMenta : s.chipAviso}`}>
                {d.aviso.sentido === "alto" ? "Dólar alto" : "Día raro"} · {d.aviso.desviacionPct >= 0 ? "+" : "−"}
                {pct(Math.abs(d.aviso.desviacionPct))} sobre el promedio de 20 días
              </span>
              {/* Si Milo ya lo está diciendo arriba, no se repite el mismo párrafo. */}
              {mensaje !== d.aviso.texto && <p style={{ marginTop: 10 }}>{d.aviso.texto}</p>}
            </div>
          )}

          <div className={`${s.tarjeta} ${s.seccion}`}>
            <h3>Por qué</h3>
            <p className={s.cita} style={{ marginTop: 6 }}>
              «Solo lo que necesito este mes: {cop(reglas.gastosCop)}»{reglas.impuestosPct > 0 ? ` y «aparta el ${reglas.impuestosPct} % de cada pago para impuestos»` : ""}.
            </p>
            <details className={s.detalle}>
              <summary>Ver la explicación completa</summary>
              <p>{d.explicacion}</p>
            </details>
          </div>

          {!repartido && (
            <button className={s.boton} onClick={abrirAprobacion}>
              Aprobar el cambio
            </button>
          )}
          <button className={s.enlace} onClick={() => irTab("reglas")}>
            Cambiar mis reglas
          </button>
        </>
      )}
    </>
  );

  const reciboActual = vista.tipo === "recibo" ? recibos.find((r) => r.id === vista.id) : undefined;
  const pantallaRecibo = reciboActual && (
    <>
      <div className={s.back}>
        <button onClick={() => irTab("inicio")} aria-label="Volver al inicio">
          ‹
        </button>
      </div>
      <div style={{ display: "grid", placeItems: "center", marginTop: 4 }}>
        <Milo estado={milo.estado} ancho={140} texto={milo.evento?.sticker} />
      </div>
      <div className={s.fila}>
        <h1>Listo, cambio hecho</h1>
        <Simulado />
      </div>
      <p className={s.subtitulo}>{mensaje ?? `Te costó ${cop(reciboActual.costoCop)} frente a la TRM.`}</p>
      <div className={`${s.tarjeta} ${s.lista}`}>
        <div className={s.fila}>
          <span className={s.gris}>Cambiaste</span>
          <b>{usd(reciboActual.usd)} por belo</b>
        </div>
        <div className={s.fila}>
          <span className={s.gris}>Recibiste</span>
          <b>{cop(reciboActual.pesos)}</b>
        </div>
        <div className={s.fila}>
          <span className={s.gris}>Tasa</span>
          <span>{tasa(reciboActual.tasa)} por dólar</span>
        </div>
        <div className={s.fila}>
          <span className={s.gris}>TRM de hoy</span>
          <span>{tasa(reciboActual.trm)}</span>
        </div>
        <div className={s.fila}>
          <span className={s.gris}>Costo frente a la TRM</span>
          <b>
            {cop(reciboActual.costoCop)} ({pct(reciboActual.costoPct)})
          </b>
        </div>
        {reciboActual.frente && reciboActual.frente.diferenciaCop > 0 && (
          <div className={s.fila}>
            <span className={s.gris}>Por {reciboActual.frente.nombre}</span>
            <span>{cop(reciboActual.frente.diferenciaCop)} menos</span>
          </div>
        )}
        <div>
          <div className={s.gris}>Por qué</div>
          <div style={{ marginTop: 4 }}>{reciboActual.porQue}</div>
        </div>
        <div className={s.fila}>
          <span className={s.gris}>Quién lo aprobó</span>
          <span>tú, a las {horaFija(reciboActual.fecha)}</span>
        </div>
      </div>
      <div className={`${s.tarjeta} ${s.seccion}`}>
        <p>
          Lo que sigue en dólares: <b>{usd(reciboActual.quedaUsd)}</b>
          {reciboActual.impuestosUsd > 0 && ` (${usd(reciboActual.impuestosUsd)} de impuestos y ${usd(reciboActual.libresUsd)} libres)`}.
        </p>
      </div>
      <button className={s.boton} onClick={() => irTab("inicio")}>
        Volver al inicio
      </button>
    </>
  );

  const pantallaRecibos = (
    <>
      <h1 style={{ marginTop: 24 }}>Recibos</h1>
      <p className={s.subtitulo}>Cada cambio con lo que costó frente a la TRM.</p>
      {recibos.length === 0 ? (
        <div className={s.tarjeta}>Todavía no hay cambios en esta sesión.</div>
      ) : (
        <div className={`${s.tarjeta} ${s.lista}`}>
          {recibos.map((r) => (
            <button key={r.id} className={s.fila} style={{ background: "none", border: 0, width: "100%", padding: 0, textAlign: "left" }} onClick={() => setVista({ tipo: "recibo", id: r.id })}>
              <span>
                <b>
                  {usd(r.usd)} → {cop(r.pesos)}
                </b>
                <br />
                <span className={`${s.gris} ${s.chica}`}>
                  {horaFija(r.fecha)} · costó {cop(r.costoCop)} ({pct(r.costoPct)})
                </span>
              </span>
              <span className={s.verMas}>›</span>
            </button>
          ))}
        </div>
      )}
    </>
  );

  const [borrador, setBorrador] = useState<Reglas>(POR_DEFECTO);
  useEffect(() => setBorrador(reglas), [reglas]);
  const campo = (k: keyof Reglas, etiqueta: string, ayuda: string) => (
    <div>
      <label className={s.fila} style={{ alignItems: "center" }}>
        <span>{etiqueta}</span>
        <input
          type="number"
          inputMode="numeric"
          min={LIMITES[k].min}
          max={LIMITES[k].max}
          value={borrador[k]}
          onChange={(e) => setBorrador({ ...borrador, [k]: Number(e.target.value) })}
          style={{ width: 130, height: 40, borderRadius: 10, border: "1px solid var(--border)", padding: "0 10px", textAlign: "right", fontSize: 16, background: "var(--surface)", color: "var(--text)" }}
        />
      </label>
      <div className={`${s.gris} ${s.chica}`} style={{ marginTop: 4 }}>
        {ayuda}
      </div>
    </div>
  );
  const pantallaReglas = (
    <>
      <h1 style={{ marginTop: 24 }}>Mis reglas</h1>
      <p className={s.subtitulo}>Milo las sigue siempre. Mandan sobre cualquier predicción.</p>
      <div className={`${s.tarjeta} ${s.lista}`}>
        {campo("pagoUsd", "Pago que llegó (US$)", "Simulado: el pago de Cliente en EE. UU.")}
        {campo("gastosCop", "Gastos del mes ($)", "Solo esto se pasa a pesos.")}
        <div>
          <div className={s.fila}>
            <span>Apartar para impuestos</span>
            <span className={s.fila} style={{ gap: 8 }}>
              <button className={s.redondo} aria-label="Menos" onClick={() => setBorrador({ ...borrador, impuestosPct: Math.max(0, borrador.impuestosPct - 5) })}>
                −
              </button>
              <b style={{ minWidth: 44, textAlign: "center" }}>{borrador.impuestosPct} %</b>
              <button className={s.redondo} aria-label="Más" onClick={() => setBorrador({ ...borrador, impuestosPct: Math.min(60, borrador.impuestosPct + 5) })}>
                +
              </button>
            </span>
          </div>
          <div className={`${s.gris} ${s.chica}`} style={{ marginTop: 4 }}>
            El % lo decides tú. Milo no calcula impuestos.
          </div>
        </div>
        {campo("topeUsd", "Avísame antes de cotizar si pasa de (US$)", "Igual apruebas cada cambio en la app de belo.")}
      </div>
      <button
        className={s.boton}
        onClick={() => {
          // Los mismos rangos que usa el servidor: así el saldo y el plan muestran la misma cifra, y lo ajustado se dice.
          const { reglas: nuevas, avisos } = enRango(borrador);
          setBorrador(nuevas);
          setReglas(nuevas);
          guardarReglas(nuevas);
          setSaldo({ dolares: nuevas.pagoUsd, pesos: 0, impuestos: 0 });
          setRepartido(false); // reglas nuevas = un pago nuevo para la simulación
          void cargar(nuevas).then(() => {
            if (avisos.length) milo.emitir({ agente: "cambio", tipo: "explica", mensaje: avisos.join(" "), cifra: usd(nuevas.pagoUsd) });
          });
          irTab("inicio");
        }}
      >
        Guardar reglas
      </button>
    </>
  );

  const pantallaPlata = (
    <>
      <h1 style={{ marginTop: 24 }}>Mi plata</h1>
      <div className={s.tarjeta}>
        <div className={s.saldoLinea}>
          <span>Total en dólares</span>
          <Simulado />
        </div>
        <div className={s.cifra}>{usd(saldo.dolares + saldo.impuestos)}</div>
      </div>
      <div className={s.etiqueta}>Disponible</div>
      <div className={`${s.tarjeta} ${s.lista}`}>
        <div className={s.fila}>
          <span>
            <b>Dólares digitales</b>
            <br />
            <span className={`${s.chip} ${s.chipMenta}`}>↗ 10 % est.</span>
          </span>
          <b>{usd(saldo.dolares)}</b>
        </div>
        <div className={s.fila}>
          <span>
            <b>Pesos</b>
            <br />
            <span className={`${s.chip} ${s.chipMenta}`}>↗ 14,23 % est.</span>
          </span>
          <b>{cop(saldo.pesos)}</b>
        </div>
      </div>
      <div className={s.etiqueta}>Reservado</div>
      <div className={`${s.tarjeta} ${s.fila}`}>
        <span>
          <b>Impuestos</b> <span className={`${s.chip} ${s.chipLavanda}`}>{reglas.impuestosPct} % de cada pago</span>
        </span>
        <b>{usd(saldo.impuestos)}</b>
      </div>
      <div className={s.banner}>
        <span className={`${s.chip} ${s.chipMenta}`}>Estimado, puede variar</span>
        <h3>Lo que no cambias, se queda rindiendo en belo</h3>
        <p style={{ marginTop: 6, opacity: 0.85, fontSize: 14 }}>El rendimiento de los dólares incluye un bono temporal.</p>
      </div>
    </>
  );

  let contenido: React.ReactNode = inicio;
  if (vista.tipo === "plan") contenido = pantallaPlan;
  else if (vista.tipo === "recibo") contenido = pantallaRecibo ?? inicio;
  else if (tab === "plata") contenido = pantallaPlata;
  else if (tab === "recibos") contenido = pantallaRecibos;
  else if (tab === "reglas") contenido = pantallaReglas;

  const min = Math.floor(Math.max(0, restan) / 60);
  const seg = String(Math.max(0, restan) % 60).padStart(2, "0");

  return (
    <div className={s.app}>
      <div className={s.marco}>
        {contenido}

        {hoja && d && ruta && ruta.pesos != null && (
          <div className={s.velo} role="dialog" aria-modal="true" aria-label="Aprobar el cambio">
            <div className={s.hoja}>
              <div className={s.manija} />
              <div className={s.milo}>
                <Milo estado={milo.estado} ancho={96} texto={milo.evento?.sticker} />
                <div className={s.miloTexto}>
                  <div className={s.fila}>
                    <h2>Tú manejas</h2>
                    <Simulado />
                  </div>
                  <p className={s.gris} style={{ marginTop: 4 }}>
                    Revisa la cotización antes de aprobar.
                  </p>
                </div>
              </div>
              {restan > 0 ? (
                <>
                  <div className={`${s.tarjeta} ${s.lista}`} style={{ marginTop: 14 }}>
                    <div className={s.fila}>
                      <span className={s.gris}>Sale</span>
                      <b>{usd(d.usdAhora)} de tu saldo en dólares digitales</b>
                    </div>
                    <div className={s.fila}>
                      <span className={s.gris}>Llega</span>
                      <b>{cop(ruta.pesos)}</b>
                    </div>
                    <div className={s.fila}>
                      <span className={s.gris}>Tasa</span>
                      <span>{tasa(ruta.tasaEfectiva ?? 0)} por dólar</span>
                    </div>
                    <div className={s.fila}>
                      <span className={s.gris}>Costo frente a la TRM</span>
                      <span>
                        {cop(ruta.costoVsTrmCop ?? 0)} ({pct(ruta.costoVsTrmPct ?? 0)})
                      </span>
                    </div>
                    <div className={s.fila}>
                      <span className={s.gris}>Vence en</span>
                      <span className={s.reloj}>
                        {min}:{seg}
                      </span>
                    </div>
                  </div>
                  <p className={`${s.gris} ${s.chica}`} style={{ marginTop: 12 }}>
                    En belo, apruebas en la app con el código que llega a tu correo. Aquí es una simulación.
                  </p>
                  <div className={s.dos}>
                    <button className={s.secundario} onClick={rechazar}>
                      Rechazar
                    </button>
                    <button className={s.boton} onClick={aprobar}>
                      Aprobar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className={s.error}>La cotización venció. El precio pudo cambiar.</div>
                  <div className={s.dos}>
                    <button className={s.secundario} onClick={() => setHoja(false)}>
                      Cerrar
                    </button>
                    <button className={s.boton} onClick={pedirOtra}>
                      Pedir otra
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <nav className={s.nav} aria-label="Navegación">
          {(
            [
              ["inicio", "⌂", "Inicio"],
              ["plata", "$", "Mi plata"],
            ] as const
          ).map(([k, i, t]) => (
            <button key={k} className={`${s.tab} ${tab === k && vista.tipo === "tab" ? s.tabOn : ""}`} onClick={() => irTab(k)}>
              <span className={s.tabIcono}>{i}</span>
              {t}
            </button>
          ))}
          <button className={s.centro} onClick={abrirPlan} aria-label="Abrir el plan con Milo">
            <Milo estado="idle" ancho={60} />
          </button>
          {(
            [
              ["recibos", "🧾", "Recibos"],
              ["reglas", "⚙", "Reglas"],
            ] as const
          ).map(([k, i, t]) => (
            <button key={k} className={`${s.tab} ${tab === k && vista.tipo === "tab" ? s.tabOn : ""}`} onClick={() => irTab(k)}>
              <span className={s.tabIcono}>{i}</span>
              {t}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
