---
nombre: ruta-de-grabacion
tipo: decision
descripcion: la ruta exacta, clic por clic, para grabar la pantalla de la demo de Milo de 0 a 100, con lo que dice cada momento y qué hacer si algo falla
actualizado: 2026-11-29
---

# Ruta de grabación de la demo (pantalla)

**Dónde grabar:** la web desplegada, `https://milo-by-belo.vercel.app`, en el celular o en el navegador con ancho de celular (375 px). Es una cuenta de ejemplo con US$1.500 y se dice en pantalla. La escena de la **cuenta real** se graba aparte, en local (ver el final).

**Antes de grabar**
1. Abre la web en una ventana nueva y recarga. Si ya hiciste un cambio, pulsa **Reiniciar la demo** (tarjeta «Pago repartido» del inicio).
2. Sonido: la voz de Milo se oye si el navegador lo permite. Para grabar sin voz de Milo, no abras el micrófono; la voz del narrador va aparte.
3. Pantalla en vertical, sin notificaciones, brillo alto.

## Ruta (2:30 de pantalla)

| # | Qué haces | Qué se ve | Duración |
|---|---|---|---|
| 1 | Abres la app | Inicio: saldo, «Milo preparó el plan de tu pago: US$727 a pesos, US$300 para impuestos y US$473 libres» | 8 s |
| 2 | **Ver el plan** | El plan: tres barras (a pesos, impuestos, libre) y «Se queda en tu cuenta 52 %» | 12 s |
| 3 | Mueves el slider de impuestos (20 % → 30 %) | La barra y las cifras cambian al instante | 8 s |
| 4 | **Preparar el cambio** | Milo pregunta: «¿Pido la cotización de US$…?» (pasa del tope de US$300) | 6 s |
| 5 | **Sí, pide la cotización** | La ficha: Cambias, Recibes, Tasa y **Frente a la TRM: −$41.599 (1,64 %)** en rojo | 12 s |
| 6 | **Demo: simular baja de 1 %** | Milo se detiene: «Milo se detuvo. Bajó 1 % desde la ficha y mi límite es 0,5 %.» | 10 s |
| 7 | **Ver la ficha nueva** | Ficha nueva a $3.406,83 con el costo en 2,62 %. El botón de aprobar vuelve | 8 s |
| 8 | **Aprobar en Belo (simulado)** | Espera 1-2 s y pasa a «Aprobada» | 5 s |
| 9 | **Ver el recibo explicado** | Tarjeta morada «Te llegaron $2.476.764» y «Lo esencial» con las seis líneas (coinciden con la ficha aceptada) | 12 s |
| 10 | **Listo** | Inicio: «Pago repartido», el saldo cambió, botón «Ver el recibo» | 6 s |
| 11 | Abres **Más → Historial de Milo** | «Lo que no veías»: lo que costaron los cambios (con la etiqueta «Datos de ejemplo») | 10 s |
| 12 | **Más → Agentes de Milo** | «8 agentes, 8 avisos, 0 frenados por las reglas» | 8 s |
| 13 | Toca el **botón central de Milo → Escribir** y pregunta «¿Cuál es el mejor día para cambiar?» | Milo responde: «Nadie sabe qué día será mejor, y no voy a adivinar. Hoy Belo paga $3.441,24…» | 12 s |

**Total de pantalla:** unos 2 minutos 20 segundos. Corta los silencios al editar.

## Frases clave que deben verse en pantalla
- «Costo frente a la TRM: −$41.599 (1,64 %)» (paso 5)
- «Milo se detuvo» (paso 6)
- «Lo apruebas tú, en Belo» / «Milo no aprueba» (pasos 5 y 8)
- «Nadie sabe qué día será mejor» (paso 13)

## Si algo falla durante la grabación
- **El botón «Demo: simular baja de 1 %» no responde:** recarga y vuelve al paso 1.
- **El chat tarda o responde «No te entendí»:** el modelo tiene un límite de uso; espera 20 segundos y repite. Si sigue, graba el paso 13 en otra toma.
- **Quedó un cambio hecho de una toma anterior:** pulsa **Reiniciar la demo** en el inicio.
- **El número del gancho** ($1.029.960 al año) se recalcula el día de grabar con `/api/precio`.

## Escena de la cuenta real (se graba aparte, en local)
1. Servidor local con el modo real: `BELO_MODO=mcp` y los permisos de operar (`BELO_SCOPES`).
2. Abre `http://localhost:3000`: el inicio dice **«Cuenta real de Belo»** y tu saldo real.
3. Historial: tu cambio real, «Tu compra de USDT, −$60 frente a la TRM» y «Tu cuenta real».
4. Ver el plan → Preparar el cambio: la ficha dice **«Cotización de Belo»** con una cuenta regresiva de ~1 minuto.
5. Para mostrar la aprobación real: **Pedir aprobación en Belo** y aprobar en la app de Belo. Es una conversión real de ~US$1; hazla solo si quieres.
