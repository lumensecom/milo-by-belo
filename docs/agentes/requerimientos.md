# Requerimientos de los agentes de Milo

Milo es el orquestador: la cara y la capa de reglas. Los agentes son especialistas que le entregan **eventos** (`EventoMilo`, ver [components/milo/eventos.ts](../../components/milo/eventos.ts)). Ningún agente pinta la interfaz ni mueve plata. Este documento fija qué debe hacer cada uno, cómo se sabe que lo hace y quién lo tiene.

Contexto: [../producto/decision_agentes-y-reglas.md](../producto/decision_agentes-y-reglas.md) (las 13 reglas) y [../producto/contexto_problema-central-insights.md](../producto/contexto_problema-central-insights.md) (los 10 problemas).

## El orquestador (Milo)

| # | Requerimiento | Cómo se verifica |
| --- | --- | --- |
| O1 | Corre todos los agentes en paralelo con un límite de 5 s por agente. Si uno falla o se demora, el resto sigue y la falla queda en la traza. | `tests/orquestador.test.ts`: agente que lanza error y agente lento |
| O2 | Ningún evento llega a la persona sin pasar por la capa de reglas. | Prueba por regla |
| O3 | **R1:** un `pide-aprobacion` sin ficha (`aprobacion`) se descarta. | Prueba |
| O4 | **R8 y R9:** se descarta todo mensaje que prometa el mejor día, una subida o una bajada segura, o rendimiento garantizado. | Prueba con frases prohibidas |
| O5 | **R12:** todo mensaje lleva una cifra. Si no la lleva, el evento pasa pero queda una advertencia en la traza. | Prueba |
| O6 | Ordena por urgencia (`PRIORIDAD` del contrato), quita duplicados y entrega como máximo 8 eventos. | Prueba |
| O7 | Devuelve una traza por agente: estado, milisegundos, cuántos eventos dio y su error. Se ve en la pantalla «Agentes de Milo». | Prueba y pantalla |
| O8 | Funciona sin llaves y sin MCP: los puertos simulados bastan. Lo simulado se dice. | Corre en la demo desplegada |

## Los agentes

Estados: **activo** (funciona con datos reales de precio y TRM), **simulado** (funciona con datos de ejemplo marcados), **puerto** (el cuerpo lo pone otra persona; hoy responde con una versión de referencia).

| Agente | Para qué (problema que ataca) | Entra | Sale | Estado y dueño |
| --- | --- | --- | --- | --- |
| **Cambio y ruta** (`cambio`) | Que sepa cuánto le llega: ficha, costo frente a la TRM, aviso de día raro y aprobación (1, 2, 10) | Parámetros del pago, TRM, precio de Belo | `explica`, `oportunidad`/`dia-raro` con cifra, `pide-aprobacion` con ficha | **Activo.** Carlos (`agents/decision`) |
| **Gastos** (`gastos`) | Que lo del mes quede cubierto y se note si no alcanza (1) | Gastos del mes, plan | `explica`; `alerta` (tema presupuesto) si lo que llega a pesos no cubre | **Activo** |
| **Impuestos** (`impuestos`) | Separar el % que la persona decide, sin calcular impuestos (9) | % de impuestos, plan | `logro` (tema impuestos) con el monto apartado y la aclaración de que Belo no lo bloquea | **Activo** |
| **Ahorro** (`ahorro`) | Mostrar cuánto del pago se queda en la cuenta y qué rinde, sin prometerlo (4, 8) | Plan, cuenta, rendimientos | `logro` (tema ahorro) con el % que se queda y el rendimiento estimado | **Activo** |
| **Seguridad** (`seguridad`) | Cobros raros y permisos abiertos (3, 6) | Movimientos, permisos de la cuenta | `alerta` si un cambio costó mucho más que lo normal de la persona; `explica` si Operar está encendido | **Simulado** (movimientos de ejemplo) |
| **Historial** (`historial`) | Lo que no se ve a primera vista: cuánto costó cada cambio frente a la TRM (1, 5) | Movimientos | `explica` con cada insight y su cifra | **Simulado.** Falta probar si el MCP trae el detalle de cada cambio |
| **Predicción** (`prediccion`) | Una señal más, nunca una promesa (2) | Historial de la TRM | Ninguno mientras el modelo no pase la prueba hacia adelante; si pasa, `explica` con su nivel de acierto | **Puerto.** Santiago B |
| **Belo** (`belo`) | Estado de la conexión y de los permisos (6, 10) | Cuenta de Belo | `todo-bien` o `explica` con el modo (simulado o MCP) y el permiso | **Puerto.** Santiago D (MCP y belotag) |

