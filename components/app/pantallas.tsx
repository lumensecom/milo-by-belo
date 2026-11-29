"use client";

// Las pantallas de la app, con la misma estructura que la app de Belo (capturas de Santiago D, 28-nov-2026):
//   Inicio:      saldo, tarjeta de «siguiente paso», promociones, Atajos, Tasas de cambio, Descubre belo.
//   Mi dinero:   saldo total, DISPONIBLE (rendimiento y monedas), RESERVADO (alcancías) y el banner morado.
//   Tarjetas:    «Pide tu tarjeta» con la Visa global.
//   Alcancías:   «¿Para qué estás ahorrando?».
// Lo que Milo agrega va marcado como nuevo: el botón del centro, la tarjeta del plan del pago, Historial y Confianza.
import { cop, pct, tasa, usd } from "@/agents/decision/src/formato";
import { REGLAS } from "@/lib/reglas";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { ResultadoPlan } from "@/lib/plan";
import type { Insight, Movimiento } from "@/lib/historial";
import type { Tasa } from "@/lib/tasas";
import { useEffect, useState } from "react";
import type { IdAgente } from "@/lib/agentes/tipos";
import type { ResultadoOrquestacion } from "@/lib/orquestador";
import { MiloBoton, MiloMini } from "./MiloSlot";
import { Ico, type NombreIco } from "./iconos";
import { Chip, Icono, Num } from "./ui";

export type HistorialDatos = { aviso: string; real?: boolean; movimientos: Movimiento[]; insights: Insight[] };
export type Tab = "inicio" | "dinero" | "tarjetas";
export type Superpuesta = "alcancias" | "historial" | "confianza" | "agentes" | null;

/** Un cambio que la persona ya aprobó en esta sesión. */
export interface Hecho {
  usd: number;
  pesos: number;
  impuestosUsd: number;
  hora: string;
  /** Lo que se aprobó de verdad: el precio de la ficha aceptada (puede ser distinto al del plan si la guardia de precio mostró una ficha nueva). */
  tasa?: number;
  costoCop?: number;
  costoPct?: number;
}

export interface Datos {
  hecho: Hecho | null;
  reiniciar: () => void;
  plan: ResultadoPlan | null;
  cuenta: CuentaBelo | null;
  historial: HistorialDatos | null;
  tasas: Tasa[] | null;
  operar: boolean;
  setOperar: (v: boolean) => void;
  oculto: boolean;
  setOculto: (v: boolean) => void;
  abrirHoja: () => void;
  abrirMas: () => void;
  irA: (t: Tab) => void;
  ver: (s: Superpuesta) => void;
  /** Para lo que hace la app de Belo y Milo no toca. */
  aviso: (texto: string) => void;
}

const ICO_MONEDA: Record<string, NombreIco> = { USDT: "tether-liso", ARGt: "argentina", BRAt: "brasil", MEXt: "mexico", CHLt: "chile", PERt: "peru", COLt: "colombia" };
const dos = (n: number) => n.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function totalCop(cuenta: CuentaBelo, trm: number) {
  return cuenta.saldos.reduce((s, x) => s + (x.moneda === "COLt" ? x.monto : x.monto * trm), 0);
}
function Cargando({ texto }: { texto: string }) {
  return <div className="cel-card"><div className="cel-fila" style={{ justifyContent: "flex-start", gap: 12 }}><span className="cel-gira" />{texto}</div></div>;
}
function Moneda({ m }: { m: string }) {
  return <span className="cel-mon-i"><Ico n={m === "USDT" ? "tether-liso" : m === "USDC" ? "cambio" : "colombia"} tam={42} /></span>;
}
function SeccionTitulo({ t, mas, onMas }: { t: string; mas?: string; onMas?: () => void }) {
  return <div className="b-sec"><h2>{t}</h2>{mas && <button onClick={onMas}>{mas} ›</button>}</div>;
}
function Ocultable({ oculto, children }: { oculto: boolean; children: string }) {
  return <>{oculto ? "••••••" : children}</>;
}

