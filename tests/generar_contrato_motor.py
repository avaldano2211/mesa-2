# -*- coding: utf-8 -*-
"""Saca de motor/mesa2motor/contrato.py la copia fija tests/contrato_motor_v1.json que la
suite test_motor.js compara SIEMPRE con main.js (J-C9: antes, sin el checkout del motor al
lado, la comparación se omitía en silencio).

  python3 -I tests/generar_contrato_motor.py <carpeta motor> [--comprobar]

Sin --comprobar escribe el JSON; con --comprobar imprime el JSON a la salida (la suite lo
compara con la copia fija). Solo importa contrato.py: no abre red ni OpenD.
"""
import json
import pathlib
import sys


def datos(motor):
    sys.path.insert(0, str(pathlib.Path(motor).resolve()))
    from mesa2motor import contrato as c   # noqa: E402
    return {
        "VERSION_CONTRATO": c.VERSION_CONTRATO,
        "PUERTO": c.PUERTO,
        "ORIGEN_APP": c.ORIGEN_APP,
        "PREAMBULO_FIRMA": c.PREAMBULO_FIRMA,
        "ESTADOS": list(c.ESTADOS),
        "AJUSTES_FABRICA": c.AJUSTES_FABRICA,
        "LIMITES_AJUSTES": {k: list(v) for k, v in c.LIMITES_AJUSTES.items()},
        "MOTIVOS": dict(c.MOTIVOS_NO_COMPRA, **c.MOTIVOS_OTROS),
        "MOTIVOS_CIERRE": c.MOTIVOS_CIERRE,
        "MOTIVOS_HUERFANA": c.MOTIVOS_HUERFANA,
        "ALARMAS": c.ALARMAS,
        "ERRORES_HTTP": {k: v[1] for k, v in c.ERRORES_HTTP.items()},
        "TEXTO_ESTADO": c.TEXTO_ESTADO,
    }


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    texto = json.dumps(datos(argv[0]), ensure_ascii=False, indent=1, sort_keys=True) + "\n"
    if "--comprobar" in argv:
        sys.stdout.write(texto)
    else:
        (pathlib.Path(__file__).resolve().parent / "contrato_motor_v1.json").write_text(texto, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
