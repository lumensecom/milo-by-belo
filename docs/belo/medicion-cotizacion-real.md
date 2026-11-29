---
nombre: medicion-cotizacion-real
tipo: referencia
descripcion: primera cotización real de belo (belo_preview_swap) comparada con la API pública de precios y la TRM; qué prueba y qué falta
actualizado: 2026-11-29
---

# Cotización real de belo frente al precio público y la TRM

## Qué se midió

El 29-nov-2026, con la cuenta real de Felipe conectada por el MCP (OAuth, permisos de consulta y `swaps:execute`), se pidió **una** cotización con `belo_preview_swap`. Una cotización no mueve fondos y no se confirmó: no hubo ninguna conversión.

| Dato | Valor |
|---|---|
| Par y tipo | `USDT/COLt`, **BUY** (comprar USDT con 10.000 pesos) |
| Precio de la cotización real | **3.519,5356** pesos por dólar digital |
| USDT que daba | 2,841283 |
| Precio «venta» de la API pública de belo en ese momento | 3.519,5356 |
| TRM del día (28-nov) | 3.498,46 |
| Diferencia de la cotización con la TRM | **+0,60 %** (comprar USDT cuesta 0,60 % más que la TRM) |

## Qué prueba

- **La API pública de precios coincide con la cotización real**, hasta el último decimal. El número que Milo muestra como «costo frente a la TRM» sale de ese precio público, así que en este lado es exacto, no una aproximación.
- Del lado de **comprar** USDT, belo cobra 0,60 % sobre la TRM. Del lado de **vender** (el caso de Milo: dólares a pesos), el precio público es 3.441,24, que es **1,64 % bajo la TRM**. Entre comprar y vender hay un spread de 2,22 %.

## Qué NO prueba todavía

- **Es una sola muestra.** Una cotización, en un momento del día.
- **El lado de venta (USDT a pesos) no se cotizó:** la cuenta no tiene USDT (solo COLt) y belo responde «saldo insuficiente». Hay que comprar un poco de USDT dentro de belo y volver a cotizar la venta.
- **No se sabe si la cotización cambia con el monto.** 10.000 pesos es poco para ver un posible descuento por volumen.
- **El detalle de comisión en los movimientos:** no hay ningún cambio hecho todavía, así que no se sabe si `receipt.conversion` y `receipt.fee` traen el costo.

## Cómo repetirlo

Con `BELO_MODO=mcp` y la cuenta conectada (`/api/belo/conectar`), con saldo en USDT: `POST /api/cotizar {"usd": 2}`. No hace falta confirmar nada para medir el precio; la aprobación de un cambio la da la persona en belo.