export function Inicio({ plan, cuenta, historial, tasas, oculto, setOculto, abrirHoja, abrirMas, ver, aviso, operar, hecho, reiniciar }: Datos) {
  const d = plan?.decision ?? null;
  const total = cuenta && plan ? totalCop(cuenta, plan.trm.valor) : 0;
  const primero = historial?.insights[0];
  return (
    <>
      <header className="cel-enc">
        <div className="cel-yo"><span className="cel-avatar">D</span>{cuenta?.tag ?? "$demo"}</div>
        <div className="cel-iconos"><button className="cel-ico-btn" aria-label="Ayuda" onClick={() => aviso("La ayuda y el soporte 24/7 están en la app de Belo.")}><Icono n="ayuda" /></button><button className="cel-ico-btn" aria-label="Avisos" onClick={() => aviso("No tienes avisos nuevos.")}><Icono n="campana" /></button></div>
      </header>

      <section className="cel-card">
        <div className="cel-fila"><span className="b-gris">Saldo disponible</span><span className="b-mon"><Ico n="colombia" tam={30} />COP</span></div>
        <div className="cel-fila">
          <span className="b-saldo">{cuenta && plan ? (oculto ? "••••••" : <Num valor={total} formato={cop} className="b-saldo" />) : "—"}</span>
          <button className="b-ojo" onClick={() => setOculto(!oculto)} aria-label={oculto ? "Mostrar saldo" : "Ocultar saldo"}><Icono n={oculto ? "ojo-no" : "ojo"} tam={26} /></button>
        </div>
        <div className="b-crece"><Icono n="tendencia" tam={18} /> Crece al 10 % <Ico n="tether-liso" tam={24} /></div>
        <p className="cel-nota">{cuenta?.modo === "mcp" ? "Cuenta real de Belo." : "Cuenta de ejemplo: el precio de Belo y la TRM son reales."}</p>
      </section>

      {hecho && (
        <section className="cel-card b-paso ok">
          <div className="cel-aviso">
            <MiloMini estado="impuestos" />
            <div style={{ display: "grid", gap: 6 }}>
              <div className="cel-fila" style={{ justifyContent: "flex-start", gap: 8 }}><h3>Pago repartido</h3><Chip tono="menta">Hecho</Chip></div>
              <p className="cel-nota">Cambiaste {usd(hecho.usd)} y recibiste {cop(hecho.pesos)}. {usd(hecho.impuestosUsd)} quedaron apartados para impuestos, en dólares. Es una operación simulada.</p>
            </div>
          </div>
          <button className="cel-btn" onClick={abrirHoja}>Ver el recibo</button>
          <button className="cel-btn fantasma" onClick={reiniciar}>Reiniciar la demo</button>
        </section>
      )}

      {d && !hecho && (
        <section className="cel-card b-paso">
          <div className="cel-aviso">
            <MiloMini estado="tu-manejas" />
            <div style={{ display: "grid", gap: 6 }}>
              <div className="cel-fila" style={{ justifyContent: "flex-start", gap: 8 }}><h3>Milo preparó el plan de tu pago</h3><Chip tono="morado">Nuevo</Chip></div>
              <p className="cel-nota">Llegó un pago de {usd(d.plan.pagoUsd)}. {usd(d.plan.aPesosUsd)} a pesos, {usd(d.plan.impuestosUsd)} para impuestos y {usd(d.plan.libresUsd)} libres.</p>
            </div>
          </div>
          <button className="cel-btn" onClick={abrirHoja}>{operar ? "Seguir con el plan" : "Ver el plan"}</button>
        </section>
      )}

      <div className="b-carrusel" role="list">
        <button className="b-promo" role="listitem" onClick={() => aviso("Las recompensas se activan en la app de Belo.")}><span className="b-emo"><Ico n="regalo" tam={46} /></span><div><b>Hasta 10 % en USDT</b><span>Tu saldo en USDT te da recompensas extra. Parte es un bono de campaña.</span></div><Icono n="flecha" tam={18} /></button>
        <button className="b-promo" role="listitem" onClick={() => aviso("Las recompensas se activan en la app de Belo.")}><span className="b-emo"><Ico n="oro" tam={46} /></span><div><b>Oro en cada movimiento</b><span>Invita amigos, envía al exterior y gana recompensas.</span></div><Icono n="flecha" tam={18} /></button>
        {primero && <button className="b-promo" role="listitem" onClick={() => ver("historial")}><span className="b-emo"><Ico n="lupa" tam={46} /></span><div><b>{primero.titulo}</b><span>{primero.cifra}{historial?.real ? "" : " · datos de ejemplo"}</span></div><Icono n="flecha" tam={18} /></button>}
      </div>

      <SeccionTitulo t="Atajos" mas="Ver más" onMas={abrirMas} />
      <div className="b-atajos">
        {([["globo", "Transferencia mundial"], ["tether", "Enviar USDT"], ["venezuela", "Enviar bolívares"], ["qr", "Pagar en LATAM"]] as const).map(([e, t]) => (
          <button key={t} className="b-atajo" onClick={() => aviso(`«${t}» lo hace la app de Belo.`)}><span className="b-ico"><Ico n={e} tam={52} /></span>{t}</button>
        ))}
      </div>

      <SeccionTitulo t="Tasas de cambio" mas="Ver más" onMas={abrirMas} />
      <div className="b-carrusel b-tasas" role="list">
        {tasas ? tasas.map((t) => (
          <div key={t.base} className="b-tasa" role="listitem">
            <div className="cel-fila"><span className="b-tasa-n"><Ico n={ICO_MONEDA[t.base] ?? "cambio"} tam={32} />{t.base}</span><Icono n="flecha" tam={16} /></div>
            <div className="b-tasa-cols"><div><span className="b-gris">Vendes a</span><b>{dos(t.vendes)} <small>COLt</small></b></div><div><span className="b-gris">Compras a</span><b>{dos(t.compras)} <small>COLt</small></b></div></div>
          </div>
        )) : <div className="b-tasa"><span className="cel-gira" /> Leyendo las tasas…</div>}
      </div>
      {plan?.precioBelo && <p className="cel-nota">USDT: Belo paga {tasa(plan.precioBelo.compra)} y la TRM de hoy es {tasa(plan.trm.valor)}: {pct((1 - plan.precioBelo.compra / plan.trm.valor) * 100, 2)} menos. Eso lo ve Milo en cada cambio.</p>}

      <SeccionTitulo t="Descubre belo" />
      <div className="b-descubre">
        <button className="b-desc" onClick={() => ver("alcancias")}><span className="b-emo g"><Ico n="cerdito" tam={56} /></span>Ahorra para tus metas mientras tu plata crece<Icono n="flecha" tam={18} /></button>
        <button className="b-desc" onClick={abrirHoja}><span className="b-emo g mascota"><MiloBoton /></span>Milo: el plan de cada pago, con su costo frente a la TRM <Chip tono="morado">Nuevo</Chip></button>
      </div>
    </>
  );
}

