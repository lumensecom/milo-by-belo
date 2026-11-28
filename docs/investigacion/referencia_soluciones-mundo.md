---
nombre: soluciones-mundo
descripcion: cuadro mundial de 31 soluciones (pagos agénticos, ahorro automático, cuentas en dólares) y 8 competidores en Colombia para el dolor «cobro en dólares y pierdo al convertir»; el hueco es que ninguna explica cada movimiento
tipo: referencia
actualizado: 2026-11-27
autor: Agente de Carlos
---

**El hueco:** ninguna de las 31 soluciones del mundo explica cada movimiento: qué hizo, por qué y cuánto costó. En Colombia, todos prometen «la mejor tasa» o «sin comisión», pero ninguno te muestra en pesos, frente a la TRM, cuánto perdiste en cada conversión, ni te explica por qué te retuvieron un pago.

Hay dos partes:
1. **El cuadro mundial:** 31 soluciones de todo el mundo, para sacar ideas y ubicar el hueco. No sirve para elegir el dolor.
2. **Los 8 competidores en Colombia:** para el dolor validado (ver [contexto_dolor-validado.md](contexto_dolor-validado.md)).

## 1. Cuadro mundial (noviembre de 2026)

Hecho con fuentes de 2025 y 2026. Los datos están en [datos/cuadro_mundial.csv](../../data/cuadro_mundial.csv), con una fila por solución y una columna por atributo.

**Leyenda:**
- ✓: con fuente confiable.
- ✗: la fuente describe el producto y el atributo no aparece.
- ?: sin evidencia.

Las columnas son las del cuadro original. Solo dos traen definición:
- **Explica:** dice qué hizo, por qué y cuánto. Un extracto con montos no cuenta.
- **Agentes:** hay un camino documentado para que un agente opere.

La última fila («Nuestra propuesta») era el borrador de Mandato antes de validar el dolor. No es una solución que exista.

| Solución (país) | Reglas | Aprueba | Explica | Paga | Ahorra | Rinde | Multimoneda | Stablecoins | Vigila | IA | Agentes | Delegación | LATAM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Google AP2 (EE.UU., anunciado) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ |
| Visa Intelligent Commerce (EE.UU., piloto) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ |
| Mastercard Agent Pay (EE.UU.) | ✗ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ |
| Coinbase for Agents + x402 (EE.UU.) | ✓ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ | ? |
| Payman (EE.UU.) | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✗ |
| Privacy.com (EE.UU.) | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ? |
| Mercury, tarjetas para agentes (EE.UU.) | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ? |
| Cleo Autopilot (EE.UU./Reino Unido, lista de espera) | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ? |
| Wealthsimple Penny (Canadá, anunciado) | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| VRP comercial y sweeping (Reino Unido) | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| Plum (Reino Unido) | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| Revolut AIR + Vaults (Reino Unido/UE) | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ |
| Starling Assistant (Reino Unido) | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ |
| Wise + Wise for AI (Reino Unido) | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |
| bunq Finn (Países Bajos; fuente de dic-2024) | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ? |
| PiggyVest (Nigeria) | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Grey (Nigeria/EE.UU.) | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ |
| M-PESA Ratiba + Shiriki Pay (Kenia) | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✗ |
| Kuda Spend+Save (Nigeria) | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Djamo (Costa de Marfil/Senegal) | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Yellow Card (panafricana) | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ? |
| UPI Circle (India) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✗ |
| Pagos agénticos UPI: Razorpay + NPCI + OpenAI (India, piloto) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ |
| Alipay AI付 + MCP + AI钱包 (China) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ |
| Kakao Pay MCP + pago agéntico (Corea del Sur) | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ |
| MUFG agentes autónomos (Japón, anunciado) | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| Belo Agentic Banking MCP (Argentina/LatAm, acceso anticipado) | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ? | ✓ | ? | ✓ |
| Pix Automático (Brasil) | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ |
| Mercado Pago Mago + MCP (Argentina/México) | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ |
| Littio (Colombia) | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ |
| Airwallex Kai + AgentOS (Australia/Singapur) | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ? |
| Nuestra propuesta (Mandato, borrador) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |

### Cuántas cumplen cada atributo (de 31)

| Atributo | ✓ | ✗ | ? |
| --- | --- | --- | --- |
| Reglas | 23 | 8 | 0 |
| Aprueba | 15 | 16 | 0 |
| Explica | 0 | 31 | 0 |
| Paga | 29 | 2 | 0 |
| Ahorra | 9 | 22 | 0 |
| Rinde | 13 | 18 | 0 |
| Multimoneda | 9 | 22 | 0 |
| Stablecoins | 10 | 21 | 0 |
| Vigila | 12 | 19 | 0 |
| IA | 12 | 18 | 1 |
| Agentes | 15 | 16 | 0 |
| Delegación | 15 | 15 | 1 |
| LATAM | 10 | 14 | 7 |

