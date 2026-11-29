---
nombre: medicion-cotizacion-real
tipo: referencia
descripcion: cotizaciones reales de belo (belo_preview_swap), de compra y de venta, comparadas con la API pública de precios y la TRM; qué prueban y qué falta
actualizado: 2026-11-29
---

# Cotización real de belo frente al precio público y la TRM

**Resumen:** las dos cotizaciones reales (compra y venta de USDT) coincidieron con el precio público de belo hasta el último decimal. La venta, que es el caso de Milo, cuesta **1,64 % frente a la TRM**.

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

## La venta: el caso de Milo (29-nov-2026)

Después de comprar ~2,8 USDT dentro de belo, se pidió una cotización de **venta** con `belo_preview_swap`. Tampoco se confirmó: no hubo conversión.

| Dato | Valor |
|---|---|
| Par y tipo | `USDT/COLt`, **SELL** (vender 2,84 USDT) |
| Precio de la cotización real | **3.441,24** pesos por dólar digital |
| Pesos que llegarían | $9.773 |
| Precio «compra» de la API pública de belo en ese momento | 3.441,24 (idéntico) |
| TRM del día (28-nov) | 3.498,46 |
| Costo frente a la TRM | **$162,63 en los 2,84 USDT = 1,636 %** |

La venta confirma lo que Milo muestra en la ficha: el costo frente a la TRM sale del precio público y coincide con la cotización real.

## Qué NO prueba todavía

- **Son dos muestras**, una de cada lado, en el mismo momento del día. No se sabe si el precio cambia a otras horas.
- **No se sabe si la cotización cambia con el monto.** Con 2,84 USDT (unos $10.000) es poco para ver un posible descuento por volumen.
- **El detalle de comisión en los movimientos:** no hay ningún cambio hecho todavía, así que no se sabe si `receipt.conversion` y `receipt.fee` traen el costo.

## Cómo repetirlo

Con `BELO_MODO=mcp` y la cuenta conectada (`/api/belo/conectar`), con saldo en USDT: `POST /api/cotizar {"usd": 2.84}`. No hace falta confirmar nada para medir el precio; la aprobación de un cambio la da la persona en belo.
