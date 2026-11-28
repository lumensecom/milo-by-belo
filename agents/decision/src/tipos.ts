// Tipos de la capa que decide y explica de Milo (función 1).
// Todo monto en USD va en dólares; todo monto en COP va en pesos; las tasas son COP por USD.

/** Un dato de la TRM oficial. */
export interface PuntoTrm {
  fecha: string; // YYYY-MM-DD (vigencia desde)
  valor: number; // COP por USD
}

/** Comisión en % según el monto (por ejemplo, el retiro de PayPal a Nequi). */
export interface Tramo {
  hastaUsd: number;
  pct: number;
}

/** Cómo cobra una ruta por convertir USD a COP. */
export interface Costo {
  /** % por debajo de la TRM al que la ruta te compra el dólar. null = no lo publica. */
  margenSobreTrmPct: number | null;
  /** % del monto que cobra (se descuenta en USD antes de convertir). */
  comisionPct?: number;
  /** Comisión en % según el monto. Si existe, reemplaza a comisionPct. */
  tramos?: Tramo[];
  /** Comisión fija por operación, en USD. */
  comisionFijaUsd?: number;
  /** Si a la comisión se le suma el IVA (19% en Colombia). */
  ivaSobreComision?: boolean;
}

export type Origen = "simulado" | "publicado" | "cotizacion";

export interface Fuente {
  texto: string;
  url?: string;
  fecha?: string;
}

/** Una forma de pasar dólares a pesos (una app, un banco, un retiro). */
export interface Ruta {
  id: string;
  nombre: string;
  origen: Origen;
  costo: Costo;
  /** Escenario caro cuando la fuente da un rango (por ejemplo, Payoneer: 1 a 4%). */
  costoAlto?: Costo;
  fuente?: Fuente;
  nota?: string;
}

/** Lo que te llega por una ruta para un monto dado. */
export interface Cotizacion {
  rutaId: string;
  nombre: string;
  origen: Origen;
  usd: number;
  /** false cuando la ruta no publica su margen o el monto está fuera de sus tarifas conocidas. */
  comparable: boolean;
  /** Pesos que te llegan (punto medio si hay rango). null si no es comparable. */
  pesos: number | null;
  /** Rango de pesos cuando la fuente da un rango. */
  pesosMin?: number;
  pesosMax?: number;
  /** Pesos efectivos por cada dólar que entregas. */
  tasaEfectiva: number | null;
  /** Lo que pierdes frente a convertir a la TRM, en pesos y en %. */
  costoVsTrmCop: number | null;
  costoVsTrmPct: number | null;
  /** Por qué no es comparable, o qué supuestos tiene. */
  notas: string[];
}

/** Las reglas que escribe y firma la persona. Mandan sobre cualquier predicción. */
export interface Reglas {
  /** Pesos que necesita este mes. */
  necesidadCopMes: number;
  /** Pesos que ya tiene. */
  copDisponible: number;
  /** Día en que necesita los pesos (YYYY-MM-DD). */
  fechaLimite: string;
  /** Si existe, solo cambia cuando la tasa efectiva llega a este valor (COP por USD). */
  tasaObjetivo?: number;
  /** Cambios por encima de este monto piden aprobación (modo agente). */
  topeSinAprobacionUsd: number;
  /** Dólares que nunca se cambian. */
  colchonUsd?: number;
  /** % de cada pago que se aparta para impuestos. Se queda en dólares y no se cambia. */
  apartarImpuestosPct?: number;
  /** Rutas que la persona puede usar. Si no viene, todas. */
  rutasPermitidas?: string[];
  /** Probabilidad mínima para tomar en cuenta una predicción (0 a 1). Por defecto 0,6. */
  confianzaMinimaPrediccion?: number;
  /** Acierto mínimo de la predicción en su prueba hacia adelante (%). Por defecto 55. */
  aciertoMinimoPct?: number;
  /** Qué parte cambiar hoy cuando una predicción confiable dice que el dólar sube (0 a 1). Por defecto 0,5. */
  fraccionAhoraSiSube?: number;
}

/**
 * Lo que entrega el modelo de predicción del compañero.
 * "sube" significa que el dólar sube frente al peso: más pesos por dólar si esperas.
 */
export interface Prediccion {
  fecha: string; // día en que se hizo la predicción (YYYY-MM-DD)
  horizonteDias: number; // para dentro de cuántos días
  direccion: "sube" | "baja" | "estable";
  probabilidad: number; // 0 a 1
  cambioEsperadoPct?: number;
  modelo: string; // nombre y versión
  /** % de acierto en una prueba hacia adelante (meses que el modelo no vio). */
  aciertoPruebaPct?: number;
}

export type Modo = "agente" | "recomendar";

