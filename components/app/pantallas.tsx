"use client";

// Las cuatro pantallas de la app de celular: Inicio, Mi plata, Historial y Confianza.
// Reciben todo por `Datos`; los datos salen de las rutas de app/api (que usan los puertos de lib/puertos).
import { cop, pct, tasa, usd } from "@/agents/decision/src/formato";
import { REGLAS } from "@/lib/reglas";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { ResultadoPlan } from "@/lib/plan";
import type { Insight, Movimiento } from "@/lib/historial";
import { MiloMini } from "./MiloSlot";
import { Chip, Icono, Num } from "./ui";

export type HistorialDatos = { aviso: string; movimientos: Movimiento[]; insights: Insight[] };
export type Tab = "inicio" | "plata" | "historial" | "confianza";

export interface Datos {
  plan: ResultadoPlan | null;
  cuenta: CuentaBelo | null;
  historial: HistorialDatos | null;
  operar: boolean;
  setOperar: (v: boolean) => void;
  abrirHoja: () => void;
  irA: (t: Tab) => void;
}

function totalCop(cuenta: CuentaBelo, trm: number) {
  return cuenta.saldos.reduce((s, x) => s + (x.moneda === "COLt" ? x.monto : x.monto * trm), 0);
}

function Cargando({ texto }: { texto: string }) {
  return <div className="cel-card"><div className="cel-fila" style={{ justifyContent: "flex-start", gap: 12 }}><span className="cel-gira" />{texto}</div></div>;
}

export function Inicio({ plan, cuenta, historial, operar, abrirHoja, irA }: Datos) {
  const pb = plan?.precioBelo ?? null;
  const frente = pb && plan ? (1 - pb.compra / plan.trm.valor) * 100 : null;
  const d = plan?.decision ?? null;
  const total = cuenta && plan ? totalCop(cuenta, plan.trm.valor) : 0;
  const primero = historial?.insights[0];
  return (
    <>
      <header className="cel-enc">
        <div className="cel-yo"><span className="cel-avatar">D</span>{cuenta?.tag ?? "$demo"}</div>
        <div className="cel-iconos"><button className="cel-ico-btn" aria-label="Ayuda"><Icono n="ayuda" /></button><button className="cel-ico-btn" aria-label="Avisos"><Icono n="campana" /></button></div>
      </header>

      <section className="cel-card morada">
        <div className="cel-fila"><span className="cel-et">Mi dinero · ≈ a la TRM</span><Chip>{cuenta?.modo === "mcp" ? "Cuenta real" : "Cuenta de ejemplo"}</Chip></div>
        {cuenta && plan ? <Num valor={total} formato={cop} className="cel-num" /> : <span className="cel-num">—</span>}
        {d && <div className="cel-fila"><Chip>Se queda en tu cuenta {pct(d.plan.quedaEnDolaresPct, 0)}</Chip><span className="cel-nota">del pago que llegó</span></div>}
      </section>

      {d && (
        <section className="cel-card" style={{ background: "linear-gradient(135deg,#efe9ff,#fff)" }}>
          <div className="cel-aviso">
            <MiloMini estado="hablando" />
            <div style={{ display: "grid", gap: 8 }}>
              <span className="cel-et" style={{ color: "var(--c-morado)" }}>Milo preparó un plan</span>
              <h3>Te llegó un pago de {usd(d.plan.pagoUsd)}</h3>
              <p className="cel-nota">{usd(d.plan.aPesosUsd)} a pesos, {usd(d.plan.impuestosUsd)} para impuestos y {usd(d.plan.libresUsd)} libres.</p>
            </div>
          </div>
          <button className="cel-btn" onClick={abrirHoja}>{operar ? "Seguir con el plan" : "Ver el plan de Milo"}</button>
        </section>
      )}

      <section className="cel-card">
        <div className="cel-fila"><h3>Tasas de hoy</h3><Chip tono={plan?.trm.fuente === "api" ? "menta" : "ambar"}>{plan?.trm.fuente === "api" ? "En vivo" : "Respaldo"}</Chip></div>
        {pb && plan ? (
          <>
            <div className="cel-tasas">
              <div><span className="cel-et">Belo te paga</span><Num valor={pb.compra} formato={tasa} className="cel-num" /></div>
              <div><span className="cel-et">TRM oficial</span><Num valor={plan.trm.valor} formato={tasa} className="cel-num" /></div>
            </div>
            <div className="cel-fila"><span className="cel-nota">USDT → COLt, por dólar</span>{frente != null && <Chip tono="rojo">{pct(frente, 2)} bajo la TRM</Chip>}</div>
          </>
        ) : <Cargando texto="Leyendo el precio de Belo…" />}
      </section>

      <section className="cel-atajos" aria-label="Atajos">
        <button className="cel-atajo" onClick={abrirHoja}><span className="i"><Icono n="check" /></span>Plan del pago</button>
        <button className="cel-atajo" onClick={() => irA("plata")}><span className="i"><Icono n="plata" /></span>Mi plata</button>
        <button className="cel-atajo" onClick={() => irA("historial")}><span className="i"><Icono n="lupa" /></span>Historial</button>
        <button className="cel-atajo" onClick={() => irA("confianza")}><span className="i"><Icono n="escudo" /></span>Confianza</button>
      </section>

      {primero && (
        <section className="cel-card">
          <div className="cel-fila"><span className="cel-et">Lo que Milo vio en tu historial</span><Chip tono="ambar">Ejemplo</Chip></div>
          <h3>{primero.titulo}</h3>
          <span className="cel-num m" style={{ color: "var(--c-morado)" }}>{primero.cifra}</span>
          <button className="cel-btn suave" onClick={() => irA("historial")}>Ver todo lo que encontró</button>
        </section>
      )}
    </>
  );
}

