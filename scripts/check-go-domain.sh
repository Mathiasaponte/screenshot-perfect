#!/usr/bin/env bash
# Prueba reproducible de /:code y del endpoint anterior /n/:code.
# Una apertura válida registra un evento real; las pruebas sin código usan uno inexistente.
# Uso: scripts/check-go-domain.sh [CODIGO_FISICO_ACTIVO] [CODIGO_ANTERIOR_ACTIVO]
HOSTS=(go.nomaa.app nomaa.app www.nomaa.app qr-keeper-command-center.lovable.app)
FAKE=9999999
LEGACY_FAKE=00000000000000000000000000000000
CODE="${1:-}"; LEGACY_CODE="${2:-}"; fail=0
check() { # host path expected_final_status require_direct
  local out; out=$(curl -s -o /dev/null -m 15 -w '%{http_code}|%{redirect_url}|%{num_redirects}' --max-redirs 0 "https://$1$2")
  local st=${out%%|*}; local loc=$(echo "$out" | cut -d'|' -f2)
  local hops=0 final=$st
  while [[ $final == 301 || $final == 308 ]] && [[ $loc == https://*nomaa.app/* || $loc == https://*lovable.app/* ]] && (( hops < 3 )); do
    echo "    salto de dominio $final -> $loc"; hops=$((hops+1))
    out=$(curl -s -o /dev/null -m 15 -w '%{http_code}|%{redirect_url}' --max-redirs 0 "$loc"); final=${out%%|*}; loc=${out#*|}
  done
  local ok=FALLO; [[ $final == "$3" ]] && ok=OK || fail=1
  if [[ $4 == direct && $hops -gt 0 ]]; then ok=FALLO; fail=1; fi
  echo "  [$ok] https://$1$2 -> $final ${loc:+($loc)} saltos=$hops"
}
for h in "${HOSTS[@]}"; do
  echo "== $h"
  ip=$(dig +short A "$h" 2>/dev/null | tail -1); echo "  DNS A: ${ip:-sin respuesta}"
  [[ -z $ip ]] && { echo "  [PENDIENTE] dominio sin DNS"; fail=1; continue; }
  direct=any; [[ $h == go.nomaa.app ]] && direct=direct
  check "$h" "/$FAKE" 404 "$direct"
  check "$h" "/n/$LEGACY_FAKE" 404 any
  [[ -n $CODE ]] && check "$h" "/$CODE" 302 "$direct"
  [[ -n $LEGACY_CODE ]] && check "$h" "/n/$LEGACY_CODE" 302 any
done
echo; [[ $fail == 0 ]] && echo "RESULTADO: todo correcto" || echo "RESULTADO: hay fallos o pendientes"
exit $fail
