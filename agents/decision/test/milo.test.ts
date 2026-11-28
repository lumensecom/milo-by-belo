import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analizarDia,
  aplicarCotizaciones,
  cotizar,
  decidir,
  generarRecibo,
  rutasDeEjemplo,
  usdParaPesos,
  rutaBeloPublicada,
  eventosDeDecision,
  eventosDeRecibo,
} from "../src/index.ts";
import type { EntradaDecision, Prediccion, PuntoTrm, Reglas } from "../src/index.ts";

const TRM = 3498.46;
const HOY = "2026-11-28";

const reglas: Reglas = {
  necesidadCopMes: 2_500_000,
  copDisponible: 0,
  fechaLimite: "2026-12-05",
  topeSinAprobacionUsd: 300,
};

// Las pruebas fijan el margen de Belo en 1,0% para no depender del valor por defecto.
const rutasPrueba = rutasDeEjemplo.map((r) => (r.id === "belo" ? { ...r, costo: { margenSobreTrmPct: 1.0 } } : r));

function entrada(extra: Partial<EntradaDecision> = {}, r: Partial<Reglas> = {}): EntradaDecision {
  return { reglas: { ...reglas, ...r }, saldoUsd: 1500, trm: TRM, rutas: rutasPrueba, hoy: HOY, ...extra };
}

const pred = (p: Partial<Prediccion> = {}): Prediccion => ({
  fecha: HOY,
  horizonteDias: 3,
  direccion: "sube",
  probabilidad: 0.7,
  modelo: "modelo-prueba v1",
  aciertoPruebaPct: 60,
  ...p,
});

const id = (rutaId: string) => rutasPrueba.find((r) => r.id === rutaId)!;

test("PayPal → Nequi usa el tramo de 2,5% + IVA y el 3,5% de conversión", () => {
  const c = cotizar(id("paypal-nequi"), 722, TRM);
  const esperado = 722 * (1 - 0.025 * 1.19) * TRM * (1 - 0.035);
  assert.ok(c.comparable);
  assert.ok(Math.abs(c.pesos! - esperado) < 0.01);
});

test("PayPal por encima de US$2.000 no es comparable: no hay tarifa verificada", () => {
  assert.equal(cotizar(id("paypal-nequi"), 2500, TRM).comparable, false);
});

test("las rutas sin margen publicado no son comparables, hasta que se pega la tasa", () => {
  assert.equal(cotizar(id("littio"), 500, TRM).comparable, false);
  const [littio] = aplicarCotizaciones([id("littio")], { littio: 3480 }, TRM);
  const c = cotizar(littio, 500, TRM);
  assert.ok(c.comparable);
  assert.ok(Math.abs(c.pesos! - (500 - 2.99) * 3480) < 0.01);
});

test("el caso de la demo: US$722 por Belo, con aprobación porque pasa el tope de US$300", () => {
  const d = decidir(entrada());
  assert.equal(d.accion, "cambiar");
  assert.equal(d.usdAhora, 722);
  assert.equal(d.ruta!.rutaId, "belo");
  assert.ok(d.ruta!.pesos! >= 2_500_000);
  assert.ok(Math.abs(d.ruta!.costoVsTrmPct! - 1.0) < 1e-9);
  assert.equal(d.requiereAprobacion, true);
  assert.ok(d.motivos.includes("solo_lo_del_mes") && d.motivos.includes("pasa_el_tope"));
  assert.match(d.mensajeAprobacion!, /¿Apruebas\?/);
  assert.match(d.explicacion, /PayPal → Nequi te llegarían/);
});

test("usdParaPesos encuentra el mínimo de dólares que alcanza", () => {
  const u = usdParaPesos(id("belo"), 2_500_000, TRM)!;
  assert.ok(cotizar(id("belo"), u, TRM).pesos! >= 2_500_000);
  assert.ok(cotizar(id("belo"), u - 1, TRM).pesos! < 2_500_000);
});

test("si ya tiene los pesos del mes, no hace nada", () => {
  const d = decidir(entrada({}, { copDisponible: 2_600_000 }));
  assert.equal(d.accion, "nada");
  assert.deepEqual(d.motivos, ["sin_necesidad"]);
});

test("nunca cambia más de lo que hay ni toca el colchón", () => {
  const d = decidir(entrada({ saldoUsd: 500 }, { colchonUsd: 100 }));
  assert.equal(d.usdAhora, 400);
  assert.ok(d.motivos.includes("no_alcanza_el_saldo") && d.motivos.includes("respeta_colchon"));
});

test("con tasa objetivo que no llega y tiempo de sobra, espera", () => {
  const d = decidir(entrada({}, { tasaObjetivo: 3600 }));
  assert.equal(d.accion, "esperar");
  assert.equal(d.usdAhora, 0);
  assert.equal(d.requiereAprobacion, false);
});

