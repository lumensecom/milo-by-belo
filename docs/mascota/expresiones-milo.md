# Expresiones de Milo: cuándo usar cada una

Milo es la cara de todos los agentes. La regla de oro: **la expresión dice cómo se siente la persona frente a su plata, no lo que hace el sistema por detrás.** Si dudas entre dos, elige la más tranquila.

En el código casi nunca se elige la cara a mano. El agente emite un `EventoMilo` ([eventos.ts](../../components/milo/eventos.ts)) y `estadoParaEvento` pone la cara. Esta guía dice qué `tipo` y qué `tema` mandar para que salga la cara correcta.

## Las que tienen clip propio

### `idle` · Milo en reposo
- **Se ve:** respira, parpadea y mira a los lados. Es un loop.
- **Úsala cuando** no pasa nada: Milo está en pantalla esperando, la persona lee o la app acaba de abrir.
- **No la uses** para «todo salió bien». Para eso está `todo-bajo-control`.
- **Evento:** ninguno. Es el estado por defecto cuando la cola está vacía.

### `pensando` · Estoy revisando
- **Se ve:** el loop de idle, ladeado, con burbuja «...». Por ahora no tendrá clip propio.
- **Úsala cuando** un agente calcula o consulta y la persona espera unos segundos: trae la tasa, revisa el historial, pide la cotización a belo.
- **No la uses** más de unos segundos seguidos. Si tarda, pasa a `hablando` con un «Sigo revisando, dame un momento».
- **Evento:** `tipo: "trabajando"`.
- **Ejemplo:** «Reviso cuánto te cobra hoy cada ruta…»

### `hablando` · Te explico
- **Se ve:** habla y mueve las manos. Es un loop.
- **Úsala cuando** está saliendo texto: una explicación, un recibo o una respuesta del chat.
- **No la uses** para dar noticias buenas o malas. Esas tienen su propia cara.
- **Evento:** `tipo: "explica"`.
- **Ejemplo:** «De los US$500 que te pagaron, te llegaron $1.712.000. Perdiste $34.000 frente a la tasa oficial.»

### `tu-manejas` · Tú decides
- **Se ve:** se pone una gorra de chofer, agarra un timón y guiña el ojo. Sticker «Tú manejas».
- **Úsala cuando** Milo propone una operación y espera que la persona la apruebe en belo. Es **la cara más importante de la demo**: muestra que Milo nunca mueve plata solo.
- **Debe ir con** la tarjeta de aprobación: monto, cuánto recibe, tasa, comisión, de qué saldo sale y cuándo vence (15 min).
- **Evento:** `tipo: "pide-aprobacion"` con `aprobacion`. Se queda en pantalla hasta `resolverAprobacion()` o hasta que vence el link.
- **Ejemplo:** «Te propongo cambiar US$200 y recibes $698.400. ¿Lo apruebas?»

### `hoy-conviene` · Día bueno
- **Se ve:** billete y pulgar arriba. Sticker «¡Día bueno!».
- **Úsala cuando** la tasa está fuera de lo normal hacia el lado bueno, o cuando hay una ruta más barata que la que la persona usa.
- **Siempre con `cifra`.** Nunca prometas que mañana va a estar peor: di qué pasa hoy frente al promedio.
- **Evento:** `tipo: "oportunidad"`.
- **Ejemplo:** «El dólar está 1,2 % sobre su promedio de 20 días. Si necesitas pesos, hoy rinden más.»

### `mejor-espera` · Día raro
- **Se ve:** mano de «espera» y reloj de arena. Sticker «Día raro».
- **Úsala cuando** la tasa está fuera de lo normal hacia el lado malo y la persona no tiene apuro.
- **Siempre con `cifra`.** Es una sugerencia, no una orden: «si no necesitas los pesos ya, podrías esperar».
- **Evento:** `tipo: "dia-raro"`.
- **Ejemplo:** «Hoy el dólar está 1,4 % bajo su promedio. Si no necesitas los pesos ya, podrías esperar.»

### `alerta` · ¡Ojo!
- **Se ve:** brinco de susto y las dos manos arriba en gesto de «espera». Sticker «¡Ojo! revisa esto».
- **Úsala cuando** hay algo que la persona tiene que mirar ya: posible fraude, un cobro que no reconoce, un tope alcanzado, plata retenida o una cotización que se alejó de lo prometido y Milo se detuvo.
- **No la uses** para cosas que pueden esperar (una suscripción que sube $2.000 es `presupuesto`, no `alerta`). Si se usa mucho, deja de asustar.
- **Evento:** `tipo: "alerta"` sin `tema`. Interrumpe a cualquier otro evento.
- **Ejemplo:** «Te llegó un cobro de $480.000 que no se parece a tus gastos. No lo reconozco. ¿Es tuyo?»

