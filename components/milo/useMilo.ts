"use client";

// Milo by belo · cola de eventos de los agentes.
//
// Uso:
//   const milo = useMilo();
//   milo.emitir({ agente: "cambio", tipo: "trabajando", mensaje: "Reviso la tasa de hoy…" });
//   <Milo estado={milo.estado} texto={milo.evento?.sticker} />
//   <p>{milo.evento?.mensaje}</p>
//
// Reglas de la cola:
// - Se muestra un evento a la vez. Uno más urgente (ver PRIORIDAD) interrumpe al actual.
// - «trabajando» se reemplaza apenas llega cualquier otro evento.
// - «pide-aprobacion» se queda hasta que se llame resolverAprobacion() o venza el link.
// - Los demás duran `duracionMs` y Milo vuelve a idle cuando no queda nada.

import { useCallback, useEffect, useRef, useState } from "react";
import { estadoParaEvento, PRIORIDAD, type EventoMilo } from "./eventos";
import type { EstadoMilo } from "./Milo";

export function useMilo({ duracionMs = 6000 }: { duracionMs?: number } = {}) {
  const [evento, setEvento] = useState<EventoMilo | null>(null);
  const cola = useRef<EventoMilo[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const siguiente = useCallback(() => {
    clearTimeout(timer.current);
    cola.current.sort((a, b) => PRIORIDAD[b.tipo] - PRIORIDAD[a.tipo]);
    setEvento(cola.current.shift() ?? null);
  }, []);

  // Programa el fin del evento actual.
  useEffect(() => {
    clearTimeout(timer.current);
    if (!evento || evento.tipo === "trabajando") return;
    if (evento.tipo === "pide-aprobacion") {
      const vence = evento.aprobacion ? new Date(evento.aprobacion.venceEn).getTime() - Date.now() : duracionMs * 10;
      timer.current = setTimeout(siguiente, Math.max(0, vence));
      return;
    }
    timer.current = setTimeout(siguiente, duracionMs);
    return () => clearTimeout(timer.current);
  }, [evento, duracionMs, siguiente]);

  const emitir = useCallback(
    (nuevo: EventoMilo) => {
      setEvento((actual) => {
        if (!actual || actual.tipo === "trabajando" || PRIORIDAD[nuevo.tipo] > PRIORIDAD[actual.tipo]) {
          // Interrumpe; el actual vuelve a la cola si todavía importa.
          if (actual && actual.tipo !== "trabajando") cola.current.unshift(actual);
          return nuevo;
        }
        cola.current.push(nuevo);
        return actual;
      });
    },
    [],
  );

  /** La persona aprobó o rechazó en belo: Milo sigue con lo próximo. */
  const resolverAprobacion = useCallback(() => {
    setEvento((actual) => (actual?.tipo === "pide-aprobacion" ? (cola.current.shift() ?? null) : actual));
  }, []);

  /** Limpia todo (por ejemplo, al cerrar sesión). */
  const limpiar = useCallback(() => {
    cola.current = [];
    setEvento(null);
  }, []);

  const estado: EstadoMilo = evento ? estadoParaEvento(evento) : "idle";
  return { estado, evento, emitir, resolverAprobacion, limpiar, pendientes: cola.current.length };
}
