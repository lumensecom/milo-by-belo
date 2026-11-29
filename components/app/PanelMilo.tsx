"use client";

// El panel del agente: lo primero que se ve al tocar el botón del centro. Tres formas de hablar con Milo:
// Hablar (voz), Escribir (chat) u Opciones (botones). Respuestas cortas. Milo (el muñeco) viene de MiloSlot: lo diseña Diego.
// Las respuestas salen de lib/agente-chat.ts (puerto de Santiago D). El plan del pago sigue en SheetMilo.
import { useEffect, useRef, useState } from "react";
import { NO_ENTENDI, responder, SIN_MODELO, SUGERENCIAS, type AccionId, type ContextoChat, type Respuesta } from "@/lib/agente-chat";
import type { EventoOrquestado } from "@/lib/orquestador";
import { POR_QUE_NO_OIGO, useEscucha } from "@/components/milo/useEscucha";
import type { ResultadoPlan } from "@/lib/plan";
import type { CotizacionSwap, CuentaBelo } from "@/lib/puertos/tipos";
import { armarVisualPrediccion, armarVisualTrm, visualPedido, type Punto, type Visual } from "@/lib/visual-chat";
import { mensajePrediccion } from "@/lib/mensaje-prediccion";
import { VisualMilo } from "./VisualMilo";
import { preguntaDeMonto, esConfirmacion, esNegacion, mensajeConfirmada, mensajeCotizacion, mensajeFinal, montoACotizar, pideCotizar, PREGUNTA_MONTO, TEXTO_CANCELADA, TEXTO_SIN_NOTICIA, TEXTO_VENCIDA } from "@/lib/cotizacion-chat";
import type { HistorialDatos, Superpuesta, Tab } from "./pantallas";
import { MiloMini, MiloZona } from "./MiloSlot";
import { useMiloVariado } from "./useMiloVariado";
import type { EstadoMilo } from "@/components/milo/Milo";
import { caraPorTema, REPERTORIO_CHAT, REPERTORIO_MENU, STICKER_OPCION } from "@/lib/milo-cara";
import { Ico, type NombreIco } from "./iconos";
import { Icono } from "./ui";

/** «hablar» es la casa de Milo: el panel abre ahí. Los demás son salidas, no el menú principal. */
type Modo = "hablar" | "escribir" | "opciones" | "hallazgos";

/**
 * Lo primero que dice Milo apenas la persona termina de hablar, mientras entiende y piensa. Entre que se
 * calla y Milo contesta pasan ~3 s, y en voz el silencio se siente como si estuviera colgado: un «mmm» o un
 * «déjame ver» avisa que escuchó. Son archivos ya generados (public/milo/voz): suenan al instante y no
 * gastan créditos de voz. Duran ~1 s a propósito: más largos se pisarían con la respuesta.
 */
