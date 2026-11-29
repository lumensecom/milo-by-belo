// Límite de uso por dirección para las rutas que gastan llaves de pago (chat con modelo y voz).
// Es en memoria: en Vercel cada instancia lleva su propia cuenta, así que frena ráfagas y scripts simples pero no es
// un límite global. Para uno global hace falta el Firewall de Vercel o un almacén compartido.

const ventanas = new Map<string, number[]>();

export function dirDe(req: Request): string {
  const f = req.headers.get("x-forwarded-for");
  return (f?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "desconocida").trim();
}

/** true si todavía puede pasar. Guarda las horas de los últimos `ventanaMs`. */
export function permitir(clave: string, max: number, ventanaMs = 60_000, ahora = Date.now()): boolean {
  const recientes = (ventanas.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (recientes.length >= max) {
    ventanas.set(clave, recientes);
    return false;
  }
  recientes.push(ahora);
  ventanas.set(clave, recientes);
  if (ventanas.size > 5000) for (const k of ventanas.keys()) { ventanas.delete(k); if (ventanas.size < 2500) break; }
  return true;
}
