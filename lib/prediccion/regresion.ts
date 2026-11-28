// Modelo de predicción de la tasa. ← AQUÍ ENCHUFA SANTIAGO B.
//
// Esto es solo una regresión lineal de EJEMPLO sobre los últimos 20 datos, para que el banco de pruebas (evaluar.ts) y la ruta
// /api/prediccion funcionen de punta a punta. Reemplázalo por tu modelo manteniendo la firma de PuertoPrediccion.
//
// Datos que necesitas, ya listos:
//  - Historial diario de la TRM 2021-2026 (1.397 datos): GET /api/trm (JSON) o /api/trm?formato=csv, o data/trm_2021_2026.json.
//  - La TRM es la tasa oficial de Colombia (Superfinanciera, datos.gov.co): es un promedio de las operaciones del día anterior.
//    La que da Belo es otra: lo que paga por un dólar digital (API pública https://api.belo.app/public/price); hoy ≈ 1,64 % bajo la TRM.
//    No hay historial público de la cotización de Belo; si se quiere, hay que muestrearla.
//
// Cuidado (docs/producto/contexto_viabilidad-milo.md): con 70 meses de TRM, adivinar el día casi no le gana a cambiar el mismo día
// (techo de 1,1 % a 2,4 %), y la correlación de un día de la TRM puede ser un efecto de promediar. Por eso el banco de pruebas
// mide hacia adelante y contra la clase mayoritaria. Se pueden probar factores nuevos (calendario, dólar global, petróleo), pero
// cada uno hay que justificarlo con la prueba; Milo solo usa el modelo si le gana.
import type { Prediccion, PuntoTrm } from "../../agents/decision/src/tipos.ts";
import type { PuertoPrediccion } from "../puertos/tipos.ts";

const VENTANA = 20;
const UMBRAL_PCT = 0.2;

export const regresionEjemplo: PuertoPrediccion = {
  nombre: "regresion-lineal-ejemplo-v0",
  predecir(historial: PuntoTrm[], horizonteDias: number): Prediccion | null {
    if (historial.length < VENTANA) return null;
    const ult = historial.slice(-VENTANA);
    const n = ult.length;
    const mx = (n - 1) / 2;
    const my = ult.reduce((s, p) => s + p.valor, 0) / n;
    let sxy = 0;
    let sxx = 0;
    ult.forEach((p, i) => {
      sxy += (i - mx) * (p.valor - my);
      sxx += (i - mx) * (i - mx);
    });
    const pendiente = sxy / sxx; // COP por día
    const hoy = ult[n - 1];
    const cambioEsperadoPct = ((pendiente * horizonteDias) / hoy.valor) * 100;
    const direccion = Math.abs(cambioEsperadoPct) < UMBRAL_PCT ? "estable" : cambioEsperadoPct > 0 ? "sube" : "baja";
    return {
      fecha: hoy.fecha,
      horizonteDias,
      direccion,
      probabilidad: 0.5, // placeholder: este ejemplo no estima probabilidades
      cambioEsperadoPct,
      modelo: "regresion-lineal-ejemplo-v0",
    };
  },
};