const MULETILLAS = ["/milo/voz/dejame-ver.mp3", "/milo/voz/mmm.mp3", "/milo/voz/veamos.mp3"];
/** Lo que Milo dice y, si la pregunta lo pide, lo que muestra: una tarjeta de cotización o una gráfica. */
type RespuestaVisual = Respuesta & { visual?: Visual; hablado?: string };
type Mensaje = { de: "yo" | "milo"; texto: string; cifra?: string; accion?: Respuesta["accion"]; visual?: Visual };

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
  // Milo es un asistente de voz: abre hablando, no con un menú. Escribir y Opciones quedan
  // en la esquina por si el micrófono falla.
  const [modo, setModo] = useState<Modo>("hablar");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  /** Milo está diciendo algo en voz alta. Mientras tanto se le puede interrumpir. */
  const [hablando, setHablando] = useState(false);
  /** Pensando la respuesta: el hueco entre que la persona calla y Milo contesta. */
  const [pensando, setPensando] = useState(false);
  const [ultima, setUltima] = useState<RespuestaVisual | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  // El oído: graba y transcribe con Whisper. Funciona en cualquier navegador, no solo Chrome y Edge.
  const oido = useEscucha();
  const escuchando = oido.escuchando;
  /** Mientras esté en true, Milo vuelve a escuchar solo después de cada respuesta. Se apaga al salir o al tocar el micrófono. */
  const conversando = useRef(false);
  /** El audio que Milo está diciendo ahora, para poder cortarlo si la persona lo interrumpe. */
  const sonando = useRef<HTMLAudioElement | null>(null);
  /**
   * Sube cada vez que Milo se calla de golpe (cerrar, volver, irse a otra pantalla). Lo que estaba en vuelo
   * —una transcripción, la respuesta del modelo— mira si sigue siendo de su sesión antes de hablar. Sin esto,
   * callar corta lo que suena pero no lo que viene en camino, y Milo contesta desde un panel ya cerrado.
   */
  const sesion = useRef(0);
  /**
   * Hay una grabación abierta. Sin esto, dos caminos que piden escuchar a la vez abrían dos micrófonos:
   * tu toque para interrumpir a Milo, y la respuesta que esperaba a que Milo callara (el audio se pausa, ella
   * despierta y también pide escuchar). Los dos grababan lo mismo y Milo te entendía dos veces.
   */
  const escuchandoYa = useRef(false);
  /** Cuál es la última voz que se pidió. La que se pausó para dar paso a otra no debe apagar el «hablando» de la nueva. */
  const vozActual = useRef(0);
  /** Lo último que se le preguntó y cuándo: el mismo mensaje llegando dos veces seguidas es un doble disparo, no dos preguntas. */
  const ultimaPregunta = useRef({ texto: "", cuando: 0 });
  /** Las muletillas ya cargadas, para que suenen sin esperar a descargarse. */
  const muletillas = useRef<HTMLAudioElement[]>([]);
  const ultimaMuletilla = useRef(-1);
  /** La cotización que Milo acaba de decir y espera un sí o un no. Cualquier otra cosa que se diga la deja sin efecto. */
  const cotizacionPendiente = useRef<CotizacionSwap | null>(null);
  /** Cambia al cerrar el panel: el seguimiento de una aprobación en Belo se detiene con él. */
  const seguimiento = useRef(0);
  useEffect(() => () => { seguimiento.current += 1; }, []);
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
  // Al abrir el panel, Milo no espera a que le pregunten: corre a sus ocho agentes, cuenta lo que
  // encontró y recién ahí escucha. Lo que traen ya pasó por la capa de reglas.
  useEffect(() => {
    let vivo = true;
    // Milo saluda YA, sin esperar a los agentes: hacerlo esperar era casi un segundo de silencio
    // antes de que dijera nada. Los agentes corren por detrás y lo que encuentran queda a mano.
    abrirHablando();
    fetch("/api/orquestar")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { eventos?: EventoOrquestado[] } | null) => {
        if (vivo && d?.eventos?.length) setHallazgos(d.eventos);
      })
      .catch(() => {
        // Sin agentes, Milo conversa igual.
      });
    return () => {
      vivo = false;
    };
    // Solo al abrir el panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Al cerrar el panel: nada de micrófono abierto ni audio sonando por detrás.
    return () => callarTodo();
    // Solo al desmontar: `callarTodo` no cambia y volver a correr esto cortaría a Milo en mitad de una frase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hablarEnVoz = (t: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // Cortar lo que esté sonando antes de empezar otra cosa: dos audios a la vez se pisan y no se entiende nada.
    window.speechSynthesis.cancel();
    sonando.current?.pause();
    sonando.current = null;
    const mia = sesion.current;
    const miVoz = ++vozActual.current;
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
            // Si lo cortaron (cerrar, volver), el audio «falla» con AbortError y caería aquí: sin esta
            // guarda, la voz del navegador hablaría justo después de que la persona pidió silencio.
            if (mia !== sesion.current) return listo();
            const u = new SpeechSynthesisUtterance(t);
            u.lang = "es-419";
            u.onend = () => listo();
            u.onerror = () => listo();
            window.speechSynthesis.speak(u);
          }),
      )
      // Solo apaga el «hablando» si esta sigue siendo la última voz: una vieja, al pausarse para dar paso a otra,
      // terminaba DESPUÉS de que la nueva lo encendiera y lo apagaba mientras la nueva seguía sonando.
      .finally(() => {
        if (miVoz === vozActual.current) setHablando(false);
      });
  };

  const puntosTrm = useRef<Punto[] | null>(null);

  /** Los datos de la gráfica que pidió la pregunta. Reales (la TRM y la prueba del modelo); si algo tarda más de 4 s o falla, no hay gráfica y Milo igual contesta. */
  const cargarVisual = (tipo: "trm" | "prediccion"): Promise<Visual | null> => {
    const traer = async (): Promise<Visual | null> => {
      try {
        if (!puntosTrm.current) {
          const r = await fetch("/api/trm");
          if (!r.ok) return null;
          puntosTrm.current = ((await r.json()).puntos ?? []) as Punto[];
        }
        const puntos = puntosTrm.current;
        if (puntos.length < 2) return null;
        if (tipo === "trm") return armarVisualTrm(puntos);
        const p = await fetch("/api/prediccion");
        if (!p.ok) return null;
        const j = await p.json();
        return j?.prediccion && j?.evaluacion ? armarVisualPrediccion(puntos, j.prediccion, j.evaluacion) : null;
      } catch {
        return null;
      }
    };
    return Promise.race([traer(), new Promise<null>((ok) => setTimeout(() => ok(null), 4000))]);
  };

  /** «¿Qué va a pasar con el dólar?»: el modelo de predicción, con su gráfica y su prueba. Dicho por el código, con las cifras de la prueba. */
  const predecirPorCodigo = async (limpio: string, enVoz: boolean, mia: number) => {
    setMensajes((m) => [...m, { de: "yo", texto: limpio }]);
    if (!enVoz) setModo("escribir");
    setPensando(true);
    const visual = await cargarVisual("prediccion");
    setPensando(false);
    if (mia !== sesion.current) return;
    const r: RespuestaVisual =
      visual?.tipo === "prediccion"
        ? { texto: mensajePrediccion(visual.direccion, visual.dias, visual.aciertoPct, visual.referenciaPct, visual.usable), visual }
        : { texto: "Ahora no pude leer el modelo. Intenta de nuevo en un momento." };
    setMensajes((m) => [...m, { de: "milo", texto: r.texto, visual: r.visual }]);
    setUltima(r);
    if (enVoz) {
      await hablarEnVoz(r.texto);
      if (conversando.current) escuchar();
    }
  };

  /** Dice un texto fijo (sin modelo) como respuesta a lo que la persona dijo. */
  const decirFijo = async (limpio: string, texto: string, enVoz: boolean, mia: number) => {
    setMensajes((m) => [...m, { de: "yo", texto: limpio }, { de: "milo", texto }]);
    setUltima({ texto });
    if (!enVoz) setModo("escribir");
    if (mia !== sesion.current) return;
    if (enVoz) {
      await hablarEnVoz(texto);
      if (conversando.current) escuchar();
    }
  };

  /** Un aviso que llega solo (cómo terminó la aprobación): se escribe siempre y se dice solo si Milo no está oyendo a la persona. */
  const avisar = (texto: string) => {
    setMensajes((m) => [...m, { de: "milo", texto }]);
    setUltima({ texto });
    if (conversando.current && !escuchandoYa.current) void hablarEnVoz(texto);
  };

  /** El sí a «¿la dejo lista?»: deja la operación esperando la aprobación en Belo y sigue cómo termina. Milo nunca aprueba. */
  const confirmarPorCodigo = async (cot: CotizacionSwap, limpio: string, enVoz: boolean, mia: number) => {
    // Una cotización dura 15 minutos; vencida no se manda a Belo.
    if (Date.parse(cot.venceEn) <= Date.now()) return decirFijo(limpio, TEXTO_VENCIDA, enVoz, mia);
    const demo = cot.origen !== "mcp";
    setMensajes((m) => [...m, { de: "yo", texto: limpio }]);
    if (!enVoz) setModo("escribir");
    setPensando(true);
    let r: Respuesta;
    let idOperacion = cot.id;
    let siguiendo = false;
    try {
      const res = await fetch("/api/confirmar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cot.id }) });
      const j = await res.json();
      if (!res.ok) r = { texto: typeof j?.error === "string" ? j.error : "No pude dejar la operación lista. Revisa tu app de Belo." };
      else if (j.estado === "vencida") r = { texto: TEXTO_VENCIDA };
      else {
        idOperacion = typeof j.id === "string" ? j.id : cot.id;
        r = { texto: mensajeConfirmada(demo) };
        siguiendo = true;
      }
    } catch {
      r = { texto: "No pude dejar la operación lista. Revisa tu app de Belo antes de intentar de nuevo." };
    }
    setPensando(false);
    if (mia !== sesion.current) return;
    setMensajes((m) => [...m, { de: "milo", texto: r.texto }]);
    setUltima(r);
    if (siguiendo) void seguirOperacion(cot, idOperacion, demo);
    if (enVoz) {
      await hablarEnVoz(r.texto);
      if (conversando.current) escuchar();
    }
  };

  /** Pregunta cada pocos segundos cómo va la operación hasta que termine, o hasta que se cierre el panel o se acabe el tiempo. */
  const seguirOperacion = async (cot: CotizacionSwap, idOperacion: string, demo: boolean) => {
    const mio = seguimiento.current;
    const cada = demo ? 1000 : 3000;
    const hasta = Date.now() + (demo ? 30_000 : 6 * 60_000);
    while (Date.now() < hasta) {
      await new Promise((ok) => setTimeout(ok, cada));
      if (mio !== seguimiento.current) return;
      try {
        const res = await fetch("/api/confirmar?id=" + encodeURIComponent(idOperacion));
        const j = await res.json();
        if (res.ok && (j.estado === "exitosa" || j.estado === "fallida" || j.estado === "vencida")) {
          avisar(mensajeFinal(j.estado, cot));
          return;
        }
      } catch {
        // Sin red un momento: se vuelve a preguntar.
      }
    }
    if (mio === seguimiento.current) avisar(TEXTO_SIN_NOTICIA);
  };

  /** «Cotízame 200 dólares»: pide la cotización al puerto de Belo y Milo la dice con las cifras que devolvió, sin pasar por el modelo. */
  const cotizarPorCodigo = async (limpio: string, enVoz: boolean, mia: number) => {
    setMensajes((m) => [...m, { de: "yo", texto: limpio }]);
    if (!enVoz) setModo("escribir");
    const monto = montoACotizar(limpio);
    let r: RespuestaVisual = { texto: preguntaDeMonto(limpio) };
    if (monto !== null) {
      setPensando(true);
      try {
        const res = await fetch("/api/cotizar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usd: monto }) });
        const j = await res.json();
        if (res.ok) {
          const dicho = mensajeCotizacion(j as CotizacionSwap, ctx.trm);
          r = { texto: dicho.texto, hablado: dicho.hablado, cifra: dicho.cifra, visual: { tipo: "cotizacion", cot: j as CotizacionSwap, trm: ctx.trm } };
          cotizacionPendiente.current = j as CotizacionSwap;
        } else {
          r = { texto: typeof j?.error === "string" ? j.error : "No pude pedir la cotización ahora. Intenta de nuevo." };
        }
      } catch {
        r = { texto: "No pude pedir la cotización ahora. Intenta de nuevo en un momento." };
      }
      setPensando(false);
    }
    // La persona se fue mientras se pedía: la respuesta llega a un panel cerrado y no se dice.
    if (mia !== sesion.current) return;
    setMensajes((m) => [...m, { de: "milo", texto: r.texto, cifra: r.cifra, accion: r.accion, visual: r.visual }]);
    setUltima(r);
    if (enVoz) {
      await hablarEnVoz(r.hablado ?? r.texto);
      if (conversando.current) escuchar();
    }
  };

  const preguntar = async (q: string, enVoz = false) => {
    const limpio = q.trim();
    if (!limpio) return;

    // El mismo mensaje dos veces en menos de 2 s es un doble disparo (dos grabaciones, un doble toque), no dos preguntas.
    const ahora = Date.now();
    if (ultimaPregunta.current.texto === limpio && ahora - ultimaPregunta.current.cuando < 2000) return;
    ultimaPregunta.current = { texto: limpio, cuando: ahora };

    const mia = sesion.current;
    // Milo acaba de preguntar «¿la dejo lista?»: un sí la deja esperando la aprobación en Belo, un no la descarta, y cualquier otra cosa
    // la deja sin efecto. Nunca se confirma por suposición.
    const pendiente = cotizacionPendiente.current;
    cotizacionPendiente.current = null;
    if (pendiente && esConfirmacion(limpio)) return confirmarPorCodigo(pendiente, limpio, enVoz, mia);
    if (pendiente && esNegacion(limpio)) return decirFijo(limpio, TEXTO_CANCELADA, enVoz, mia);
    // Pedir una cotización no es una conversación: se lee del puerto de Belo y se dice tal cual. No pasa por el modelo.
    if (pideCotizar(limpio)) return cotizarPorCodigo(limpio, enVoz, mia);
    // Preguntar por el futuro tampoco es una conversación: lo dice el código, con la prueba del modelo a la vista. El modelo de lenguaje no opina.
    if (visualPedido(limpio) === "prediccion") return predecirPorCodigo(limpio, enVoz, mia);
    const respuestaRapida = responder(limpio, ctx);
    // Si ninguna palabra clave encaja, eso no es una respuesta: mostrarlo parece que Milo solo entiende opciones, y el modelo conversa libre.
    // Se espera al modelo con «escribiendo…»; si no contesta, se dice la verdad (SIN_MODELO) y no un «no te entendí».
    const generica = respuestaRapida.texto === NO_ENTENDI;
    const rapida: RespuestaVisual = generica ? { texto: SIN_MODELO } : respuestaRapida;
    const mostrarRapida = !enVoz && !generica;
    const antes = mensajes.map((m) => ({ de: m.de, texto: m.texto }));

    // Por escrito, la respuesta por palabras clave sale al instante y la del modelo la reemplaza.
    // Hablando NO: si se mostrara, se oirían las dos encima. Milo dice una sola cosa.
    setMensajes((m) =>
      mostrarRapida
        ? [...m, { de: "yo", texto: limpio }, { de: "milo", texto: rapida.texto, cifra: rapida.cifra, accion: rapida.accion }]
        : [...m, { de: "yo", texto: limpio }],
    );
    if (!enVoz) {
      if (mostrarRapida) setUltima(rapida);
      setModo("escribir");
    }

    // Y en paralelo la del modelo: cuando llega, reemplaza la de arriba. Si falla, se queda la rápida.
    let r: RespuestaVisual = rapida;
    // La gráfica se pide ya, en paralelo con el modelo: para cuando Milo termina de pensar, normalmente está lista.
    const quiere = visualPedido(limpio);
    const visualP = quiere ? cargarVisual(quiere) : Promise.resolve(null);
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
          setMensajes((m) => (mostrarRapida ? m.map((x, i) => (i === m.length - 1 ? suyo : x)) : [...m, suyo]));
          setUltima(data);
        }
      }
    } catch {
      // Sin red: se queda la respuesta rápida por escrito; hablando, se usa igual más abajo.
    }
    setPensando(false);
    // La persona se fue mientras Milo pensaba: la respuesta llega a un panel cerrado y no se dice.
    if (mia !== sesion.current) return;

    const visual = await visualP;
    if (mia !== sesion.current) return;
    const sinModelo = !mostrarRapida && r === rapida;
    // Por escrito o con el modelo ya mostrado, la gráfica se cuelga del último mensaje de Milo.
    if (visual && !sinModelo) setMensajes((m) => m.map((x, i) => (i === m.length - 1 && x.de === "milo" ? { ...x, visual } : x)));
    if (visual) setUltima((u) => (u ? { ...u, visual } : u));

    // Hablando y el modelo no contestó: recién aquí se muestra la rápida, para que diga algo.
    if (sinModelo) {
      setMensajes((m) => [...m, { de: "milo", texto: rapida.texto, cifra: rapida.cifra, accion: rapida.accion, visual: visual ?? undefined }]);
      setUltima({ ...rapida, visual: visual ?? undefined });
    }
    if (enVoz) {
      await hablarEnVoz(r.texto);
      // Milo ya calló: vuelve a escuchar, salvo que la persona haya salido o cortado.
      if (conversando.current) escuchar();
    }
  };

  /** Lo más urgente que encontraron los agentes. El orquestador ya los ordenó por prioridad. */
  const loPrimero = hallazgos?.[0] ?? null;
  // Milo no se queda en una sola cara: en el menú reacciona a la opción que se señala, y en la voz y el chat sigue el tema de lo que dice.
  const [opcion, setOpcion] = useState<string | null>(null);
  const caraMenu = useMiloVariado("idle", REPERTORIO_MENU, modo === "opciones" && !opcion);
  const textoDeMilo = ultima?.texto ?? mensajes.findLast((m) => m.de === "milo")?.texto ?? "";
  const caraChat = useMiloVariado(caraPorTema(textoDeMilo) ?? "idle", REPERTORIO_CHAT, modo === "escribir" && !caraPorTema(textoDeMilo));
  const caraEvento: EstadoMilo | null = loPrimero?.tipo === "alerta" ? "alerta" : loPrimero?.tipo === "oportunidad" ? "hoy-conviene" : loPrimero?.tipo === "dia-raro" ? "mejor-espera" : null;
  const baseVoz: EstadoMilo = escuchando ? "tu-manejas" : pensando || oido.transcribiendo ? "pensando" : caraEvento ?? (hablando ? caraPorTema(textoDeMilo) ?? "hablando" : "idle");
  const caraVoz = useMiloVariado(baseVoz, REPERTORIO_MENU, modo === "hablar" && baseVoz === "idle");
  const vozEsRelleno = !escuchando && !pensando && !oido.transcribiendo && !caraEvento;

  // Se cargan al abrir el panel: si se pidieran recién cuando hacen falta, el «mmm» llegaría tarde.
  useEffect(() => {
    muletillas.current = MULETILLAS.map((src) => {
      const audio = new Audio(src);
      audio.preload = "auto";
      return audio;
    });
  }, []);

  /** Un sonido corto para llenar la espera. Nunca el mismo dos veces seguidas: repetido se vuelve un tic. */
  const decirMuletilla = () => {
    const lista = muletillas.current;
    if (!lista.length) return;
    let i = Math.floor(Math.random() * lista.length);
    if (i === ultimaMuletilla.current) i = (i + 1) % lista.length;
    ultimaMuletilla.current = i;
    lista[i].currentTime = 0;
    lista[i].play().catch(() => {
      // Si el navegador no la deja sonar, no pasa nada: la respuesta llega igual.
    });
  };

  // Apenas la voz de la persona se corta y empieza a transcribirse, Milo avisa que escuchó. Solo si hay
  // conversación en curso: si ya se fue, ni un «mmm» desde un panel cerrado.
  useEffect(() => {
    if (oido.transcribiendo && conversando.current) decirMuletilla();
    // Solo cuando cambia `transcribiendo`: decirMuletilla usa refs y no necesita volver a correr.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oido.transcribiendo]);

  /**
   * Apaga TODO lo que pueda seguir sonando o escuchando: la conversación, el micrófono, el audio de
   * Milo y la voz del navegador. Son cuatro cosas distintas y olvidar una deja a Milo hablando solo
   * después de que la persona cerró el panel.
   */
  const callarTodo = () => {
    sesion.current += 1; // invalida todo lo que estaba en vuelo
    cotizacionPendiente.current = null;
    conversando.current = false;
    oido.soltar();
    muletillas.current.forEach((m) => m.pause());
    sonando.current?.pause();
    sonando.current = null;
    setHablando(false);
    if (typeof window !== "undefined") window.speechSynthesis.cancel();
  };

  /** Cerrar el panel: primero se calla, después se cierra. Si no, Milo sigue hablando desde una pantalla cerrada. */
  const cerrarPanel = () => {
    callarTodo();
    cerrar();
  };

  /**
   * Lo primero que pasa al abrir el panel: Milo cuenta lo más importante que encontró y después
   * escucha. Nadie toca un botón; es un asistente de voz, no un menú.
   */
  const abrirHablando = async () => {
    const mia = sesion.current;
    conversando.current = true;
    // Corto a propósito: cada sílaba aquí es tiempo que la persona espera antes de poder hablar.
    // Lo que encontraron los agentes está en pantalla y Milo lo cuenta si se lo piden.
    const apertura = "Hola, ¿en qué te ayudo?";
    // En desarrollo React ejecuta este efecto dos veces; sin este chequeo el saludo salía repetido en el hilo.
    setMensajes((m) => (m.some((x) => x.de === "milo" && x.texto === apertura) ? m : [...m, { de: "milo", texto: apertura }]));
    await hablarEnVoz(apertura);
    if (mia === sesion.current && conversando.current) escuchar();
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
    // Irse a otra pantalla también calla a Milo: si no, sigue hablando sobre lo que la persona ya dejó atrás.
    callarTodo();
    cerrar();
    if (id === "plan") abrirPlan();
    else if (id === "historial" || id === "confianza" || id === "alcancias") ver(id);
    else irA(id === "dinero" ? "dinero" : "inicio");
  };

  /** Abre el micrófono, espera a que la persona termine de hablar y le pasa lo dicho a Milo. */
  const escuchar = async () => {
    // Ya hay una grabación abierta: una segunda grabaría lo mismo y Milo te entendería dos veces.
    if (escuchandoYa.current) return;
    escuchandoYa.current = true;
    const mia = sesion.current;
    let r: Awaited<ReturnType<typeof oido.escuchar>>;
    try {
      r = await oido.escuchar();
    } finally {
      escuchandoYa.current = false;
    }
    // Se fue mientras grababa o transcribía: lo que dijo ya no le importa a nadie.
    if (mia !== sesion.current) return;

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

  /** Vuelve a la pantalla de voz, que es la casa de Milo. Antes de irse corta lo que esté sonando. */
  const volver = () => {
    callarTodo();
    setModo("hablar");
  };

  return (
    <div className="cel-hoja" role="dialog" aria-label="Habla con Milo">
      <div className="cel-hoja-top">
        {modo === "hablar" ? (
          <span />
        ) : (
          <button className="b-atras" style={{ padding: 0 }} onClick={volver}>
            <Icono n="atras" /> Volver a hablar
          </button>
        )}
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          {/* Por si el micrófono falla o la persona prefiere no hablar en voz alta. */}
          {modo === "hablar" && (
            <>
              <button className="cel-ico-btn" onClick={() => { callarTodo(); setModo("escribir"); }} aria-label="Escribirle a Milo">
                <Ico n="chat" tam={22} />
              </button>
              <button className="cel-ico-btn" onClick={() => { callarTodo(); setModo("opciones"); }} aria-label="Ver las opciones">
                <Ico n="cuadricula" tam={22} />
              </button>
            </>
          )}
          <button className="cel-ico-btn" onClick={cerrarPanel} aria-label="Cerrar"><Icono n="cerrar" /></button>
        </div>
      </div>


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
          <MiloZona
            vertical
            ancho={150}
            estado={opcion ? STICKER_OPCION[opcion].cara : caraMenu}
            sticker={opcion ? STICKER_OPCION[opcion].sticker : undefined}
            sinSticker={!opcion}
            quien="Milo"
            dice="¿Qué quieres hacer? Yo propongo y tú apruebas en Belo."
          />
          <div className="p-grid">
            {OPCIONES.map((o) => (
              <button key={o.t} className="p-opc" onClick={() => preguntar(o.q)} onPointerEnter={() => setOpcion(o.t)} onPointerLeave={() => setOpcion(null)} onFocus={() => setOpcion(o.t)} onBlur={() => setOpcion(null)}><Ico n={o.ico} tam={46} /><span>{o.t}</span></button>
            ))}
          </div>
        </div>
      )}

      {modo === "escribir" && (
        <div className="p-chat">
          <div className="p-hilo">
            <div className="p-cabeza"><MiloMini estado={caraChat} /><span>Milo responde corto. Todo lo que mueve plata lo apruebas tú en Belo.</span></div>
            {mensajes.length === 0 && <p className="b-gris" style={{ textAlign: "center" }}>Escribe o toca una sugerencia.</p>}
            {mensajes.map((m, i) => (
              <div key={i} className={`p-burb ${m.de === "yo" ? "yo" : "mia"}${m.visual ? " con-visual" : ""}`}>
                <p>{m.texto}</p>
                {m.visual && <VisualMilo v={m.visual} />}
                {m.cifra && !m.visual && <span className="p-cifra">{m.cifra}</span>}
                {m.accion && <button className="p-accion" onClick={() => ejecutar(m.accion!.id)}>{m.accion.etiqueta} <Icono n="flecha" tam={16} /></button>}
              </div>
            ))}
            {pensando && (
              <div className="p-burb mia p-escribiendo" role="status" aria-label="Milo está escribiendo"><i /><i /><i /></div>
            )}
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
        <div className={`cel-hoja-cuerpo p-voz${ultima?.visual ? " con-visual" : ""}`}>
          {/* La mascota es el centro de la pantalla: su cara dice en qué anda sin que haya que leer. */}
          <MiloZona
            vertical
            ancho={190}
            estado={caraVoz}
            sinSticker={vozEsRelleno}
            quien="Milo"
            dice={ultima?.texto ?? mensajes.findLast((m) => m.de === "milo")?.texto ?? "…"}
          />
          {ultima?.visual ? <VisualMilo v={ultima.visual} /> : ultima?.cifra && <div className="p-cifra" style={{ alignSelf: "center" }}>{ultima.cifra}</div>}
          {ultima?.accion && (
            <button className="p-accion" style={{ alignSelf: "center" }} onClick={() => ejecutar(ultima.accion!.id)}>
              {ultima.accion.etiqueta} <Icono n="flecha" tam={16} />
            </button>
          )}
          {hallazgos && hallazgos.length > 1 && !ultima && (
            <button className="p-accion" style={{ alignSelf: "center" }} onClick={() => setModo("hallazgos")}>
              Ver lo demás que encontré ({hallazgos.length - 1}) <Icono n="flecha" tam={16} />
            </button>
          )}

          <button
            className={`p-mic ${escuchando ? "on" : ""} ${hablando ? "cortable" : ""}`}
            onClick={alternarMicrofono}
            aria-label={hablando ? "Interrumpir a Milo" : escuchando ? "Dejar de hablar" : "Hablar con Milo"}
            disabled={oido.transcribiendo}
          >
            <span className="p-ondas" />
            <Ico n="microfono" tam={46} />
          </button>
          <p className="p-estado b-gris" style={{ textAlign: "center" }} aria-live="polite">
            {escuchando
              ? "Te escucho…"
              : oido.transcribiendo
                ? "Entendiendo…"
                : pensando
                  ? "Miro las cifras…"
                  : hablando
                    ? "Toca para interrumpirme"
                    : "Toca para hablarme"}
          </p>
        </div>
      )}
    </div>
  );
}
