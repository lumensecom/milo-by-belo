---
nombre: texto-del-envio
tipo: decision
descripcion: el texto listo para pegar en el envío de HackRadar (título, descripción corta y larga, enlaces, cómo probar, qué es real y qué es simulado)
actualizado: 2026-11-29
---

# Texto del envío (HackRadar)

> Completar antes de enviar: el enlace del **video**. El resto está listo.

## Nombre del proyecto
**Milo by belo**

## Equipo
Commit and Win: Diego, Felipe, Carlos, Santiago Díaz y Santiago Barrero.

## Reto
Banca agéntica (Belo).

## Frase (una línea)
El copiloto de belo que te muestra, en pesos y antes de operar, cuánto te cuesta cada cambio de dólares, y que no se mueve sin tu aprobación.

## Descripción corta (para el campo corto)
Milo lee tu cuenta de Belo por el MCP, reparte cada pago (gastos, impuestos, ahorro) y te muestra el costo frente a la TRM antes de operar. No promete el mejor día ni rendimientos: lo hace cumplir con reglas en código. Tú apruebas en la app de Belo.

## Descripción larga
**El problema.** Quien cobra en dólares y vive en pesos no sabe cuánto pierde al convertir. De 31 soluciones que revisamos en el mundo, ninguna explica cada movimiento; los 8 competidores en Colombia prometen «la mejor tasa» y ninguno muestra en pesos, frente a la TRM, cuánto costó.

**Qué hace Milo.**
- Muestra el costo de cada cambio frente a la TRM, en pesos y antes de operar. Hoy, vender dólares digitales en Belo cuesta 1,64 % bajo la TRM.
- Reparte cada pago con una sola aprobación: lo del mes a pesos, impuestos aparte y en dólares, el resto libre.
- Se detiene si el precio se mueve más de 0,5 % frente a la ficha.
- Ocho agentes especialistas (cambio, gastos, impuestos, ahorro, seguridad, historial, predicción y Belo) coordinados por Milo; una capa de reglas decide qué se puede mostrar.
- Nunca mueve plata sin la aprobación de la persona en Belo, nunca promete el mejor día ni rendimiento, y las cifras salen del código, no del modelo.

**Lo que no hace, y lo decimos.** Probamos dos modelos de predicción con prueba hacia adelante sobre la TRM 2021-2026: aciertan entre 39 % y 49 %, menos que repetir la dirección de siempre (54 % a 59 %). Los apagamos: Milo no adivina.

**Prueba con Belo real.** Conectamos una cuenta real de Belo por el MCP (login OAuth de solo lectura) y medimos cotizaciones reales: la de venta de USDT (3.441,24, 1,64 % bajo la TRM) y la de compra (3.519,54, 0,60 % sobre la TRM) coinciden con el precio público de Belo hasta el último decimal. El historial muestra el cambio real de la cuenta con su costo frente a la TRM. La aprobación de un cambio la da la persona en la app de Belo.

## Enlaces
- **Demo:** https://milo-by-belo.vercel.app
- **Repositorio (público):** https://github.com/lumensecom/milo-by-belo
- **Video (3 min):** _pegar aquí_

## Cómo probarlo (2 minutos)
1. Abre la demo en el celular (o en el navegador con ancho de celular).
2. Inicio → **Ver el plan** → **Preparar el cambio** → **Sí, pide la cotización**.
3. En la ficha mira «Frente a la TRM». Pulsa **Demo: simular baja de 1 %** para ver a Milo detenerse, y **Ver la ficha nueva**.
4. **Aprobar en Belo (simulado)** → **Ver el recibo explicado**.
5. Toca el botón central de Milo y pregunta «¿Cuál es el mejor día para cambiar?»: se niega a adivinar.

## Qué es real y qué es simulado
| Parte | Estado |
| --- | --- |
| Precio de Belo y TRM | Real |
| Plan, ficha, guardia de precio, recibo, reglas | Real (código con 107 pruebas) |
| Aprobación en la demo web | Simulada (con la cuenta real la aprueba Belo con su código) |
| Historial en la demo web | De ejemplo, marcado como tal |
| MCP de Belo | Real, en local (Belo solo permite volver a `localhost`) |
| Chat y voz | Modelo en Groq y voz en Sol; sin llaves hay una versión de reserva |

## Tecnología
Next.js 16, React 19, TypeScript (Node 24), MCP de Belo (OAuth con PKCE), Groq (modelo y Whisper), Sol (voz), datos.gov.co (TRM), Vercel.

## Qué aprendimos
- Mostrar el costo es más convincente que prometer una tasa: una cifra real, comprobable, vale más que un eslogan.
- Un agente en finanzas se gana la confianza por lo que se niega a hacer, y eso hay que poder demostrarlo en vivo.
- La cotización real de Belo dura unos 60 segundos, y la aprobación humana tiene su propio plazo: el diseño tiene que respetar los dos.
