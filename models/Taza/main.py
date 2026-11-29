import json
import math
from pathlib import Path

import numpy as np
from scipy import stats
import statsmodels.api as sm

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
    "usd/mxn.csv": "MEXt",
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


def limpiar_numero(valor) -> float | None:
    if valor is None:
        return None
    texto = str(valor).strip().replace(",", ".")
    if not texto:
        return None
    try:
        num = float(texto)
        return num if math.isfinite(num) else None
    except ValueError:
        return None


def separar_listas_por_moneda(datos_json: list) -> dict[str, list[list]]:
    listas_monedas: dict[str, list[list]] = {k: [] for k in VARIABLE_A_ETIQUETA}

    for bloque in datos_json:
        if not bloque or not bloque[0]:
            continue
        etiqueta = str(bloque[0][0]).strip().lower()
        var_nombre = ETIQUETA_A_VARIABLE.get(etiqueta)
        if var_nombre:
            registros = [fila for fila in bloque[1:] if len(fila) >= 2]
            listas_monedas[var_nombre] = registros

    return listas_monedas


def extraer_serie_numerica(serie: list[list]) -> np.ndarray:
    """Extrae valores asegurando orden cronológico de antiguo a reciente."""
    pares = []
    for fila in serie:
        num = limpiar_numero(fila[1])
        if num is not None:
            pares.append((str(fila[0]).strip(), num))

    if len(pares) >= 2 and pares[0][0] > pares[-1][0]:
        pares.reverse()

    return np.array([val for _, val in pares], dtype=float)


def diagnostico_hac_reciente(y: np.ndarray, ventana: int = 90, alpha: float = 0.05) -> dict:
    """
    Evalúa la pendiente en la ventana reciente (o total si es corta) con errores HAC
    y calcula el margen t-Student (alpha=0.05) en términos porcentuales.
    """
    sub = y[-ventana:] if len(y) > ventana else y
    n = len(sub)
    t = np.arange(n, dtype=float)
    X = sm.add_constant(t)

    maxlags = max(1, min(n - 2, int(np.floor(4 * (n / 100.0) ** (2.0 / 9.0)))))
    modelo = sm.OLS(sub, X).fit(cov_type="HAC", cov_kwds={"maxlags": maxlags})

    p_valor = float(modelo.pvalues[1])
    t_crit = float(stats.t.ppf(1.0 - alpha / 2.0, df=max(1, n - 2)))
    pendiente_diaria = float(modelo.params[1])
    se_pendiente_hac = float(modelo.bse[1])

    nivel_ref = float(sub[-1]) if float(sub[-1]) != 0 else 1.0
    # Margen porcentual acotado para escenarios optimista/pesimista alrededor del nivel actual
    margen_pct = min(0.05, (t_crit * se_pendiente_hac) / abs(nivel_ref))

    return {
        "pendiente_pct_diaria": pendiente_diaria / abs(nivel_ref),
        "p_valor": p_valor,
        "significativa": p_valor < alpha,
        "margen_pct": margen_pct,
    }


def ajustar_ventana_30(segmento: np.ndarray) -> dict:
    base = segmento[0] if segmento[0] != 0 else 1.0
    norm = (segmento - base) / base

    m = len(norm)
    t = np.arange(m, dtype=float)
    pendiente, intercepto = np.polyfit(t, norm, 1)

    return {
        "norm": norm,
        "pendiente": float(pendiente),
        "intercepto": float(intercepto),
        "media": float(np.mean(norm)),
        "varianza": float(np.var(norm, ddof=1)),
    }


def similitud_ventanas_0_1(actual: dict, historica: dict) -> float:
    std_a = np.std(actual["norm"])
    std_h = np.std(historica["norm"])
    if std_a > 1e-12 and std_h > 1e-12:
        cov = float(np.mean((actual["norm"] - actual["media"]) * (historica["norm"] - historica["media"])))
        corr = max(-1.0, min(1.0, cov / (std_a * std_h)))
        sim_cov = (corr + 1.0) / 2.0
    else:
        sim_cov = 1.0 if abs(actual["pendiente"] - historica["pendiente"]) < 1e-6 else 0.0

    diff_pend = abs(actual["pendiente"] - historica["pendiente"])
    sim_tend = math.exp(-diff_pend / max(abs(actual["pendiente"]), 1e-4))

    diff_var = abs(actual["varianza"] - historica["varianza"])
    sim_var = math.exp(-diff_var / max(actual["varianza"], historica["varianza"], 1e-8))

    diff_media = abs(actual["media"] - historica["media"])
    sim_media = math.exp(-diff_media / max(abs(actual["media"]), abs(historica["media"]), 1e-4))

    score = 0.40 * sim_cov + 0.30 * sim_tend + 0.15 * sim_var + 0.15 * sim_media
    return float(max(0.0, min(1.0, score)))


