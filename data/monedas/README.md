# Monedas de belo: historial diario para el modelo de predicción

Descargado el 28-nov-2026 con `descargar_monedas.py`. Todas las fuentes son públicas y no piden llave.

Las monedas locales de belo son las **Twin Stablecoins**: COLt, ARGt, BRAt, PERt, MEXt, CHLt y BOLt. Cada una está atada 1 a 1 a su moneda local. Como tokens tienen muy poca historia, así que la serie larga útil es **el dólar oficial de cada país**, que es lo que siguen.

Unidad en todos los archivos: **moneda local por 1 dólar** (por ejemplo, 3.498,46 pesos colombianos por dólar).

## Archivos

| Archivo | Moneda (token) | Fuente | Desde | Filas |
| --- | --- | --- | --- | --- |
| `usd_cop.csv` | Peso colombiano (COLt) | TRM de la Superfinanciera, en datos.gov.co | 4-ene-2011 | 3.768 |
| `usd_brl.csv` | Real (BRAt) | Banco Central do Brasil, serie SGS 1 (venta) | 3-ene-2011 | 3.994 |
| `usd_pen.csv` | Sol (PERt) | BCRP, serie PD04640PD (interbancario, venta) | 3-ene-2011 | 3.957 |
| `usd_clp.csv` | Peso chileno (CHLt) | Dólar observado del Banco Central de Chile, vía mindicador.cl | 3-ene-2011 | 3.964 |
| `usd_mxn.csv` | Peso mexicano (MEXt) | Referencia del BCE cruzada a USD/MXN, vía Frankfurter | 3-ene-2011 | 4.072 |
| `usd_ars_oficial.csv` | Peso argentino (ARGt) | Dólar oficial, vía argentinadatos.com (compra y venta) | 3-ene-2011 | 5.809 |
| `usd_ars_blue.csv` | Peso argentino | Dólar blue (informal), vía argentinadatos.com | 3-ene-2011 | 5.809 |
| `usd_bob.csv` | Boliviano (BOLt) | fawazahmed0/currency-api, fuente comunitaria | 2-mar-2024 | 1.001 |
| `monedas_diarias.csv` | Todas | Las de arriba en una sola tabla, una columna por moneda | 3-ene-2011 | 5.810 |
| `tokens_twin_curve.csv` | Los 7 tokens | Velas diarias de sus pools de Curve en Arbitrum, vía GeckoTerminal | 26-ago-2026 | 204 |
| `belo_precios_2026-11-28.csv` | 167 pares | API pública de precios de belo: lo que compra (`bid`), lo que vende (`ask`) y el spread | solo hoy | 167 |

`monedas_diarias.csv` no rellena huecos. Cada país tiene sus festivos, y el modelo decide si rellena hacia adelante o descarta esas fechas.

## Lo que hay que saber antes de modelar

- **La TRM es un promedio, no un precio de mercado.** Se calcula con las operaciones del día anterior y rige desde `fecha` hasta `vigente_hasta`; los fines de semana repite. Por ser un promedio, el cambio de un día se parece al del día siguiente (autocorrelación ≈ 0,19). Esa correlación sale del cálculo y no se puede aprovechar: con la tasa real de una app desaparece. Si un modelo «gana» solo por eso, está midiendo mal.
- **Argentina tiene dos dólares.** El oficial y el blue estuvieron muy separados durante años. Belo hoy compra el dólar 6,65 % por encima del oficial, cerca del blue. En estas dos series hay datos para todos los días, fines de semana incluidos.
- **El boliviano cambió de régimen.** Estuvo cerca de 6,9 hasta 2025 y ahora está cerca de 11,85. El token BOLt confirma un nivel parecido (≈ 12,16). La fuente es comunitaria y solo existe desde mar-2024. Antes de usarla en el pitch, hay que verificarla con el Banco Central de Bolivia.
- **México:** es el cruce del BCE, no el FIX de Banxico, que pide una llave gratis. Las dos series se mueven igual, con diferencias de centésimas.
- **Chile:** mindicador publica el dólar observado del día hábil siguiente, así que la última fecha puede estar en el futuro (30-nov-2026).
- **Los tokens casi no tienen historia.** El pool de ARGt existe desde el 26-ago-2026 y el de los demás desde el 6-oct-2026. Cada uno movió solo unos US$10.000 en total, así que su precio es ruidoso. Tampoco es el precio de belo: sirve para comparar, no para entrenar.
- **La API de belo no guarda historial.** Si quieren una serie del precio de belo, hay que correr el script cada día (o cada hora) y juntar las fotos.

## Foto del 28-nov-2026: belo y el pool de Curve frente al oficial

| Token | Oficial (fecha) | Belo compra USDT a | Belo frente al oficial | Pool de Curve | Pool frente al oficial |
| --- | --- | --- | --- | --- | --- |
| COLt | 3.498,46 (28-nov) | 3.441,24 | −1,64 % | 3.439,70 | −1,68 % |
| ARGt | 1.625,00 (28-nov) | 1.733,00 | +6,65 % | 1.746,86 | +7,50 % |
| BRAt | 5,5430 (27-nov) | 5,67 | +2,29 % | 5,7555 | +3,83 % |
| PERt | 3,4840 (26-nov) | 3,40 | −2,41 % | 3,5388 | +1,57 % |
| MEXt | 19,5117 (27-nov) | 19,30 | −1,06 % | 18,8960 | −3,16 % |
| CHLt | 1.033,62 (30-nov) | 1.021,22 | −1,20 % | 993,80 | −3,85 % |
| BOLt | 11,8545 (28-nov) | 11,80 | −0,44 % | 12,1581 | +2,56 % |

«Belo compra USDT a» es el `bid` del par USDT/XXXt: lo que recibe la persona en moneda local por cada dólar digital que vende.

## Cómo medir el modelo

- **Compáralo contra «cambiar todo el día del pago»,** no contra el azar. Con la TRM de 2021 a 2026, acertar siempre el mejor día dentro de 5, 10 o 20 días hábiles ganaba en promedio 1,1 %, 1,6 % o 2,4 %. Ese es el techo; si el modelo dice ganar más, algo está mal en la prueba.
- **Usa una prueba hacia adelante:** entrena con el pasado y mide en meses que el modelo no vio, contando también los que pierde.
- **Así se conecta con Milo:** Milo usa la predicción solo si trae su acierto en esa prueba (mínimo 55 %) y una probabilidad de al menos 60 %. El formato está en el README de `agents/decision`.

## Actualizar

```bash
python tools/descargar_monedas.py --desde 2011-01-01 --salida data/monedas
```

Tarda unos minutos, sobre todo por el boliviano (un pedido por día) y por GeckoTerminal (unos 30 pedidos por minuto).
