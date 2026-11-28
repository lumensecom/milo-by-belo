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
| Historial | **De ejemplo**: montos inventados; TRM de cada fecha y la cuenta, reales |
| Conexión al MCP de Belo | **Solo en local**: una app web desplegada no puede conectarse (ver [docs/belo/referencia_belo-mcp.md](docs/belo/referencia_belo-mcp.md)) |

## Estructura del repositorio

```
app/                  Aplicación web (Next.js, App Router): / app de celular, /recorrido guía de 7 pasos, /app vista de Carlos
  api/plan/           Función: plan del pago con las cifras de hoy
  api/precio/         Función: precio de Belo frente a la TRM
  api/historial/      Función: movimientos e insights de ejemplo
  api/cuenta, cotizar, confirmar/  Funciones que usan el puerto de Belo (simulado o MCP real)
  api/trm, prediccion/  Historial de la TRM y banco de pruebas del modelo
components/
  app/                App de celular: pantallas, hoja de Milo y MiloSlot (puerto de Diego)
  milo/               Milo, la mascota animada (Diego) y su contrato de eventos
  demo/               El recorrido de siete pasos
lib/                  Reglas, historial, TRM y plan (lógica del producto)
  puertos/            PuertoBelo: simulado y esqueleto del MCP real (Santiago D)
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
npm test           # 46 pruebas
npm run typecheck
npm run build
```

No hace falta ninguna llave: el precio de Belo y la TRM son públicos.

### Usar el agente con el MCP real de Belo (local)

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

La app corre en Vercel: https://milo-by-belo.vercel.app. Las funciones de `app/api` se ejecutan en el servidor y no necesitan variables de entorno.

## Límites y avisos

- Milo no es un banco ni un asesor financiero. Belo informa que es una plataforma de activos digitales que opera desde el exterior y que no es una entidad del sistema financiero regulado de Colombia.
- Los rendimientos que muestra una cuenta de Belo varían y pueden incluir bonos de campaña. Milo no los promete.
- La predicción de la tasa no está en la demo. Con los datos que tenemos, no le gana a cambiar el mismo día; solo se usaría si lo hiciera en una prueba hacia adelante.
- Lo que no hemos verificado (por ejemplo, si el MCP expone el detalle de cada cambio o una salida a pesos colombianos) está marcado como tal en la documentación.

## Equipo

Commit and Win: Diego (Milo y su animación), Felipe (producto, diseño y la app), Carlos (capa de decisión y MCP), Santiago D. (experiencia de usuario) y Santiago B. (modelo predictivo).

## Licencia

[MIT](LICENSE).
