"use client";

// El oído de Milo, con Whisper en vez del reconocimiento del navegador.
//
// Por qué no usamos el del navegador: `SpeechRecognition` solo existe en Chrome y Edge, y manda el audio
// a Google. En Brave y en los Chromium sin las claves de Google falla con un error que dice «network» y
// parece un problema de conexión. Aquí se graba con MediaRecorder —que soportan todos los navegadores—
// y transcribe el servidor. Funciona igual en Brave, Firefox y Safari, y entiende español mucho mejor.
//
// Corta sola cuando la persona deja de hablar: mide el volumen del micrófono y, tras un silencio,
// manda lo grabado. Nadie tiene que tocar un botón para decir «ya terminé».

import { useCallback, useRef, useState } from "react";

/**
 * Silencio que da por terminada una frase. Es la parte de la espera que depende de nosotros y no de un
 * servicio: a 900 ms eran casi 1 s de silencio antes de que Milo hiciera nada. A 600 ms se recortan 0,3 s;
 * más abajo empieza a cortar a quien hace una pausa para pensar entre dos ideas.
 */
const SILENCIO_MS = 600;
/** Por debajo de esto se considera silencio. El ruido de una habitación queda abajo. */
const UMBRAL_VOLUMEN = 0.012;
/** Si alguien habla sin parar, se corta aquí y se manda lo que haya. */
const MAX_MS = 30_000;
/** Menos que esto es un carraspeo o un golpe en la mesa, no una frase. */
const MIN_BYTES = 2000;

export type MotivoFallo = "sin-permiso" | "sin-microfono" | "sin-oido" | "muy-rapido" | "no-pude-oir" | "nada-que-oir";

export const POR_QUE_NO_OIGO: Record<MotivoFallo, string> = {
  "sin-permiso": "No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.",
  "sin-microfono": "No encuentro un micrófono conectado.",
  "sin-oido": "Todavía no puedo oírte. Mientras tanto, escríbeme.",
  "muy-rapido": "Vamos muy rápido. Dame unos segundos y vuelve a hablarme.",
  "no-pude-oir": "No pude entender eso. ¿Me lo repites?",
  "nada-que-oir": "No alcancé a oír nada. Habla cerca del micrófono.",
};

export function useEscucha() {
  const [escuchando, setEscuchando] = useState(false);
  const [transcribiendo, setTranscribiendo] = useState(false);
  const grabadora = useRef<MediaRecorder | null>(null);
  const pista = useRef<MediaStream | null>(null);
  const contexto = useRef<AudioContext | null>(null);
  const corte = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tope = useRef<ReturnType<typeof setTimeout> | null>(null);

  const soltar = useCallback(() => {
    if (corte.current) clearTimeout(corte.current);
    if (tope.current) clearTimeout(tope.current);
    corte.current = null;
    tope.current = null;
    pista.current?.getTracks().forEach((t) => t.stop());
    pista.current = null;
    contexto.current?.close().catch(() => {});
    contexto.current = null;
    grabadora.current = null;
    setEscuchando(false);
  }, []);

  /** Deja de grabar ya y manda lo que haya. */
  const parar = useCallback(() => {
    if (grabadora.current?.state === "recording") grabadora.current.stop();
    else soltar();
  }, [soltar]);

  /**
   * Abre el micrófono, espera a que la persona hable y corta sola con el silencio.
   * Devuelve lo que dijo, o un motivo si no se pudo.
   */
  const escuchar = useCallback(async (): Promise<{ texto?: string; fallo?: MotivoFallo }> => {
    let medio: MediaStream;
    try {
      medio = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e: unknown) {
      const nombre = (e as { name?: string }).name;
      return { fallo: nombre === "NotFoundError" ? "sin-microfono" : "sin-permiso" };
    }

    pista.current = medio;
    setEscuchando(true);

    const trozos: Blob[] = [];
    const rec = new MediaRecorder(medio);
    grabadora.current = rec;
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) trozos.push(e.data);
    };

    // Medir el volumen para saber cuándo dejó de hablar. Sin esto habría que tocar un botón para terminar.
    const ctx = new AudioContext();
    contexto.current = ctx;
    const medidor = ctx.createAnalyser();
    medidor.fftSize = 512;
    ctx.createMediaStreamSource(medio).connect(medidor);
    const muestras = new Uint8Array(medidor.frequencyBinCount);

    let hablo = false;
    const vigilar = () => {
      if (!contexto.current || rec.state !== "recording") return;
      medidor.getByteTimeDomainData(muestras);
      // Cuánto se aleja la onda del centro: eso es el volumen.
      let suma = 0;
      for (const v of muestras) suma += Math.abs(v - 128);
      const volumen = suma / muestras.length / 128;

      if (volumen > UMBRAL_VOLUMEN) {
        hablo = true;
        if (corte.current) clearTimeout(corte.current);
        corte.current = null;
      } else if (hablo && !corte.current) {
        // Dejó de hablar: si el silencio se sostiene, se corta.
        corte.current = setTimeout(() => rec.state === "recording" && rec.stop(), SILENCIO_MS);
      }
      requestAnimationFrame(vigilar);
    };

    const terminado = new Promise<{ texto?: string; fallo?: MotivoFallo }>((listo) => {
      rec.onstop = async () => {
        soltar();
        const audio = new Blob(trozos, { type: rec.mimeType || "audio/webm" });
        if (audio.size < MIN_BYTES) return listo({ fallo: "nada-que-oir" });

        setTranscribiendo(true);
        try {
          const cuerpo = new FormData();
          cuerpo.append("audio", audio, "voz.webm");
          const res = await fetch("/api/escuchar", { method: "POST", body: cuerpo });
          const data = (await res.json()) as { texto?: string; motivo?: MotivoFallo };
          if (!res.ok) return listo({ fallo: data.motivo ?? "no-pude-oir" });
          if (!data.texto) return listo({ fallo: "nada-que-oir" });
          listo({ texto: data.texto });
        } catch {
          listo({ fallo: "no-pude-oir" });
        } finally {
          setTranscribiendo(false);
        }
      };
    });

    rec.start();
    requestAnimationFrame(vigilar);
    // Nadie habla treinta segundos seguidos: pasado eso se manda lo que haya.
    tope.current = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_MS);

    return terminado;
  }, [soltar]);

  return { escuchando, transcribiendo, escuchar, parar, soltar };
}
