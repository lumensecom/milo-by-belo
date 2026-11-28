# Milo · función 1: la capa que decide y explica

Milo le dice a un freelancer que cobra en dólares y gasta en pesos **cuánto cambiar, por dónde le llegan más pesos y cuánto le costó**. También le avisa cuando hoy es un día raro.

La predicción del dólar es una señal más, con su nivel de confianza. **Las reglas de la persona mandan sobre la predicción.**

**El plan del pago.** Cuando llega un pago, Milo lo reparte en tres partes y pide una sola aprobación:
1. **A pesos:** solo lo de los gastos del mes.
2. **Apartado para impuestos:** el % que decide la persona. Se queda en dólares; Milo no calcula impuestos.
3. **Libre:** lo demás, que se queda en dólares en la cuenta de belo rindiendo (estimado, puede variar).

La decisión devuelve `plan` con `aPesosUsd`, `impuestosUsd`, `libresUsd`, `quedaEnDolaresPct` y `rendimientoMesUsd`. `quedaEnDolaresPct` es la métrica que le importa a belo: qué parte del pago se queda en la cuenta en vez de salir el mismo día («no ser un pasamanos»).

¿Por qué no promete «el mejor día para cambiar»? Con 70 meses de TRM real, ninguna regla sencilla le ganó de forma consistente a cambiar el mismo día del pago. Elegir bien por dónde cambiar ahorra más que acertar el día. El detalle está en la nota `contexto_viabilidad-milo.md` de la memoria del equipo.

Esta capa es determinista: no usa un modelo de lenguaje para decidir. La conversación con Milo (su personalidad, el chat) puede ir encima y tomar el texto o los campos estructurados que devuelve.

## Instalarlo en tu Claude Code (equipo)

Desde el repo de coordinación, con Node 22.18 o mayor:

```bash
git pull
cd milo/decision
node instalar.mjs
```

El instalador hace cuatro cosas:
1. Instala las dependencias.
2. Registra el MCP `milo`.
3. Registra el MCP `belo`, si no lo tenías.
4. Copia la skill `/milo` a `~/.claude/skills/milo/`.

No pide llaves.

Después:
1. Recarga Claude Code.
2. `/mcp` → `belo` → Authenticate, con **tu** cuenta de belo. En permisos, deja «Consultar» y tilda solo «convertir monedas».
3. Prueba: `/milo modo demo: me llegaron 1.500 dólares, necesito 2.500.000 pesos para el viernes y aparto 20% para impuestos`.

## Cómo correrlo

Necesita Node 22.18 o mayor, que corre TypeScript sin compilar. No tiene dependencias para correr.

```bash
npm test            # 17 pruebas
npm run demo        # el caso de punta a punta con la TRM real de hoy
npm run api         # API HTTP en http://localhost:8787
npm run typecheck   # revisa los tipos (necesita npm install para TypeScript)
```

## Milo con belo, de verdad (MCP)

Milo corre dentro de Claude con dos servidores MCP:
- **belo** mueve la plata. Cotiza y ejecuta, siempre con la aprobación de la persona en la app de belo.
- **milo** decide y explica: cuánto, el costo frente a la TRM, el aviso del día y el recibo.

`milo` nunca mueve plata.

```bash
claude mcp add --scope user --transport http belo https://b2b.belo.app/mcp   # luego /mcp → belo → autenticar
claude mcp add --scope user milo -- node <ruta>/milo/decision/src/mcp.ts
```

Herramientas de `milo`:
- `milo_trm`: la TRM vigente y el aviso del día.
- `milo_decidir`: cuánto cambiar, la comparación y la explicación. Con `tasaBelo` usa la cotización real de belo.
- `milo_simular_cambio`: modo demo sin plata real. Imita la cotización y la ejecución de belo con el margen simulado.
- `milo_recibo`: el recibo explicado.

Las instrucciones del agente, con su tono, lo que promete y el flujo paso a paso, están en [agente/SKILL.md](agente/SKILL.md). En Claude Code se usa como skill (`.claude/skills/milo/`). En Claude Desktop se pegan como instrucciones de un proyecto.

**El flujo de la demo:**
1. Lee el saldo en belo.
2. `milo_decidir`.
3. Pide la cotización real de USDT → COLt.
4. Vuelve a llamar `milo_decidir` con `tasaBelo`.
5. Muestra todo y pide aprobación.
6. Confirma en belo; la persona aprueba en la app.
7. `milo_recibo`.

En belo el dólar es USDT y el peso colombiano es COLt. Para cotizar hace falta saldo en USDT.

## Qué hace

| Pieza | Archivo | Qué decide |
| --- | --- | --- |
| Cuánto | `src/decidir.ts` | Solo los dólares que hacen falta para los pesos del mes, sin pasar el saldo ni el colchón |
| Por dónde | `src/rutas.ts` | Cotiza cada ruta frente a la TRM y elige la que pide menos dólares. Las rutas que no publican su margen quedan «no comparables» hasta que la persona pega la tasa del día |
| Día raro | `src/dia-raro.ts` | Compara la TRM de hoy con su promedio de 20 días. Es «raro» si la diferencia está en el 10% más extremo del historial. Solo informa |
| Predicción | `src/decidir.ts` (`evaluarPrediccion`) | La usa solo si trae su acierto en una prueba hacia adelante (≥55%) y una probabilidad de al menos 60%. Si dice «sube», propone cambiar la mitad hoy y la otra mitad antes de la fecha límite |
| Aprobación | `src/decidir.ts` | En modo «agente», todo lo que pasa el tope pide aprobación. En modo «recomendar», Milo nunca mueve la plata |
| Recibo | `src/recibo.ts` | Qué cambió, por dónde, a qué tasa, cuánto costó frente a la TRM, qué regla aplicó, quién aprobó y cuánto queda en dólares |
| TRM | `src/trm.ts` | Del API abierto de datos.gov.co. Si no hay red, usa el archivo `datos/trm_2021_2026.json` |

