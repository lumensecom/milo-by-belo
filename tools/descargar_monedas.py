"""Descarga el dólar diario de las monedas que usa belo, con el mayor historial posible, para el modelo de predicción.

Las Twin Stablecoins de belo (COLt, ARGt, BRAt, PERt, MEXt, CHLt, BOLt) están atadas 1 a 1 a su moneda local,
así que la serie larga útil es el dólar oficial de cada país. Además baja el historial de los tokens en sus
pools de Curve (Arbitrum) y una foto de los precios de belo de hoy (su API no tiene historial).

Uso:  python scripts/descargar_monedas.py [--desde 2011-01-01] [--salida data/monedas]
Solo usa la biblioteca estándar de Python. Las fuentes son públicas y no piden llave.
"""
import argparse
import csv
import json
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

UA = {"User-Agent": "descarga-monedas-hackathon/1.0"}
HOY = date.today()


def get_json(url, intentos=3, espera=2.0):
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # red o límite de pedidos: reintenta
            if i == intentos - 1:
                raise RuntimeError(f"{url}: {e}") from e
            time.sleep(espera * (i + 1))


def guardar(ruta, filas, columnas):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=columnas)
        w.writeheader()
        w.writerows(filas)
    rango = f"{filas[0]['fecha']} a {filas[-1]['fecha']}" if filas and "fecha" in filas[0] else ""
    print(f"  {os.path.basename(ruta)}: {len(filas)} filas", rango)


def anios(desde):
    return range(desde.year, HOY.year + 1)


# ---------- Monedas oficiales (moneda local por 1 dólar) ----------

def cop(desde):
    """TRM de la Superfinanciera (datos.gov.co). Una fila por TRM publicada; vale desde 'fecha' hasta 'vigente_hasta'."""
    url = ("https://www.datos.gov.co/resource/32sa-8pi3.json?$select=valor,vigenciadesde,vigenciahasta"
           f"&$where=vigenciadesde%20%3E=%20%27{desde.isoformat()}T00:00:00%27&$order=vigenciadesde%20ASC&$limit=20000")
    return [{"fecha": r["vigenciadesde"][:10], "valor": r["valor"], "vigente_hasta": r["vigenciahasta"][:10],
             "fuente": "TRM Superfinanciera (datos.gov.co)"} for r in get_json(url)]


def brl(desde):
    """Banco Central do Brasil, SGS serie 1: dólar comercial, venta. La API acepta hasta 10 años por consulta."""
    filas, ini = [], desde
    while ini <= HOY:
        fin = min(date(ini.year + 4, 12, 31), HOY)
        url = (f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados?formato=json"
               f"&dataInicial={ini:%d/%m/%Y}&dataFinal={fin:%d/%m/%Y}")
        for r in get_json(url):
            d = datetime.strptime(r["data"], "%d/%m/%Y").date()
            filas.append({"fecha": d.isoformat(), "valor": r["valor"], "fuente": "Banco Central do Brasil (SGS 1, venta)"})
        ini = fin + timedelta(days=1)
    return filas


MESES = {"Ene": 1, "Feb": 2, "Mar": 3, "Abr": 4, "May": 5, "Jun": 6, "Jul": 7, "Ago": 8, "Set": 9, "Sep": 9, "Oct": 10, "Nov": 11, "Dic": 12}


def pen(desde):
    """Banco Central de Reserva del Perú, PD04640PD: tipo de cambio interbancario, venta."""
    url = f"https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04640PD/json/{desde.isoformat()}/{HOY.isoformat()}"
    filas = []
    for p in get_json(url)["periods"]:
        dd, mm, aa = p["name"].split(".")
        v = p["values"][0]
        if v in ("n.d.", "", None):
            continue
        filas.append({"fecha": date(2000 + int(aa), MESES[mm], int(dd)).isoformat(), "valor": v,
                      "fuente": "BCRP (PD04640PD, interbancario venta)"})
    return filas


def clp(desde):
    """Dólar observado del Banco Central de Chile, vía mindicador.cl (un pedido por año)."""
    filas = []
    for a in anios(desde):
        for r in get_json(f"https://mindicador.cl/api/dolar/{a}")["serie"]:
            d = r["fecha"][:10]
            if d >= desde.isoformat():
                filas.append({"fecha": d, "valor": r["valor"], "fuente": "Dólar observado BCCh (mindicador.cl)"})
        time.sleep(0.3)
    return sorted(filas, key=lambda x: x["fecha"])


def mxn(desde):
    """Tipo de cambio de referencia del Banco Central Europeo, cruzado a USD/MXN (Frankfurter). Un pedido por año."""
    filas = []
    for a in anios(desde):
        ini, fin = max(date(a, 1, 1), desde), min(date(a, 12, 31), HOY)
        d = get_json(f"https://api.frankfurter.dev/v1/{ini.isoformat()}..{fin.isoformat()}?from=USD&to=MXN")
        for f, tasas in sorted(d.get("rates", {}).items()):
            if f >= ini.isoformat():
                filas.append({"fecha": f, "valor": tasas["MXN"], "fuente": "BCE vía Frankfurter (cruce USD/MXN)"})
    return filas


def ars(desde, casa):
    """Dólar oficial o blue de Argentina (argentinadatos.com, que recopila BCRA y casas de cambio)."""
    filas = []
    for r in get_json(f"https://api.argentinadatos.com/v1/cotizaciones/dolares/{casa}"):
        if r["fecha"] >= desde.isoformat():
            filas.append({"fecha": r["fecha"], "compra": r["compra"], "venta": r["venta"], "valor": r["venta"],
                          "fuente": f"argentinadatos.com (dólar {casa})"})
    return sorted(filas, key=lambda x: x["fecha"])


