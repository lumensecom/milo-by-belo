"use client";

// PUERTO DE MILO. ← AQUÍ TRABAJA DIEGO.
//
// La app de celular nunca usa <Milo> directo: siempre pasa por estos dos componentes. Así Diego cambia clips, estados, sticker,
// voz, animaciones o la burbuja aquí (y en components/milo/) sin tocar ninguna pantalla.
//
//  - <MiloZona>  Milo grande con su burbuja de texto (la hoja del plan, la bienvenida).
//  - <MiloMini>  Milo chico recortado (el aviso del inicio).
//  - <MiloBoton> La imagen del botón central de la barra inferior.
//
// Estados que entiende Milo: ver components/milo/milo-player.js (ESTADOS) y la tabla de components/milo/README.md.
// El texto de cada momento viene de lib/milo-voz.ts.
import { Milo, type EstadoMilo } from "@/components/milo/Milo";

export interface PropsMilo {
  estado: EstadoMilo;
  /** Dos líneas para el sticker de la reacción. */
  sticker?: [string, string];
}

export function MiloZona({
  estado,
  sticker,
  quien = "Milo",
  dice,
  cifra,
  ancho = 128,
  vertical = false,
  sinSticker = false,
}: PropsMilo & {
  quien?: string;
  dice: string;
  cifra?: string;
  /** Tamaño de Milo. Por defecto 128; la pantalla de voz lo usa más grande porque ahí es el protagonista. */
  ancho?: number;
  /** Milo arriba y la burbuja debajo, en vez de lado a lado. */
  vertical?: boolean;
  /** Sin sticker: para las caras de relleno, que no deben afirmar nada. */
  sinSticker?: boolean;
}) {
  return (
    <div className={`cel-milo-zona${vertical ? " vertical" : ""}`}>
      <Milo estado={estado} ancho={ancho} texto={sticker} sinSticker={sinSticker} />
      <div className="cel-burbuja" aria-live="polite">
        <div className="q">{quien}</div>
        <div>{dice}</div>
        {cifra && <div className="c">{cifra}</div>}
      </div>
    </div>
  );
}

export function MiloMini({ estado = "idle" }: Partial<PropsMilo>) {
  return (
    <div className="cel-mini" aria-hidden>
      {/* El cuadro recorta a Milo por abajo, que es donde va el sticker: ahi el texto saldría cortado. La tarjeta ya dice lo mismo. */}
      <Milo estado={estado} ancho={96} sinSticker />
    </div>
  );
}

export function MiloBoton() {
  // Imagen quieta (póster) para el botón: barato y siempre visible. Diego puede cambiarla por una animada.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/milo/milo-neutral.png" alt="" />;
}
