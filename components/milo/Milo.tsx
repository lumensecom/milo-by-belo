"use client";

// Milo by belo · el personaje animado del copiloto.
//
// Uso:
//   import { Milo } from "@/components/milo/Milo";
//   <Milo estado="hablando" ancho={180} />
//   <Milo estado="tu-manejas" texto={["¿Lo", "apruebas?"]} />
//
// Requisitos: los clips en /public/milo/ y `import "@/components/milo/milo.css"`
// una vez (por ejemplo en app/layout.tsx).
//
// Cómo lo conecta el chat:
//   - mientras el modelo procesa  → "pensando"
//   - mientras sale el texto      → "hablando"
//   - pide aprobar una operación  → "tu-manejas"
//   - la tasa está buena          → "hoy-conviene"
//   - la tasa está mala           → "mejor-espera"
//   - nada pasando                → "idle"

import { useEffect, useRef, useState } from "react";
import { ESTADOS, MiloPlayer } from "./milo-player.js";

export type EstadoMilo = keyof typeof ESTADOS;

type Props = {
  estado: EstadoMilo;
  /** Ancho en px. La altura sale sola. */
  ancho?: number;
  /** Cambia el texto del sticker de la reacción (dos líneas). */
  texto?: [string, string];
  /** Sin sticker: para cuando Milo va recortado en un cuadro chico y el texto quedaría cortado. */
  sinSticker?: boolean;
  /** Carpeta de los clips. Por defecto /milo/. */
  base?: string;
  onTocar?: () => void;
  className?: string;
};

export function Milo({ estado, ancho = 220, texto, sinSticker = false, base = "/milo/", onTocar, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<MiloPlayer | null>(null);
  const [fase, setFase] = useState({ estado: "idle", fase: "listo" });

  useEffect(() => {
    if (!canvas.current) return;
    const p = new MiloPlayer(canvas.current, { base, onCambio: setFase });
    player.current = p;
    p.setEstado("idle");
    p.precargar();
    return () => p.destruir();
  }, [base]);

  useEffect(() => {
    player.current?.setEstado(estado);
  }, [estado]);

  const def = ESTADOS[fase.estado as EstadoMilo];
  const lineas = def && "texto" in def ? (texto ?? def.texto) : null;
  const mostrarSticker = !sinSticker && lineas && fase.fase === "listo" && fase.estado === estado;

  return (
    <div
      className={["milo", className].filter(Boolean).join(" ")}
      data-estado={fase.estado}
      style={{ width: ancho, ["--milo-ancho" as string]: `${ancho}px` }}
      role="img"
      aria-label={`Milo, tu copiloto: ${lineas ? lineas.join(" ") : fase.estado}`}
    >
      <div className="milo__sombra" />
      <div className="milo__cuerpo" onClick={onTocar}>
        <canvas ref={canvas} />
      </div>
      {fase.estado === "pensando" && (
        <div className="milo__burbuja" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      )}
      {mostrarSticker && (
        <div className="milo__sticker" key={fase.estado} aria-hidden>
          <span>{lineas[0]}</span>
          <span>{lineas[1]}</span>
        </div>
      )}
    </div>
  );
}