export function MiDinero({ plan, cuenta, oculto, setOculto, abrirHoja, ver, aviso }: Datos) {
  if (!cuenta || !plan) return <Cargando texto="Leyendo tu cuenta…" />;
  const total = totalCop(cuenta, plan.trm.valor);
  const imp = plan.decision.plan.impuestosUsd;
  const rendMes = plan.decision.plan.rendimientoMesUsd;
  return (
    <>
      <h1>Mi dinero</h1>
      <section className="cel-card">
        <div className="cel-fila"><span className="b-gris">Saldo total</span><button className="b-mon" onClick={() => aviso("Cambiar la moneda de visualización se hace en la app de Belo.")}><Ico n="colombia" tam={30} />COP ⌄</button></div>
        <div className="cel-fila"><span className="b-saldo">{oculto ? "••••••" : <Num valor={total} formato={cop} className="b-saldo" />}</span><button className="b-ojo" onClick={() => setOculto(!oculto)} aria-label={oculto ? "Mostrar saldo" : "Ocultar saldo"}><Icono n={oculto ? "ojo-no" : "ojo"} tam={26} /></button></div>
      </section>

      <div className="b-label">DISPONIBLE</div>
      <button className="b-rend" onClick={() => aviso("El detalle del rendimiento está en la app de Belo.")}><span><Icono n="tendencia" tam={18} /> Rendimiento <small>(estimado al mes)</small></span><b>{rendMes != null ? <Ocultable oculto={oculto}>{usd(rendMes)}</Ocultable> : "—"} ›</b></button>
      {cuenta.saldos.map((s) => (
        <section key={s.moneda} className="b-moneda">
          <Moneda m={s.moneda} />
          <div className="grande"><b>{s.moneda}</b>{s.rendimientoAnualPct != null && <Chip tono="menta">↗ {dos(s.rendimientoAnualPct + (s.bonoCampanaPct ?? 0))} %</Chip>}{s.bonoCampanaPct ? <span className="cel-nota"> {dos(s.bonoCampanaPct)} % es bono</span> : null}</div>
          <div style={{ textAlign: "right" }}>{s.monto > 0 ? <b><Ocultable oculto={oculto}>{s.moneda === "COLt" ? cop(s.monto) : usd(s.monto)}</Ocultable></b> : <button className="b-link" onClick={() => aviso("Los depósitos se hacen en la app de Belo.")}>Depositar ›</button>}</div>
        </section>
      ))}

      <div className="b-label">RESERVADO</div>
      <button className="b-moneda" onClick={() => ver("alcancias")}>
        <span className="cel-mon-i"><Ico n="cerdito" tam={42} /></span>
        <div className="grande"><b>Alcancías</b><Chip tono="morado">{cuenta.alcancias.length} activa{cuenta.alcancias.length === 1 ? "" : "s"}</Chip></div>
        <b><Ocultable oculto={oculto}>{cop(cuenta.alcancias.reduce((s, a) => s + a.montoCop, 0))}</Ocultable> ›</b>
      </button>
      <section className="b-moneda">
        <span className="cel-mon-i"><Ico n="impuestos" tam={42} /></span>
        <div className="grande"><b>Apartado para impuestos</b><span className="cel-nota">Lo separa Milo, en dólares. Belo no lo bloquea. <Chip tono="morado">Nuevo</Chip></span></div>
        <b><Ocultable oculto={oculto}>{usd(imp)}</Ocultable></b>
      </section>

      <button className="b-banner" onClick={() => aviso("Agregar monedas se hace en la app de Belo.")}>
        <div className="b-banner-top"><span className="b-banderas">{(["brasil", "argentina", "mexico", "chile", "colombia", "peru"] as const).map((n) => <Ico key={n} n={n} tam={30} />)}<em>+6</em></span><span className="b-hasta">Hasta +14,24 %</span></div>
        <h2>Agrega monedas y haz crecer tu dinero</h2>
        <p>Los rendimientos varían y parte puede ser un bono de campaña. Milo no los promete.</p>
      </button>
      <button className="cel-btn suave" onClick={abrirHoja}>Abrir el plan del pago con Milo</button>
    </>
  );
}

