"use client";

// La app de celular, con la navegación de la app de Belo: Inicio · Mi dinero · [botón del centro] · Tarjetas · Más.
// En el centro, donde Belo tiene el botón de QR, está Milo (el cambio que traemos). «Más» abre la hoja de Belo.
// Todo lo que se ve sale de las rutas de app/api; esas rutas usan los puertos (lib/puertos, lib/prediccion) y los agentes (agents/decision).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CuentaBelo } from "@/lib/puertos/tipos";
import type { ResultadoPlan } from "@/lib/plan";
import type { Tasa } from "@/lib/tasas";
import { Agentes, Alcancias, Confianza, Historial, Inicio, MiDinero, Tarjetas, type Datos, type Hecho, type HistorialDatos, type Superpuesta, type Tab } from "./pantallas";
import { Mas } from "./Mas";
import { MiloBoton } from "./MiloSlot";
import { PanelMilo } from "./PanelMilo";
import { SheetMilo, type Params } from "./SheetMilo";
import { Icono } from "./ui";

const POR_DEFECTO: Params = { pagoUsd: 1500, gastosCop: 2_500_000, impuestosPct: 20, topeUsd: 300 };

export function AppCelular() {
  const [tab, setTab] = useState<Tab>("inicio");
  const [hoja, setHoja] = useState(false);
  /** Enlace para conectar la cuenta real de Belo, cuando el modo real está activo y falta el login. */
  const [conectar, setConectar] = useState<string | null>(null);
  /** Lo que ya se aprobó: un pago se reparte una vez. Después el saldo lo refleja y el plan no se vuelve a ofrecer. */
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [panel, setPanel] = useState(false);
  const [mas, setMas] = useState(false);
  const [sup, setSup] = useState<Superpuesta>(null);
  const [params, setParams] = useState<Params>(POR_DEFECTO);
  const [plan, setPlan] = useState<ResultadoPlan | null>(null);
  const [cuenta, setCuenta] = useState<CuentaBelo | null>(null);
  const [historial, setHistorial] = useState<HistorialDatos | null>(null);
  const [tasas, setTasas] = useState<Tasa[] | null>(null);
  const [operar, setOperar] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const pedido = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);
  const tToast = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const aviso = useCallback((t: string) => {
    setToast(t);
    clearTimeout(tToast.current);
    tToast.current = setTimeout(() => setToast(null), 3200);
  }, []);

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
    fetch("/api/cuenta")
      .then(async (r) => {
        const j = await r.json();
        // Con el MCP real, si falta el login con Belo la ruta responde 401: se muestra el botón para conectar.
        if (r.status === 401 && j.noConectado) { setConectar(j.conectar); return; }
        if (!r.ok) throw new Error();
        setCuenta(j as CuentaBelo);
        setOperar((j as CuentaBelo).permisos?.operar ?? false);
      })
      .catch(() => setError("No pude leer tu cuenta."));
    fetch("/api/historial").then((r) => r.json()).then(setHistorial).catch(() => undefined);
    fetch("/api/tasas").then((r) => (r.ok ? r.json() : null)).then((j) => setTasas(j?.tasas ?? null)).catch(() => undefined);
  }, []);

  useEffect(() => { scroll.current?.scrollTo({ top: 0 }); }, [tab, sup]);

  const alAprobar = (h: Hecho) => {
    setHecho(h);
    // Cuenta real: el cambio ya se hizo en belo; se vuelven a leer el saldo y los cambios (con el cambio nuevo y su costo).
    if (cuenta?.modo === "mcp") {
      setTimeout(() => {
        fetch("/api/cuenta").then((r) => (r.ok ? r.json() : null)).then((c) => c && setCuenta(c)).catch(() => undefined);
        fetch("/api/historial").then((r) => (r.ok ? r.json() : null)).then((h2) => h2 && setHistorial(h2)).catch(() => undefined);
      }, 2000);
    }
  };

  // Con un cambio aprobado, el saldo que se ve ya lo incluye: los dólares que salieron y los pesos que llegaron.
  const cuentaVista = useMemo(() => {
    // Con la cuenta real el saldo ya lo trae belo (se vuelve a leer al aprobar): no se le resta nada a mano.
    if (!cuenta || !hecho || cuenta.modo === "mcp") return cuenta;
    return { ...cuenta, saldos: cuenta.saldos.map((s) => (s.moneda === "USDT" ? { ...s, monto: Math.max(0, s.monto - hecho.usd) } : s.moneda === "COLt" ? { ...s, monto: s.monto + hecho.pesos } : s)) };
  }, [cuenta, hecho]);

  const datos: Datos = {
    plan, cuenta: cuentaVista, historial, tasas, operar, setOperar, oculto, setOculto, aviso,
    hecho,
    reiniciar: () => { setHecho(null); setHoja(false); },
    abrirHoja: () => { setMas(false); setPanel(false); setHoja(true); },
    abrirMas: () => setMas(true),
    irA: (t) => { setSup(null); setTab(t); },
    ver: setSup,
  };

  const Tab_ = ({ id, nombre, icono }: { id: Tab; nombre: string; icono: "inicio" | "plata" | "tarjeta" }) => (
    <button className="cel-tab" aria-current={tab === id && !sup ? "page" : undefined} onClick={() => { setSup(null); setTab(id); }}><Icono n={icono} />{nombre}</button>
  );

  return (
    <div className="cel">
      <div className="cel-escenario">
        <div className="cel-marco">
          <div className="cel-pantalla">
            <div className="cel-scroll" ref={scroll}>
              {error && <div className="cel-card alerta" style={{ marginBottom: 14 }}><p>{error}</p></div>}
              {conectar && (
                <div className="cel-card" style={{ marginBottom: 14 }}>
                  <h3>Conecta tu cuenta de Belo</h3>
                  <p className="cel-nota">Entras con tu cuenta en Belo y eliges qué puede hacer Milo. Empieza solo con «Consultar»: Milo no puede mover dinero.</p>
                  <a className="cel-btn" href={conectar} style={{ textAlign: "center" }}>Conectar con Belo</a>
                </div>
              )}
              {sup && <button className="b-atras" onClick={() => setSup(null)}><Icono n="atras" /> Volver</button>}
              <div key={sup ?? tab} className="cel-enter">
                {sup === "alcancias" && <Alcancias {...datos} />}
                {sup === "historial" && <Historial {...datos} />}
                {sup === "confianza" && <Confianza {...datos} />}
                {sup === "agentes" && <Agentes {...datos} />}
                {!sup && tab === "inicio" && <Inicio {...datos} />}
                {!sup && tab === "dinero" && <MiDinero {...datos} />}
                {!sup && tab === "tarjetas" && <Tarjetas {...datos} />}
              </div>
            </div>

            <nav className="cel-nav" aria-label="Navegación">
              <Tab_ id="inicio" nombre="Inicio" icono="inicio" />
              <Tab_ id="dinero" nombre="Mi dinero" icono="plata" />
              <button className="cel-milo-btn" onClick={() => setPanel(true)} aria-label="Abrir a Milo"><span className="pulso" /><MiloBoton /></button>
              <Tab_ id="tarjetas" nombre="Tarjetas" icono="tarjeta" />
              <button className="cel-tab" aria-current={mas ? "page" : undefined} onClick={() => setMas(true)}><Icono n="mas" />Más</button>
            </nav>

            {mas && <Mas cerrar={() => setMas(false)} aviso={aviso} abrirPanel={() => setPanel(true)} irA={datos.irA} ver={setSup} />}
            {panel && <PanelMilo plan={plan} cuenta={cuenta} historial={historial} cerrar={() => setPanel(false)} abrirPlan={() => setHoja(true)} irA={datos.irA} ver={setSup} />}
            {hoja && <SheetMilo saldoUsd={cuentaVista?.saldos.find((x) => x.moneda === "USDT")?.monto ?? null} pasoInicial={hecho ? 2 : 0} alAprobar={alAprobar} hecho={hecho} plan={plan} params={params} setParams={(f) => setParams(f)} setOperar={setOperar} cerrar={() => setHoja(false)} />}
            {toast && <div className="b-toast" role="status">{toast}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
