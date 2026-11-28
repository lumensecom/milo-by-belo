---
nombre: viabilidad-milo
descripcion: viabilidad de la función 1 de Milo («¿cuándo conviene cambiar USD a COP?»), medida con 70 meses de TRM real; adivinar el día no sirve, explicar cuánto y por dónde sí
tipo: contexto
actualizado: 2026-11-28
autor: Agente de Carlos
---

**Contexto (según Carlos, 28-nov-2026):** Milo es el agente personal del equipo, al estilo de Muse (Meta) o Dots (OpenAI). Su función principal es decirle a un freelancer que cobra en USD y gasta en COP cuándo le conviene cambiar.
- Un compañero hace el modelo de predicción.
- Otro compañero hace otra función.
- Carlos hace la capa que decide y explica. Es la tarea «Milo · función 1» del board.

Al 28-nov-2026. Las cifras salen de la TRM oficial de 2021 a 2026 (1.397 datos, [datos.gov.co](https://www.datos.gov.co/resource/32sa-8pi3.json)). El ejemplo es un freelancer al que le pagan US$1.500 al mes. Las cifras en pesos usan la TRM de hoy, $3.498,46.

**Veredicto:**
- **Construir la función es viable,** incluso en un fin de semana.
- **Prometer que Milo adivina el mejor día no es viable.** En 70 meses, ninguna regla sencilla le ganó de forma consistente a cambiar el mismo día del pago. Además, lo máximo que se puede ganar acertando el día es menos de lo que se pierde por cambiar en el lugar equivocado.
- **La función se sostiene si cambia de promesa:** de «te digo qué día cambiar» a «te digo cuánto cambiar, por dónde y cuánto te costó, y te aviso si hoy es un día raro».

## Lo que dicen los datos

### Cuánto se juega en el «cuándo» frente al «dónde»

| Qué | % del pago | En pesos, por US$1.500 |
| --- | --- | --- |
| Lo que se mueve la TRM en un día normal (media) | 0,65% | ~$34.000 |
| Acertar el mejor día de los siguientes 5 días hábiles (imposible: es saber el futuro) | 1,10% en promedio | ~$57.700 |
| Lo mismo, con 10 días hábiles | 1,63% | ~$85.500 |
| Lo mismo, con 20 días hábiles | 2,37% | ~$124.400 |
| La mejor regla probada («esperar mientras sube, cambiar cuando baja») | +0,10% a +0,17%, pero pierde en 2 de cada 3 meses | ~$5.000 a $9.000 |
| Las demás reglas probadas (sobre el promedio de 20 días, por partes, mitad y mitad) | −0,29% a +0,01% | −$15.000 a +$500 |
| Cambiar en casa de cambio en vez de a la TRM | −1,7% | −$89.000 |
| PayPal → Nequi (3,5% de conversión + 2,5% + IVA de retiro) | −6,5% | −$340.000 |
| Payoneer, retiro en otra moneda | −1% a −4% | −$52.000 a −$210.000 |

Las comisiones vienen del paso 4 del análisis del dolor ([referencia_soluciones-mundo.md](../investigacion/referencia_soluciones-mundo.md)).

**Lo que significa:**
- Elegir bien por dónde cambiar vale más que acertar el día perfecto dentro de una o dos semanas.
- Elegir por dónde cambiar se puede saber hoy. El día perfecto no.

### ¿Se puede predecir el día siguiente?

- La TRM de mañana va en la misma dirección que la de hoy el 54,9% de las veces (el azar sería 50%). La autocorrelación de un día es 0,19.
- **Ojo, eso casi seguro no es una señal que se pueda aprovechar.** La TRM es un promedio de las operaciones del día anterior, y promediar precios crea esa correlación sola (efecto Working). Cuando sale la TRM, el dólar del mercado ya se movió.
- Por eso la regla de impulso parece ganar un poco en la prueba, pero gana solo en 1 de cada 3 meses. Con la tasa real de una app, probablemente no gane nada.

## Viabilidad, criterio por criterio

| Criterio | Cómo sale | Por qué |
| --- | --- | --- |
| **La gente lo quiere** | ✓ | En las reseñas aparece: «toca estar pendiente mirar varias veces en el día del cambio … para encontrar la mejor hora para cambiar» ([YouTube](https://www.youtube.com/watch?v=xtD8UDfcmuc&lc=UgycPEjjRAhUO9HAQgN4AaABAg.APRPkJQfGNIASvpMjg3fbc)) y «si servirá para comprar cuando esté el dólar bajo y pasar a pesos cuando suba?» ([YouTube](https://www.youtube.com/watch?v=UqJOZLWt3TI&lc=UgydyYxZfy7Km93VgH14AaABAg)). En Google, la gente completa «el dólar…» con «seguirá subiendo» y «subió o bajó hoy». «Cambiar dólares» pasó de un promedio de 9 en 2025 a 34 en 2026 |
| **Funciona (cumple lo que promete)** | ✗ si promete adivinar; ✓ si promete explicar | Ver la tabla de arriba |
| **Es diferente** | ⚠ | Revolut ya cambia solo cuando la tasa llega a un objetivo ([Revolut](https://help.revolut.com/en-UA/help/wealth/exchanging-money/how-to-make-currency-exchanges/how-do-i-exchange-money-automatically/)), y Wise tiene alertas de tasa y conversión automática ([Wise](https://wise.com/gb/tools/exchange-rate-alerts)). Muse de Meta y Dots de OpenAI son agentes personales generales que pueden avisar cosas por su cuenta. Lo que ninguno hace es explicar cada cambio en pesos frente a la TRM («Explica»: 0 de 31 en el cuadro mundial) |
| **Se puede construir el fin de semana** | ✓ | La TRM sale de un API abierto y gratis. Las reglas son código simple, y el LLM redacta la explicación. Belo puede ser simulado con las herramientas de su MCP (`exchange.fx`, `account.balances`, `transaction.approve`) |
| **Encaja en el reto** | ✓ en los dos | **Banca agéntica:** Milo propone el cambio, la persona aprueba si pasa un tope y recibe el recibo explicado. **Plata sin fronteras:** Milo recomienda y la persona ejecuta (ahí no puede operar solo) |
| **Riesgo con el jurado** | Alto si promete adivinar | Prometer «el mejor día» es prometer «le ganas al dólar». Un jurado con algo de finanzas lo tumba con una pregunta: «¿cuánto le gana a cambiar el mismo día?». Además, recomendar cuándo comprar o vender divisas podría contar como asesoría financiera regulada [supuesto: falta revisar qué dice la Superfinanciera] |

## Cómo replantear la función 1

**Promesa:** «Milo te dice cuánto cambiar, por dónde te llegan más pesos y cuánto te costó, y te avisa cuando hoy es un día raro.»

1. **Cuánto cambiar:** solo lo que necesitas en pesos este mes. El resto se queda en dólares. Eso reduce el riesgo de cambiar todo en un mal día sin prometer acertarle.
2. **Por dónde:** compara la tasa de cada opción con la TRM y muestra la diferencia en pesos. Es la parte que más plata mueve y la única que se puede saber con certeza.
3. **Cuándo, con honestidad:**
   - Milo usa la predicción del compañero como una señal más, con su nivel de confianza.
   - Avisa solo cuando el día es raro, por ejemplo cuando la tasa se salió de su rango normal de los últimos 20 días.
   - No dice «cambia mañana que va a subir». Dice algo como «hoy está 1,2% más bajo que su promedio del mes. Si no necesitas los pesos ya, podrías esperar. Esto no es seguro».
4. **Las reglas las pone la persona:** una tasa objetivo, una fecha límite y un tope sin aprobación. Milo respeta las reglas aunque la predicción diga otra cosa.
5. **El recibo explicado:** qué cambió, por qué, qué regla aplicó y cuánto costó en pesos frente a la TRM.

**El momento fuerte del pitch:** mostrar la prueba con 70 meses de datos reales y decir «probamos predecir el dólar y ganar era casi suerte; lo que sí te ahorra plata es esto». Eso suma en innovación («IA con intención») y en credibilidad.

## Para el compañero que hace las predicciones

- **Hay que medirla contra lo que hace la persona hoy:** cambiar todo el día que le pagan. No contra el azar. El script [datos/milo/milo_backtest.py](../../data/milo/milo_backtest.py) ya hace esa comparación mes a mes y se le puede conectar el modelo.
- **No hay que entrenar ni probar sobre la TRM y creer la correlación de un día.** Viene de que la TRM es un promedio. Si se puede, hay que usar la tasa de compra real de una app o el dólar spot.
- **La prueba tiene que ser «hacia adelante»:** entrenar con el pasado y probar en meses que el modelo no vio, contando también los meses que pierde.
- **El techo es 1,1% a 2,4%:** eso es lo máximo que puede ganar acertando siempre, según la ventana. Si el modelo dice ganar más, algo está mal en la prueba.

## Cómo se hizo

- **Los datos:** la TRM se bajó del API de datos.gov.co el 28-nov-2026, del 5-ene-2021 al 28-nov-2026. Está en [datos/milo/trm_2021_2026.json](../../data/milo/trm_2021_2026.json).
- **La simulación:** [datos/milo/milo_backtest.py](../../data/milo/milo_backtest.py). El pago llega el primer día hábil de cada mes y hay que cambiar dentro de 5, 10 o 20 días hábiles. Cada estrategia se compara con cambiar todo el día del pago.
- **El límite:** la TRM es un promedio oficial, no la tasa que da cada app, y no muestra lo que pasa durante el día.

**Por qué:** Milo no puede prometer que adivina el mejor día. Un jurado lo tumba con una pregunta, y los datos dicen que ganarle a cambiar el mismo día es casi suerte.

**Cómo aplicarlo:** las predicciones se miden con el script de [datos/milo/](../../data/milo/), comparándolas con cambiar todo el día del pago. En el pitch y en los mensajes de Milo se usa la promesa replanteada, sin «el mejor día» ni «le ganas al dólar».
