"use client";

// El panel del agente: lo primero que se ve al tocar el botón del centro. Tres formas de hablar con Milo:
// Hablar (voz), Escribir (chat) u Opciones (botones). Respuestas cortas. Milo (el muñeco) viene de MiloSlot: lo diseña Diego.
// Las respuestas salen de lib/agente-chat.ts (puerto de Santiago D). El plan del pago sigue en SheetMilo.
import { useEffect, useRef, useState } from "react";
import { responder, SUGERENCIAS, type AccionId, type ContextoChat, type Respuesta } from "@/lib/agente-chat";
import type { ResultadoPlan } from "@/lib/plan";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { HistorialDatos, Superpuesta, Tab } from "./pantallas";
import { MiloMini, MiloZona } from "./MiloSlot";
import { Ico, type NombreIco } from "./iconos";
import { Icono } from "./ui";

type Modo = "inicio" | "opciones" | "escribir" | "hablar";
type Mensaje = { de: "yo" | "milo"; texto: string; cifra?: string; accion?: Respuesta["accion"] };

interface Props {
  plan: ResultadoPlan | null;
  cuenta: CuentaBelo | null;
  historial: HistorialDatos | null;
  cerrar: () => void;
  abrirPlan: () => void;
  irA: (t: Tab) => void;
  ver: (s: Superpuesta) => void;
}

const OPCIONES: { ico: NombreIco; t: string; q: string }[] = [
  { ico: "plan", t: "Plan del pago", q: "plan del pago" },
  { ico: "tasas", t: "¿Cuánto me llega?", q: "cuánto me llega" },
  { ico: "impuestos", t: "Impuestos", q: "impuestos" },
  { ico: "lupa", t: "Mis cambios", q: "historial de mis cambios" },
  { ico: "escudo", t: "Garantías", q: "garantías" },
  { ico: "cerdito", t: "Alcancías", q: "alcancías" },
];

// Reconocimiento de voz del navegador (Chrome y Safari lo tienen; si no, se avisa y se usa el chat).
type Reconocedor = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void };
function crearReconocedor(): Reconocedor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

