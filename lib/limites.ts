// Los rangos que acepta el plan. Archivo aparte y sin dependencias para que lo usen el servidor (lib/plan.ts)
// y las pantallas (el formulario de reglas) con las mismas cifras.

export interface Rango {
  min: number;
  max: number;
  /** Cómo se dice el campo y su unidad, para el aviso de ajuste. */
  nombre: string;
  unidad: "usd" | "cop" | "pct";
}

export const LIMITES = {
  pagoUsd: { min: 50, max: 20_000, nombre: "el pago", unidad: "usd" },
  gastosCop: { min: 0, max: 100_000_000, nombre: "los gastos del mes", unidad: "cop" },
  impuestosPct: { min: 0, max: 60, nombre: "el % para impuestos", unidad: "pct" },
  topeUsd: { min: 0, max: 20_000, nombre: "el tope", unidad: "usd" },
} as const satisfies Record<string, Rango>;

export type CampoLimitado = keyof typeof LIMITES;

const formato = (v: number, u: Rango["unidad"]) =>
  u === "usd" ? `US$${v.toLocaleString("es-CO")}` : u === "cop" ? `$${v.toLocaleString("es-CO")}` : `${v} %`;

/**
 * Deja un valor dentro de su rango y dice si lo tuvo que mover.
 * Un valor que no es número vuelve al de por defecto y también se avisa.
 */
export function ajustar(campo: CampoLimitado, valor: unknown, porDefecto: number): { valor: number; aviso: string | null } {
  const r = LIMITES[campo];
  if (valor === undefined || valor === null || valor === "") return { valor: porDefecto, aviso: null };
  const x = Number(valor);
  if (!Number.isFinite(x)) return { valor: porDefecto, aviso: `${r.nombre} no era un número: usé ${formato(porDefecto, r.unidad)}.` };
  if (x < r.min) return { valor: r.min, aviso: `${r.nombre} mínimo es ${formato(r.min, r.unidad)}: lo ajusté.` };
  if (x > r.max) return { valor: r.max, aviso: `${r.nombre} máximo es ${formato(r.max, r.unidad)}: lo ajusté.` };
  return { valor: x, aviso: null };
}
