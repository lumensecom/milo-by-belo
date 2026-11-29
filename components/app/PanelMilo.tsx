"use client";

// El panel del agente: lo primero que se ve al tocar el botón del centro. Tres formas de hablar con Milo:
// Hablar (voz), Escribir (chat) u Opciones (botones). Respuestas cortas. Milo (el muñeco) viene de MiloSlot: lo diseña Diego.
// Las respuestas salen de lib/agente-chat.ts (puerto de Santiago D). El plan del pago sigue en SheetMilo.
import { useEffect, useRef, useState } from "react";
import { responder, SUGERENCIAS, type AccionId, type ContextoChat, type Respuesta } from "@/lib/agente-chat";
import type { EventoOrquestado } from "@/lib/orquestador";
import type { ResultadoPlan } from "@/lib/plan";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { HistorialDatos, Superpuesta, Tab } from "./pantallas";
import { MiloMini, MiloZona } from "./MiloSlot";
import { Ico, type NombreIco } from "./iconos";
import { Icono } from "./ui";

type Modo = "inicio" | "opciones" | "escribir" | "hablar" | "hallazgos";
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
type Reconocedor = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null; start: () => void; stop: () => void };

/** Por qué no se pudo oír, en palabras de persona. El navegador lo dice con códigos. */
const POR_QUE_NO_OIGO: Record<string, string> = {
  "not-allowed": "No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.",
  "service-not-allowed": "No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.",
  "no-speech": "No alcancé a oír nada. Prueba otra vez y habla cerca del micrófono.",
  "audio-capture": "No encuentro un micrófono conectado.",
  // «network» casi nunca es la conexión: este navegador no llega al servicio que transcribe la voz.
  // Pasa en Brave y en los Chromium sin las claves de Google.
  network: "Este navegador no me deja oírte. Funciona en Chrome o Edge; mientras tanto, escríbeme.",
  aborted: "Se cortó la grabación. Prueba otra vez.",
};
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
  /** Milo está diciendo algo en voz alta. Mientras tanto se le puede interrumpir. */
  const [hablando, setHablando] = useState(false);
  /** Pensando la respuesta: el hueco entre que la persona calla y Milo contesta. */
  const [pensando, setPensando] = useState(false);
  const [vozOk, setVozOk] = useState(true);
  const [ultima, setUltima] = useState<Respuesta | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const rec = useRef<Reconocedor | null>(null);
  /** Mientras esté en true, Milo vuelve a escuchar solo después de cada respuesta. Se apaga al salir o al tocar el micrófono. */
  const conversando = useRef(false);
  /** El audio que Milo está diciendo ahora, para poder cortarlo si la persona lo interrumpe. */
  const sonando = useRef<HTMLAudioElement | null>(null);
  /** Lo que los ocho agentes encontraron al abrir el panel, ya pasado por la capa de reglas. */
  const [hallazgos, setHallazgos] = useState<EventoOrquestado[] | null>(null);

  const d = plan?.decision ?? null;
  const usdt = cuenta?.saldos.find((s) => s.moneda === "USDT");
  const ctx: ContextoChat = {
    pagoUsd: d?.plan.pagoUsd ?? 0, aPesosUsd: d?.plan.aPesosUsd ?? 0, impuestosUsd: d?.plan.impuestosUsd ?? 0, libresUsd: d?.plan.libresUsd ?? 0,
    compra: plan?.precioBelo?.compra ?? null, trm: plan?.trm.valor ?? null, costoCop: d?.ruta?.costoVsTrmCop ?? null,
    rendimientoAnualPct: usdt ? (usdt.rendimientoAnualPct ?? 0) + (usdt.bonoCampanaPct ?? 0) : null, bonoCampanaPct: usdt?.bonoCampanaPct ?? null,
    insight: historial?.insights[0] ? { titulo: historial.insights[0].titulo, cifra: historial.insights[0].cifra } : null,
  };

  useEffect(() => { fin.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [mensajes]);
  // Al abrir el panel, Milo no espera a que le pregunten: corre a sus ocho agentes y mira qué hay.
  // Lo que traen ya pasó por la capa de reglas, así que lo que llega aquí es lo que se puede mostrar.
  useEffect(() => {
    let vivo = true;
    fetch("/api/orquestar")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { eventos?: EventoOrquestado[] } | null) => {
        if (vivo && d?.eventos?.length) setHallazgos(d.eventos);
      })
      .catch(() => {
        // Sin agentes, el panel sigue igual: saluda y espera. No se rompe nada.
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    setVozOk(!!crearReconocedor());
    // Al cerrar el panel: nada de micrófono abierto ni audio sonando por detrás.
    return () => {
      conversando.current = false;
      rec.current?.stop();
      window.speechSynthesis.cancel();
    };
  }, []);

  const hablarEnVoz = (t: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setHablando(true);
    // Primero la voz de Milo (acentos de América Latina). Si no está configurada, la del navegador.
    // La promesa se resuelve cuando Milo calló: si no, se oye a sí mismo y no para.
    return fetch(`/api/voz?momento=recorrido&texto=${encodeURIComponent(t)}`)
      .then(async (res) => {
        if (res.status !== 200) throw new Error("sin voz propia");
        const audio = new Audio(URL.createObjectURL(await res.blob()));
        sonando.current = audio;
        await audio.play();
        await new Promise<void>((listo) => {
          audio.onended = () => listo();
          audio.onerror = () => listo();
          audio.onpause = () => listo(); // lo interrumpieron
        });
        sonando.current = null;
      })
      .catch(
        () =>
          new Promise<void>((listo) => {
            const u = new SpeechSynthesisUtterance(t);
            u.lang = "es-419";
            u.onend = () => listo();
            u.onerror = () => listo();
            window.speechSynthesis.speak(u);
          }),
      )
      .finally(() => setHablando(false));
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
    setPensando(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Los hallazgos van también: así Milo contesta sabiendo lo que sus agentes ya vieron,
        // en vez de volver a preguntarlo o ignorarlo.
        body: JSON.stringify({ entrada: limpio, contexto: ctx, antes, hallazgos: hallazgos ?? [] }),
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
    setPensando(false);
    if (enVoz) {
      await hablarEnVoz(r.texto);
      // Milo ya calló: vuelve a escuchar, salvo que la persona haya salido o cortado.
      if (conversando.current) escuchar();
    }
  };

  /** Lo más urgente que encontraron los agentes. El orquestador ya los ordenó por prioridad. */
  const loPrimero = hallazgos?.[0] ?? null;

  /** Entrar a «Hablar»: Milo saluda y, apenas calla, empieza a escuchar. No hay que tocar el micrófono. */
  const empezarAHablar = async () => {
    setModo("hablar");
    conversando.current = true;
    // Si los agentes encontraron algo, Milo abre con eso en vez de un saludo vacío: eso es tener iniciativa.
    // Si no, corto a propósito: cada sílaba aquí es tiempo que la persona espera antes de poder hablar.
    const saludo = loPrimero ? `${loPrimero.mensaje} ¿Qué quieres hacer?` : "Te escucho.";
    setMensajes((m) => [...m, { de: "milo", texto: saludo }]);
    await hablarEnVoz(saludo);
    if (conversando.current) escuchar();
  };

  /**
   * El botón del micrófono hace tres cosas según el momento:
   * - Milo está hablando → lo corta y escucha ya. Interrumpir es lo más parecido a hablar con alguien.
   * - Está escuchando    → para la conversación.
   * - Está en pausa      → la retoma.
   */
  const alternarMicrofono = () => {
    if (hablando) {
      sonando.current?.pause();
      window.speechSynthesis.cancel();
      conversando.current = true;
      setHablando(false);
      escuchar();
      return;
    }
    if (escuchando) {
      conversando.current = false;
      rec.current?.stop();
      return;
    }
    conversando.current = true;
    escuchar();
  };

  const ejecutar = (id: AccionId) => {
    cerrar();
    if (id === "plan") abrirPlan();
    else if (id === "historial" || id === "confianza" || id === "alcancias") ver(id);
    else irA(id === "dinero" ? "dinero" : "inicio");
  };

  const escuchar = () => {
    const r = crearReconocedor();
    // Solo Chrome y Edge tienen reconocimiento de voz. En los demás, a escribir.
    if (!r) { setVozOk(false); return; }
    rec.current = r;
    r.lang = "es-CO";
    r.interimResults = false;
    // `preguntar` ya agrega lo dicho al hilo: aquí no se agrega de nuevo o sale dos veces.
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ""; if (t.trim()) preguntar(t, true); };
    r.onend = () => setEscuchando(false);
    r.onerror = (e) => {
      setEscuchando(false);
      const codigo = e?.error ?? "";
      // Un silencio no es un fallo: en una conversación seguida, Milo simplemente sigue esperando.
      if (codigo === "no-speech" && conversando.current) {
        escuchar();
        return;
      }
      conversando.current = false;
      // Sin esto el botón se apaga y nadie sabe por qué: lo más común es que falte el permiso.
      setMensajes((m) => [...m, { de: "milo", texto: POR_QUE_NO_OIGO[codigo] ?? "No pude oírte. Prueba otra vez o escríbeme." }]);
      setModo("escribir");
    };
    setEscuchando(true);
    try {
      r.start();
    } catch {
      // Ya estaba escuchando: no es un error que valga contarle a nadie.
      setEscuchando(false);
    }
  };

  const volver = () => {
    // Salir corta la conversación: ni micrófono abierto ni audio sonando de fondo.
    conversando.current = false;
    rec.current?.stop();
    window.speechSynthesis.cancel();
    setModo("inicio");
  };

  return (
    <div className="cel-hoja" role="dialog" aria-label="Habla con Milo">
      <div className="cel-hoja-top">
        {modo === "inicio" ? <span /> : <button className="b-atras" style={{ padding: 0 }} onClick={volver}><Icono n="atras" /> Volver</button>}
        <button className="cel-ico-btn" onClick={cerrar} aria-label="Cerrar"><Icono n="cerrar" /></button>
      </div>

      {modo === "inicio" && (
        <div className="cel-hoja-cuerpo">
          <MiloZona
            estado={loPrimero ? (loPrimero.tipo === "alerta" ? "alerta" : loPrimero.tipo === "oportunidad" ? "hoy-conviene" : "hablando") : "hablando"}
            quien="Milo"
            dice={loPrimero?.mensaje ?? "Hola. ¿Cómo quieres que te ayude?"}
          />
          {loPrimero?.cifra && <div className="p-cifra" style={{ alignSelf: "center" }}>{loPrimero.cifra}</div>}
          {hallazgos && hallazgos.length > 1 && (
            <button className="p-accion" style={{ alignSelf: "center" }} onClick={() => setModo("hallazgos")}>
              Ver lo demás que encontré ({hallazgos.length - 1}) <Icono n="flecha" tam={16} />
            </button>
          )}
          <div className="p-modos">
            <button className="p-modo" onClick={empezarAHablar}><span className="p-i"><Ico n="microfono" tam={34} /></span><span><b>Hablar</b><small>Te saludo y te escucho</small></span><Icono n="flecha" tam={18} /></button>
            <button className="p-modo" onClick={() => setModo("escribir")}><span className="p-i"><Ico n="chat" tam={34} /></span><span><b>Escribir</b><small>Pregúntame lo que quieras</small></span><Icono n="flecha" tam={18} /></button>
            <button className="p-modo" onClick={() => setModo("opciones")}><span className="p-i"><Ico n="cuadricula" tam={34} /></span><span><b>Opciones</b><small>Elige una acción</small></span><Icono n="flecha" tam={18} /></button>
          </div>
          <button className="cel-btn" onClick={() => { cerrar(); abrirPlan(); }}>Ver el plan de mi pago</button>
        </div>
      )}

      {modo === "hallazgos" && (
        <div className="cel-hoja-cuerpo">
          <h2 className="p-t">Esto encontré</h2>
          <div className="p-hilo">
            {(hallazgos ?? []).map((e, i) => (
              <div key={i} className="p-burb mia">
                <p>{e.mensaje}</p>
                {e.cifra && <span className="p-cifra">{e.cifra}</span>}
              </div>
            ))}
          </div>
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
          <h2 className="p-t">
            {escuchando ? "Te escucho…" : pensando ? "Miro las cifras…" : hablando ? "Hablando" : ultima ? "Toca para seguir" : "Un momento…"}
          </h2>
          <button
            className={`p-mic ${escuchando ? "on" : ""} ${hablando ? "cortable" : ""}`}
            onClick={alternarMicrofono}
            aria-label={hablando ? "Interrumpir a Milo" : escuchando ? "Dejar de hablar" : "Hablar con Milo"}
            disabled={!vozOk}
          >
            <span className="p-ondas" />
            <Ico n="microfono" tam={46} />
          </button>
          {!vozOk && <p className="b-gris" style={{ textAlign: "center" }}>Este navegador no deja usar la voz. Escribe o usa las opciones.</p>}
          {vozOk && !escuchando && !ultima && (
            <p className="b-gris" style={{ textAlign: "center" }}>
              La primera vez el navegador pide permiso para el micrófono. Oírte solo funciona en Chrome y Edge;
              en otros navegadores, escríbeme.
            </p>
          )}
          {escuchando && (
            <p className="b-gris" style={{ textAlign: "center" }}>
              Habla cuando quieras. Respondo y vuelvo a escuchar; toca el micrófono para parar.
            </p>
          )}
          {hablando && (
            <p className="b-gris" style={{ textAlign: "center" }}>
              Toca el micrófono para interrumpirme.
            </p>
          )}
          {ultima && <div className="p-burb mia"><p>{ultima.texto}</p>{ultima.cifra && <span className="p-cifra">{ultima.cifra}</span>}{ultima.accion && <button className="p-accion" onClick={() => ejecutar(ultima.accion!.id)}>{ultima.accion.etiqueta} <Icono n="flecha" tam={16} /></button>}</div>}
          <div className="p-sug" style={{ justifyContent: "center" }}>{SUGERENCIAS.slice(0, 3).map((s) => <button key={s} onClick={() => preguntar(s, true)}>{s}</button>)}</div>
        </div>
      )}
    </div>
  );
}