export function PanelMilo({ plan, cuenta, historial, cerrar, abrirPlan, irA, ver }: Props) {
  const [modo, setModo] = useState<Modo>("inicio");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [escuchando, setEscuchando] = useState(false);
  const [vozOk, setVozOk] = useState(true);
  const [ultima, setUltima] = useState<Respuesta | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const rec = useRef<Reconocedor | null>(null);

  const d = plan?.decision ?? null;
  const usdt = cuenta?.saldos.find((s) => s.moneda === "USDT");
  const ctx: ContextoChat = {
    pagoUsd: d?.plan.pagoUsd ?? 0, aPesosUsd: d?.plan.aPesosUsd ?? 0, impuestosUsd: d?.plan.impuestosUsd ?? 0, libresUsd: d?.plan.libresUsd ?? 0,
    compra: plan?.precioBelo?.compra ?? null, trm: plan?.trm.valor ?? null, costoCop: d?.ruta?.costoVsTrmCop ?? null,
    rendimientoAnualPct: usdt ? (usdt.rendimientoAnualPct ?? 0) + (usdt.bonoCampanaPct ?? 0) : null, bonoCampanaPct: usdt?.bonoCampanaPct ?? null,
    insight: historial?.insights[0] ? { titulo: historial.insights[0].titulo, cifra: historial.insights[0].cifra } : null,
  };

  useEffect(() => { fin.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [mensajes]);
  useEffect(() => { setVozOk(!!crearReconocedor()); return () => rec.current?.stop(); }, []);

  const hablarEnVoz = (t: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    // Primero la voz de Milo (acentos de América Latina). Si no está configurada, la del navegador.
    fetch(`/api/voz?momento=recorrido&texto=${encodeURIComponent(t)}`)
      .then(async (res) => {
        if (res.status !== 200) throw new Error("sin voz propia");
        const audio = new Audio(URL.createObjectURL(await res.blob()));
        await audio.play();
      })
      .catch(() => {
        const u = new SpeechSynthesisUtterance(t);
        u.lang = "es-419";
        window.speechSynthesis.speak(u);
      });
  };

  const preguntar = async (q: string, enVoz = false) => {
    const limpio = q.trim();
    if (!limpio) return;

    // Primero la respuesta por palabras clave: sale al instante y es la que queda si el modelo no contesta.
    const rapida = responder(limpio, ctx);
    const antes = mensajes.map((m) => ({ de: m.de, texto: m.texto }));
    setMensajes((m) => [...m, { de: "yo", texto: limpio }, { de: "milo", texto: rapida.texto, cifra: rapida.cifra, accion: rapida.accion }]);
    setUltima(rapida);
    if (!enVoz) setModo("escribir");

    // Y en paralelo la del modelo: cuando llega, reemplaza la de arriba. Si falla, se queda la rápida.
    let r = rapida;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entrada: limpio, contexto: ctx, antes }),
      });
      if (res.ok) {
        const data = (await res.json()) as Respuesta;
        if (data?.texto) {
          r = data;
          setMensajes((m) => m.map((x, i) => (i === m.length - 1 ? { de: "milo", texto: data.texto, cifra: data.cifra, accion: data.accion } : x)));
          setUltima(data);
        }
      }
    } catch {
      // Sin red: se queda la respuesta rápida, que ya está en pantalla.
    }
    if (enVoz) hablarEnVoz(r.texto);
  };

  const ejecutar = (id: AccionId) => {
    cerrar();
    if (id === "plan") abrirPlan();
    else if (id === "historial" || id === "confianza" || id === "alcancias") ver(id);
    else irA(id === "dinero" ? "dinero" : "inicio");
  };

  const escuchar = () => {
    const r = crearReconocedor();
    if (!r) { setVozOk(false); return; }
    rec.current = r;
    r.lang = "es-CO";
    r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ""; setMensajes((m) => [...m, { de: "yo", texto: t }]); preguntar(t, true); };
    r.onend = () => setEscuchando(false);
    r.onerror = () => setEscuchando(false);
    setEscuchando(true);
    r.start();
  };

  const volver = () => { rec.current?.stop(); setModo(modo === "escribir" || modo === "hablar" ? "inicio" : "inicio"); };

  return (
    <div className="cel-hoja" role="dialog" aria-label="Habla con Milo">
      <div className="cel-hoja-top">
        {modo === "inicio" ? <span /> : <button className="b-atras" style={{ padding: 0 }} onClick={volver}><Icono n="atras" /> Volver</button>}
        <button className="cel-ico-btn" onClick={cerrar} aria-label="Cerrar"><Icono n="cerrar" /></button>
      </div>

      {modo === "inicio" && (
        <div className="cel-hoja-cuerpo">
          <MiloZona estado="hablando" quien="Milo" dice="Hola. ¿Cómo quieres que te ayude?" />
          <div className="p-modos">
            <button className="p-modo" onClick={() => { setModo("hablar"); }}><span className="p-i"><Ico n="microfono" tam={34} /></span><span><b>Hablar</b><small>Dime qué necesitas</small></span><Icono n="flecha" tam={18} /></button>
            <button className="p-modo" onClick={() => setModo("escribir")}><span className="p-i"><Ico n="chat" tam={34} /></span><span><b>Escribir</b><small>Pregúntame lo que quieras</small></span><Icono n="flecha" tam={18} /></button>
            <button className="p-modo" onClick={() => setModo("opciones")}><span className="p-i"><Ico n="cuadricula" tam={34} /></span><span><b>Opciones</b><small>Elige una acción</small></span><Icono n="flecha" tam={18} /></button>
          </div>
          <button className="cel-btn" onClick={() => { cerrar(); abrirPlan(); }}>Ver el plan de mi pago</button>
        </div>
      )}

      {modo === "opciones" && (
        <div className="cel-hoja-cuerpo">
          <h2 className="p-t">¿Qué quieres hacer?</h2>
          <div className="p-grid">
            {OPCIONES.map((o) => (
              <button key={o.t} className="p-opc" onClick={() => preguntar(o.q)}><Ico n={o.ico} tam={46} /><span>{o.t}</span></button>
            ))}
          </div>
        </div>
      )}

      {modo === "escribir" && (
        <div className="p-chat">
          <div className="p-hilo">
            <div className="p-cabeza"><MiloMini estado="hablando" /><span>Milo responde corto. Todo lo que mueve plata lo apruebas tú en Belo.</span></div>
            {mensajes.length === 0 && <p className="b-gris" style={{ textAlign: "center" }}>Escribe o toca una sugerencia.</p>}
            {mensajes.map((m, i) => (
              <div key={i} className={`p-burb ${m.de === "yo" ? "yo" : "mia"}`}>
                <p>{m.texto}</p>
                {m.cifra && <span className="p-cifra">{m.cifra}</span>}
                {m.accion && <button className="p-accion" onClick={() => ejecutar(m.accion!.id)}>{m.accion.etiqueta} <Icono n="flecha" tam={16} /></button>}
              </div>
            ))}
            <div ref={fin} />
          </div>
          <div className="p-sug">{SUGERENCIAS.map((s) => <button key={s} onClick={() => preguntar(s)}>{s}</button>)}</div>
          <form className="p-entrada" onSubmit={(e) => { e.preventDefault(); preguntar(texto); setTexto(""); }}>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe a Milo…" aria-label="Escribe a Milo" />
            <button type="submit" aria-label="Enviar" disabled={!texto.trim()}><Icono n="flecha" tam={22} /></button>
          </form>
        </div>
      )}

      {modo === "hablar" && (
        <div className="cel-hoja-cuerpo p-voz">
          <h2 className="p-t">{escuchando ? "Te escucho…" : "Toca y dime qué necesitas"}</h2>
          <button className={`p-mic ${escuchando ? "on" : ""}`} onClick={escuchar} aria-label="Hablar con Milo" disabled={!vozOk}><span className="p-ondas" /><Ico n="microfono" tam={46} /></button>
          {!vozOk && <p className="b-gris" style={{ textAlign: "center" }}>Este navegador no deja usar la voz. Escribe o usa las opciones.</p>}
          {ultima && <div className="p-burb mia"><p>{ultima.texto}</p>{ultima.cifra && <span className="p-cifra">{ultima.cifra}</span>}{ultima.accion && <button className="p-accion" onClick={() => ejecutar(ultima.accion!.id)}>{ultima.accion.etiqueta} <Icono n="flecha" tam={16} /></button>}</div>}
          <div className="p-sug" style={{ justifyContent: "center" }}>{SUGERENCIAS.slice(0, 3).map((s) => <button key={s} onClick={() => preguntar(s, true)}>{s}</button>)}</div>
        </div>
      )}
    </div>
  );
}
