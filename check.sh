#!/bin/sh
# Vérification rapide de la syntaxe de tous les fichiers JS du tableau de bord
JSC="/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
ERR=0
for f in company_profiles.js ta_academy.js app.js js/live_wall.js js/media_hub.js js/macro_pro.js js/stocks_finnhub.js js/ui_tools.js js/arbitrage_sim.js; do
  OUT="$("$JSC" -s "$f" 2>&1)"
  if echo "$OUT" | grep -q "SyntaxError"; then
    echo "FAIL  $f"
    echo "$OUT"
    ERR=1
  else
    echo "OK    $f"
  fi
done
exit $ERR

