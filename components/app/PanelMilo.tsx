"use client";

// El panel del agente: lo primero que se ve al tocar el botón del centro. Tres formas de hablar con Milo:
// Hablar (voz), Escribir (chat) u Opciones (botones). Respuestas cortas. Milo (el muñeco) viene de MiloSlot: lo diseña Diego.
// Las respuestas salen de lib/agente-chat.ts (puerto de Santiago D). El plan del pago sigue en SheetMilo.
import { useEffect, useRef, useState } from "react";
import { responder, SUGERENCIAS, type AccionId, type ContextoChat, type Respuesta } from "@/lib/agente-chat";
import type { EventoOrquestado } from "@/lib/orquestador";
import { POR_QUE_NO_OIGO, useEscucha } from "@/components/milo/useEscucha";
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

// El oído vive en useEscucha: graba con MediaRecorder y transcribe con Whisper en el servidor.
// Antes se usaba el reconocimiento del navegador, que solo existe en Chrome y Edge y falla en Brave.

export function PanelMilo({ plan, cuenta, historial, cerrar, abrirPlan, irA, ver }: Props) {
  const [modo, setModo] = useState<Modo>("inicio");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  /** Milo está diciendo algo en voz alta. Mientras tanto se le puede interrumpir. */
  const [hablando, setHablando] = useState(false);
  /** Pensando la respuesta: el hueco entre que la persona calla y Milo contesta. */
  const [pensando, setPensando] = useState(false);
  const [ultima, setUltima] = useState<Respuesta | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  // El oído: graba y transcribe con Whisper. Funciona en cualquier navegador, no solo Chrome y Edge.
  const oido = useEscucha();
  const escuchando = oido.escuchando;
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
    // Al cerrar el panel: nada de micrófono abierto ni audio sonando por detrás.
    return () => {
      conversando.current = false;
      oido.soltar();
      window.speechSynthesis.cancel();
    };
    // Solo al desmontar: `oido.soltar` es estable y volver a correr esto cerraría el micrófono en uso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hablarEnVoz = (t: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // Cortar lo que esté sonando antes de empezar otra cosa: dos audios a la vez se pisan y no se entiende nada.
    window.speechSynthesis.cancel();
    sonando.current?.pause();
    sonando.current = null;
    setHablando(true);
    // Primero la voz de Milo (acentos de América Latina). Si no está configurada, la del navegador.
    // La promesa se resuelve cuando Milo calló: si no, se oye a sí mismo y no para.
    // El <audio> pide la url él mismo y empieza a sonar con los primeros bytes, sin esperar el
    // archivo entero. Con fetch + blob habría que descargarlo completo antes de oír nada.
    return new Promise<void>((listo, falla) => {
      const audio = new Audio(`/api/voz?momento=recorrido&texto=${encodeURIComponent(t)}`);
      sonando.current = audio;
      const terminar = () => {
        sonando.current = null;
        listo();
      };
      audio.onended = terminar;
      audio.onpause = terminar; // lo interrumpieron
      audio.onerror = () => {
        sonando.current = null;
        falla(new Error("sin voz propia"));
      };
      audio.play().catch(falla);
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

    const rapida = responder(limpio, ctx);
    const antes = mensajes.map((m) => ({ de: m.de, texto: m.texto }));

    // Por escrito, la respuesta por palabras clave sale al instante y la del modelo la reemplaza.
    // Hablando NO: si se mostrara, se oirían las dos encima. Milo dice una sola cosa.
    setMensajes((m) =>
      enVoz
        ? [...m, { de: "yo", texto: limpio }]
        : [...m, { de: "yo", texto: limpio }, { de: "milo", texto: rapida.texto, cifra: rapida.cifra, accion: rapida.accion }],
    );
    if (!enVoz) {
      setUltima(rapida);
      setModo("escribir");
    }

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
          const suyo = { de: "milo" as const, texto: data.texto, cifra: data.cifra, accion: data.accion };
          // Por escrito reemplaza la rápida; hablando se agrega, porque no se mostró ninguna.
          setMensajes((m) => (enVoz ? [...m, suyo] : m.map((x, i) => (i === m.length - 1 ? suyo : x))));
          setUltima(data);
        }
      }
    } catch {
      // Sin red: se queda la respuesta rápida por escrito; hablando, se usa igual más abajo.
    }
    setPensando(false);

    // Hablando y el modelo no contestó: recién aquí se muestra la rápida, para que diga algo.
    if (enVoz && r === rapida) {
      setMensajes((m) => [...m, { de: "milo", texto: rapida.texto, cifra: rapida.cifra, accion: rapida.accion }]);
      setUltima(rapida);
    }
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
      oido.parar();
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

  /** Abre el micrófono, espera a que la persona termine de hablar y le pasa lo dicho a Milo. */
  const escuchar = async () => {
    const r = await oido.escuchar();

    if (r.texto) {
      preguntar(r.texto, true);
      return;
    }

    // Un silencio no es un fallo: en una conversación seguida, Milo simplemente vuelve a esperar.
    if (r.fallo === "nada-que-oir" && conversando.current) {
      escuchar();
      return;
    }

    conversando.current = false;
    // Sin esto el botón se apaga y nadie sabe por qué: lo más común es que falte el permiso.
    setMensajes((m) => [...m, { de: "milo", texto: POR_QUE_NO_OIGO[r.fallo ?? "no-pude-oir"] }]);
    setModo("escribir");
  };

  const volver = () => {
    // Salir corta la conversación: ni micrófono abierto ni audio sonando de fondo.
    conversando.current = false;
    oido.soltar();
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
            {escuchando
              ? "Te escucho…"
              : oido.transcribiendo
                ? "Entendiendo…"
                : pensando
                  ? "Miro las cifras…"
                  : hablando
                    ? "Hablando"
                    : ultima
                      ? "Toca para seguir"
                      : "Un momento…"}
          </h2>
          <button
            className={`p-mic ${escuchando ? "on" : ""} ${hablando ? "cortable" : ""}`}
            onClick={alternarMicrofono}
            aria-label={hablando ? "Interrumpir a Milo" : escuchando ? "Dejar de hablar" : "Hablar con Milo"}
            disabled={oido.transcribiendo}
          >
            <span className="p-ondas" />
            <Ico n="microfono" tam={46} />
          </button>
          {!escuchando && !oido.transcribiendo && !ultima && (
            <p className="b-gris" style={{ textAlign: "center" }}>
              La primera vez el navegador pide permiso para el micrófono.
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
