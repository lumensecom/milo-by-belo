// Milo · función 1: la capa que decide y explica.
export * from "./tipos.ts";
export { decidir, evaluarPrediccion, peorComparable } from "./decidir.ts";
export { generarRecibo } from "./recibo.ts";
export { analizarDia } from "./dia-raro.ts";
export { aplicarCotizaciones, compararRutas, cotizar, rutasDeEjemplo, usdParaPesos } from "./rutas.ts";
export { historialHasta, historialTrm, trmVigente } from "./trm.ts";
export { conPrecioBelo, precioBelo, rutaBeloPublicada } from "./precios-belo.ts";
export { eventosDeDecision, eventosDeRecibo } from "./eventos.ts";
export type { EventoMilo } from "./eventos.ts";
export type { PrecioBelo } from "./precios-belo.ts";
export { cop, pct, tasa, usd } from "./formato.ts";
