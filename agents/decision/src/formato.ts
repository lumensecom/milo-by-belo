// Formatos en español de Colombia: $2.500.000, US$722, 3.498,46, 1,0%.

export function cop(n: number): string {
  const s = Math.round(Math.abs(n)).toLocaleString("es-CO", { maximumFractionDigits: 0 });
  return (n < 0 ? "−$" : "$") + s;
}

export function usd(n: number): string {
  const redondo = Math.abs(n - Math.round(n)) < 0.005;
  const s = Math.abs(n).toLocaleString("es-CO", {
    minimumFractionDigits: redondo ? 0 : 2,
    maximumFractionDigits: redondo ? 0 : 2,
  });
  return (n < 0 ? "−US$" : "US$") + s;
}

export function tasa(n: number): string {
  return "$" + n.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function pct(n: number, decimales = 1): string {
  return n.toLocaleString("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }) + "%";
}

export function hora(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${h < 12 ? "a. m." : "p. m."}`;
}

/** Días de calendario entre dos fechas YYYY-MM-DD (b − a). */
export function diasEntre(a: string, b: string): number {
  const ms = Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z");
  return Math.round(ms / 86_400_000);
}

export function hoyIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
}