### `presupuesto` · ¿Y el presupuesto?
- **Se ve:** mira con una lupa un recibo. Es un loop. Sticker «¿Y el presupuesto?».
- **Úsala cuando** Milo revisa los gastos con calma: una categoría que se pasó del presupuesto, suscripciones que se acumulan, la ficha de costo de una ruta. Es un aviso para revisar, sin urgencia.
- **Evento:** `tipo: "alerta"` con `tema: "presupuesto"`.
- **Ejemplo:** «Este mes llevas $310.000 en domicilios, $90.000 más que tu tope. ¿Lo revisamos?»

### `ahorre` · ¡Ahorraste!
- **Se ve:** abraza una alcancía, cae una moneda y le cae confeti. Es un loop. Sticker «¡Ahorraste!».
- **Úsala cuando** la persona apartó plata o se ahorró un costo gracias a una decisión: guardó el % de un ingreso, eligió una ruta más barata, canceló algo que no usaba.
- **Siempre con la cifra en pesos** de lo que ahorró.
- **Evento:** `tipo: "logro"` con `tema: "ahorro"` (o sin `tema`).
- **Ejemplo:** «Con esta ruta te ahorraste $21.500 frente a la del mes pasado.»

### `cero-deudas` · Cobro frenado
- **Se ve:** corta una tarjeta roja con tijeras y levanta el brazo con orgullo. Es un loop. Sticker «Cobro frenado».
- **Úsala cuando** Milo frenó un cobro que no debía salir, o la persona canceló una deuda o una suscripción que no usaba.
- **Evento:** `tipo: "logro"` con `tema: "cobro"`.
- **Ejemplo:** «Frené el cobro de $39.900 de esa app que no abres desde agosto.»

### `impuestos` · Lo de la DIAN, listo
- **Se ve:** mete billetes en un sobre sellado y lo abraza tranquilo. Es un loop. Sticker «Lo de la DIAN, listo».
- **Úsala cuando** se apartó la plata de los impuestos de un ingreso, para que no se la gaste.
- **Evento:** `tipo: "logro"` con `tema: "impuestos"`.
- **Ejemplo:** «De este pago aparté $171.000 para la DIAN. Ya no cuentan como plata para gastar.»

### `meta-cumplida` · Meta cumplida
- **Se ve:** levanta un trofeo dorado y celebra. Es un loop. Sticker «Meta cumplida».
- **Úsala cuando** la persona llega a una meta de ahorro que ella misma puso. Es la celebración más grande: no la gastes en logros chicos.
- **Evento:** `tipo: "logro"` con `tema: "meta"`.
- **Ejemplo:** «¡Llegaste a los $2.000.000 para el viaje! Te tomó 4 meses.»

### `todo-bajo-control` · Todo bajo control
- **Se ve:** se pone gafas de sol y cruza los brazos, tranquilo. Sticker «Todo bajo control».
- **Úsala cuando** el resumen del día o de la semana no tiene novedades: no hay cobros raros, la tasa está normal y no hay nada pendiente.
- **Evento:** `tipo: "todo-bien"`.
- **Ejemplo:** «Esta semana todo en orden: 3 pagos recibidos, ningún cobro raro.»

## Reglas que valen para todas

- **Una expresión a la vez.** Si llegan varios eventos, gana el más urgente: alerta > aprobación > tasa > logro > explicación.
- **Cada mensaje lleva una cifra en pesos.** Sin cifra, la cara sola no dice nada.
- **Nunca prometer el futuro.** «Hoy está alto frente a su promedio» sí; «cambia hoy que mañana baja» no.
- **Nada de jerga.** «Dólares digitales», no «USDT». Nunca nombres de herramientas ni códigos de error.
- **Las celebraciones (`ahorre`, `meta-cumplida`, `cero-deudas`) son para logros de la persona,** no para que el sistema terminó una tarea.
- **El sticker se puede cambiar** con `sticker: ["línea 1", "línea 2"]` en el evento, pero la cara no. Si el texto pide otra cara, el evento está mal clasificado.