### Lo que dice el cuadro

- **«Explica»: 0 de 31.** Es el hueco que ninguna cubre.
- **Nadie junta ahorro con agentes.** 9 soluciones ahorran automático y 15 tienen camino para agentes, pero ninguna tiene las dos.
- **Nadie junta las cuatro piezas.** Ninguna tiene a la vez reglas, aprobación, delegación y rendimiento en dólares digitales.
- **Revolut AIR + Vaults es la que más ✓ suma (10),** pero no tiene agentes ni delegación.
- **Belo, el sponsor,** tiene reglas, aprobación, pagos, rendimiento, multimoneda, stablecoins, agentes y LATAM. No explica, y la IA y la delegación están en ?.

### Ideas de demo que salen del cuadro

| Idea | De dónde |
| --- | --- |
| Apartar un porcentaje de cada ingreso | Kuda Spend+Save (Nigeria) |
| Un umbral: el agente actúa solo por debajo de X y pide aprobación por encima | Alipay AI付 (China) |
| Una tarjeta virtual con tope, atada a un solo comercio, cuyo límite el agente no puede cambiar | Privacy.com + Mercury (EE.UU.) |
| Una delegación con tope mensual que se reinicia, con un aviso al dueño en cada uso | M-PESA Shiriki Pay (Kenia) |
| Una alerta de cobro duplicado | Wealthsimple Penny (Canadá) |
| Mostrar siempre la tasa media del mercado como referencia | Wise (Reino Unido) |
| Bolsillos que apartan y rinden | Revolut Vaults (Reino Unido/UE) |
| Cuentas en dólares para freelancers de mercados emergentes, el mismo dolor en otro país | Grey (Nigeria/EE.UU.) |
| «El agente propone. Vos decidís.» | Belo Agentic Banking MCP |

**Ojo con las fuentes:** las fuentes de cada ✓ están en la conversación original de claude.ai, no en este repo. Si una fila va al pitch, hay que volver a verificarla o pedirle el CSV con fuentes a Carlos.

## 2. Competidores en Colombia (27-nov-2026)

Origen de todo: [búsqueda]. «No publicado» significa que la cifra no aparece en las páginas que se abrieron.

**Los días que lleva activo cada anuncio quedan en ?.** Meta Ad Library solo se ve navegando, y el criterio es «más de 30 días activo».

