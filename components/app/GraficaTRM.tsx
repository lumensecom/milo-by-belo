"use client";

// La gráfica de línea de la TRM, y de la TRM con lo que proyecta el modelo. SVG a mano: una serie, un solo color (el morado de Milo),
// sin leyenda porque el título ya dice qué es. Al tocar o pasar el cursor sale el valor de ese día. La geometría vive en lib/visual-chat.ts.
import { useRef, useState } from "react";
import { tasa } from "@/agents/decision/src/formato";
import { caminoDe, crearEscala, indiceMasCercano, type Caja, type Punto } from "@/lib/visual-chat";

const CAJA: Caja = { ancho: 320, alto: 156, izq: 46, der: 14, arriba: 14, abajo: 24 };
const MS_DIA = 86_400_000;
const ANCHO_TIP = 116;
const MUESTRAS_TABLA = 8;

/** Con proyección, el margen derecho es más ancho: ahí se escribe lo que dice el modelo, sin pisar la línea. */
const MARGEN_PROYECCION = 66;
/** Cuántos datos atrás se miran para saber si la línea llega al final subiendo o bajando. */
const DATOS_PARA_TENDENCIA = 5;

export const fechaCorta = (iso: string) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(".", "");
const entero = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 0 });

interface Props {
  puntos: Punto[];
  /** Lo que proyecta el modelo. `usable` false lo dibuja apagado: está, pero no se usa para decidir. */
  proyeccion?: { dias: number; valor: number; usable: boolean };
}

export function GraficaTRM({ puntos, proyeccion }: Props) {
  const [idx, setIdx] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  if (puntos.length < 2) return null;

  const caja: Caja = proyeccion ? { ...CAJA, der: MARGEN_PROYECCION } : CAJA;
  const escala = crearEscala(puntos, caja, proyeccion);
  const base = caja.alto - caja.abajo;
  const primero = puntos[0];
  const ultimo = puntos[puntos.length - 1];
  const tUltimo = Date.parse(ultimo.fecha);
  const xu = escala.x(tUltimo);
  const yu = escala.y(ultimo.valor);
  const xp = proyeccion ? escala.x(tUltimo + proyeccion.dias * MS_DIA) : 0;
  const yp = proyeccion ? escala.y(proyeccion.valor) : 0;
  const minimo = Math.min(...puntos.map((p) => p.valor));
  const maximo = Math.max(...puntos.map((p) => p.valor));

  // El último valor se escribe del lado donde no hay línea: si llega bajando, debajo del punto; si llega subiendo, encima.
  const previos = puntos.slice(-1 - DATOS_PARA_TENDENCIA, -1);
  const llegaBajando = previos.length > 0 && previos.reduce((s, p) => s + p.valor, 0) / previos.length > ultimo.valor;

  const señalar = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setIdx(indiceMasCercano(puntos, escala, ((e.clientX - rect.left) * caja.ancho) / rect.width));
  };

  const señalado = idx === null ? null : puntos[idx];
  const xs = señalado ? escala.x(Date.parse(señalado.fecha)) : 0;
  const ys = señalado ? escala.y(señalado.valor) : 0;
  const xTip = Math.min(Math.max(xs - ANCHO_TIP / 2, caja.izq), caja.ancho - caja.der - ANCHO_TIP);
  const paso = Math.max(1, Math.floor(puntos.length / MUESTRAS_TABLA));
  const muestras = puntos.filter((_, i) => i % paso === 0 || i === puntos.length - 1);

  return (
    <div className="v-grafica">
      <svg
        ref={svg}
        viewBox={`0 0 ${caja.ancho} ${caja.alto}`}
        role="img"
        aria-label={`TRM del ${fechaCorta(primero.fecha)} al ${fechaCorta(ultimo.fecha)}: de ${tasa(primero.valor)} a ${tasa(ultimo.valor)}; mínima ${tasa(minimo)}, máxima ${tasa(maximo)}.`}
        onPointerMove={señalar}
        onPointerDown={señalar}
        onPointerLeave={() => setIdx(null)}
      >
        {escala.ticksY.map((t) => (
          <g key={t}>
            <line className="v-grid" x1={caja.izq} x2={caja.ancho - caja.der} y1={escala.y(t)} y2={escala.y(t)} />
            <text className="v-eje" x={caja.izq - 6} y={escala.y(t) + 3.5} textAnchor="end">{entero(t)}</text>
          </g>
        ))}
        <text className="v-eje" x={caja.izq} y={caja.alto - 6}>{fechaCorta(primero.fecha)}</text>
        {proyeccion ? (
          <text className="v-eje" x={xp} y={caja.alto - 6} textAnchor="end">en {proyeccion.dias} días</text>
        ) : (
          <text className="v-eje" x={xu} y={caja.alto - 6} textAnchor="end">{fechaCorta(ultimo.fecha)}</text>
        )}

        <path className="v-area" d={`${caminoDe(puntos, escala)} L ${xu} ${base} L ${escala.x(Date.parse(primero.fecha))} ${base} Z`} />
        <path className="v-linea" d={caminoDe(puntos, escala)} />

        {proyeccion && (
          <g>
            <line className={proyeccion.usable ? "v-proy-linea usable" : "v-proy-linea"} x1={xu} y1={yu} x2={xp} y2={yp} />
            <circle className={proyeccion.usable ? "v-proy-punto usable" : "v-proy-punto"} cx={xp} cy={yp} r={4.5} />
            <text className="v-eje" x={xp + 9} y={yp - 1}>Modelo</text>
            <text className="v-eje" x={xp + 9} y={yp + 11}>${entero(proyeccion.valor)}</text>
          </g>
        )}

        <circle className="v-punto" cx={xu} cy={yu} r={4.5} />
        {idx === null && (
          <text className="v-valor" x={llegaBajando ? xu : xu - 8} y={llegaBajando ? yu + 18 : yu - 10} textAnchor={llegaBajando ? "middle" : "end"}>${entero(ultimo.valor)}</text>
        )}

        {señalado && (
          <g pointerEvents="none">
            <line className="v-cruz" x1={xs} x2={xs} y1={caja.arriba} y2={base} />
            <circle className="v-punto" cx={xs} cy={ys} r={4.5} />
            <rect className="v-tip" x={xTip} y={0} width={ANCHO_TIP} height={22} rx={6} />
            <text className="v-tip-txt" x={xTip + ANCHO_TIP / 2} y={15} textAnchor="middle">{fechaCorta(señalado.fecha)} · {tasa(señalado.valor)}</text>
          </g>
        )}
      </svg>
      <table className="v-sr">
        <caption>Valores de la gráfica</caption>
        <thead><tr><th>Fecha</th><th>TRM</th></tr></thead>
        <tbody>
          {muestras.map((p) => <tr key={p.fecha}><td>{fechaCorta(p.fecha)}</td><td>{tasa(p.valor)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