**El orden de prioridad:**
1. Si no faltan pesos, no hace nada.
2. Si la tasa no llega a la tasa objetivo de la persona y queda tiempo, espera. El día límite cambia igual, pero pide aprobación.
3. La predicción solo cuenta si pasa los mínimos y hay tiempo antes de la fecha límite.
4. Si el monto pasa el tope, pide aprobación.

## Contrato para la predicción

El modelo del compañero entrega este objeto (`Prediccion` en `src/tipos.ts`):

```json
{
  "fecha": "2026-11-28",
  "horizonteDias": 3,
  "direccion": "sube",
  "probabilidad": 0.68,
  "cambioEsperadoPct": 0.8,
  "modelo": "nombre y versión del modelo",
  "aciertoPruebaPct": 58
}
```

- `direccion`: «sube» quiere decir que el dólar sube frente al peso, o sea, más pesos por dólar si esperas. Los otros valores son «baja» y «estable».
- `aciertoPruebaPct`: el % de acierto en meses que el modelo no vio. Sin este dato, Milo no usa la predicción.
- **Cómo medir el modelo:** contra cambiar todo el día del pago, no contra el azar. El script `datos/milo/milo_backtest.py` de la memoria del equipo ya hace esa comparación.
- **No hay que creer la correlación de un día que se ve en la TRM.** Sale de que la TRM es un promedio; con la tasa real de una app desaparece.

## API HTTP

`POST /decidir`

```json
{
  "reglas": {
    "necesidadCopMes": 2500000,
    "copDisponible": 0,
    "fechaLimite": "2026-12-05",
    "topeSinAprobacionUsd": 300,
    "tasaObjetivo": 3600,
    "colchonUsd": 100,
    "rutasPermitidas": ["belo", "payoneer-banco", "littio"]
  },
  "saldoUsd": 1500,
  "modo": "agente",
  "cotizaciones": { "littio": 3470 },
  "prediccion": { "fecha": "2026-11-28", "horizonteDias": 3, "direccion": "sube", "probabilidad": 0.68, "modelo": "v1", "aciertoPruebaPct": 58 }
}
```

- **Lo que devuelve:** una `Decision`, con:
  - `accion`: `cambiar`, `cambiar_parte`, `esperar` o `nada`.
  - Los montos: `usdAhora` y `usdDespues`.
  - `ruta` y `alternativas`, con lo que te llega y lo que cuesta frente a la TRM en cada ruta.
  - Sobre la aprobación: `requiereAprobacion` y `mensajeAprobacion` (el texto para Telegram).
  - Lo que explica: `motivos`, `aviso`, `prediccion` y `explicacion`.
  - `estadoMilo`: el estado para `<Milo estado />` de Diego.
    - `tu-manejas`: pide aprobación.
    - `mejor-espera`: espera la tasa objetivo.
    - `hoy-conviene`: solo si es un día raro con el dólar alto o la tasa llegó al objetivo.
    - `hablando`: cambia lo del mes en un día normal.
    - `idle`: no hay nada que hacer.
- **Campos opcionales:**
  - En `reglas`: `tasaObjetivo`, `colchonUsd` y `rutasPermitidas`.
  - En el cuerpo: `modo` (`agente` es el valor por defecto; `recomendar` es para Plata sin fronteras), `cotizaciones`, `prediccion` y `hoy`.

`POST /recibo`: el mismo cuerpo, más `decision` (la que devolvió `/decidir`) y `ejecucion`:

```json
{ "rutaId": "belo", "usd": 722, "fechaHora": "2026-11-28T10:42:00", "aprobadoPor": "tú, por Telegram" }
```

`GET /trm` devuelve la TRM vigente. `GET /rutas` devuelve las rutas de ejemplo.

## De dónde salen las tarifas

| Ruta | Origen | Qué se usa |
| --- | --- | --- |
| Belo | **simulado** | Margen de 1,0% bajo la TRM. Belo no publica tarifas para Colombia. Con el MCP real se reemplaza por `exchange.fx` |
| PayPal → Nequi | publicado ([Plenti](https://www.plenti.com.co/blog-post/como-retirar-dinero-de-paypal-en-colombia), tarifas del 28-sep-2026) | 3,5% de conversión, más 6%, 4% o 2,5% + IVA según el monto, hasta US$2.000. Se supone que la tasa base de PayPal es la TRM [supuesto] |
| Payoneer → banco | publicado ([Payoneer](https://www.payoneer.com/es/withdraw-funds/)) | Retiro en otra moneda: «1 a 4% del monto». Se compara con el punto medio |
| Littio | publicado a medias ([littio.co](https://littio.co/)) | 2,99 USDc por recibir por ACH. No publica su margen, así que necesita la tasa del día |
| Giro a Bancolombia | publicado a medias ([Bancolombia](https://www.bancolombia.com/empresas/productos-servicios/cash-management/giros-internacionales/desde-exterior)) | Usa una «tasa de política … diferente a la TRM del día». Necesita la tasa del día |

Todas las cifras de la demo son de ejemplo, salvo la TRM, que es real.