export function MiPlata({ plan, cuenta, abrirHoja }: Datos) {
  if (!cuenta || !plan) return <Cargando texto="Leyendo tu cuenta…" />;
  const total = totalCop(cuenta, plan.trm.valor);
  const imp = plan.decision.plan.impuestosUsd;
  return (
    <>
      <h1>Mi plata</h1>
      <section className="cel-card morada">
        <span className="cel-et">Saldo total · ≈ a la TRM</span>
        <Num valor={total} formato={cop} className="cel-num" />
        <span className="cel-nota">Milo solo mira tu cuenta. Para mover algo, tú apruebas en Belo.</span>
      </section>

      <section className="cel-card">
        <span className="cel-et">Disponible</span>
        <div className="cel-lista">
          {cuenta.saldos.map((s) => (
            <div key={s.moneda} className="cel-item">
              <span className={`cel-mon ${s.moneda}`}>{s.moneda === "COLt" ? "COL" : s.moneda}</span>
              <div className="grande"><b>{s.moneda}</b><span className="cel-nota">{s.moneda === "COLt" ? `${cop(s.monto)} pesos` : `${usd(s.monto)}`}</span></div>
              {s.rendimientoAnualPct != null && (
                <div style={{ textAlign: "right" }}>
                  <Chip tono="menta">{pct(s.rendimientoAnualPct + (s.bonoCampanaPct ?? 0), 2)} anual</Chip>
                  {s.bonoCampanaPct ? <div className="cel-nota">{pct(s.bonoCampanaPct, 2)} es bono</div> : null}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="cel-nota">Los rendimientos varían y parte puede ser un bono de campaña. Milo no los promete.</p>
      </section>

      <section className="cel-card">
        <span className="cel-et">Reservado</span>
        <div className="cel-lista">
          {cuenta.alcancias.map((a) => (
            <div key={a.nombre} className="cel-item"><span className="cel-mon al">Al</span><div className="grande"><b>Alcancía · {a.nombre}</b><span className="cel-nota">Solo lectura: Milo no mueve plata hacia ellas.</span></div><b>{cop(a.montoCop)}</b></div>
          ))}
          <div className="cel-item"><span className="cel-mon al">Imp</span><div className="grande"><b>Apartado para impuestos</b><span className="cel-nota">Lo separa Milo, en dólares. Belo no lo bloquea.</span></div><b>{usd(imp)}</b></div>
        </div>
      </section>
      <button className="cel-btn" onClick={abrirHoja}>Abrir el plan del pago</button>
    </>
  );
}

export function Historial({ historial }: Datos) {
  if (!historial) return <Cargando texto="Revisando tus movimientos…" />;
  return (
    <>
      <h1>Lo que no veías</h1>
      <section className="cel-card"><div className="cel-fila" style={{ alignItems: "flex-start" }}><Chip tono="ambar">Datos de ejemplo</Chip><span className="cel-nota" style={{ flex: 1 }}>{historial.aviso}</span></div></section>
      {historial.insights.map((i) => (
        <section key={i.id} className="cel-card">
          <span className="cel-et">{i.titulo}</span>
          <span className="cel-num m" style={{ color: "var(--c-morado)" }}>{i.cifra}</span>
          <p className="cel-nota">{i.texto}</p>
        </section>
      ))}
      <section className="cel-card">
        <span className="cel-et">Los cambios revisados</span>
        <div className="cel-lista">
          {historial.movimientos.map((m) => (
            <div key={m.fecha} className="cel-item">
              <span className="cel-mon al">{m.fecha.slice(5, 7)}</span>
              <div className="grande"><b>{m.rutaNombre}</b><span className="cel-nota">{m.fecha} · {usd(m.usd)} → {cop(m.pesos)}</span></div>
              <span style={{ color: "var(--c-rojo)", fontWeight: 700 }}>−{cop(m.costoVsTrmCop)}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function Confianza({ operar, setOperar, cuenta }: Datos) {
  return (
    <>
      <h1>Confianza</h1>
      <section className="cel-card">
        <span className="cel-et">Lo que Milo puede hacer</span>
        <div>
          <div className="cel-perm"><div className="t"><b>Consultar</b><span className="cel-nota">Saldos, movimientos y rendimientos.</span></div><button className="cel-sw" role="switch" aria-checked="true" aria-label="Consultar" disabled /></div>
          <div className="cel-perm"><div className="t"><b>Operar</b><span className="cel-nota">Preparar cambios. Cada uno lo apruebas tú en Belo.</span></div><button className="cel-sw" role="switch" aria-checked={operar} aria-label="Operar" onClick={() => setOperar(!operar)} /></div>
        </div>
        {operar && <button className="cel-btn fantasma" onClick={() => setOperar(false)}>Desconectar a Milo (volver a solo mirar)</button>}
        <p className="cel-nota">Datos: {cuenta?.modo === "mcp" ? "cuenta real de Belo por el MCP" : "cuenta de ejemplo; el precio de Belo y la TRM son reales"}.</p>
      </section>

      <section className="cel-card ok"><h3>Garantía de la ficha</h3><p>Ves el neto antes de operar. Si el precio se aleja más de 0,5 % de la ficha, Milo se detiene y te muestra la nueva.</p></section>
      <section className="cel-card ok"><h3>Garantía de control</h3><p>Milo no mueve plata sin tu aprobación en Belo, y lo desconectas cuando quieras.</p></section>
      <section className="cel-card ok"><h3>Garantía de explicación</h3><p>Cada movimiento sale con su recibo frente a la TRM. Si no puede explicarlo, no lo propone.</p></section>

      <section className="cel-card">
        <span className="cel-et">Las 13 reglas y cuánto cumple esta demo hoy</span>
        <div>
          {REGLAS.map((r) => (
            <div key={r.id} className="cel-regla">
              <span className="n">{r.id}</span>
              <div><div>{r.texto}</div><div className="cel-nota">{r.nota}</div></div>
              <Chip tono={r.estado === "cumple" ? "menta" : r.estado === "parcial" ? "ambar" : "rojo"}>{r.estado === "cumple" ? "Cumple" : r.estado === "parcial" ? "En parte" : "Falta"}</Chip>
            </div>
          ))}
        </div>
      </section>
      <p className="cel-nota">Milo no es un banco ni un asesor financiero. Belo informa que es una plataforma de activos digitales que opera desde el exterior y que no es una entidad del sistema financiero regulado de Colombia.</p>
    </>
  );
}
