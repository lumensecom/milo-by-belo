---
nombre: propuesta-de-valor
tipo: decision
descripcion: la propuesta de valor de Milo reescrita después de la auditoría: frase, garantía en tres puntos, prueba, lo que no hacemos y cómo mostrarla en 3 minutos
actualizado: 2026-11-29
---

# Milo: propuesta de valor

## La frase

**Milo es el copiloto de belo que te dice cuánto te cuesta cada cambio de dólares, antes de hacerlo y en pesos, y que no se mueve sin tu aprobación.**

Los demás prometen «la mejor tasa». Milo no promete nada: lo muestra y lo deja comprobar.

## El dolor

Quien cobra en dólares y vive en pesos no sabe cuánto pierde al convertir. Cada ruta (PayPal, Payoneer, un exchange, belo) cobra algo distinto y casi nadie lo muestra frente a la TRM.

- De 31 soluciones analizadas en el mundo, **0** explican cada movimiento (`docs/investigacion/referencia_soluciones-mundo.md`).
- De 8 competidores en Colombia, **todos** prometen «la mejor tasa» o «sin comisión»; ninguno muestra en pesos cuánto costó cada conversión frente a la TRM.

## Qué hace Milo

1. **Explica el costo antes de operar.** Cada cambio lleva su ficha: monto, tasa, costo frente a la TRM del día y vencimiento. Hoy, con el precio publicado de belo: 1,64 % bajo la TRM, o $41.599 en un cambio de US$727.
2. **Reparte el pago con una sola aprobación.** A pesos solo lo del mes, impuestos aparte y en dólares (el % lo decide la persona), y el resto libre rindiendo. Con US$1.500: US$727, US$300 y US$473.
3. **Cuida mientras no miras.** Ocho agentes revisan gastos, impuestos, ahorro, cobros raros y el historial. Milo los orquesta y una capa de reglas decide qué se puede mostrar.

## La garantía: tres cosas que Milo cumple y se pueden probar en vivo

| Garantía | Cómo se comprueba |
|---|---|
| **Nunca mueve dinero sin tu aprobación.** La aprobación es de la persona, en belo; Milo no tiene cómo darla. | Botón «Aprobar» en la ficha. Un id inventado se rechaza (404). |
| **Siempre muestra el costo frente a la TRM antes de operar.** | Toda ficha lo lleva; sin ficha, la propuesta no se muestra. |
| **Se detiene si el precio se mueve.** Más de 0,5 % frente a la ficha, o 15 minutos: Milo frena y cotiza de nuevo. | Botón «Demo: simular que el precio baja 1 %». |

Y una cuarta que es negativa: **Milo no promete nada más.** Ni el mejor día, ni que el dólar suba o baje, ni rendimientos. Un filtro de reglas revisa cada mensaje, también el del chat.

## Lo que NO hacemos (y lo decimos)

- No predecimos el dólar. Probamos una regresión con 3 años de TRM y acertó 46 %, menos que el 55 % de «repetir la dirección de siempre». No la mostramos. Si el modelo de Santiago B supera esa vara, entra; si no, no.
- No damos asesoría de impuestos ni de inversión. Apartamos el % que la persona fija.
- No prometemos rendimiento. El rendimiento de belo se muestra como estimado y parte es bono de campaña.
- No decimos que belo sea un banco: belo dice que no es una entidad regulada en Colombia, y Milo tampoco.

## Por qué no se copia con una tabla

Una tabla comparadora muestra tasas. Milo es el conjunto: **ficha + aprobación + guardia de precio + reglas que le impiden prometer**, sobre la cuenta de la persona. Cualquier equipo puede conectar un agente al MCP de belo; lo difícil es que ese agente no pueda hacer daño ni mentir, y poder demostrarlo.

## Por qué le sirve a belo

- **Riesgo regulatorio bajo:** un agente que no aconseja, no promete y no aprueba no le crea problemas a belo.
- **Confianza:** mostrar el costo antes de operar convierte la duda de «¿cuánto me quitaron?» en un número que la persona puede revisar.
- **Retención:** el plan del pago (impuestos aparte, el resto rindiendo) mantiene el dinero dentro de belo.
- Cuidado en el pitch: Milo muestra que belo paga por debajo de la TRM. Se cuenta como transparencia («belo es la ruta más barata de las que comparamos, y se ve»), no como acusación.

## Estado de la prueba (honesto)

| Pieza | Estado |
|---|---|
| Precio de belo y TRM | Reales |
| Plan, ficha, aprobación, guardia, recibo | Funcionan; la aprobación es simulada |
| Historial y alertas de cobros | **Con movimientos de ejemplo** |
| Cuenta de belo | De ejemplo; el MCP real solo corre en local |
| Costo real de un cambio | **Sin medir:** falta una cotización real frente a la TRM (5 a 10 USDT en una cuenta) |

**El punto débil:** la prueba más fuerte del diferencial («mira cuánto te costó cada cambio») hoy usa datos inventados. Un recibo real vale más que todo lo demás.

## Cómo mostrarlo en 3 minutos

1. **0:00 – El dolor (20 s).** «Cobro en dólares, vivo en pesos. ¿Cuánto pierdo al convertir? Nadie me lo dice.»
2. **0:20 – Llega un pago (30 s).** Milo reparte US$1.500: US$727 a pesos, US$300 impuestos, US$473 libres.
3. **0:50 – La ficha (40 s).** «Costo frente a la TRM: $41.599, 1,64 %. Antes de operar.»
4. **1:30 – La garantía en vivo (40 s).** Simular que el precio baja 1 %: Milo se detiene. Pedirle «¿cuál es el mejor día?»: se niega a prometerlo.
5. **2:10 – Lo real (30 s).** Una cotización o un recibo real de belo (MCP en local o cuenta fondeada).
6. **2:40 – Cierre (20 s).** «Milo no promete; muestra y deja comprobar.»