def analizar_analogos_30(y: np.ndarray, tam_ventana: int = 30, top_k: int = 30) -> dict:
    n = len(y)
    if n < tam_ventana + 8:
        return {"sesgo_3d": 0.0, "sesgo_7d": 0.0, "retorno_3d": 0.0, "retorno_7d": 0.0}

    ventana_actual = ajustar_ventana_30(y[-tam_ventana:])
    candidatos = []

    for inicio in range(0, n - tam_ventana - 7):
        fin = inicio + tam_ventana
        hist_stats = ajustar_ventana_30(y[inicio:fin])
        peso = similitud_ventanas_0_1(ventana_actual, hist_stats)

        cierre_ventana = y[fin - 1]
        if cierre_ventana == 0:
            continue

        ret_3d = (y[fin - 1 + 3] - cierre_ventana) / cierre_ventana
        ret_7d = (y[fin - 1 + 7] - cierre_ventana) / cierre_ventana
        candidatos.append((peso, ret_3d, ret_7d))

    candidatos.sort(key=lambda item: item[0], reverse=True)
    mejores = candidatos[:top_k]

    suma_pesos = sum(item[0] for item in mejores)
    if suma_pesos <= 0:
        return {"sesgo_3d": 0.0, "sesgo_7d": 0.0, "retorno_3d": 0.0, "retorno_7d": 0.0}

    ret_3d = sum(p * r3 for p, r3, _ in mejores) / suma_pesos
    ret_7d = sum(p * r7 for p, _, r7 in mejores) / suma_pesos

    sesgo_3d = sum(p * (1.0 if r3 > 0 else (-1.0 if r3 < 0 else 0.0)) for p, r3, _ in mejores) / suma_pesos
    sesgo_7d = sum(p * (1.0 if r7 > 0 else (-1.0 if r7 < 0 else 0.0)) for p, _, r7 in mejores) / suma_pesos

    # Acotamos retornos de análogos a un rango realista por horizonte
    return {
        "sesgo_3d": float(sesgo_3d),
        "sesgo_7d": float(sesgo_7d),
        "retorno_3d": float(max(-0.08, min(0.08, ret_3d))),
        "retorno_7d": float(max(-0.12, min(0.12, ret_7d))),
    }


def proyectar_anclada(
    ultimo_valor: float,
    dias: int,
    hac_info: dict,
    sesgo: float,
    retorno_analogo: float,
) -> float:
    """
    Parte del último valor real y combina:
    - Tendencia reciente significativa (si p < 0.05) + banda HAC/t-Student (optimista/pesimista)
    - Retorno ponderado de los 30 análogos históricos más parecidos
    """
    pend_pct = hac_info["pendiente_pct_diaria"] * dias if hac_info["significativa"] else 0.0
    margen = hac_info["margen_pct"] * math.sqrt(dias / 3.0)

    # Escenarios porcentuales acotados alrededor del nivel actual
    ret_orig = pend_pct
    ret_opt = ret_orig + margen
    ret_pes = ret_orig - margen

    if sesgo >= 0:
        w_opt = 0.40 * sesgo
        w_pes = 0.0
    else:
        w_opt = 0.0
        w_pes = 0.40 * abs(sesgo)
    w_orig = 1.0 - (w_opt + w_pes)

    ret_escenarios = w_opt * ret_opt + w_orig * ret_orig + w_pes * ret_pes
    ret_final = 0.50 * ret_escenarios + 0.50 * retorno_analogo

    return float(max(0.0, ultimo_valor * (1.0 + ret_final)))


def ejecutar_pipeline(
    listas_por_variable: dict[str, list[list]],
    ruta_salida: str | Path,
    alpha: float = 0.05,
    decimales: int = 4,
) -> list[list[str]]:
    salida_json: list[list[str]] = []

    for var_nombre, etiqueta in VARIABLE_A_ETIQUETA.items():
        serie = listas_por_variable.get(var_nombre, [])
        y = extraer_serie_numerica(serie)

        if len(y) < 38:
            salida_json.append([etiqueta, "3 dias = N/A", "semana = N/A"])
            continue

        ultimo = float(y[-1])
        hac_info = diagnostico_hac_reciente(y, ventana=90, alpha=alpha)
        analogos = analizar_analogos_30(y, tam_ventana=30, top_k=30)

        p3 = proyectar_anclada(ultimo, 3, hac_info, analogos["sesgo_3d"], analogos["retorno_3d"])
        p7 = proyectar_anclada(ultimo, 7, hac_info, analogos["sesgo_7d"], analogos["retorno_7d"])

        s3 = f"{p3:.{decimales}f}"
        s7 = f"{p7:.{decimales}f}"

        salida_json.append([etiqueta, f"3 dias = {s3}", f"semana = {s7}"])
        print(
            f"[{etiqueta}] último={ultimo:.4f} | p_hac={hac_info['p_valor']:.4f} "
            f"| sesgo_7d={analogos['sesgo_7d']:+.2f} -> 3d={s3}, 7d={s7}"
        )

    with open(ruta_salida, mode="w", encoding="utf-8") as archivo:
        json.dump(salida_json, archivo, indent=4, ensure_ascii=False)

    return salida_json


def main():
    base_dir = Path(__file__).resolve().parent
    ruta_tasas_json = base_dir / "tasas.json"
    ruta_predicciones_json = base_dir / "predicciones.json"

    datos_json = cargar_json(ruta_tasas_json)
    listas = separar_listas_por_moneda(datos_json)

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

    resultado = ejecutar_pipeline(listas_por_variable, ruta_predicciones_json, alpha=0.05)
    print("\nJSON generado en predicciones.json:")
    print(json.dumps(resultado, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()