def bob(_desde):
    """Boliviano: fawazahmed0/currency-api (comunitaria, una foto por día desde el 2-mar-2024)."""
    inicio = date(2024, 3, 2)
    dias = [inicio + timedelta(days=i) for i in range((HOY - inicio).days + 1)]

    def uno(d):
        for base in (f"https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{d.isoformat()}/v1/currencies/usd.min.json",
                     f"https://{d.isoformat()}.currency-api.pages.dev/v1/currencies/usd.min.json"):
            try:
                v = get_json(base, intentos=2, espera=1)["usd"].get("bob")
                if v:
                    return {"fecha": d.isoformat(), "valor": v, "fuente": "fawazahmed0/currency-api"}
            except RuntimeError:
                continue
        return None

    with ThreadPoolExecutor(max_workers=8) as ex:
        return [f for f in ex.map(uno, dias) if f]


# ---------- Tokens Twin en sus pools de Curve (Arbitrum) ----------

POOLS = {
    "ARGt": "0x356d349da9add7efb56a35fab939a2c6d852f853",
    "BRAt": "0xeef48df5f1c509cd9730774b4e8a4464626ef8d5",
    "COLt": "0x7d2dffa9e903b8377c96196da424c7965b06bcc3",
    "PERt": "0x41af8cc0811dd07f167752b821cf5b11dba7ca85",
    "MEXt": "0x6edbf3ada7b6d9524c3248955538d573aae449cf",
    "CHLt": "0xa087f05ecd245476d7844f6eab28d98724696ac2",
    "BOLt": "0x9c7809c813bcc67e288c56d5ce5e0225996bfcd2",
}


def tokens():
    """Velas diarias de cada token en su pool de Curve contra USDT0 (GeckoTerminal). 'local_por_usd' = 1 / cierre."""
    filas = []
    for tk, pool in POOLS.items():
        antes = None
        while True:
            url = (f"https://api.geckoterminal.com/api/v2/networks/arbitrum/pools/{pool}/ohlcv/day"
                   f"?aggregate=1&limit=1000&currency=usd&token=base" + (f"&before_timestamp={antes}" if antes else ""))
            lista = get_json(url, intentos=4, espera=5)["data"]["attributes"]["ohlcv_list"]
            for ts, o, h, l, c, vol in lista:
                filas.append({"fecha": datetime.fromtimestamp(ts, tz=timezone.utc).date().isoformat(), "token": tk,
                              "apertura_usd": o, "maximo_usd": h, "minimo_usd": l, "cierre_usd": c,
                              "local_por_usd": (1 / c) if c else "", "volumen_usd": vol, "pool": pool})
            time.sleep(2.5)  # GeckoTerminal permite unos 30 pedidos por minuto
            if len(lista) < 1000:
                break
            antes = min(x[0] for x in lista)
    return sorted(filas, key=lambda x: (x["token"], x["fecha"]))


def foto_belo():
    """Precios de belo ahora mismo (bid, ask y spread por par). La API no guarda historial: correr a diario para armarlo."""
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return [{"leido_en": ahora, "par": r["pairCode"], "bid": r["bid"], "ask": r["ask"], "spread_pct": r["spread"]}
            for r in get_json("https://api.belo.app/public/price")]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--desde", default="2011-01-01")
    ap.add_argument("--salida", default="data/monedas")
    a = ap.parse_args()
    desde, out = date.fromisoformat(a.desde), a.salida

    series = {
        "usd_cop": (cop, ["fecha", "valor", "vigente_hasta", "fuente"]),
        "usd_brl": (brl, ["fecha", "valor", "fuente"]),
        "usd_pen": (pen, ["fecha", "valor", "fuente"]),
        "usd_clp": (clp, ["fecha", "valor", "fuente"]),
        "usd_mxn": (mxn, ["fecha", "valor", "fuente"]),
        "usd_ars_oficial": (lambda d: ars(d, "oficial"), ["fecha", "compra", "venta", "valor", "fuente"]),
        "usd_ars_blue": (lambda d: ars(d, "blue"), ["fecha", "compra", "venta", "valor", "fuente"]),
        "usd_bob": (bob, ["fecha", "valor", "fuente"]),
    }
    datos = {}
    print("Monedas oficiales (moneda local por 1 dólar):")
    for nombre, (f, cols) in series.items():
        try:
            filas = f(desde)
            guardar(f"{out}/{nombre}.csv", filas, cols)
            datos[nombre] = {r["fecha"]: r["valor"] for r in filas}
        except Exception as e:
            print(f"  {nombre}: FALLÓ ({e})")

    # Tabla ancha: una fila por fecha con dato en alguna serie. Sin rellenar huecos: el modelo decide cómo.
    fechas = sorted({f for s in datos.values() for f in s})
    cols = ["fecha"] + list(datos)
    guardar(f"{out}/monedas_diarias.csv", [{"fecha": f, **{k: datos[k].get(f, "") for k in datos}} for f in fechas], cols)

    print("Tokens Twin en Curve (Arbitrum):")
    try:
        guardar(f"{out}/tokens_twin_curve.csv", tokens(),
                ["fecha", "token", "apertura_usd", "maximo_usd", "minimo_usd", "cierre_usd", "local_por_usd", "volumen_usd", "pool"])
    except Exception as e:
        print(f"  tokens: FALLÓ ({e})")

    print("Foto de precios de belo:")
    try:
        guardar(f"{out}/belo_precios_{HOY.isoformat()}.csv", foto_belo(), ["leido_en", "par", "bid", "ask", "spread_pct"])
    except Exception as e:
        print(f"  belo: FALLÓ ({e})")


if __name__ == "__main__":
    main()