export interface EntradaDecision {
  reglas: Reglas;
  saldoUsd: number;
  /** TRM vigente hoy. */
  trm: number;
  rutas: Ruta[];
  /** Historial de la TRM, del más viejo al más nuevo, para el aviso de día raro. */
  historialTrm?: PuntoTrm[];
  prediccion?: Prediccion;
  /** "agente": Milo propone y ejecuta con aprobación (Banca agéntica). "recomendar": la persona ejecuta (Plata sin fronteras). */
  modo?: Modo;
  /** Fecha de hoy (YYYY-MM-DD). Por defecto, la del sistema. */
  hoy?: string;
  /**
   * Ruta por la que de verdad se ejecuta (por ejemplo "belo", donde está la plata).
   * Si viene, Milo calcula con esa ruta y las demás solo se comparan. Si otra da más pesos, lo dice.
   */
  rutaEjecucion?: string;
  /** Rendimiento anual estimado que muestra la cuenta, en %, para contar lo que rinde lo que se queda. */
  rendimientos?: { dolaresAnualPct?: number; pesosAnualPct?: number };
  /** El pago que acaba de llegar, en dólares. Sobre él se calcula lo de impuestos. Por defecto, saldoUsd. */
  pagoUsd?: number;
}

/** Cómo queda repartido el pago: a pesos, apartado para impuestos y libre en dólares. */
export interface PlanPago {
  pagoUsd: number;
  /** Dólares que van a pesos (hoy más lo pendiente). */
  aPesosUsd: number;
  aPesosHoyUsd: number;
  /** Apartados para impuestos: se quedan en dólares. */
  impuestosUsd: number;
  /** Lo demás que queda en dólares, sin contar impuestos. */
  libresUsd: number;
  /** Todo lo que queda en dólares en la cuenta (impuestos + libres). */
  quedaEnDolaresUsd: number;
  /** % del saldo en dólares que se queda en la cuenta: lo que belo deja de ser «pasamanos». */
  quedaEnDolaresPct: number;
  /** Rendimiento estimado de un mes sobre lo que queda en dólares, si se sabe la tasa. */
  rendimientoMesUsd: number | null;
}

export interface AvisoDia {
  fecha: string;
  trm: number;
  promedio20: number;
  /** % de diferencia entre la TRM de hoy y su promedio de los 20 datos anteriores. */
  desviacionPct: number;
  /** % de los días del historial con una diferencia igual o más grande. */
  frecuenciaPct: number;
  raro: boolean;
  sentido: "alto" | "bajo" | "normal";
  texto: string;
}

export interface UsoPrediccion {
  usada: boolean;
  porque: string;
  prediccion: Prediccion;
}

export type Accion = "cambiar" | "cambiar_parte" | "esperar" | "nada";

/** Identificadores estables de las reglas que se aplicaron (para el recibo y los tests). */
export type Motivo =
  | "sin_necesidad"
  | "solo_lo_del_mes"
  | "no_alcanza_el_saldo"
  | "respeta_colchon"
  | "aparta_impuestos"
  | "tasa_objetivo_no_llega"
  | "fecha_limite_manda"
  | "prediccion_sube_parte"
  | "prediccion_baja_no_esperar"
  | "pasa_el_tope"
  | "sin_ruta_comparable";

export interface Decision {
  accion: Accion;
  /** Dólares a cambiar ahora. */
  usdAhora: number;
  /** Dólares que quedarían para después (estimado a la tasa de hoy). */
  usdDespues: number;
  /** Pesos que faltan para el mes. */
  faltaCop: number;
  ruta: Cotizacion | null;
  /** Todas las rutas cotizadas para el monto de hoy, de la que más pesos da a la que menos. */
  alternativas: Cotizacion[];
  requiereAprobacion: boolean;
  /** true en modo "recomendar": Milo no mueve la plata. */
  ejecutaLaPersona: boolean;
  motivos: Motivo[];
  aviso: AvisoDia | null;
  prediccion: UsoPrediccion | null;
  diasHastaLimite: number;
  trm: number;
  /** Texto corto para la persona. */
  explicacion: string;
  /** Texto para pedir aprobación (por ejemplo, por Telegram). null si no hace falta. */
  mensajeAprobacion: string | null;
  /** Qué estado mostrar en el componente <Milo estado /> de Diego. */
  estadoMilo: EstadoMilo;
  /** El plan del pago: a pesos, impuestos y lo que queda rindiendo. */
  plan: PlanPago;
}

/** Los estados del componente <Milo estado /> (milo/Milo.tsx del repo de coordinación) que usa esta capa. */
export type EstadoMilo = "idle" | "hablando" | "tu-manejas" | "hoy-conviene" | "mejor-espera";

export interface Ejecucion {
  rutaId: string;
  usd: number;
  /** Pesos que llegaron de verdad. Si no viene, se usa la cotización. */
  pesosRecibidos?: number;
  fechaHora: string; // ISO
  aprobadoPor?: string; // por ejemplo, "tú, por Telegram"
}

export interface Recibo {
  texto: string;
  usd: number;
  pesos: number;
  tasaEfectiva: number;
  trm: number;
  costoVsTrmCop: number;
  costoVsTrmPct: number;
  /** Cuánto más (o menos) te habría llegado por la peor ruta comparable. */
  frenteAPeorRuta: { nombre: string; diferenciaCop: number } | null;
  usdQueQuedan: number;
}
