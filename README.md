# Milo by belo

**Milo no te dice cuándo cambiar. Te dice cuánto te va a llegar, cuándo, y si te van a dejar usarlo.**

Milo es un copiloto para quien cobra en dólares y vive en pesos. Lee tu cuenta de [Belo](https://www.belo.app), te muestra cuánto cuesta cada cambio frente a la TRM, reparte tu pago (gastos, impuestos, ahorro), te pide aprobación antes de cualquier operación y te enseña lo que tu historial esconde. Es el proyecto del equipo **Commit and Win** para el reto **Banca agéntica** del Hackathon 30X.

> **Demo desplegada: https://milo-by-belo.vercel.app** · La aprobación en la demo es **simulada** y los movimientos del historial son **de ejemplo**: cada pantalla lo dice. Nada de esto mueve plata.

## El problema

Quien cobra del exterior no puede predecir cuánto le va a llegar, cuándo, ni si podrá usarlo. Por eso no le confía su plata a una sola plataforma y la usa de paso.

Los datos que lo respaldan, y su estado de validación, están en [docs/producto/contexto_problema-central-insights.md](docs/producto/contexto_problema-central-insights.md). Lo esencial:

- La plata se pierde en la ruta, no en la tasa. Hoy Belo paga por un dólar digital un 1,64 % menos que la TRM, con un spread publicado de 2,2 % (casi el doble que en pesos argentinos o reales).
- Lo que más duele es no saber: cuánto llega, cuándo, y si se podrá usar.
- Con 70 meses de TRM, adivinar el mejor día de cambio casi no le gana a cambiar el mismo día. Por eso Milo **nunca promete el mejor día**.

## Qué hace la demo

**La app de celular (`/`)** copia la estructura de la app de Belo, tomada de capturas reales: Inicio (saldo, «siguiente paso», promociones, Atajos, Tasas de cambio con precios en vivo, Descubre belo), Mi dinero (disponible, rendimiento, reservado, banner morado), Tarjetas (la Visa global), el menú Más y las Alcancías. Donde Belo tiene el botón de QR, está **Milo**, que abre el plan del pago, la aprobación y el recibo. Lo que Milo agrega va marcado «Nuevo»: la tarjeta del plan, el apartado para impuestos, el Historial y la Confianza. Lo que hace la app de Belo (transferencias, depósitos, tarjeta) avisa de dónde se hace. Está pensada para el teléfono; en una pantalla grande se ve dentro de un marco de celular. La vista `/app` es la de Carlos (Milo dentro de la app de Belo).

**La guía para el pitch (`/recorrido`)** cuenta lo mismo en un recorrido de siete pasos con una freelancer colombiana que recibe US$1.500:

1. **Solo mirar.** Milo empieza con el permiso de consultar; operar está apagado.
2. **La ficha de tu ruta.** Precio real de Belo frente a la TRM de hoy, y qué costaría cada ruta.
3. **El plan del pago.** Una sola aprobación: lo del mes a pesos, lo de impuestos apartado, el resto libre. Muestra qué parte del pago se queda en la cuenta.
4. **Aprobación (simulada).** Ficha completa, cuenta regresiva de 15 minutos, tope de la persona y **guardia de deriva**: si el precio se aleja de la ficha, Milo se detiene.
5. **Recibo explicado.** Qué cambiaste, a qué tasa y cuánto costó frente a la TRM.
6. **Lo que no veías.** El agente de Historial revisa movimientos (de ejemplo) y calcula lo que costó cada cambio.
7. **Garantías.** Tres promesas que Milo puede cumplir con código y las 13 reglas, con cuánto cumple la demo hoy.

## Cómo está armado

```mermaid
flowchart LR
  P[Persona] --> UI[App web · Next.js]
  UI --> M[Milo · la cara]
  UI -->|POST /api/plan| API[Funciones del servidor]
  API --> R[Capa de reglas]
  R --> A1[Cambio y ruta]
  R --> A2[Plan del pago]
  R --> A3[Historial e insights]
  R --> A4[Alertas]
  A1 --> C1[API pública de precios de Belo]
  A1 --> C2[TRM · datos.gov.co]
  A1 -.MCP real, solo local.-> B[Cuenta de Belo]
  B -->|link + código por correo| P
```

Tres capas, una cara:

1. **Reglas** (código, no modelo): deciden qué se puede proponer. Cada una tiene su prueba.
2. **Agentes especialistas:** calculan con código; el modelo solo redacta.
3. **Conectores:** el MCP de Belo, la API pública de precios y la TRM.

Detalle en [docs/arquitectura.md](docs/arquitectura.md).

### Lo real y lo simulado

| Parte | Estado |
| --- | --- |
| Precio de Belo (USDT → COLt) | **Real**: API pública de Belo, sin login |
| TRM | **Real**: datos.gov.co, con archivo local de respaldo |
| Capa de decisión, recibo, plan del pago | **Real**: código con pruebas |
| Guardia de deriva, tope y vencimiento del link | **Real**: código con pruebas |
| Aprobación en Belo | **Simulada** en la web. Con el MCP real la pone Belo (link y código por correo) |
| Historial en la web | **De ejemplo**: montos inventados; TRM de cada fecha y la cuenta, reales |
| MCP de Belo en local (`BELO_MODO=mcp`) | **Real**: login OAuth de solo lectura, saldos, movimientos, cotización y aprobación por la app de Belo (ver más abajo) |
| Historial con el MCP real | **Real**: tus cambios reales con su costo frente a la TRM de ese día |
| Conexión del MCP en la web desplegada | **No se puede**: Belo solo acepta volver a `localhost` (ver [docs/belo/referencia_belo-mcp.md](docs/belo/referencia_belo-mcp.md)) |
| Predicción de la tasa | **Apagada a propósito**: no le gana a la línea base (ver más abajo) |

## Estructura del repositorio

```
app/                  Aplicación web (Next.js, App Router): / app de celular, /recorrido guía de 7 pasos, /app vista de Carlos
  api/plan/           Función: plan del pago con las cifras de hoy
  api/precio/         Función: precio de Belo frente a la TRM
  api/historial/      Función: cambios con su costo frente a la TRM (reales con el MCP; de ejemplo si no)
  api/belo/           Login con Belo (OAuth), estado y desconexión: solo en local
  api/chat, voz, escuchar/  El chat con modelo, la voz de Milo y el micrófono (Whisper)
  api/cuenta, cotizar, confirmar/  Funciones que usan el puerto de Belo (simulado o MCP real)
  api/trm, prediccion/  Historial de la TRM y banco de pruebas del modelo
components/
  app/                App de celular: pantallas, hoja de Milo y MiloSlot (puerto de Diego)
  milo/               Milo, la mascota animada (Diego) y su contrato de eventos
  demo/               El recorrido de siete pasos
lib/                  Reglas, historial, TRM y plan (lógica del producto)
  puertos/            PuertoBelo: simulado y MCP real con login OAuth (belo-mcp.ts, belo-oauth.ts)
  prediccion/         Banco de pruebas y regresión de ejemplo (Santiago B)
  milo-voz.ts         Banco de frases de Milo (Diego y Santiago D)
agents/decision/      Capa que decide y explica (Carlos): código, pruebas, MCP «milo» y skill
data/                 TRM 2021-2026, voz del cliente y cuadro de soluciones
docs/                 Toda la documentación (ver docs/README.md)
tests/                Pruebas de las reglas y del historial
tools/                Herramientas para preparar los clips de Milo
public/milo/          Clips y póster de Milo
```

## Cómo correrlo

Requisitos: Node 22.18 o superior.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 107 pruebas
npm run typecheck
npm run build
```

Para la demo básica no hace falta ninguna llave: el precio de Belo y la TRM son públicos. Sin llaves, el chat de Milo responde con una versión por palabras clave y la voz no suena. Para que usen el modelo y la voz, copia `.env.example` a `.env.local` y llena las dos llaves (el archivo no se sube a git):

| Variable | Para qué | Dónde se consigue |
| --- | --- | --- |
| `GROQ_API_KEY` | El chat y el micrófono (modelo y Whisper) | [console.groq.com](https://console.groq.com), plan gratis |
| `SOL_API_KEY` | La voz de Milo | [buildsol.ai](https://buildsol.ai) |

### La cuenta real de Belo (solo en tu computador)

Con una cuenta de Belo dada de alta para la hackathon, la app lee tu cuenta real por el MCP de Belo. Milo **pide** la aprobación y la persona **aprueba en la app de Belo** con su código: Milo no puede aprobar.

```bash
BELO_MODO=mcp npm run dev
# abre http://localhost:3000/api/belo/conectar e inicia sesión con tu cuenta de Belo
```

- El login pide solo permisos de **lectura**. Para cotizar y pedir aprobación hay que sumar el de convertir: `BELO_SCOPES="account:read … swaps:execute"` (la lista completa está en [.env.example](.env.example)).
- El token queda en `.belo-oauth.json`, fuera de git y con permisos 600. `POST /api/belo/desconectar` lo borra.
- La cotización real de Belo dura alrededor de **1 minuto**; la aprobación, hasta unos 15.
- Medición hecha con la cuenta real: el precio de la cotización coincide con la API pública de Belo en compra y en venta. Venta de USDT: **1,64 % bajo la TRM**; compra: **0,60 % sobre la TRM**. Detalle y límites en [docs/belo/medicion-cotizacion-real.md](docs/belo/medicion-cotizacion-real.md).

### Usar el agente con el MCP real de Belo desde Claude (local)

La carpeta [agents/decision](agents/decision/README.md) trae el servidor MCP «milo» y una skill para Claude que opera de punta a punta con tu cuenta de Belo (con montos chicos y tu aprobación). Requiere que Belo haya dado de alta tu correo. Ver [docs/belo/referencia_belo-mcp.md](docs/belo/referencia_belo-mcp.md).

```bash
cd agents/decision
npm install
node instalar.mjs
```

## Las 13 reglas

La lista, su porqué y cuánto cumple cada una está en [docs/producto/decision_agentes-y-reglas.md](docs/producto/decision_agentes-y-reglas.md). La implementación está en [lib/reglas.ts](lib/reglas.ts) y se prueba en [tests/reglas.test.ts](tests/reglas.test.ts). Si una regla no está probada, la demo no dice que se cumple.

## Documentación

| Carpeta | Qué hay |
| --- | --- |
| [docs/producto](docs/producto) | Problema central, insights, agentes, reglas y viabilidad de la predicción |
| [docs/investigacion](docs/investigacion) | Dolor validado, voz del cliente, competencia, perfiles y lo que Belo dijo en el taller |
| [docs/belo](docs/belo) | MCP de Belo y su marca |
| [docs/mascota](docs/mascota) | Milo: cómo se anima y cómo se usa |
| [docs/agentes](docs/agentes/requerimientos.md) | Requerimientos de Milo (orquestador) y de cada agente |
| [docs/integracion](docs/integracion/README.md) | Dónde enchufa cada quien: Milo, MCP, agentes y predicción |

## Despliegue

La app corre en Vercel: https://milo-by-belo.vercel.app. Las funciones de `app/api` se ejecutan en el servidor. Para el chat y la voz necesitan `GROQ_API_KEY` y `SOL_API_KEY` como variables de entorno del proyecto; sin ellas la app funciona igual, con el chat de reserva y sin voz.

## Límites y avisos

- Milo no es un banco ni un asesor financiero. Belo informa que es una plataforma de activos digitales que opera desde el exterior y que no es una entidad del sistema financiero regulado de Colombia.
- Los rendimientos que muestra una cuenta de Belo varían y pueden incluir bonos de campaña. Milo no los promete.
- La predicción de la tasa no está en la demo. Probamos dos modelos (una regresión de ejemplo y la recta histórica de Santiago B) con prueba hacia adelante sobre la TRM 2021-2026: aciertan entre 39 % y 49 %, por debajo de la dirección que más se repite (54 % a 59 %). Por eso Milo no los usa y nunca promete el mejor día.
- El comparativo con PayPal y Payoneer del recibo sale de rutas de ejemplo y está marcado «Simulado».
- Lo que no hemos verificado (por ejemplo, si el MCP expone el detalle de cada cambio o una salida a pesos colombianos) está marcado como tal en la documentación.

## Equipo

Commit and Win: Diego (Milo y su animación), Felipe (producto, diseño y la app), Carlos (capa de decisión y MCP), Santiago D. (experiencia de usuario) y Santiago B. (modelo predictivo).

## Licencia

[MIT](LICENSE).
