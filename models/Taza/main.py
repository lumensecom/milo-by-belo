import json
from pathlib import Path

# Mapea los nombres usados en prep.py hacia las variables individuales de moneda
ETIQUETA_A_VARIABLE = {
    "usd/cop": "COLt",
    "usd_cop.csv": "COLt",
    "usd/brl": "BRAt",
    "usd_brl.csv": "BRAt",
    "usd/pen": "PERt",
    "usd_pen.csv": "PERt",
    "usd/clp": "CHLt",
    "usd_clp.csv": "CHLt",
    "usd/mxn": "MEXt",
    "usd_mxn.csv": "MEXt",
    "usd/ars": "ARGt",
    "usd/ars_oficial": "ARGt",
    "usd_ars_oficial.csv": "ARGt",
    "usd/bob": "BOLt",
    "usd_bob.csv": "BOLt",
}

VARIABLE_A_ETIQUETA = {
    "COLt": "usd/cop",
    "BRAt": "usd/brl",
    "PERt": "usd/pen",
    "CHLt": "usd/clp",
    "MEXt": "usd/mxn",
    "ARGt": "usd/ars",
    "BOLt": "usd/bob",
}


def cargar_json(ruta_json: str | Path) -> list:
    with open(ruta_json, mode="r", encoding="utf-8") as archivo:
        return json.load(archivo)


def separar_listas_por_moneda(datos_json: list) -> dict[str, list[list]]:
    """Separa cada bloque de tasas.json en su lista individual [fecha, valor]."""
    listas_monedas: dict[str, list[list]] = {
        "COLt": [],
        "BRAt": [],
        "PERt": [],
        "CHLt": [],
        "MEXt": [],
        "ARGt": [],
        "BOLt": [],
    }

    for bloque in datos_json:
        if not bloque or not bloque[0]:
            continue

        etiqueta = str(bloque[0][0]).strip().lower()
        var_nombre = ETIQUETA_A_VARIABLE.get(etiqueta)

        if var_nombre:
            registros = [fila for fila in bloque[1:] if len(fila) >= 2]
            listas_monedas[var_nombre] = registros

    return listas_monedas


def limpiar_numero(valor) -> float | None:
    if valor is None:
        return None
    texto = str(valor).strip().replace(",", ".")
    if not texto:
        return None
    try:
        return float(texto)
    except ValueError:
        return None


def predecir_dias_regresion_lineal(serie: list[list], dias_adelante: int) -> float | None:
    """
    Ajusta y = a + b * t con t = 0, 1, ..., n-1.
    Si dias_adelante = 1 -> t = n (mañana).
    Si dias_adelante = 3 -> t = n + 2 (en 3 días).
    Si dias_adelante = 7 -> t = n + 6 (en 7 días / 1 semana).
    """
    valores = []
    for fila in serie:
        num = limpiar_numero(fila[1])
        if num is not None:
            valores.append(num)

    n = len(valores)
    if n == 0:
        return None
    if n == 1 or dias_adelante <= 0:
        return valores[-1]

    sum_t = n * (n - 1) / 2.0
    sum_t2 = (n - 1) * n * (2 * n - 1) / 6.0
    sum_y = sum(valores)
    sum_ty = sum(i * y for i, y in enumerate(valores))

    denominador = n * sum_t2 - (sum_t ** 2)
    pendiente = 0.0 if denominador == 0 else (n * sum_ty - sum_t * sum_y) / denominador
    intercepto = (sum_y - pendiente * sum_t) / n

    t_objetivo = float(n + dias_adelante - 1)
    return intercepto + pendiente * t_objetivo


def generar_predicciones_json(
    listas_por_variable: dict[str, list[list]],
    ruta_salida: str | Path,
    decimales: int = 4,
) -> list[list[str]]:
    """
    Construye una lista con el formato:
    ["usd/cop", "3 dias = ...", "semana = ..."]
    para cada moneda y la guarda en ruta_salida.
    """
    salida_json: list[list[str]] = []

    for var_nombre, etiqueta in VARIABLE_A_ETIQUETA.items():
        serie = listas_por_variable.get(var_nombre, [])
        pred_3_dias = predecir_dias_regresion_lineal(serie, dias_adelante=3)
        pred_7_dias = predecir_dias_regresion_lineal(serie, dias_adelante=7)

        str_3_dias = f"{pred_3_dias:.{decimales}f}" if pred_3_dias is not None else "N/A"
        str_7_dias = f"{pred_7_dias:.{decimales}f}" if pred_7_dias is not None else "N/A"

        salida_json.append([
            etiqueta,
            f"3 dias = {str_3_dias}",
            f"semana = {str_7_dias}",
        ])

    with open(ruta_salida, mode="w", encoding="utf-8") as archivo:
        json.dump(salida_json, archivo, indent=4, ensure_ascii=False)

    return salida_json


def main():
    base_dir = Path(__file__).resolve().parent
    ruta_tasas_json = base_dir / "tasas.json"
    ruta_predicciones_json = base_dir / "predicciones.json"

    datos_json = cargar_json(ruta_tasas_json)
    listas = separar_listas_por_moneda(datos_json)

    # Listas individuales
    COLt = listas["COLt"]
    BRAt = listas["BRAt"]
    PERt = listas["PERt"]
    CHLt = listas["CHLt"]
    MEXt = listas["MEXt"]
    ARGt = listas["ARGt"]
    BOLt = listas["BOLt"]

    listas_por_variable = {
        "COLt": COLt,
        "BRAt": BRAt,
        "PERt": PERt,
        "CHLt": CHLt,
        "MEXt": MEXt,
        "ARGt": ARGt,
        "BOLt": BOLt,
    }

    resultado_json = generar_predicciones_json(listas_por_variable, ruta_predicciones_json)
    print(json.dumps(resultado_json, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()