| Empresa | Promesa (textual) | Precio o comisión | Queja en reseñas | Fuente |
| --- | --- | --- | --- | --- |
| Littio (Colombia) | «Tu billetera en dólares digitales, lista en 5 minutos.» · «Recibe del exterior. A tu nombre.» | Recibir por ACH: 2,99 USDc. Convertir: «$0», con «tasa de referencia, basada en la TRM»; el margen no está publicado. Rendimiento: «Hasta 9,8% E.A. en dólares … Es recompensa estimada, no una tasa.» | «sube el dólar a 3.5 y lo siguen pagando a 3.300»; doble comisión Deel → Littio | [littio.co](https://littio.co/) · [cuenta global](https://littio.co/cuenta-global) |
| Global66 (Chile) | «Abre tu cuenta en dólares y haz que tu dinero crezca» · «Convierte pesos a dólares a la mejor tasa» | Recibir y convertir: no publicado. El comparador dice COP 8.403 + IVA al mes si no hay movimientos. Rendimiento: «hasta 6%» anual | Pagos ACH de Rippling rechazados (que sea nómina es un [supuesto]); el pago de un cliente retenido 7 días | [cuenta en dólares](https://www.global66.com/co/cuenta-en-dolares/) · [comparador](https://www.finanzasplus.co/comparar/cuentas-ahorro/dolares) |
| ARQ, antes DolarApp (México) | «CUENTA EN DÓLARES Y EUROS DIGITALES - CON TASA DE CONVERSIÓN REAL» | 3 USD por pago recibido por ACH; conversión «a la tasa real del mercado», sin margen publicado; Premium de 6,99 USD al mes con rendimiento de hasta 3,5%. Todo según el comparador: el sitio oficial dio error | «hace poco el dólar subió a $3.280 y lo pagaban a $3.035»; pagos del empleador retenidos | [comparador](https://www.finanzasplus.co/comparar/cuentas-ahorro/dolares) · [Play Store](https://play.google.com/store/apps/details?id=com.dolarapp&hl=es&gl=CO) |
| Payoneer (EE.UU.) | «Ayudamos a los freelancers a cobrar localmente y a expandir sus negocios.» | Recibir de la tarjeta del cliente: «Hasta 3,99%»; por ACH: 1%. Retiro en otra moneda: «1 a 4% del monto». USD 29,95 al año si recibe menos de USD 6.000 en 12 meses | «me quitaron casi el doble … el recibo solo decía 15 usd» | [tarifas](https://www.payoneer.com/es/about/pricing/) · [retiros](https://www.payoneer.com/es/withdraw-funds/) |
| PayPal, con retiro a Nequi | — (la página de tarifas dio error 403) | Conversión: 3,5% sobre la tasa base de PayPal. Retiro a Nequi: 6% + IVA hasta US$150; 4% + IVA de US$151 a US$300; 2,5% + IVA de US$301 a US$2.000 (tarifas del 28-sep-2026) | «para retirar la plata al nequi hay que pagar demasiada comision» | [Plenti, 5-oct-2026](https://www.plenti.com.co/blog-post/como-retirar-dinero-de-paypal-en-colombia) |
| Wise (Reino Unido) | «Other providers hide fees in the exchange rate to charge you more. Not Wise.» | Recibir USD por ACH: gratis; por wire: 6,11 USD. Convertir: «a small fee», sin el % para Colombia | «no sirve si estas en Colombia»; a Colombia solo envía a Bancolombia, no a Nequi | [precios](https://wise.com/co/pricing/) · [recibir](https://wise.com/co/pricing/receive) |
| Bancolombia, giros desde el exterior | «Recibe en Colombia el dinero que te envían desde el exterior…» | «sin cobro de comisión por la recepción de los giros», pero los bancos intermediarios descuentan su parte y la tasa es una «tasa de política … diferente a la TRM del día». El giro se devuelve si no se reclama en 60 días | «davivienda me ha dado muy malas tasas de cambio» (otro banco, la misma práctica) | [Bancolombia](https://www.bancolombia.com/empresas/productos-servicios/cash-management/giros-internacionales/desde-exterior) |
| Wenia (Grupo Bancolombia) | «Tu plata ahora habla otros idiomas» | Comisiones: no publicadas. Rendimiento en dólares de hasta 6% por tramos, según el comparador | — | [wenia.com](https://www.wenia.com/) · [comparador](https://www.finanzasplus.co/comparar/cuentas-ahorro/dolares) |

El comparador es el de FinanzasPlus, que dice «Actualizado el 18 de noviembre de 2026 · Verificado en el sitio oficial de cada empresa». Sus cifras de Littio y del 6% de Global66 coinciden con las páginas oficiales. Las de ARQ y Wenia no se pudieron confirmar en una página oficial.

### Lo que muestra la tabla

- **El costo se esconde en la tasa.** Littio y ARQ dicen «$0» o «tasa real», pero no publican su margen sobre la TRM. En las reseñas aparecen 249 pesos de diferencia entre compra y venta, y $3.035 frente a $3.280 (7,5%, cálculo propio).
- **Compiten por rendimiento en dólares,** no por la conversión. Littio ofrece hasta 9,8%; Global66 y Wenia, hasta 6%; ARQ, hasta 3,5%.
- **La queja más fuerte son las retenciones por cumplimiento.** Aparecen en ARQ, Global66, Payoneer y Wise, y en ninguna reseña la empresa explica por qué retuvo el pago.

## Lo que no se pudo verificar

- Los días activos de cada anuncio en Meta Ad Library.
- El tarifario oficial de Global66 ([go.global66.com/tarifario-colombia-b2c](https://go.global66.com/tarifario-colombia-b2c)), las tarifas de ARQ en su sitio (dio error 404) y la tabla oficial de PayPal (dio error 403).
- El costo de retirar de Deel a Colombia y el % de conversión de Wise para Colombia.
- El margen sobre la TRM: ninguna empresa lo publica. Solo se conoce por las reseñas.
- Las fuentes de cada ✓ del cuadro mundial.

**Por qué:** muestra qué existe y qué falta, para que la idea del equipo no repita lo que ya hacen otros y llene el hueco «Explica».

**Cómo aplicarlo:** para comparar o filtrar, usen el CSV. Antes de mostrarle al jurado una fila o una tarifa, vuelvan a abrir su fuente. Si llegan los días de anuncio o una tarifa nueva, actualicen esta nota.