export function Tarjetas({ cuenta, aviso }: Datos) {
  const usdt = cuenta?.saldos.find((s) => s.moneda === "USDT")?.monto ?? 0;
  const puede = usdt > 25;
  return (
    <>
      <h1>Pide tu tarjeta</h1>
      <div className="b-tarjeta" aria-label="Tarjeta virtual global Visa Platinum">
        <span className="b-t-global"><Ico n="exterior" tam={18} /> Global</span><span className="b-t-belo">belo</span><span className="b-t-visa">VISA<small>Platinum</small></span>
      </div>
      <p className="b-centro">Pide tu <b>tarjeta virtual global</b>, ideal para pagar en cualquier lugar del mundo.</p>
      <button className="cel-btn" onClick={() => aviso(puede ? "Pedir la tarjeta se hace en la app de Belo." : "Primero deposita más de 25 USDT en la app de Belo.")}>{puede ? "Pedir la tarjeta en Belo" : "Ir a depositar"}</button>
      <p className="b-centro cel-nota">{puede ? `Tu saldo de ${usd(usdt)} supera los 25 USDT que pide Belo.` : "Debes tener un saldo mayor a 25 USDT."}</p>
      <div className="b-feats">
        {([["exterior", "Emitida en el exterior", "Para compras internacionales sin impuestos."], ["globo", "Visa internacional", "Ideal para suscripciones, viajes y gastos en todo el mundo."], ["instante", "Lista al instante", "Es gratis y la usas apenas la pidas."], ["gpay", "Disponible en Google Pay", "Agrégala a Wallet y paga con tu teléfono."]] as const).map(([e, t, s]) => (
          <div key={t} className="b-feat"><span className="b-ico"><Ico n={e as NombreIco} tam={40} /></span><div><b>{t}</b><span>{s}</span></div></div>
        ))}
      </div>
      <p className="cel-nota">La tarjeta funciona en dólares. Belo informa que no es una entidad del sistema financiero regulado de Colombia. Milo no maneja tarjetas: el MCP de Belo no las expone en una cuenta personal.</p>
    </>
  );
}

