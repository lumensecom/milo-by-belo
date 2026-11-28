# Integración: dónde enchufa cada quien

La app de celular (`/`) y la guía de 7 pasos (`/recorrido`) ya funcionan de punta a punta con datos reales de precio y TRM. Cada parte del equipo se enchufa en un **puerto** sin tocar las pantallas. Si el puerto real todavía no está, la app usa su versión simulada y sigue funcionando.

| Quién | Puerto | Archivo(s) | Cómo se prueba |
| --- | --- | --- | --- |
| **Diego** (Milo: clips, animación, estados) | `MiloSlot` | `components/app/MiloSlot.tsx`, `components/milo/` | `npm run dev` y abrir `/`: Milo sale en el aviso del inicio, en la hoja del plan y en el botón central |
| **Diego y Santiago D** (voz) | Banco de frases | `lib/milo-voz.ts` | Cada momento de la hoja de Milo usa `voz(momento, datos)` |
| **Santiago D** (MCP y agentes) | `PuertoBelo` | `lib/puertos/belo-mcp.ts` (esqueleto con pasos), `lib/puertos/belo-simulado.ts` (referencia) | `BELO_MODO=mcp npm run dev` en local; la hoja de Milo llama a `/api/cotizar` y `/api/confirmar` |
| **Santiago D** (conversación) | `responder()` | `lib/agente-chat.ts` (hoy por palabras clave) y `components/app/PanelMilo.tsx` | Tocar el botón de Milo: Hablar (voz del navegador), Escribir u Opciones |
| **Santiago D** (agentes) | `POST /api/plan` | `lib/plan.ts`, `agents/decision/` | La hoja de Milo y el inicio usan lo que devuelve: decisión, eventos y recibo |
| **Santiago B** (regresión) | `PuertoPrediccion` | `lib/prediccion/regresion.ts` (ejemplo), `lib/prediccion/index.ts` | `GET /api/prediccion?horizonte=3` y `npm test` |

## Milo (Diego)

- La app solo usa `MiloZona`, `MiloMini` y `MiloBoton`, de `components/app/MiloSlot.tsx`. Cambia lo que quieras ahí y en `components/milo/`.
- Los estados que entiende Milo están en `components/milo/milo-player.js` (`ESTADOS`). La hoja del plan pide estos: `hablando`, `tu-manejas`, `impuestos`, `alerta` (con sticker «Link vencido») y `idle`.
- El contrato de eventos es `components/milo/eventos.ts` (`EventoMilo`); las decisiones de los agentes ya salen en ese formato en `/api/plan` (`eventos` y `eventosRecibo`).
- Pendiente de Milo en la app: una animación para el botón central (hoy es el póster quieto) y las reacciones de insight y de garantía.

## MCP de Belo (Santiago D)

1. Lee `lib/puertos/belo-mcp.ts`: tiene el contexto, las herramientas y los pasos.
2. Una app web **desplegada** no puede conectarse al MCP real (OAuth solo acepta loopback o hosts permitidos). Por eso el MCP real corre en local con `BELO_MODO=mcp` y la web desplegada usa el puerto simulado.
3. Implementa los cinco métodos de `PuertoBelo` (`lib/puertos/tipos.ts`): `leerCuenta`, `listarMovimientos`, `cotizarSwap`, `confirmarSwap`, `estadoOperacion`. Las rutas `/api/cuenta`, `/api/cotizar` y `/api/confirmar` ya los usan; si lanzas `NoImplementado`, responden 501 con un mensaje claro.
4. La aprobación la hace la persona en Belo. `confirmarSwap` solo deja la operación «esperando aprobación»; la app consulta `estadoOperacion` hasta que diga `exitosa`.
5. Falta saber si `belo_list_transactions` trae el detalle de cada cambio. Si no, deja `simulado: true` en esos movimientos.

## Agentes (Santiago D)

El código de los agentes de Cambio, Plan y Alertas está en `agents/decision/` (con sus pruebas). `lib/plan.ts` los junta y `POST /api/plan` los expone. El de Historial es `lib/historial.ts` (hoy con datos de ejemplo). Las 13 reglas están en `lib/reglas.ts`; falta la 11 (no proponer lo que no puede explicar) y revisar la 9, la 10 y la 12.

## Predicción (Santiago B)

- Historial diario de la TRM, 2021-2026 (1.397 datos): `GET /api/trm` (JSON), `GET /api/trm?formato=csv` o `data/trm_2021_2026.json`. Es la TRM oficial de Colombia: un promedio de las operaciones del día anterior. La tasa que paga Belo es otra (hoy ≈ 1,64 % bajo la TRM) y no hay historial público de ella.
- `lib/prediccion/regresion.ts` es una regresión lineal de **ejemplo**. Reemplázala manteniendo la firma de `PuertoPrediccion` y regístrala en `lib/prediccion/index.ts`.
- `GET /api/prediccion` evalúa el modelo «hacia adelante» (`lib/prediccion/evaluar.ts`): solo ve datos hasta cada día y se mide contra la dirección que más se repite. Con el ejemplo, acierta 46 % frente a 55 % de la clase mayoritaria: no es usable. Milo solo usa un modelo que supere esa vara y el 55 % mínimo.
- Con 70 meses de TRM, adivinar el día casi no le gana a cambiar el mismo día (techo de 1,1 % a 2,4 %). Se pueden probar factores nuevos, pero cada uno hay que justificarlo con la prueba. Ver [../producto/contexto_viabilidad-milo.md](../producto/contexto_viabilidad-milo.md).

## Variables de entorno (todas opcionales)

| Variable | Qué hace |
| --- | --- |
| `BELO_MODO=mcp` | Usa el MCP real de Belo (solo en local) |
| `PREDICCION_MODELO` | Elige el modelo de `lib/prediccion/index.ts` |

## El panel de Milo (qué es de quién)

Al tocar el botón del centro se abre `components/app/PanelMilo.tsx` con tres formas de hablar: **Hablar** (reconocimiento de voz del navegador), **Escribir** (chat con sugerencias) y **Opciones** (botones). Las respuestas son cortas y salen de `lib/agente-chat.ts`; Santiago D la reemplaza por el agente real. **El muñeco de Milo (clips, estados, animación) es de Diego y no se toca:** la app solo lo muestra por `MiloSlot.tsx`. Ojo con los nombres de clase: `.milo` es de la mascota; no la uses para otra cosa.

Los íconos de la app son propios (`components/app/iconos.tsx`), dibujados en SVG; no hay emojis.

## Los agentes y el orquestador

Milo orquesta a ocho agentes (`lib/agentes/agentes.ts`): Cambio y ruta, Gastos, Impuestos, Ahorro, Seguridad, Historial, Predicción (puerto de Santiago B) y Belo (puerto de Santiago D). `lib/orquestador.ts` los corre en paralelo, pasa lo que dicen por las reglas (R1, R8, R9 y R12) y entrega los eventos. `GET /api/orquestar` devuelve los eventos, la traza de cada agente y lo bloqueado; la pantalla «Agentes de Milo» (menú Más) lo muestra. Requerimientos de cada uno en [../agentes/requerimientos.md](../agentes/requerimientos.md).

Para agregar o reemplazar un agente: escribe un `Agente` (`lib/agentes/tipos.ts`), regístralo en `AGENTES` y agrega su prueba en `tests/orquestador.test.ts`.
