#!/usr/bin/env bash
# Prueba de solo lectura del motor /n/:code en cada dominio. No cambia datos
# (salvo que cada apertura válida suma un evento real en Estadísticas).
# Uso: scripts/check-go-domain.sh [CODIGO_ACTIVO]
#   Sin código: solo comprueba DNS, HTTPS, saltos de dominio y la página 404.
#   Con código de un dispositivo activo con destino: comprueba además el 302 final.
HOSTS=(go.nomaa.app nomaa.app www.nomaa.app qr-keeper-command-center.lovable.app)
FAKE=00000000000000000000000000000000
CODE="${1:-}"; fail=0
check() { # host code expected_final_status
  local out; out=$(curl -s -o /dev/null -m 15 -w '%{http_code}|%{redirect_url}|%{num_redirects}' --max-redirs 0 "https://$1/n/$2")
  local st=${out%%|*}; local loc=$(echo "$out" | cut -d'|' -f2)
  local hops=0 final=$st
  while [[ $final == 301 || $final == 308 ]] && [[ $loc == https://*nomaa.app/n/* || $loc == https://*lovable.app/n/* ]] && (( hops < 3 )); do
    echo "    salto de dominio $final -> $loc"; hops=$((hops+1))
    out=$(curl -s -o /dev/null -m 15 -w '%{http_code}|%{redirect_url}' --max-redirs 0 "$loc"); final=${out%%|*}; loc=${out#*|}
  done
  local ok=FALLO; [[ $final == "$3" ]] && ok=OK || fail=1
  echo "  [$ok] https://$1/n/$2 -> $final ${loc:+($loc)} saltos=$hops"
}
for h in "${HOSTS[@]}"; do
  echo "== $h"
  ip=$(dig +short A "$h" 2>/dev/null | tail -1); echo "  DNS A: ${ip:-sin respuesta}"
  [[ -z $ip ]] && { echo "  [PENDIENTE] dominio sin DNS"; fail=1; continue; }
  check "$h" "$FAKE" 404
  [[ -n $CODE ]] && check "$h" "$CODE" 302
done
echo; [[ $fail == 0 ]] && echo "RESULTADO: todo correcto" || echo "RESULTADO: hay fallos o pendientes"
exit $fail