test("el día límite, cambia aunque la tasa no llegue, pero pide aprobación", () => {
  const d = decidir(entrada({}, { tasaObjetivo: 3600, fechaLimite: HOY, topeSinAprobacionUsd: 5000 }));
  assert.equal(d.accion, "cambiar");
  assert.equal(d.requiereAprobacion, true);
  assert.ok(d.motivos.includes("fecha_limite_manda"));
});

test("una predicción confiable de que sube: cambia la mitad hoy", () => {
  const d = decidir(entrada({ prediccion: pred() }));
  assert.equal(d.accion, "cambiar_parte");
  assert.equal(d.usdAhora, 361);
  assert.equal(d.usdDespues, 361);
  assert.equal(d.prediccion!.usada, true);
});

test("una predicción con poca probabilidad no cambia nada", () => {
  const d = decidir(entrada({ prediccion: pred({ probabilidad: 0.55 }) }));
  assert.equal(d.accion, "cambiar");
  assert.equal(d.prediccion!.usada, false);
});

test("una predicción sin acierto en prueba hacia adelante no se usa", () => {
  const d = decidir(entrada({ prediccion: pred({ aciertoPruebaPct: undefined }) }));
  assert.equal(d.prediccion!.usada, false);
  assert.equal(d.accion, "cambiar");
});

test("la fecha límite manda sobre la predicción", () => {
  const d = decidir(entrada({ prediccion: pred({ horizonteDias: 10 }) }));
  assert.equal(d.accion, "cambiar");
  assert.equal(d.prediccion!.usada, false);
});

test("la tasa objetivo manda sobre la predicción", () => {
  const d = decidir(entrada({ prediccion: pred() }, { tasaObjetivo: 3600 }));
  assert.equal(d.accion, "esperar");
  assert.equal(d.prediccion!.usada, false);
});

test("en modo recomendar, Milo no ejecuta ni pide aprobación", () => {
  const d = decidir(entrada({ modo: "recomendar" }));
  assert.equal(d.ejecutaLaPersona, true);
  assert.equal(d.requiereAprobacion, false);
  assert.match(d.explicacion, /Milo no mueve tu plata/);
});

test("aviso de día raro: un salto grande se marca y un día normal no", () => {
  const plano: PuntoTrm[] = Array.from({ length: 100 }, (_, i) => ({
    fecha: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
    valor: 4000 + (i % 2 ? 5 : -5),
  }));
  const alto = analizarDia([...plano, { fecha: "2026-05-01", valor: 4200 }])!;
  assert.equal(alto.raro, true);
  assert.equal(alto.sentido, "alto");
  const normal = analizarDia([...plano, { fecha: "2026-05-01", valor: 4000 }])!;
  assert.equal(normal.raro, false);
});

test("el estado de Milo: aprobación, espera y nunca «hoy conviene» en un día normal", () => {
  assert.equal(decidir(entrada()).estadoMilo, "tu-manejas");
  assert.equal(decidir(entrada({}, { tasaObjetivo: 3600 })).estadoMilo, "mejor-espera");
  assert.equal(decidir(entrada({}, { copDisponible: 3_000_000 })).estadoMilo, "idle");
  // sin aprobación (tope alto) y sin historial: día normal → explica, no celebra
  assert.equal(decidir(entrada({}, { topeSinAprobacionUsd: 5000 })).estadoMilo, "hablando");
  // con la tasa objetivo alcanzada sí es «hoy conviene»
  assert.equal(decidir(entrada({}, { topeSinAprobacionUsd: 5000, tasaObjetivo: 3400 })).estadoMilo, "hoy-conviene");
});

test("con rutaEjecucion se cambia por Belo, y si otra ruta da más pesos lo dice", () => {
  // Belo con un margen real peor que Payoneer (punto medio 2,5%)
  const caro = rutasDeEjemplo.map((r) => (r.id === "belo" ? { ...r, costo: { margenSobreTrmPct: 3 } } : r));
  const d = decidir(entrada({ rutas: caro, rutaEjecucion: "belo", rendimientos: { dolaresAnualPct: 10, pesosAnualPct: 14.23 } }));
  assert.equal(d.ruta!.rutaId, "belo");
  assert.match(d.explicacion, /Ojo: por Payoneer → banco te llegarían \$[\d.]+ más/);
  assert.match(d.explicacion, /los dólares 10,0% y los pesos 14,2% rinden al año/);
});

