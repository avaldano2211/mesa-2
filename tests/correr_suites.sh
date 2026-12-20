#!/bin/bash
# Corre las suites de la app una por una (desde cualquier directorio). Falla si alguna falla.
cd "$(dirname "$0")" || exit 2
MAIN=../app/main.js; fallo=0; total=0
for t in test_cadena_carrera.js test_chart.js test_diario.js test_disciplina.js test_etrade_sesion.js test_gestor_app.js test_ordenes.js test_plan10.js test_posiciones_broker.js test_senales_ocultas.js test_tickers_ext.js test_version.js test_vivo.js test_spot.js test_cuentas.js test_informe.js test_bb_ext.js test_libro_vivo.js test_libro_pasadas.js test_calc_limit.js test_rangos.js test_schwab_venc.js test_etrade_supersedidas.js test_chart_tc2000.js test_cuentas_filas.js test_v68_chart.js test_aviso_broker.js test_liquidez.js test_cuentas_rt.js test_comisiones_moomoo.js test_diario_cuentas.js test_ocultar_perdidas.js test_avisos_entrada.js test_plataforma.js test_patrones.js test_spxw.js test_etrade_spx.js test_motor.js; do
  out=$(node "$t" "$MAIN" 2>&1); code=$?; nf=$(printf '%s\n' "$out" | grep -c '^FALLA'); u=$(printf '%s\n' "$out" | grep -v '^\s*at ' | tail -1)
  n=$(printf '%s' "$u" | grep -o '^[0-9]*'); total=$((total + ${n:-0}))
  printf '%-28s exit=%s FALLA=%s · %s\n' "$t" "$code" "$nf" "$u"
  if [ "$code" -ne 0 ] || [ "$nf" -ne 0 ]; then fallo=1; printf '%s\n' "$out" | grep '^FALLA' | head -5; fi
done
echo "total asserts: $total"; [ "$fallo" -eq 0 ] && echo "SUITES OK" || { echo "SUITES FALLARON"; exit 1; }
