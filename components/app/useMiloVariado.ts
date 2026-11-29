"use client";

// Que Milo no se quede en una sola cara: cada cierto rato, mientras no pasa nada importante, hace otro de sus clips y vuelve a `base`.
// Solo trabaja cuando `activo` es true. Si la persona pidió menos movimiento, no hace nada.
import { useEffect, useRef, useState } from "react";
import type { EstadoMilo } from "@/components/milo/Milo";

const ESPERA_MS = 7000;
const DURA_MS = 4500;

export function useMiloVariado(base: EstadoMilo, repertorio: readonly EstadoMilo[], activo: boolean): EstadoMilo {
  const [visita, setVisita] = useState<EstadoMilo | null>(null);
  const turno = useRef(0);

  useEffect(() => {
    const quieto = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!activo || quieto || repertorio.length === 0) {
      setVisita(null);
      return;
    }
    const pendientes: ReturnType<typeof setTimeout>[] = [];
    const salir = () => {
      const siguiente = repertorio[turno.current % repertorio.length];
      turno.current += 1;
      setVisita(siguiente);
      pendientes.push(setTimeout(() => { setVisita(null); pendientes.push(setTimeout(salir, ESPERA_MS)); }, DURA_MS));
    };
    pendientes.push(setTimeout(salir, ESPERA_MS / 2));
    return () => pendientes.forEach(clearTimeout);
  }, [activo, repertorio]);

  return activo && visita ? visita : base;
}
