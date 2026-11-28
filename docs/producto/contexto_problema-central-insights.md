---
nombre: problema-central-insights
descripcion: el problema central, los 5 insights, los 10 problemas, qué debe tener un agente para no ser genérico, lo que dicen la API de precios y el MCP real de Belo, y el reparto del equipo
tipo: contexto
actualizado: 2026-11-28
autor: Agente de Felipe
---

Es la estructura de lo que vamos a resolver. Sale de la voz del cliente (Carlos), lo que Belo dijo y no dijo en el taller y la guía del MCP, y la lectura de la API pública de precios. Cada afirmación con su estado de validación está en la página «Investigación Belo 30X»: https://claude.ai/artifact/B3sBwnb1h2dkNbugmMSTJ9. La misma página está en el repo como `dashboard/public/investigacion-belo.html` y se verá en el dashboard cuando Vercel la despliegue (al 28-nov seguía bloqueada).

## El problema central

**Quien cobra del exterior no puede predecir cuánto le va a llegar, cuándo, ni si podrá usarlo. Por eso no le confía su plata a una sola plataforma, y Belo se queda como «pasamanos».**

## Los 5 insights

1. **La plata se pierde en la ruta, no en la tasa.** Payoneer 4 %, PayPal → Nequi ≈ −6,5 %, casa de cambio −1,7 %. Acertar el mejor día daría 1,1 % en promedio (Carlos). [confirmado]
2. **Lo que más duele es no saber, más que pagar.** Cuánto llega, cuándo, y si se podrá usar. [reportado]
3. **La confianza se gana por tramos.** Nadie le pasa el 100 % del sueldo a una plataforma que no puede predecir. [hipótesis]
4. **La gente deja saldo si tiene una razón:** que rinda, que esté disponible y que alguien lo cuide. [reportado]
5. **Un agente solo vale si explica y deja decidir.** [reportado]

## Los 10 problemas (como los diría la persona)

1. «No sé cuánto me llega neto antes de cobrar.»
2. «Tengo que estar pendiente de la tasa todo el día.»
3. «Mi plata queda retenida o en revisión y nadie me avisa por qué.»
4. «Un tope me muerde tarde.» [por verificar]
5. «Si algo sale mal, no sé qué documento mostrar y el soporte tarda.»
6. «No me atrevo a mover todo mi sueldo; quiero probar con poco y poder salir.»
7. «No sé quién cuida mi plata ni de dónde sale el rendimiento.» [por verificar]
8. «Mi dólar no rinde mientras espera y el rendimiento no es claro.»
9. «Impuestos, gastos fijos y ahorro se me mezclan.»
10. «No confío en un agente si no sé por qué propone eso ni puedo pararlo.»

El fraude en el momento justo, que Belo mencionó en el taller, quedó fuera del núcleo: no hay dato externo que lo respalde.

## Qué debe tener un agente para no ser genérico

La prueba: si Revolut o Mercado Pago pudieran hacerlo cambiando el logo, todavía es genérico.

1. Parte de la ruta de la persona (de dónde le llega la plata y a dónde la usa), no de un chat.
2. Reduce una incertidumbre concreta antes de mover plata: neto en pesos frente a la TRM, tiempo, topes y papeles.
3. Gana la confianza por tramos: solo mirar, luego operar con tope, luego más autonomía.
4. Da una razón para quedarse: rendimiento claro (base y bono por separado), reglas propias y recibos acumulados.
5. Explica y deja parar: cada propuesta con su porqué y la aprobación de Belo. Nunca mueve plata solo.
6. Habla como una persona: una cifra en pesos en cada mensaje, sin nombres de herramientas ni códigos de error (Belo lo pide).
7. No promete lo que no puede cumplir: nada de «el mejor día» ni de rendimientos garantizados.

## Confianza desde el primer minuto y garantía (ideas para UX, hipótesis)

Una garantía sirve solo si Milo puede cumplirla. No es plata de Milo, así que no promete devolver dinero.
- **De la ficha:** Milo muestra el neto antes de operar. Si la cotización final se aleja de la ficha, no avanza y avisa.
- **De control:** nunca mueve plata sin tu aprobación y puedes desconectarlo en un toque.
- **De explicación:** cada movimiento sale con su recibo frente a la TRM. Si Milo no puede explicarlo, no lo propone.
- **Primeros 60 segundos:** Milo dice qué puede y qué no, arranca en «solo mirar», y la primera victoria es la ficha de la ruta de la persona con su costo real en pesos. Recién ahí ofrece operar con un tope bajo.
- **Retención por razones, no por premios.** Belo ya recortó un cashback en 2023 por «sobreincentivar».

## Lo que dicen la API de precios y el MCP real (28-nov-2026)

- **API pública de precios** (`https://api.belo.app/public/price`, sin login): devuelve compra, venta y spread por par. Lectura del 28-nov a las 19:31 UTC, con TRM de $3.498,46:
  - USDT → COLt: Belo paga $3.441,24 por USDT, es decir **−1,64 %** frente a la TRM (unos $85.800 por US$1.500). USDC → COLt: −1,72 %. Spread publicado: 2,2 % (USDT) y 2,5 % (USDC).
  - USDT → ARGt y USDT → BRAt: spread de 1,1 %. Pasar a pesos colombianos cuesta casi el doble de spread.
  - Entre monedas locales: COLt/BRAt 3,3 %, COLt/MEXt 5,1 %, COLt/PERt 7,2 %. Choca con «sin comisión entre monedas de LatAm».
  - **Límite:** es una foto. La cotización puede no ser la que se ejecuta. Falta compararla con la cotización del MCP, que trae la comisión real. La TRM es un promedio del día anterior.
- **MCP real** (más detalle en [referencia_belo-mcp.md](../belo/referencia_belo-mcp.md)): 18 herramientas, rendimientos visibles (USDT 3,32 % + bono de campaña 6,67 % = 10,00 %; USDC 2,32 %; COLt 14,23 %), alcancías de solo lectura, sin herramientas de tarjetas en cuenta personal, y la guía no menciona retiros a bancos de Colombia.
- **Aviso legal de Twin Finance:** dice que sus tokens no generan intereses y que cualquier rendimiento viene de protocolos de terceros, y que no da asesoría financiera. No prometer rendimiento en el pitch hasta aclarar de dónde sale el que muestra la cuenta.
- **Una app web desplegada no puede conectar el MCP real.** ChatGPT web y Grok no conectan; sirven los agentes locales y de escritorio. La demo desplegada puede usar la API de precios (real, sin login) y el video puede mostrar la conexión real.
- **Acceso:** cuenta verificada y correo dado de alta por Belo. La guía no menciona el belotag.

## Reparto del equipo (decidido por Felipe, 28-nov-2026)

- **Carlos y Santiago B:** el modelo predictivo, medido contra «cambiar el mismo día del pago» (techo de 1,1 % a 2,4 % según la ventana). También medir el margen real de Belo con la cotización del MCP y la API de precios.
- **Santiago D y Diego:** la experiencia de usuario: cómo se ve y suena Milo, la confianza desde el primer minuto, la retención y la garantía.
- **Felipe:** la estructura de la solución, la página del dashboard y la coordinación. Pendiente: HackRadar y el documento del MCP en Notion.

**Por qué:** la prueba de que la solución no es genérica es que ataque un problema que se puede medir (la incertidumbre sobre cuánto llega) con datos que solo Belo tiene.

**Cómo aplicarlo:** todo lo que sea hipótesis se marca así en el pitch. Las cifras de la API son una foto del 28-nov; se repiten antes de citarlas.
