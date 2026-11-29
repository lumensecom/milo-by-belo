# recibe un csv y retorna normalizado un nuevo csv con los datos de Taza

import csv
import json
from pathlib import Path

def abrir_csv(direccion_csv: str):
    with open(direccion_csv, mode="r", encoding="utf-8", newline="") as archivo:
        lector = csv.DictReader(archivo, delimiter=",")
        return list(lector)

def recorrer_csv(direccion_csv, nombre):
    datos = abrir_csv(direccion_csv)
    # lista posicion 0 = fecha, posicion 1 = valor
    lista = [[]]
    lista[0].append(nombre)
    contador_fila = 0
    print(lista)

    for indice, fila in enumerate(datos):
        contador_fila += 1
        fecha = fila.get("fecha")
        valor = fila.get("valor")
        lista.append([fecha, valor])

        #print(f"fecha = {fecha}, valor = {valor}, indice: {indice}")
        #if indice == 5:
        #    break

    return lista

recorrer_csv("tazas_belo/usd_cop.csv", "usd/cop")


def crear_json_tasas(fuentes: list[tuple[str | Path, str]], ruta_salida: str | Path = "tasas.json"):
    """Recibe [(ruta_csv, nombre), ...], junta las listas y guarda un archivo JSON."""
    listas_juntas = []

    for direccion_csv, nombre in fuentes:
        lista_tasa = recorrer_csv(direccion_csv, nombre)
        listas_juntas.append(lista_tasa)

    with open(ruta_salida, mode="w", encoding="utf-8") as archivo_json:
        json.dump(listas_juntas, archivo_json, indent=4, ensure_ascii=False)

    return listas_juntas


base_dir = Path(__file__).resolve().parent
archivos_a_procesar = [
    (base_dir / "tazas_belo" / "usd_cop.csv", "usd/cop"),
    (base_dir / "tazas_belo" / "usd_brl.csv", "usd/brl"),
    (base_dir / "tazas_belo" / "usd_pen.csv", "usd/pen"),
    (base_dir / "tazas_belo" / "usd_clp.csv", "usd/clp"),
    (base_dir / "tazas_belo" / "usd_mxn.csv", "usd/mxn"),
    (base_dir / "tazas_belo" / "usd_ars_oficial.csv", "usd/ars"),
    (base_dir / "tazas_belo" / "usd_bob.csv", "usd/bob")
]

resultado = crear_json_tasas(archivos_a_procesar, base_dir / "tasas.json")

