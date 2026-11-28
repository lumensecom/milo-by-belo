# Arquitectura

## Idea

Milo no es una manada de agentes libres. Es **una cara, pocos especialistas y una capa de reglas**. Si Milo fuera solo un agente conectado al MCP de Belo, cualquiera podría hacer lo mismo. El diferencial es lo que se interpone entre la plata y el modelo: cifras calculadas por código, reglas que se hacen cumplir y un historial que revela lo que la persona no ve.

## Capas

```
Persona
  └─ App web (Next.js) ── Milo (la cara) ── EventoMilo
        └─ Funciones del servidor (app/api)
              └─ Capa de reglas (lib/reglas.ts)
                    ├─ Agente de Cambio y ruta   (agents/decision)
                    ├─ Agente de Plan del pago   (agents/decision)
                    ├─ Agente de Historial       (lib/historial.ts)
                    └─ Agente de Alertas         (agents/decision/src/dia-raro.ts + lib/reglas.ts)
                          └─ Conectores: precio de Belo · TRM · MCP de Belo (local)
```

1. **Reglas:** código determinista que decide qué se puede proponer y qué no. Cada regla tiene prueba.
2. **Agentes especialistas:** calculan con código. El modelo solo redacta el texto; **nunca calcula una cifra**.
3. **Conectores:** el precio público de Belo, la TRM de datos.gov.co y el MCP de Belo.

## Los agentes

| Agente | Para qué | Dónde está |
| --- | --- | --- |
| Cambio y ruta | Cuánto te llega: ficha de la ruta, cotización, costo frente a la TRM, recibo | `agents/decision/src/decidir.ts`, `rutas.ts`, `recibo.ts` |
| Plan del pago | Reparte el pago en pesos, impuestos y libre; mide qué % se queda en la cuenta | `agents/decision/src/decidir.ts` (`armarPlan`) |
| Historial e insights | Cuánto costó cada cambio frente a la TRM, ruta más cara, mes más caro | `lib/historial.ts` (datos de ejemplo por ahora) |
| Alertas | Día raro, deriva de la cotización, link vencido, tope | `agents/decision/src/dia-raro.ts`, `lib/reglas.ts` |
| Predicción | Una señal más, nunca una promesa. Solo se usa si gana en una prueba hacia adelante | `agents/decision` (`evaluarPrediccion`); el modelo está en trabajo |

Los siete nombres que usa el contrato `EventoMilo` (`cambio`, `prediccion`, `gastos`, `ahorro`, `impuestos`, `seguridad`, `belo`) se mapean así: `gastos`, `ahorro` e `impuestos` son del agente de Plan; `seguridad`, de Alertas; `belo` es el conector, no un agente.

## Flujo de una operación

1. Llega un pago o una pregunta.
2. Milo asigna un agente; el agente propone con cifras (ficha).
3. La capa de reglas valida: tope, deriva, vencimiento, que se pueda explicar.
4. Milo lo muestra con su cara y su texto (`EventoMilo`).
5. La persona aprueba **en Belo** (link y código por correo). Milo nunca aprueba.
6. Se entrega el recibo y se guarda en el historial.

## El contrato con Milo

Cada agente emite un `EventoMilo` ([components/milo/eventos.ts](../components/milo/eventos.ts)): `agente`, `tipo` (`trabajando`, `explica`, `pide-aprobacion`, `oportunidad`, `dia-raro`, `alerta`, `logro`, `todo-bien`), `mensaje`, `cifra` y, para aprobaciones, `aprobacion` con monto, recibe, tasa, comisión, de qué saldo sale y vencimiento. Milo decide la cara, el sticker y el orden. Ningún agente pinta la interfaz.

## Funciones del servidor

| Ruta | Qué hace |
| --- | --- |
| `POST /api/plan` | Recibe `pagoUsd`, `gastosCop`, `impuestosPct`, `topeUsd`; devuelve la decisión, los eventos y el recibo con las cifras de hoy |
| `GET /api/precio` | Precio publicado de Belo (USDT → COLt) frente a la TRM de hoy |
| `GET /api/historial` | Movimientos de ejemplo e insights |

Ninguna mueve plata ni necesita llaves.

## Por qué una app web no conecta el MCP real

El MCP de Belo usa OAuth con registro automático y solo acepta direcciones de vuelta `http` en loopback o hosts `https` permitidos. ChatGPT web y Grok no conectan. Por eso la web usa el precio público y simula la aprobación, y el MCP real se usa desde un agente local (Claude Code o Claude Desktop) con `agents/decision`. Ver [belo/referencia_belo-mcp.md](belo/referencia_belo-mcp.md).

## Decisiones y límites

- **Predicción:** adivinar el mejor día casi no le gana a cambiar el mismo día (techo de 1,1 % a 2,4 %). Ver [producto/contexto_viabilidad-milo.md](producto/contexto_viabilidad-milo.md).
- **Plan del pago:** de sus tres partes solo la conversión es una operación real. El apartado para impuestos y el saldo libre son decisiones de quedarse en dólares; Belo no las bloquea y las alcancías del MCP son de solo lectura.
- **Regulación:** Milo no se presenta como banco.
- **Pendiente de verificar:** si el MCP trae el detalle de cada cambio (para un historial real), si hay salida a pesos colombianos, y de dónde sale el rendimiento que muestra la cuenta.
