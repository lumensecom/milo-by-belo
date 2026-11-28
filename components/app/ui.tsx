"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Una cifra que se cuenta hasta su valor (queda quieta si la persona prefiere menos movimiento). */
export function Num({ valor, formato, className = "cel-num" }: { valor: number; formato: (n: number) => string; className?: string }) {
  const [v, setV] = useState(valor);
  const desde = useRef(valor);
  useEffect(() => {
    const quieto = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) { setV(valor); desde.current = valor; return; }
    const a = desde.current;
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setV(a + (valor - a) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(paso);
      else desde.current = valor;
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <span className={className}>{formato(v)}</span>;
}

export function Chip({ tono = "gris", children }: { tono?: "gris" | "menta" | "ambar" | "rojo" | "morado"; children: ReactNode }) {
  return <span className={`cel-chip ${tono}`}>{children}</span>;
}

type NombreIcono = "inicio" | "plata" | "reloj" | "escudo" | "cerrar" | "check" | "flecha" | "campana" | "ayuda" | "lupa" | "tarjeta" | "mas" | "atras" | "ojo" | "ojo-no" | "tendencia";
const D: Record<NombreIcono, string> = {
  inicio: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  plata: "M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2",
  reloj: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  escudo: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  cerrar: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5 9-10",
  flecha: "M9 6l6 6-6 6",
  campana: "M6 17V11a6 6 0 1112 0v6l2 2H4zM10 21h4",
  ayuda: "M9.5 9a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  lupa: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  tarjeta: "M3 6h18v12H3zM3 10h18M7 15h3",
  mas: "M12 5v14M5 12h14",
  atras: "M15 6l-6 6 6 6",
  ojo: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
  "ojo-no": "M3 3l18 18M10.6 6.2A9.6 9.6 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.7M6.2 7.8A17 17 0 002 12s4 7 10 7c1.4 0 2.7-.3 3.9-.8",
  tendencia: "M3 17l6-6 4 4 8-8M15 7h6v6",
};
export function Icono({ n, tam = 22 }: { n: NombreIcono; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={D[n]} />
    </svg>
  );
}