test("el plan del pago: aparta impuestos, cambia solo lo del mes y dice cuánto se queda", () => {
  const e = entrada({ pagoUsd: 1500, rendimientos: { dolaresAnualPct: 10, pesosAnualPct: 14.23 } }, { apartarImpuestosPct: 20 });
  const d = decidir(e);
  assert.equal(d.usdAhora, 722);
  assert.equal(d.plan.impuestosUsd, 300);
  assert.equal(d.plan.libresUsd, 478);
  assert.equal(d.plan.quedaEnDolaresUsd, 778);
  assert.ok(Math.abs(d.plan.quedaEnDolaresPct - (778 / 1500) * 100) < 1e-9);
  assert.ok(Math.abs(d.plan.rendimientoMesUsd! - (778 * 0.1) / 12) < 1e-9);
  assert.ok(d.motivos.includes("aparta_impuestos"));
  assert.match(d.explicacion, /US\$300 apartados para impuestos y US\$478 libres/);
  assert.match(d.explicacion, /el 52% de tus dólares se queda en tu cuenta/);
  assert.match(d.explicacion, /daría unos US\$6,48 en un mes/);

  const r = generarRecibo(e, d, { rutaId: "belo", usd: 722, fechaHora: "2026-11-28T10:42:00", aprobadoPor: "tú, en la app de belo" });
  assert.match(r.texto, /Apartado para impuestos: US\$300, en dólares\./);
  assert.match(r.texto, /tus reglas dicen «solo lo que necesito este mes: \$2\.500\.000» y «aparta el 20% de cada pago para impuestos»/);
  assert.match(r.texto, /US\$778 \(US\$300 de impuestos y US\$478 libres\)/);
});

test("lo de impuestos no se toca aunque no alcance para el mes", () => {
  const d = decidir(entrada({ saldoUsd: 500, pagoUsd: 500 }, { apartarImpuestosPct: 20 }));
  assert.equal(d.plan.impuestosUsd, 100);
  assert.equal(d.usdAhora, 400);
  assert.ok(d.motivos.includes("no_alcanza_el_saldo"));
  assert.match(d.explicacion, /sin tocar lo apartado para impuestos/);
});

test("con el precio publicado de belo, la ruta pasa a «publicado» con su margen real", () => {
  const [belo] = rutasDeEjemplo;
  const r = rutaBeloPublicada(belo, { par: "USDT/COLt", compra: 3441.24, venta: 3519.54, spreadPct: 2.22, leidoEn: "2026-11-28T19:31:00Z" }, TRM);
  assert.equal(r.origen, "publicado");
  assert.ok(Math.abs(r.costo.margenSobreTrmPct! - (1 - 3441.24 / TRM) * 100) < 1e-9);
  const d = decidir(entrada({ rutas: rutasDeEjemplo.map((x) => (x.id === "belo" ? r : x)), rutaEjecucion: "belo" }));
  assert.ok(Math.abs(d.ruta!.tasaEfectiva! - 3441.24) < 1e-6);
  assert.match(d.explicacion, /Precio publicado por belo ahora/);
});

test("los eventos para la mascota: pide aprobación con monto, recibe, tasa y costo", () => {
  const e = entrada({ pagoUsd: 1500 }, { apartarImpuestosPct: 20 });
  const d = decidir(e);
  const ev = eventosDeDecision(d);
  const pide = ev.find((x) => x.tipo === "pide-aprobacion")!;
  assert.equal(pide.agente, "cambio");
  assert.match(pide.mensaje, /US\$722 a pesos, US\$300 para impuestos y US\$478 libres/);
  assert.equal(pide.aprobacion!.monto, "722 dólares digitales");
  assert.match(pide.aprobacion!.comision, /frente a la TRM/);
  const r = generarRecibo(e, d, { rutaId: "belo", usd: 722, fechaHora: "2026-11-28T10:42:00", aprobadoPor: "tú" });
  assert.equal(eventosDeRecibo(r, d)[1].tipo, "logro");
});

test("el recibo explica el costo frente a la TRM y quién aprobó", () => {
  const e = entrada();
  const d = decidir(e);
  const r = generarRecibo(e, d, { rutaId: "belo", usd: 722, fechaHora: "2026-11-28T10:42:00", aprobadoPor: "tú, por Telegram" });
  assert.equal(r.usdQueQuedan, 778);
  assert.ok(Math.abs(r.costoVsTrmPct - 1.0) < 1e-9);
  assert.match(r.texto, /frente a la TRM, este cambio te costó/);
  assert.match(r.texto, /tú, por Telegram, a las 10:42 a\. m\./);
  assert.match(r.texto, /solo lo que necesito este mes: \$2\.500\.000/);
  assert.ok(r.frenteAPeorRuta && r.frenteAPeorRuta.diferenciaCop > 0);
});
