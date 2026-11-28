"use client";

// La app de celular: cuatro pestañas y, en el centro, el botón de Milo que abre la hoja del plan.
// Todo lo que se ve sale de las rutas de app/api; esas rutas usan los puertos (lib/puertos, lib/prediccion) y los agentes (agents/decision).
import { useCallback, useEffect, useRef, useState } from "react";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { ResultadoPlan } from "@/lib/plan";
import { Confianza, Historial, Inicio, MiPlata, type Datos, type HistorialDatos, type Tab } from "./pantallas";
import { MiloBoton } from "./MiloSlot";
import { SheetMilo, type Params } from "./SheetMilo";
import { Icono } from "./ui";

const POR_DEFECTO: Params = { pagoUsd: 1500, gastosCop: 2_500_000, impuestosPct: 20, topeUsd: 300 };

const TABS: { id: Tab; nombre: string; icono: "inicio" | "plata" | "reloj" | "escudo" }[] = [
  { id: "inicio", nombre: "Inicio", icono: "inicio" },
  { id: "plata", nombre: "Mi plata", icono: "plata" },
  { id: "historial", nombre: "Historial", icono: "reloj" },
  { id: "confianza", nombre: "Confianza", icono: "escudo" },
];

export function AppCelular() {
  const [tab, setTab] = useState<Tab>("inicio");
  const [hoja, setHoja] = useState(false);
  const [params, setParams] = useState<Params>(POR_DEFECTO);
  const [plan, setPlan] = useState<ResultadoPlan | null>(null);
  const [cuenta, setCuenta] = useState<CuentaBelo | null>(null);
  const [historial, setHistorial] = useState<HistorialDatos | null>(null);
  const [operar, setOperar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pedido = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);

  const pedirPlan = useCallback(async (p: Params) => {
    const id = ++pedido.current;
    try {
      const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
      if (!r.ok) throw new Error(String(r.status));
      const data = (await r.json()) as ResultadoPlan;
      if (id === pedido.current) { setPlan(data); setError(null); }
    } catch {
      if (id === pedido.current) setError("No pude leer las cifras de hoy. Revisa tu conexión.");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void pedirPlan(params), plan ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, pedirPlan]);

  useEffect(() => {
    fetch("/api/cuenta").then((r) => r.json()).then((c: CuentaBelo) => { setCuenta(c); setOperar(c.permisos?.operar ?? false); }).catch(() => setError("No pude leer tu cuenta."));
    fetch("/api/historial").then((r) => r.json()).then(setHistorial).catch(() => undefined);
  }, []);

  useEffect(() => { scroll.current?.scrollTo({ top: 0 }); }, [tab]);

  const datos: Datos = { plan, cuenta, historial, operar, setOperar, abrirHoja: () => setHoja(true), irA: setTab };

  return (
    <div className="cel">
      <div className="cel-escenario">
        <div className="cel-marco">
          <div className="cel-pantalla">
            <div className="cel-scroll" ref={scroll}>
              {error && <div className="cel-card alerta" style={{ marginBottom: 14 }}><p>{error}</p></div>}
              <div key={tab} className="cel-enter">
                {tab === "inicio" && <Inicio {...datos} />}
                {tab === "plata" && <MiPlata {...datos} />}
                {tab === "historial" && <Historial {...datos} />}
                {tab === "confianza" && <Confianza {...datos} />}
              </div>
            </div>

            <nav className="cel-nav" aria-label="Navegación">
              {TABS.slice(0, 2).map((t) => (
                <button key={t.id} className="cel-tab" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}><Icono n={t.icono} />{t.nombre}</button>
              ))}
              <button className="cel-milo-btn" onClick={() => setHoja(true)} aria-label="Abrir a Milo"><span className="pulso" /><MiloBoton /></button>
              {TABS.slice(2).map((t) => (
                <button key={t.id} className="cel-tab" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}><Icono n={t.icono} />{t.nombre}</button>
              ))}
            </nav>

            {hoja && <SheetMilo plan={plan} params={params} setParams={(f) => setParams(f)} setOperar={setOperar} cerrar={() => setHoja(false)} />}
          </div>
        </div>
      </div>
    </div>
  );
}