### Detalle por agente

**Cambio y ruta.** Es la capa de decisión de `agents/decision`. Debe: nombrar la ruta y el costo en pesos frente a la TRM; avisar «día raro» solo con cifra frente al promedio de 20 días; nunca prometer el mejor día; pedir aprobación con monto, recibe, tasa, comparación con la TRM y de qué saldo sale.
Aceptación: las 24 pruebas de `agents/decision` y la ficha completa en la aprobación.

**Gastos.** Compara lo que el plan manda a pesos con lo que la persona necesita este mes. Si cubre, lo dice con la cifra; si no alcanza, `alerta` con cuánto falta.
Aceptación: con US$1.500 y $2,5 M de gastos cubre; con gastos de $9 M avisa lo que falta.

**Impuestos.** Aparta el % que la persona fijó y lo deja en dólares. Dice que lo separa Milo y que Belo no lo bloquea (las alcancías del MCP son de solo lectura). **No calcula impuestos ni da asesoría** (regla 10).
Aceptación: el monto coincide con el del plan; con 0 % no emite el evento.

**Ahorro.** Dice qué parte del pago se queda en la cuenta y qué rendiría en un mes con la tasa que muestra la cuenta, marcada como estimada y variable (regla 9; parte del 10 % de USDT es bono de campaña).
Aceptación: el % coincide con `quedaEnDolaresPct` y el mensaje no promete rendimiento.

**Seguridad.** Detecta cambios que costaron más de 2 veces la mediana de la persona y avisa con la cifra. Avisa si Operar está encendido. No sustituye a los controles de Belo.
Aceptación: con los movimientos de ejemplo detecta el cambio más caro; con movimientos parejos no alerta.

**Historial.** Entrega los cuatro insights (total que costaron los cambios, ruta más cara, mes más caro, lo que se habría ahorrado). Con datos de ejemplo lo dice en el mensaje (regla 13).
Aceptación: cuatro eventos con cifra; cuando el MCP traiga el detalle real, el mismo agente usa esos movimientos.

**Predicción.** Pide la predicción al modelo activo (`lib/prediccion`) y la evalúa hacia adelante contra la dirección que más se repite. Solo emite un evento si el modelo supera esa vara y el mínimo de 55 %. Hoy la regresión de ejemplo no la supera, así que no emite nada y la traza lo explica.
Aceptación: sin modelo usable no hay eventos; el orquestador nunca recibe «mejor día».

**Belo.** Lee la cuenta por el puerto (`getBelo()`), dice si la conexión es simulada o real y si el permiso es solo mirar u operar. Con el MCP real y el belotag (Santiago D) el mismo agente reporta la cuenta verdadera.
Aceptación: el modo y los permisos coinciden con `/api/cuenta`.

## Requisitos de todos los agentes

- Función pura o con puertos inyectados: reciben un `ContextoAgentes` y devuelven eventos. Sin llaves ni estado global.
- Cada mensaje: 12 a 20 palabras, una cifra, sin nombres de herramientas ni códigos de error, tono neutro (`lib/milo-voz.ts`).
- Lo simulado se dice en la misma frase.
- Con una prueba por comportamiento.

## Pendientes que no son de los agentes

- Predicción: Santiago B. MCP y belotag: Santiago D.
- Historial real (detalle de cada cambio por el MCP) y regla 11 (no proponer lo que no se puede explicar): de quien tome la tarea de Carlos.
