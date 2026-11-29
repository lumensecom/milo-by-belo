"use client";

// Milo by belo · la voz, en el navegador. Hermano de useMilo: ese maneja la cara, este el sonido.
//
// El audio se genera en el momento, no son clips grabados: cada frase sale de /api/voz con las
// cifras reales de esa pantalla. Por eso Milo puede decir «Belo paga $3.492 por dólar digital»
// con el precio de hoy y no con uno de ayer.
//
// Uso:
//   const milo = useMilo();
//   const voz = useVozMilo();
//   useEffect(() => { if (milo.evento) voz.decir("ficha", { tasa, frenteTrm }); }, [milo.evento]);
//   <button onClick={voz.activar}>{voz.activa ? "Silenciar a Milo" : "Oír a Milo"}</button>
//
// Tres cosas que resuelve:
// - Autoplay: los navegadores callan el audio hasta que la persona toca algo. Por eso `activar()`
//   existe: hasta que no se llame, Milo no suena. En un pitch además conviene: quien presenta decide.
// - Interrupción: si Milo está hablando y llega algo más urgente, se corta lo anterior. La cola de
//   prioridades ya la lleva useMilo; aquí solo se obedece.
// - Fallo: si no hay voz configurada o Sol no responde, no pasa nada. El texto ya está en pantalla.

import { useCallback, useEffect, useRef, useState } from "react";
import type { DatosVoz, Momento } from "../../lib/milo-voz";

export function useVozMilo() {
  const [activa, setActiva] = useState(false);
  const [hablando, setHablando] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  // Cada petición se numera: si llega una nueva mientras la anterior viaja, la vieja se descarta.
  const turno = useRef(0);

  const callar = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) {
      URL.revokeObjectURL(url.current);
      url.current = null;
    }
    setHablando(false);
  }, []);

  /** La persona permite que Milo suene. Hasta entonces el navegador lo callaría igual. */
  const activar = useCallback(() => {
    setActiva((antes) => {
      if (antes) callar();
      return !antes;
    });
  }, [callar]);

  /** Milo dice un momento con sus cifras. Si no está activa la voz, no hace nada. */
  const decir = useCallback(
    async (momento: Momento, datos: DatosVoz = {}) => {
      if (!activa) return;

      const mio = ++turno.current;
      callar();
      setHablando(true);

      const params = new URLSearchParams({ momento });
      for (const [clave, valor] of Object.entries(datos)) {
        if (valor) params.set(clave, valor);
      }

      try {
        const respuesta = await fetch(`/api/voz?${params}`);
        // Alguien más pidió hablar mientras esto viajaba: este clip ya no va.
        if (mio !== turno.current) return;
        // 204: no hay voz configurada. El texto en pantalla basta.
        if (respuesta.status === 204 || !respuesta.ok) {
          setHablando(false);
          return;
        }

        const blob = await respuesta.blob();
        if (mio !== turno.current) return;

        url.current = URL.createObjectURL(blob);
        const clip = new Audio(url.current);
        audio.current = clip;
        clip.onended = () => setHablando(false);
        await clip.play();
      } catch {
        // Sin red, o el navegador rechazó el audio: Milo se queda mudo y la pantalla sigue igual.
        if (mio === turno.current) setHablando(false);
      }
    },
    [activa, callar],
  );

  // Al desmontar, nada de audio huérfano sonando.
  useEffect(() => callar, [callar]);

  return { activa, hablando, activar, decir, callar };
}