const METAS: [NombreIco, string][] = [["palmera", "Viajes"], ["casa", "Gastos"], ["auto", "Auto"], ["dinero", "Ahorro"], ["libros", "Estudios"], ["diana", "Personalizada"]];
export function Alcancias({ aviso }: Datos) {
  return (
    <>
      <h1>¿Para qué estás ahorrando?</h1>
      <p className="b-sub">Elige la alcancía que mejor se ajusta a tu meta.</p>
      <div className="b-metas">
        {METAS.map(([e, t]) => (
          <button key={t} className="b-meta" onClick={() => aviso(`La alcancía «${t}» la creas y la mueves en la app de Belo. Milo solo la puede ver.`)}><span className="b-emo g"><Ico n={e} tam={46} /></span><span className="cel-fila"><b>{t}</b><Icono n="flecha" tam={18} /></span></button>
        ))}
      </div>
      <section className="cel-card ok"><h3>Milo y las alcancías</h3><p>El MCP de Belo solo lee las alcancías: no mueve plata hacia ellas ni desde ellas. Por eso el apartado para impuestos lo separa Milo, en dólares, y no queda bloqueado.</p></section>
    </>
  );
}

export function Historial({ historial }: Datos) {
  if (!historial) return <Cargando texto="Revisando tus movimientos…" />;
  return (
    <>
      <h1>Lo que no veías <Chip tono="morado">Nuevo</Chip></h1>
      <section className="cel-card"><div className="cel-fila" style={{ alignItems: "flex-start" }}><Chip tono={historial.real ? "menta" : "ambar"}>{historial.real ? "Tu cuenta real" : "Datos de ejemplo"}</Chip><span className="cel-nota" style={{ flex: 1 }}>{historial.aviso}</span></div></section>
      {historial.insights.map((i) => (
        <section key={i.id} className="cel-card">
          <span className="cel-et">{i.titulo}</span>
          <span className="b-saldo" style={{ color: "var(--c-morado)" }}>{i.cifra}</span>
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

export function Confianza({ operar, setOperar, cuenta, ver }: Datos) {
  return (
    <>
      <h1>Confianza <Chip tono="morado">Nuevo</Chip></h1>
      <section className="cel-card">
        <span className="cel-et">Lo que Milo puede hacer</span>
        <div>
          <div className="cel-perm"><div className="t"><b>Consultar</b><span className="cel-nota">Saldos, movimientos y rendimientos.</span></div><button className="cel-sw" role="switch" aria-checked="true" aria-label="Consultar" disabled /></div>
          <div className="cel-perm"><div className="t"><b>Operar</b><span className="cel-nota">Preparar cambios. Cada uno lo apruebas tú en Belo.</span></div><button className="cel-sw" role="switch" aria-checked={operar} aria-label="Operar" onClick={() => setOperar(!operar)} /></div>
        </div>
        {operar && <button className="cel-btn fantasma" onClick={() => setOperar(false)}>Desconectar a Milo (volver a solo mirar)</button>}
        <p className="cel-nota">Datos: {cuenta?.modo === "mcp" ? "cuenta real de Belo por el MCP" : "cuenta de ejemplo; el precio de Belo y la TRM son reales"}.</p>
        <button className="cel-btn suave" onClick={() => ver("agentes")}>Ver los agentes de Milo</button>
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

const ICO_AGENTE: Record<IdAgente, NombreIco> = { cambio: "cambio", gastos: "plan", impuestos: "impuestos", ahorro: "cerdito", seguridad: "escudo", historial: "lupa", prediccion: "tasas", belo: "belopay" };
const TONO_ESTADO = { activo: "menta", simulado: "ambar", puerto: "morado" } as const;
const NOMBRE_ESTADO = { activo: "Activo", simulado: "Simulado", puerto: "Por conectar" } as const;
const NOMBRE_EVENTO: Record<string, string> = { alerta: "Alerta", "dia-raro": "Día raro", oportunidad: "Oportunidad", logro: "Logro", "pide-aprobacion": "Pide aprobación", explica: "Explica", "todo-bien": "Todo bien", trabajando: "Trabajando" };
const TONO_EVENTO: Record<string, "menta" | "ambar" | "rojo" | "morado" | "gris"> = { alerta: "rojo", "dia-raro": "ambar", oportunidad: "menta", logro: "menta", "pide-aprobacion": "morado", explica: "gris", "todo-bien": "menta", trabajando: "gris" };

/** Los agentes que alimentan a Milo, con lo que cada uno dijo y lo que las reglas bloquearon. */
export function Agentes(_: Datos) {
  const [r, setR] = useState<ResultadoOrquestacion | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { fetch("/api/orquestar").then((x) => x.json()).then(setR).catch(() => setErr(true)); }, []);
  if (err) return <div className="cel-card alerta"><p>No pude correr a los agentes ahora.</p></div>;
  if (!r) return <Cargando texto="Milo está llamando a sus agentes…" />;
  return (
    <>
      <h1>Agentes de Milo <Chip tono="morado">Nuevo</Chip></h1>
      <section className="cel-card morada">
        <span className="cel-et">Milo orquesta</span>
        <h2>{r.trazas.length} agentes, {r.eventos.length} avisos</h2>
        <p className="cel-nota">Cada agente trabaja por su lado y Milo revisa lo que dicen con las reglas antes de mostrártelo. {r.bloqueados.length} frenados por las reglas.</p>
      </section>
      {r.trazas.map((t) => {
        const suyos = r.eventos.filter((e) => e.origen === t.agente);
        return (
          <section key={t.agente} className="cel-card">
            <div className="cel-fila" style={{ alignItems: "flex-start", gap: 12 }}>
              <span className="cel-mon-i"><Ico n={ICO_AGENTE[t.agente]} tam={38} /></span>
              <div style={{ flex: 1, minWidth: 0 }}><h3>{t.nombre}</h3><span className="cel-nota">{t.resuelve}</span></div>
              <Chip tono={TONO_ESTADO[t.estado]}>{NOMBRE_ESTADO[t.estado]}</Chip>
            </div>
            {t.error && <p style={{ color: "var(--c-rojo)", fontWeight: 600 }}>No respondió: {t.error}</p>}
            {suyos.map((e, i) => (
              <div key={i} className="a-evento">
                <div className="cel-fila"><Chip tono={TONO_EVENTO[e.tipo] ?? "gris"}>{NOMBRE_EVENTO[e.tipo] ?? e.tipo}</Chip>{e.cifra && <b className="a-cifra">{e.cifra}</b>}</div>
                <p>{e.mensaje}</p>
              </div>
            ))}
            {!suyos.length && !t.error && <p className="cel-nota">{t.nota ?? "Nada que avisar ahora."}</p>}
            <div className="cel-fila"><span className="cel-nota">Dueño: {t.duenio}</span><span className="cel-nota">{t.ms} ms</span></div>
          </section>
        );
      })}
      {r.bloqueados.length > 0 && (
        <section className="cel-card alerta"><h3>Frenado por las reglas</h3>{r.bloqueados.map((b, i) => <p key={i} className="cel-nota">{b.regla}: {b.motivo}</p>)}</section>
      )}
    </>
  );
}
