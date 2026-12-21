// Académie d'Analyse Technique — Module pédagogique autonome
// Accessible depuis le bouton "📐 Guide AT" sur la barre du graphique principal.

(function initTaAcademy() {
  const MODAL_HTML = `
    <div id="ta-academy-modal" class="ta-modal hidden" role="dialog" aria-modal="true" aria-label="Guide d'analyse technique">
      <div class="ta-dialog">
        <div class="ta-header">
          <div>
            <h2>📐 Académie d'Analyse Technique</h2>
            <p>Comprendre les bougies japonaises, supports/résistances, tendances et indicateurs clés avec des schémas clairs</p>
          </div>
          <button type="button" id="ta-close-btn" class="ta-close-btn" aria-label="Fermer">×</button>
        </div>

        <div class="ta-tabs" role="tablist">
          <button type="button" class="ta-tab active" data-ta-tab="candles">🕯️ Bougies japonaises</button>
          <button type="button" class="ta-tab" data-ta-tab="levels">📏 Supports &amp; Tendances</button>
          <button type="button" class="ta-tab" data-ta-tab="indicators">📊 Indicateurs clés</button>
          <button type="button" class="ta-tab" data-ta-tab="sandbox">🎯 Bac à sable</button>
          <button type="button" class="ta-tab" data-ta-tab="coach">🧑‍🏫 Coach TV</button>
        </div>

        <div id="ta-body" class="ta-body"></div>
      </div>
    </div>
  `;

  // ==================== CONTENU PÉDAGOGIQUE + SCHÉMAS SVG ====================
  const TAB_CANDLES = `
    <div class="ta-section">
      <h3>Anatomie d'une bougie japonaise</h3>
      <p class="ta-lead">Chaque bougie résume <strong>4 prix</strong> sur une unité de temps (15 min, 1 jour, 1 semaine…) : l'ouverture, la clôture, le plus haut et le plus bas.</p>
      <div class="ta-anatomy-box">
        <svg viewBox="0 0 560 190" class="ta-svg">
          <!-- Bougie Haussière -->
          <line x1="120" y1="22" x2="120" y2="162" stroke="#10B981" stroke-width="3"/>
          <rect x="92" y="54" width="56" height="74" rx="5" fill="#10B981"/>
          <text x="120" y="182" text-anchor="middle" fill="#6EE7B7" font-size="12" font-weight="700">Haussière (Verte)</text>
          <line x1="126" y1="24" x2="188" y2="24" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="194" y="28" fill="#E2E8F0" font-size="11">Plus haut (mèche)</text>
          <line x1="148" y1="54" x2="188" y2="54" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="194" y="58" fill="#6EE7B7" font-size="11" font-weight="700">Clôture</text>
          <line x1="148" y1="128" x2="188" y2="128" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="194" y="132" fill="#CBD5E1" font-size="11">Ouverture</text>
          <line x1="126" y1="160" x2="188" y2="160" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="194" y="164" fill="#E2E8F0" font-size="11">Plus bas (mèche)</text>

          <!-- Bougie Baissière -->
          <line x1="380" y1="22" x2="380" y2="162" stroke="#EF4444" stroke-width="3"/>
          <rect x="352" y="54" width="56" height="74" rx="5" fill="#EF4444"/>
          <text x="380" y="182" text-anchor="middle" fill="#FCA5A5" font-size="12" font-weight="700">Baissière (Rouge)</text>
          <line x1="408" y1="54" x2="448" y2="54" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="454" y="58" fill="#CBD5E1" font-size="11">Ouverture</text>
          <line x1="408" y1="128" x2="448" y2="128" stroke="#64748B" stroke-dasharray="3 3"/>
          <text x="454" y="132" fill="#FCA5A5" font-size="11" font-weight="700">Clôture</text>
          <text x="454" y="96" fill="#94A3B8" font-size="10.5">Le corps mesure la</text>
          <text x="454" y="109" fill="#94A3B8" font-size="10.5">force du mouvement</text>
        </svg>
      </div>

      <h3 style="margin-top:18px;">6 figures essentielles à reconnaître</h3>
      <div class="ta-cards-grid">
        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <line x1="40" y1="18" x2="40" y2="70" stroke="#10B981" stroke-width="3"/>
            <rect x="28" y="20" width="24" height="16" rx="3" fill="#10B981"/>
          </svg>
          <strong>🔨 Marteau (Hammer)</strong>
          <span class="ta-badge bull">Signal haussier</span>
          <p>Longue mèche basse après une baisse : les vendeurs ont poussé bas, mais les acheteurs ont repris le contrôle avant la clôture.</p>
        </div>

        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <line x1="40" y1="10" x2="40" y2="62" stroke="#EF4444" stroke-width="3"/>
            <rect x="28" y="44" width="24" height="16" rx="3" fill="#EF4444"/>
          </svg>
          <strong>🌠 Étoile filante</strong>
          <span class="ta-badge bear">Signal baissier</span>
          <p>Inverse du marteau, après une hausse : rejet violent des plus hauts. Les acheteurs s'épuisent.</p>
        </div>

        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <line x1="26" y1="26" x2="26" y2="54" stroke="#EF4444" stroke-width="2.5"/>
            <rect x="19" y="32" width="14" height="18" rx="2" fill="#EF4444"/>
            <line x1="52" y1="14" x2="52" y2="66" stroke="#10B981" stroke-width="2.5"/>
            <rect x="42" y="20" width="20" height="38" rx="3" fill="#10B981"/>
          </svg>
          <strong>🐂 Avalement haussier</strong>
          <span class="ta-badge bull">Retournement fort</span>
          <p>Une grande bougie verte englobe entièrement le corps rouge précédent : retour net de la pression acheteuse.</p>
        </div>

        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <line x1="26" y1="26" x2="26" y2="54" stroke="#10B981" stroke-width="2.5"/>
            <rect x="19" y="30" width="14" height="18" rx="2" fill="#10B981"/>
            <line x1="52" y1="14" x2="52" y2="66" stroke="#EF4444" stroke-width="2.5"/>
            <rect x="42" y="20" width="20" height="38" rx="3" fill="#EF4444"/>
          </svg>
          <strong>🐻 Avalement baissier</strong>
          <span class="ta-badge bear">Retournement fort</span>
          <p>En haut d'une tendance, une grande bougie rouge efface la bougie verte précédente : alerte de consolidation.</p>
        </div>

        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <line x1="40" y1="14" x2="40" y2="66" stroke="#CBD5E1" stroke-width="2.5"/>
            <line x1="24" y1="40" x2="56" y2="40" stroke="#F8FAFC" stroke-width="4" stroke-linecap="round"/>
          </svg>
          <strong>⚖️ Doji</strong>
          <span class="ta-badge neutral">Indécision</span>
          <p>Ouverture = clôture. Équilibre parfait entre acheteurs et vendeurs — annonce souvent une pause ou un changement de direction.</p>
        </div>

        <div class="ta-card">
          <svg viewBox="0 0 80 80" class="ta-mini-svg">
            <rect x="26" y="12" width="28" height="56" rx="4" fill="#10B981"/>
          </svg>
          <strong>🚀 Marubozu</strong>
          <span class="ta-badge bull">Forte conviction</span>
          <p>Grand corps sans mèche : domination totale d'un camp du début à la fin de la séance. (Valable aussi en rouge !)</p>
        </div>
      </div>
    </div>
  `;

  const TAB_LEVELS = `
    <div class="ta-section">
      <h3>Supports, Résistances &amp; Tendances</h3>
      <p class="ta-lead">L'analyse technique repose sur une idée simple : <strong>la mémoire des prix</strong>. Les acheteurs et les vendeurs réagissent souvent aux mêmes zones.</p>

      <div class="ta-cards-grid ta-grid-2">
        <div class="ta-card">
          <h4>🧱 Support &amp; Résistance (et inversion de polarité)</h4>
          <svg viewBox="0 0 360 160" class="ta-svg">
            <line x1="20" y1="118" x2="340" y2="118" stroke="#10B981" stroke-width="2" stroke-dasharray="6 4"/>
            <text x="24" y="135" fill="#6EE7B7" font-size="10.5" font-weight="700">SUPPORT (plancher acheteur)</text>
            <line x1="20" y1="46" x2="340" y2="46" stroke="#EF4444" stroke-width="2" stroke-dasharray="6 4"/>
            <text x="24" y="37" fill="#FCA5A5" font-size="10.5" font-weight="700">RÉSISTANCE (plafond vendeur)</text>
            <polyline fill="none" stroke="#38BDF8" stroke-width="2.6" points="28,90 65,116 108,50 152,115 192,49 235,88 265,28 296,46 332,16"/>
            <circle cx="296" cy="46" r="5" fill="#FACC15"/>
            <text x="255" y="72" fill="#FDE047" font-size="10">Retest ! Devient support</text>
          </svg>
          <p>Un <strong>support</strong> freine la baisse ; une <strong>résistance</strong> freine la hausse. Règle d'or : lorsqu'une résistance est cassée avec volume, elle devient souvent le <strong>nouveau support</strong>.</p>
        </div>

        <div class="ta-card">
          <h4>📈 Les 3 types de tendance</h4>
          <svg viewBox="0 0 360 160" class="ta-svg">
            <line x1="22" y1="128" x2="170" y2="42" stroke="#10B981" stroke-width="2" stroke-dasharray="5 3"/>
            <polyline fill="none" stroke="#34D399" stroke-width="2.4" points="22,120 48,92 70,100 100,66 122,74 156,36"/>
            <text x="88" y="148" text-anchor="middle" fill="#6EE7B7" font-size="11" font-weight="700">Haussière (HH / HL)</text>

            <line x1="196" y1="44" x2="340" y2="124" stroke="#EF4444" stroke-width="2" stroke-dasharray="5 3"/>
            <polyline fill="none" stroke="#F87171" stroke-width="2.4" points="198,38 226,70 248,60 280,96 302,86 336,120"/>
            <text x="268" y="148" text-anchor="middle" fill="#FCA5A5" font-size="11" font-weight="700">Baissière (LH / LL)</text>
          </svg>
          <p><strong>Tendance haussière :</strong> sommets et creux de plus en plus hauts (on achète les replis). <strong>Baissière :</strong> sommets et creux de plus en plus bas. <strong>Range :</strong> évolution horizontale entre deux bornes.</p>
        </div>
      </div>

      <div class="ta-tip-box">
        <strong>📏 3 règles pour tracer des lignes fiables :</strong>
        <ol>
          <li>Une zone est valide dès qu'elle a été touchée <strong>au moins 2 ou 3 fois</strong>.</li>
          <li>Pensez en <strong>zones</strong> (bandes) plutôt qu'en trait au centime près.</li>
          <li>Les niveaux tracés sur les grandes unités de temps (<strong>1 semaine / 1 jour</strong>) sont beaucoup plus solides que ceux en 5 minutes.</li>
        </ol>
      </div>
    </div>
  `;

  const TAB_INDICATORS = `
    <div class="ta-section">
      <h3>Les 5 indicateurs incontournables</h3>
      <p class="ta-lead">Un indicateur ne prédit jamais l'avenir seul : il <strong>confirme</strong> la lecture du prix et des tendances.</p>
      <div class="ta-cards-grid ta-grid-2">
        <div class="ta-card">
          <h4>〰️ Moyennes mobiles (MM50 / MM200)</h4>
          <svg viewBox="0 0 320 92" class="ta-svg">
            <path d="M12,72 Q90,66 158,48 T308,20" fill="none" stroke="#38BDF8" stroke-width="2.5"/>
            <path d="M12,56 Q90,62 158,56 T308,42" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-dasharray="5 3"/>
            <circle cx="138" cy="54" r="6" fill="#10B981"/>
            <text x="148" y="70" fill="#6EE7B7" font-size="10.5" font-weight="700">Golden Cross (MM50 &gt; MM200)</text>
          </svg>
          <p><strong>Golden Cross</strong> (MM50 croise MM200 vers le haut) = signal de tendance haussière durable. <strong>Death Cross</strong> (vers le bas) = prudence.</p>
        </div>

        <div class="ta-card">
          <h4>⚡ RSI — Relative Strength Index (0 à 100)</h4>
          <svg viewBox="0 0 320 92" class="ta-svg">
            <rect x="16" y="14" width="288" height="20" fill="rgba(239,68,68,0.18)"/>
            <rect x="16" y="58" width="288" height="20" fill="rgba(16,185,129,0.18)"/>
            <line x1="16" y1="34" x2="304" y2="34" stroke="#EF4444" stroke-dasharray="4 3"/>
            <line x1="16" y1="58" x2="304" y2="58" stroke="#10B981" stroke-dasharray="4 3"/>
            <text x="22" y="27" fill="#FCA5A5" font-size="10">Surachat (&gt; 70)</text>
            <text x="22" y="72" fill="#6EE7B7" font-size="10">Survente (&lt; 30)</text>
            <polyline fill="none" stroke="#A78BFA" stroke-width="2.4" points="18,46 60,64 95,48 140,24 190,44 235,68 290,38"/>
          </svg>
          <p>Mesure l'excès d'enthousiasme ou de peur. En tendance forte, un actif peut rester longtemps au-dessus de 70 : surveillez surtout les <strong>divergences</strong>.</p>
        </div>

        <div class="ta-card">
          <h4>🌊 MACD (Momentum)</h4>
          <p>Compare deux moyennes mobiles exponentielles (12 et 26). Quand la ligne MACD passe au-dessus de sa ligne de signal, la dynamique redevient haussière (histogramme vert).</p>
        </div>

        <div class="ta-card">
          <h4>🎯 Bandes de Bollinger &amp; Volumes</h4>
          <p>Des bandes qui se <strong>resserrent (« squeeze »)</strong> annoncent souvent un mouvement explosif imminent. Règle des volumes : <strong>une cassure sans volume est suspecte</strong>.</p>
        </div>
      </div>
    </div>
  `;

  const TAB_SANDBOX = `
    <div class="ta-section">
      <h3>🎯 Bac à sable interactif — Tracez sur des vraies bougies</h3>
      <p class="ta-lead">Activez ou désactivez chaque outil ci-dessous pour voir <strong>concrètement</strong> comment un analyste technique lit un graphique pas à pas.</p>
      <div class="ta-sandbox-controls">
        <button type="button" class="ta-sbox-btn active" data-layer="support">🟢 Support (100 $)</button>
        <button type="button" class="ta-sbox-btn" data-layer="resist">🔴 Résistance (118 $)</button>
        <button type="button" class="ta-sbox-btn" data-layer="trend">🔵 Ligne de tendance</button>
        <button type="button" class="ta-sbox-btn" data-layer="ma">🟡 Moyenne mobile</button>
        <button type="button" class="ta-sbox-btn" data-layer="signals">⭐ Signaux (Marteau / Breakout)</button>
      </div>
      <div id="ta-sandbox-explain" class="ta-sandbox-explain"></div>
      <div class="ta-anatomy-box" style="padding:12px;">
        <svg id="ta-sandbox-svg" viewBox="0 0 680 260" class="ta-svg"></svg>
      </div>
    </div>
  `;

  // 18 bougies d'exemple réalistes [open, high, low, close]
  const SAMPLE_OHLC = [
    [108,110,104,105], [105,107,101,102], [102,104,99,103], [103,109,102,108],
    [108,114,107,113], [113,118,112,116], [116,118,111,112], [112,113,106,107],
    [107,108,100,102], [102,104,98.5,103.5], [103.5,109,103,108], [108,113,107,112],
    [112,118,111,117], [117,119,114,116], [116,123,115,122], [122,126,120,124],
    [124,125,118,120], [120,128,119,127],
  ];

  const LAYER_TIPS = {
    support: "Support à 100 $ : le prix rebondit à deux reprises (bougies 3 et 10). Les acheteurs défendent clairement ce plancher.",
    resist: "Résistance à 118 $ : bloquée deux fois (bougies 6 et 13) avant d'être franchie franchement en bougie 15 (breakout !).",
    trend: "Ligne de tendance haussière : relie les creux croissants depuis le rebond sur le support.",
    ma: "Moyenne mobile : lisse le bruit quotidien pour confirmer que la dynamique générale est orientée vers le haut.",
    signals: "Marteau (bougie 10) sur le support = très beau signal d'achat. Breakout (bougie 15) = validation de la hausse !",
  };

  const activeLayers = new Set(["support"]);

  const drawSandbox = () => {
    const svg = document.getElementById("ta-sandbox-svg");
    const explain = document.getElementById("ta-sandbox-explain");
    if (!svg) return;

    const minP = 96, maxP = 130;
    const py = (p) => 22 + ((maxP - p) / (maxP - minP)) * 212;
    const px = (i) => 56 + i * 33;

    let out = "";
    // Grille
    [100, 108, 118, 126].forEach((lvl) => {
      out += `<line x1="36" y1="${py(lvl)}" x2="656" y2="${py(lvl)}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3 3"/>`;
      out += `<text x="6" y="${py(lvl) + 4}" fill="#64748B" font-size="10">${lvl}$</text>`;
    });

    if (activeLayers.has("support")) {
      out += `<line x1="36" y1="${py(100)}" x2="656" y2="${py(100)}" stroke="#10B981" stroke-width="2" stroke-dasharray="7 4"/>`;
      out += `<text x="548" y="${py(100) + 14}" fill="#6EE7B7" font-size="10.5" font-weight="700">Support ~100 $</text>`;
    }
    if (activeLayers.has("resist")) {
      out += `<line x1="36" y1="${py(118)}" x2="656" y2="${py(118)}" stroke="#EF4444" stroke-width="2" stroke-dasharray="7 4"/>`;
      out += `<text x="536" y="${py(118) - 6}" fill="#FCA5A5" font-size="10.5" font-weight="700">Résistance ~118 $</text>`;
    }
    if (activeLayers.has("trend")) {
      out += `<line x1="${px(9)}" y1="${py(98.5)}" x2="${px(17)}" y2="${py(119)}" stroke="#38BDF8" stroke-width="2.2" stroke-dasharray="6 3"/>`;
    }

    // Bougies
    SAMPLE_OHLC.forEach(([o, h, l, c], i) => {
      const up = c >= o;
      const col = up ? "#10B981" : "#EF4444";
      const x = px(i);
      const top = py(Math.max(o, c));
      const bot = py(Math.min(o, c));
      out += `<line x1="${x}" y1="${py(h)}" x2="${x}" y2="${py(l)}" stroke="${col}" stroke-width="2"/>`;
      out += `<rect x="${x - 8}" y="${top}" width="16" height="${Math.max(3, bot - top)}" rx="2" fill="${col}"/>`;
    });

    if (activeLayers.has("ma")) {
      const pts = SAMPLE_OHLC.map((_, i) => {
        const sl = SAMPLE_OHLC.slice(Math.max(0, i - 3), i + 1);
        const avg = sl.reduce((s, r) => s + r[3], 0) / sl.length;
        return `${px(i)},${py(avg)}`;
      }).join(" ");
      out += `<polyline fill="none" stroke="#FACC15" stroke-width="2.2" points="${pts}"/>`;
    }

    if (activeLayers.has("signals")) {
      out += `<circle cx="${px(9)}" cy="${py(101)}" r="18" fill="none" stroke="#FACC15" stroke-width="2" stroke-dasharray="4 3"/>`;
      out += `<text x="${px(9)}" y="${py(96) + 10}" text-anchor="middle" fill="#FDE047" font-size="10" font-weight="700">Marteau</text>`;
      out += `<circle cx="${px(14)}" cy="${py(119)}" r="18" fill="none" stroke="#38BDF8" stroke-width="2" stroke-dasharray="4 3"/>`;
      out += `<text x="${px(14)}" y="${py(126) - 6}" text-anchor="middle" fill="#7DD3FC" font-size="10" font-weight="700">Breakout</text>`;
    }

    svg.innerHTML = out;
    if (explain) {
      explain.innerHTML = Array.from(activeLayers)
        .map((k) => `<div>${LAYER_TIPS[k] || ""}</div>`)
        .join("") || "Cliquez sur un outil ci-dessus pour l'afficher sur le graphique.";
    }
  };

  const buildLiveDiagnosisHtml = () => {
    const mid = state?.selectedMacroId;
    const meta = mid ? MACRO_META?.[mid] : null;
    const cached =
      (mid && (state?.macroHistoryCache?.[`${mid}_3M`] || state?.macroHistoryCache?.[`${mid}_1Y`] || state?.macroHistoryCache?.[`${mid}_1J`])) ||
      (meta?.yahooSymbol && (state?.relayCache?.[`${meta.yahooSymbol}_3mo`] || state?.relayCache?.[`${meta.yahooSymbol}_1y`] || state?.relayCache?.[`${meta.yahooSymbol}_1d`])) ||
      [];
    if (!meta || cached.length < 15) {
      return `<div class="ta-coach-diag empty">Sélectionnez un actif (ex. <strong>Apple</strong>, <strong>Bitcoin</strong>, <strong>S&amp;P 500</strong>) puis rouvrez <strong>Coach TV</strong> pour obtenir les vrais niveaux de Support / Résistance / RSI à tracer.</div>`;
    }
    const vals = cached.map((p) => Number(p.value)).filter((v) => Number.isFinite(v) && v > 0);
    const slice = vals.slice(-30);
    const last = slice[slice.length - 1];
    const sup = Math.min(...slice);
    const res = Math.max(...slice);
    const mm = slice.reduce((s, v) => s + v, 0) / slice.length;
    const trend = last >= mm * 1.005 ? "Haussière (au-dessus de la moyenne)" : last <= mm * 0.995 ? "Baissière (sous la moyenne)" : "Neutre / Range";
    const unit = meta.unit || "";
    const dec = meta.decimals ?? 2;
    const fmt = (v) => `${v.toFixed(dec).replace(".", ",")}${unit}`;
    // RSI rapide
    let g = 0, l = 0;
    const rWin = vals.slice(-15);
    for (let i = 1; i < rWin.length; i++) {
      const d = rWin[i] - rWin[i - 1];
      if (d >= 0) g += d; else l -= d;
    }
    const rsi = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    const rsiTag = rsi >= 70 ? "Surachat" : rsi <= 30 ? "Survente" : "Zone neutre";
    return `
      <div class="ta-coach-diag">
        <div class="ta-coach-diag-title">📍 Vrais repères à tracer sur TradingView — <strong>${meta.name}</strong></div>
        <div class="ta-coach-kpis">
          <div class="ta-ck"><span>Support récent</span><strong style="color:#6EE7B7;">${fmt(sup)}</strong></div>
          <div class="ta-ck"><span>Résistance récente</span><strong style="color:#FCA5A5;">${fmt(res)}</strong></div>
          <div class="ta-ck"><span>Cours actuel</span><strong>${fmt(last)}</strong></div>
          <div class="ta-ck"><span>RSI (14)</span><strong>${Math.round(rsi)} · ${rsiTag}</strong></div>
        </div>
        <div class="ta-coach-trend">Tendance court terme : <strong>${trend}</strong> · Moyenne période : <strong>${fmt(mm)}</strong></div>
      </div>`;
  };

  const COACH_STEPS = [
    {
      num: "1",
      title: "Identifier la tendance générale",
      action: "Sur TradingView, passe en unité 1D (ou 1H) et clique sur le 2e outil à gauche (Ligne de tendance).",
      question: "Quelle direction vois-tu entre les 2 derniers creux et les 2 derniers sommets ?",
      options: [
        { k: "bull", label: "📈 Haussière", msg: "Bien vu ! Relie les creux croissants : tant que le prix reste au-dessus de cette oblique, les replis sont surveillés par les acheteurs." },
        { k: "bear", label: "📉 Baissière", msg: "Exact ! Relie les sommets décroissants : tant que cette oblique résiste, la prudence reste de mise." },
        { k: "range", label: "↔️ Range (plat)", msg: "Parfait : les prix oscillent entre deux bornes. Les vrais signaux apparaîtront lors d'une cassure franche." },
      ],
    },
    {
      num: "2",
      title: "Tracer ton Support (plancher)",
      action: "Utilise Alt + H (Ligne horizontale) sur TradingView et place-la là où le prix a rebondi au moins 2 fois.",
      question: "Le prix actuel est-il proche ou loin de ce support ?",
      options: [
        { k: "near", label: "🎯 Très proche", msg: "Zone critique ! Surveille une bougie de rejet (Marteau ou Avalement haussier) qui confirme que les acheteurs défendent le niveau." },
        { k: "far", label: "📏 Loin au-dessus", msg: "Pas d'urgence : ce support sert de repère de risque (invalidation) si le marché se retourne." },
      ],
    },
    {
      num: "3",
      title: "Tracer ta Résistance (plafond)",
      action: "Place une 2e ligne horizontale (Alt + H) en haut des deux derniers sommets où le prix a calé.",
      question: "Le prix vient-il de casser cette résistance ?",
      options: [
        { k: "brk", label: "🚀 Oui, cassée !", msg: "Beau signal ! Vérifie le volume en bas du graphique : s'il est fort, l'ancienne résistance peut devenir ton nouveau support (retest)." },
        { k: "no", label: "🧱 Pas encore", msg: "La zone bloque encore : évite d'acheter pile sous une résistance majeure sans confirmation." },
      ],
    },
    {
      num: "4",
      title: "Lire les Bandes de Bollinger",
      action: "Regarde l'écartement entre la bande rouge (haute) et la bande verte (basse) comme sur ton graphique.",
      question: "Comment sont tes bandes en ce moment ?",
      options: [
        { k: "squeeze", label: "🤏 Resserrées (squeeze)", msg: "Compression de volatilité ! Un mouvement brusque (hausse ou baisse) se prépare souvent." },
        { k: "wide", label: "↔️ Bien écartées", msg: "Forte volatilité en cours. Si le prix sort franchement d'une bande, attends une respiration avant de courir après." },
      ],
    },
  ];

  const renderCoachTab = (body) => {
    body.innerHTML = `
      <div class="ta-section">
        <h3>🧑‍🏫 Coach TradingView — Mode Prof interactif</h3>
        <p class="ta-lead">Ouvre les <strong>Chandeliers TV</strong> sur n'importe quel actif, puis suis ces <strong>4 étapes guidées</strong> pour tracer toi-même tes lignes comme un pro. <em>(Astuce : TradingView bloque l'écriture externe dans son graphique, donc ce coach te donne les vrais prix exacts à reporter.)</em></p>
        ${buildLiveDiagnosisHtml()}
        <div class="ta-coach-steps">
          ${COACH_STEPS.map(
            (st, idx) => `
            <div class="ta-coach-step" data-step="${idx}">
              <div class="ta-step-head">
                <span class="ta-step-num">${st.num}</span>
                <div>
                  <strong>${st.title}</strong>
                  <div class="ta-step-act">${st.action}</div>
                </div>
              </div>
              <div class="ta-step-q">${st.question}</div>
              <div class="ta-step-opts">
                ${st.options
                  .map(
                    (o) =>
                      `<button type="button" class="ta-sbox-btn" data-coach-step="${idx}" data-coach-msg="${o.msg.replace(/"/g, "&quot;")}">${o.label}</button>`
                  )
                  .join("")}
              </div>
              <div class="ta-step-feedback hidden" id="ta-step-fb-${idx}"></div>
            </div>`
          ).join("")}
        </div>
      </div>
    `;
    body.querySelectorAll("[data-coach-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = btn.dataset.coachStep;
        const parent = btn.closest(".ta-coach-step");
        parent?.querySelectorAll("[data-coach-step]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        const fb = document.getElementById(`ta-step-fb-${idx}`);
        if (fb) {
          fb.textContent = "💡 " + btn.dataset.coachMsg;
          fb.classList.remove("hidden");
        }
      });
    });
  };

  const renderTab = (tabKey) => {
    const body = document.getElementById("ta-body");
    if (!body) return;
    if (tabKey === "candles") body.innerHTML = TAB_CANDLES;
    else if (tabKey === "levels") body.innerHTML = TAB_LEVELS;
    else if (tabKey === "indicators") body.innerHTML = TAB_INDICATORS;
    else if (tabKey === "coach") renderCoachTab(body);
    else if (tabKey === "sandbox") {
      body.innerHTML = TAB_SANDBOX;
      drawSandbox();
      body.querySelectorAll("[data-layer]").forEach((btn) => {
        btn.classList.toggle("active", activeLayers.has(btn.dataset.layer));
        btn.addEventListener("click", () => {
          const l = btn.dataset.layer;
          if (activeLayers.has(l)) activeLayers.delete(l);
          else activeLayers.add(l);
          btn.classList.toggle("active", activeLayers.has(l));
          drawSandbox();
        });
      });
    }
  };

  const setup = () => {
    if (!document.getElementById("ta-academy-modal")) {
      document.body.insertAdjacentHTML("beforeend", MODAL_HTML);
    }
    const modal = document.getElementById("ta-academy-modal");
    const closeBtn = document.getElementById("ta-close-btn");

    const openModal = (tabKey = "candles") => {
      modal.classList.remove("hidden");
      modal.querySelectorAll(".ta-tab").forEach((t) =>
        t.classList.toggle("active", t.dataset.taTab === tabKey)
      );
      renderTab(tabKey);
    };
    window.openTaAcademy = openModal;

    document.getElementById("chart-ta-guide-btn")?.addEventListener("click", () => openModal("candles"));
    closeBtn?.addEventListener("click", () => modal.classList.add("hidden"));
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
    modal?.querySelectorAll(".ta-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        modal.querySelectorAll(".ta-tab").forEach((t) => t.classList.toggle("active", t === tab));
        renderTab(tab.dataset.taTab);
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
        modal.classList.add("hidden");
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();



// ==================== OVERLAY LIVE "🎯 ZONES AT" SUR LE GRAPHIQUE SIMPLIFIÉ ====================
(function initLiveTaOverlay() {
  let active = false;
  let showDetails = false;
  const layers = { sr: true, ma: true, bb: true, fibo: true, trend: true, reg: false, events: true, candle: false };

  const ZOOM_TIPS = {
    "1J": "Zoom 1J : beaucoup de bruit à court terme. Utile pour sentir la séance du jour ; passez en 1M ou 3M pour des supports/résistances plus fiables.",
    "1S": "Zoom 1S : bon pour repérer les micro-tendances et les squeezes de Bollinger de la semaine.",
    "1M": "Zoom 1M : idéal pour tracer des supports/résistances court terme et lire le RSI.",
    "3M": "Zoom 3M : le meilleur compromis pédagogique pour combiner Support, Résistance, MM20 et Bandes de Bollinger.",
    "6M": "Zoom 6M : parfait pour confirmer une vraie tendance de fond et les cassures majeures.",
    YTD: "Zoom YTD : situe la dynamique depuis le 1er janvier face à la moyenne mobile.",
    "1Y": "Zoom 1AN : vue institutionnelle idéale pour repérer les grandes zones d'accumulation et la tendance annuelle.",
    "3Y": "Zoom 3ANS : recul long terme pour distinguer les vrais cycles de marché des simples corrections.",
    MAX: "Zoom MAX : vue historique complète pour relativiser les crises et mesurer la tendance séculaire.",
  };

  const ensureStrip = () => {
    let strip = document.getElementById("ta-live-strip");
    if (!strip) {
      const chartCard = document.querySelector(".chart-card");
      const mainChart = document.getElementById("main-chart");
      if (!chartCard || !mainChart) return null;
      strip = document.createElement("div");
      strip.id = "ta-live-strip";
      strip.className = "ta-live-strip hidden";
      const anchor = mainChart.closest(".main-chart-stage") || mainChart;
      anchor.parentNode.insertBefore(strip, anchor);
    }
    return strip;
  };

  const applyOverlay = () => {
    const strip = ensureStrip();
    const chart = state?.charts?.main;
    const baseOpt = window.__cleanMainChartOption;
    if (!chart || !baseOpt) return;

    if (!active) {
      strip?.classList.add("hidden");
      try { chart.setOption(baseOpt, true); } catch (_e) {}
      return;
    }

    const s0 = baseOpt.series?.[0];
    const raw = s0?.data || [];
    const vals = raw.map((d) => (typeof d === "object" && d !== null ? Number(d.value) : Number(d)));
    const valid = vals.filter((v) => Number.isFinite(v));
    if (valid.length < 5) {
      if (strip) {
        strip.innerHTML = "ℹ️ Pas assez de points sur cette période pour calculer les zones AT (essayez 1M ou 3M).";
        strip.classList.remove("hidden");
      }
      return;
    }

    const sup = Math.min(...valid);
    const res = Math.max(...valid);
    const last = valid[valid.length - 1];
    const winSize = Math.max(5, Math.min(20, Math.floor(vals.length / 4)));
    const maData = [];
    const bbUp = [];
    const bbLow = [];
    vals.forEach((_, i) => {
      const sl = vals.slice(Math.max(0, i - winSize + 1), i + 1).filter(Number.isFinite);
      if (!sl.length) { maData.push(null); bbUp.push(null); bbLow.push(null); return; }
      const mean = sl.reduce((s, x) => s + x, 0) / sl.length;
      const variance = sl.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / sl.length;
      const sd = Math.sqrt(variance);
      maData.push(Number(mean.toFixed(2)));
      bbUp.push(Number((mean + 2 * sd).toFixed(2)));
      bbLow.push(Number((mean - 2 * sd).toFixed(2)));
    });
    const lastMa = maData[maData.length - 1];

    // RSI 14
    let g = 0, l = 0;
    const rWin = valid.slice(-15);
    for (let i = 1; i < rWin.length; i++) {
      const diff = rWin[i] - rWin[i - 1];
      if (diff >= 0) g += diff; else l -= diff;
    }
    const rsi = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    const rsiCol = rsi >= 70 ? "#FCA5A5" : rsi <= 30 ? "#6EE7B7" : "#E2E8F0";
    const rsiLbl = rsi >= 70 ? "Surachat" : rsi <= 30 ? "Survente" : "Neutre";

    // Tendance auto : du plus bas vers la clôture
    const minIdx = vals.indexOf(sup);
    const trendData = new Array(vals.length).fill(null);
    if (minIdx >= 0 && minIdx < vals.length - 1) {
      trendData[minIdx] = sup;
      trendData[vals.length - 1] = last;
    }

    const meta = state?.selectedMacroId ? MACRO_META?.[state.selectedMacroId] : null;
    const unit = meta?.unit || " €";
    const dec = meta ? (meta.decimals ?? 2) : 0;
    const fmt = (v) => `${Number(v).toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${unit}`;
    const posPct = res > sup ? Math.round(((last - sup) / (res - sup)) * 100) : 50;
    const bias = Number.isFinite(lastMa) && last >= lastMa ? "🟢 Au-dessus MM" : "🔴 Sous MM";
    const nearTip = posPct >= 80 ? "Proche résistance" : posPct <= 20 ? "Proche support" : "Milieu du canal";

    // Récupère les points OHLC si disponibles (pour le mode Bougies natif)
    const activeMid = state?.selectedMacroId;
    const activePts = activeMid
      ? state?.macroHistoryCache?.[`${activeMid}_${state.period}`] || []
      : [];
    const canCandle =
      activePts.length === vals.length &&
      activePts.some((p) => Number.isFinite(p?.open) && Number.isFinite(p?.high) && Number.isFinite(p?.low));
    const useCandle = layers.candle && canCandle;

    // ==================== CALCULS MATHÉMATIQUES AVANCÉS (FIBO, MACD, DIVERGENCE RSI, RÉGRESSION) ====================
    const fiboSpan = res - sup;
    const minPosF = vals.indexOf(sup);
    const maxPosF = vals.indexOf(res);
    const isDownSwing = maxPosF < minPosF; // sommet avant creux -> retracements vers le haut depuis le creux
    const fib382 = isDownSwing ? sup + fiboSpan * 0.382 : res - fiboSpan * 0.382;
    const fib500 = isDownSwing ? sup + fiboSpan * 0.500 : res - fiboSpan * 0.500;
    const fib618 = isDownSwing ? sup + fiboSpan * 0.618 : res - fiboSpan * 0.618;

    // EMA helper & MACD (12 / 26 / 9)
    const calcEma = (arr, span) => {
      const k = 2 / (span + 1);
      const out = [];
      let prev = arr[0];
      for (let i = 0; i < arr.length; i++) {
        const v = Number.isFinite(arr[i]) ? arr[i] : prev;
        prev = i === 0 ? v : v * k + prev * (1 - k);
        out.push(prev);
      }
      return out;
    };
    const ema12 = calcEma(valid, 12);
    const ema26 = calcEma(valid, 26);
    const macdLine = ema12.map((v, i) => v - ema26[i]);
    const sigLine = calcEma(macdLine, 9);
    const macdLast = macdLine[macdLine.length - 1];
    const sigLast = sigLine[sigLine.length - 1];
    const macdHist = macdLast - sigLast;
    const macdPrevHist = macdLine.length >= 2 ? macdLine[macdLine.length - 2] - sigLine[sigLine.length - 2] : macdHist;
    const macdCrossTxt =
      macdPrevHist < 0 && macdHist >= 0 ? "Croisement haussier ↑" :
      macdPrevHist > 0 && macdHist <= 0 ? "Croisement baissier ↓" :
      macdHist >= 0 ? "Momentum haussier" : "Momentum baissier";

    // Divergence RSI simple (comparaison 1re moitié vs 2e moitié)
    const calcRsiSimple = (arr) => {
      if (arr.length < 6) return 50;
      let gg = 0, ll = 0;
      const w = arr.slice(-15);
      for (let i = 1; i < w.length; i++) {
        const d = w[i] - w[i - 1];
        if (d >= 0) gg += d; else ll -= d;
      }
      return ll === 0 ? 100 : 100 - 100 / (1 + gg / ll);
    };
    const half = Math.floor(valid.length / 2);
    let rsiDivTxt = "Aucune divergence détectée";
    let rsiDivCls = "neutral";
    if (half >= 10) {
      const p1Min = Math.min(...valid.slice(0, half));
      const p2Min = Math.min(...valid.slice(half));
      const p1Max = Math.max(...valid.slice(0, half));
      const p2Max = Math.max(...valid.slice(half));
      const r1 = calcRsiSimple(valid.slice(0, half));
      const r2 = calcRsiSimple(valid.slice(half));
      if (p2Min < p1Min && r2 > r1 + 4) {
        rsiDivTxt = "Divergence haussière (prix ↓ mais RSI ↑ → essoufflement des vendeurs)";
        rsiDivCls = "bull";
      } else if (p2Max > p1Max && r2 < r1 - 4) {
        rsiDivTxt = "Divergence baissière (prix ↑ mais RSI ↓ → essoufflement des acheteurs)";
        rsiDivCls = "bear";
      }
    }

    // Régression linéaire sur la 2e moitié (pente & R²)
    const regSlice = valid.slice(-Math.min(40, valid.length));
    const nR = regSlice.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (let i = 0; i < nR; i++) {
      sumX += i; sumY += regSlice[i]; sumXY += i * regSlice[i]; sumX2 += i * i;
    }
    const denom = nR * sumX2 - sumX * sumX;
    const slope = denom !== 0 ? (nR * sumXY - sumX * sumY) / denom : 0;
    const intercept = nR > 0 ? (sumY - slope * sumX) / nR : last;
    const meanY = nR > 0 ? sumY / nR : last;
    let ssTot = 0, ssRes = 0;
    for (let i = 0; i < nR; i++) {
      const yhat = intercept + slope * i;
      ssTot += Math.pow(regSlice[i] - meanY, 2);
      ssRes += Math.pow(regSlice[i] - yhat, 2);
    }
    const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;
    const slopePctTotal = meanY > 0 ? ((slope * nR) / meanY) * 100 : 0;
    const regData = new Array(vals.length).fill(null);
    const startIdxReg = Math.max(0, vals.length - nR);
    for (let i = 0; i < nR; i++) {
      regData[startIdxReg + i] = Number((intercept + slope * i).toFixed(2));
    }

    // Confluence Multi-Timeframe (à partir du cache local déjà chargé)
    const mtfDefs = [
      { k: "1J", label: "1J" },
      { k: "1S", label: "1S" },
      { k: "1M", label: "1M" },
      { k: "1Y", label: "1AN" },
    ];
    const mtfHtml = state?.selectedMacroId
      ? mtfDefs.map((tf) => {
          const ptsTf = state?.macroHistoryCache?.[`${state.selectedMacroId}_${tf.k}`] || [];
          if (ptsTf.length < 5) {
            return `<span class="ta-mtf-pill muted" title="Ouvrez ${tf.label} une fois pour l'analyser">${tf.label} · —</span>`;
          }
          const vTf = ptsTf.map((p) => Number(p.value)).filter(Number.isFinite);
          const avgTf = vTf.reduce((s, x) => s + x, 0) / vTf.length;
          const lastTf = vTf[vTf.length - 1];
          const up = lastTf >= avgTf;
          return `<span class="ta-mtf-pill ${up ? "bull" : "bear"}" title="Dernier cours ${up ? "au-dessus" : "sous"} la moyenne sur ${tf.label}">${tf.label} ${up ? "🟢" : "🔴"}</span>`;
        }).join("")
      : "";

    // Clone léger pour ne jamais muter window.__cleanMainChartOption
    const markLinesArr = [];
    if (layers.sr) {
      markLinesArr.push(
        {
          yAxis: sup,
          lineStyle: { color: "#10B981", type: "dashed", width: 1.8 },
          label: { formatter: `Support ${fmt(sup)}`, color: "#6EE7B7", fontSize: 10.5, fontWeight: 700, position: "insideStartTop" },
        },
        {
          yAxis: res,
          lineStyle: { color: "#EF4444", type: "dashed", width: 1.8 },
          label: { formatter: `Résistance ${fmt(res)}`, color: "#FCA5A5", fontSize: 10.5, fontWeight: 700, position: "insideStartTop" },
        }
      );
    }
    if (layers.fibo && fiboSpan > 0) {
      markLinesArr.push(
        {
          yAxis: fib382,
          lineStyle: { color: "rgba(251,191,36,0.65)", type: "dotted", width: 1.2 },
          label: { formatter: `Fibo 38,2% ${fmt(fib382)}`, color: "#FDE68A", fontSize: 9.5, position: "insideEndTop" },
        },
        {
          yAxis: fib500,
          lineStyle: { color: "rgba(249,115,22,0.7)", type: "dotted", width: 1.3 },
          label: { formatter: `Fibo 50% ${fmt(fib500)}`, color: "#FDBA74", fontSize: 9.5, position: "insideEndTop" },
        },
        {
          yAxis: fib618,
          lineStyle: { color: "rgba(236,72,153,0.72)", type: "dotted", width: 1.3 },
          label: { formatter: `Fibo 61,8% ${fmt(fib618)}`, color: "#F9A8D4", fontSize: 9.5, position: "insideEndTop" },
        }
      );
    }
    const markLineCfg = markLinesArr.length
      ? { silent: true, symbol: "none", data: markLinesArr }
      : undefined;

    const baseSeries = useCandle
      ? {
          name: meta?.name || "Cours",
          type: "candlestick",
          data: activePts.map((p) => [p.open, p.value, p.low, p.high]),
          itemStyle: {
            color: "#10B981",
            color0: "#EF4444",
            borderColor: "#10B981",
            borderColor0: "#EF4444",
          },
          markLine: markLineCfg,
        }
      : { ...s0, markLine: markLineCfg };

    const nextSeries = [baseSeries];
    if (layers.ma) {
      nextSeries.push({
        name: `MM${winSize}`,
        type: "line",
        showSymbol: false,
        smooth: true,
        data: maData,
        lineStyle: { color: "#FACC15", width: 2, type: "solid" },
        z: 5,
      });
    }
    if (layers.bb) {
      nextSeries.push(
        {
          name: "Bollinger +2σ",
          type: "line",
          showSymbol: false,
          smooth: true,
          data: bbUp,
          lineStyle: { color: "rgba(167,139,250,0.7)", width: 1.2, type: "dashed" },
          z: 3,
        },
        {
          name: "Bollinger -2σ",
          type: "line",
          showSymbol: false,
          smooth: true,
          data: bbLow,
          lineStyle: { color: "rgba(167,139,250,0.7)", width: 1.2, type: "dashed" },
          z: 3,
        }
      );
    }
    if (layers.trend) {
      nextSeries.push({
        name: "Tendance auto",
        type: "line",
        connectNulls: true,
        symbolSize: 6,
        data: trendData,
        lineStyle: { color: "#38BDF8", width: 1.8, type: "dotted" },
        itemStyle: { color: "#38BDF8" },
        z: 6,
      });
    }
    if (layers.reg) {
      nextSeries.push({
        name: "Régression linéaire",
        type: "line",
        showSymbol: false,
        data: regData,
        lineStyle: { color: "#F8FAFC", width: 1.8, type: "dashed" },
        z: 7,
      });
    }

    // Détection automatique des événements clés à entourer de cercles pulsants
    const detectedEvents = [];
    const xCats = (Array.isArray(baseOpt.xAxis) ? baseOpt.xAxis[0] : baseOpt.xAxis)?.data || [];
    const minIdxEv = vals.indexOf(sup);
    const maxIdxEv = vals.indexOf(res);
    if (minIdxEv >= 0) {
      detectedEvents.push({
        name: "Creux / Support",
        coord: [minIdxEv, sup],
        color: "#10B981",
        msg: `Creux majeur à ${fmt(sup)} (${xCats[minIdxEv] || ""}) : zone de rebond défendue par les acheteurs.`,
      });
    }
    if (maxIdxEv >= 0) {
      detectedEvents.push({
        name: "Sommet / Résistance",
        coord: [maxIdxEv, res],
        color: "#F59E0B",
        msg: `Sommet majeur à ${fmt(res)} (${xCats[maxIdxEv] || ""}) : zone de prise de bénéfices / résistance.`,
      });
    }
    // Dernier croisement haussier & dernier croisement baissier prix × MM
    let lastBullCross = null;
    let lastBearCross = null;
    for (let i = winSize; i < vals.length; i++) {
      if (!Number.isFinite(vals[i - 1]) || !Number.isFinite(vals[i]) || !Number.isFinite(maData[i - 1]) || !Number.isFinite(maData[i])) continue;
      if (vals[i - 1] < maData[i - 1] && vals[i] >= maData[i]) {
        lastBullCross = {
          name: "Croisement ↑ MM",
          coord: [i, vals[i]],
          color: "#38BDF8",
          msg: `Croisement haussier prix × MM${winSize} à ${fmt(vals[i])} (${xCats[i] || ""}) : signal de reprise court terme.`,
        };
      } else if (vals[i - 1] > maData[i - 1] && vals[i] <= maData[i]) {
        lastBearCross = {
          name: "Croisement ↓ MM",
          coord: [i, vals[i]],
          color: "#EF4444",
          msg: `Croisement baissier prix × MM${winSize} à ${fmt(vals[i])} (${xCats[i] || ""}) : signal de faiblesse / pause.`,
        };
      }
    }
    if (lastBullCross) detectedEvents.push(lastBullCross);
    if (lastBearCross) detectedEvents.push(lastBearCross);

    if (layers.events && detectedEvents.length) {
      nextSeries.push({
        name: "Points clés",
        type: "effectScatter",
        coordinateSystem: "cartesian2d",
        z: 10,
        symbolSize: 13,
        rippleEffect: { brushType: "stroke", scale: 3.1, period: 2.2 },
        data: detectedEvents.map((ev) => ({
          name: ev.name,
          value: [ev.coord[0], ev.coord[1]],
          msg: ev.msg,
          itemStyle: { color: "rgba(11,15,24,0.35)", borderColor: ev.color, borderWidth: 2.5 },
        })),
        tooltip: {
          trigger: "item",
          backgroundColor: "rgba(11,15,24,0.96)",
          borderColor: "rgba(56,189,248,0.45)",
          textStyle: { color: "#F8FAFC", fontSize: 11.5 },
          formatter: (p) => `<strong>${p.data?.name || "Signal"}</strong><br/>${p.data?.msg || ""}`,
        },
      });
    }

    const nextOpt = {
      ...baseOpt,
      grid: { left: 16, right: 22, top: 20, bottom: 48, containLabel: true },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(56,189,248,0.35)",
        textStyle: { color: "#F8FAFC", fontFamily: "Inter, sans-serif", fontSize: 11.5 },
        formatter: (params) => {
          if (!params || !params.length) return "";
          const label = params[0].axisValue || "";
          const idx = params[0].dataIndex;
          let html = `<div style="font-size:10.5px;color:#94A3B8;margin-bottom:4px;font-family:'JetBrains Mono',monospace;">${label}</div>`;
          if (useCandle && activePts[idx]) {
            const c = activePts[idx];
            const isUp = c.value >= c.open;
            const col = isUp ? "#10B981" : "#EF4444";
            const pct = c.open ? ((c.value - c.open) / c.open) * 100 : 0;
            html += `<div style="font-family:'JetBrains Mono',monospace;font-size:11px;line-height:1.5;">`;
            html += `<div>Clôt. : <strong style="color:${col};">${fmt(c.value)}</strong> <span style="color:${col};">(${pct >= 0 ? "+" : ""}${pct.toFixed(2).replace(".", ",")} %)</span></div>`;
            html += `<div style="color:#CBD5E1;">Ouv. ${fmt(c.open)} · Haut ${fmt(c.high)} · Bas ${fmt(c.low)}</div>`;
            html += `</div>`;
          } else {
            const v = valid.length && Number.isFinite(vals[idx]) ? vals[idx] : NaN;
            if (Number.isFinite(v)) {
              const startV = valid[0];
              const pct = startV ? ((v - startV) / startV) * 100 : 0;
              const col = pct >= 0 ? "#10B981" : "#EF4444";
              html += `<div style="font-family:'JetBrains Mono',monospace;"><strong>${fmt(v)}</strong> <span style="color:${col};">(${pct >= 0 ? "+" : ""}${pct.toFixed(2).replace(".", ",")} %)</span></div>`;
            }
          }
          if (layers.ma && Number.isFinite(maData[idx])) {
            html += `<div style="font-size:11px;color:#FACC15;font-family:'JetBrains Mono',monospace;">MM${winSize} : ${fmt(maData[idx])}</div>`;
          }
          if (layers.bb && Number.isFinite(bbUp[idx]) && Number.isFinite(bbLow[idx])) {
            html += `<div style="font-size:10.5px;color:#C4B5FD;font-family:'JetBrains Mono',monospace;">Bollinger : ${fmt(bbLow[idx])} → ${fmt(bbUp[idx])}</div>`;
          }
          return html;
        },
      },
      yAxis: {
        ...(Array.isArray(baseOpt.yAxis) ? baseOpt.yAxis[0] : baseOpt.yAxis || {}),
        scale: true,
        min: undefined,
        max: undefined,
      },
      dataZoom: [
        { type: "inside", start: 0, end: 100 },
        {
          type: "slider",
          start: 0,
          end: 100,
          height: 18,
          bottom: 6,
          borderColor: "rgba(148,163,184,0.22)",
          backgroundColor: "rgba(15,23,42,0.65)",
          fillerColor: "rgba(56,189,248,0.22)",
          handleStyle: { color: "#38BDF8", borderColor: "#0EA5E9" },
          textStyle: { color: "#94A3B8", fontSize: 10 },
        },
      ],
      series: nextSeries,
    };

    try {
      chart.setOption(nextOpt, true);
    } catch (_e) {}

    if (strip) {
      const zTip = ZOOM_TIPS[state?.period] || ZOOM_TIPS["3M"];
      // Synthèse analytique calculée en direct (MM, pente, Bollinger squeeze, canal, RSI)
      const validMa = maData.filter(Number.isFinite);
      const maPrev = validMa.length >= 6 ? validMa[validMa.length - 6] : lastMa;
      const maSlopePct = Number.isFinite(maPrev) && maPrev > 0 ? ((lastMa - maPrev) / maPrev) * 100 : 0;
      const bbWidths = bbUp
        .map((u, i) => (Number.isFinite(u) && Number.isFinite(bbLow[i]) && Number.isFinite(maData[i]) && maData[i] > 0 ? (u - bbLow[i]) / maData[i] : NaN))
        .filter(Number.isFinite);
      const avgBbW = bbWidths.length ? bbWidths.reduce((s, x) => s + x, 0) / bbWidths.length : 0;
      const curBbW = bbWidths.length ? bbWidths[bbWidths.length - 1] : 0;
      const isSqueeze = avgBbW > 0 && curBbW < avgBbW * 0.68;
      const lastBbU = bbUp[bbUp.length - 1];
      const lastBbL = bbLow[bbLow.length - 1];

      const pointsRead = [];
      let score = 0;
      if (Number.isFinite(lastMa)) {
        if (last >= lastMa && maSlopePct > 0.15) {
          pointsRead.push("Tendance soutenue : cours au-dessus d'une moyenne mobile orientée à la hausse.");
          score += 2;
        } else if (last >= lastMa) {
          pointsRead.push("Reprise en cours : cours repassé au-dessus de la MM, mais la pente reste encore plate.");
          score += 1;
        } else if (maSlopePct < -0.15) {
          pointsRead.push("Dynamique fragile : cours sous une moyenne mobile baissière.");
          score -= 2;
        } else {
          pointsRead.push("Phase de respiration : cours légèrement sous la moyenne mobile.");
          score -= 1;
        }
      }

      if (posPct >= 85) {
        pointsRead.push(`Le prix teste le haut du canal (${fmt(res)}) : surveillez une cassure franche ou un rejet.`);
      } else if (posPct <= 15) {
        pointsRead.push(`Le prix s'appuie près du support (${fmt(sup)}) : zone clé défendue par les acheteurs.`);
      } else {
        pointsRead.push(`Le cours évolue au cœur du canal (${posPct} % entre ${fmt(sup)} et ${fmt(res)}).`);
      }

      if (isSqueeze) {
        pointsRead.push("Compression de Bollinger (« squeeze ») : la volatilité est très faible, un mouvement brusque se prépare.");
      } else if (Number.isFinite(lastBbU) && last > lastBbU) {
        pointsRead.push("Débordement au-dessus de la bande haute de Bollinger : excès haussier possible à court terme.");
      } else if (Number.isFinite(lastBbL) && last < lastBbL) {
        pointsRead.push("Sortie sous la bande basse de Bollinger : pression vendeuse forte (souvent suivie d'une pause).");
      }

      // Score RSI corrigé : n'annule plus la tendance baissière !
      let rsiTag = "";
      if (rsi >= 70) {
        pointsRead.push(`RSI élevé (${Math.round(rsi)}) : prudence face à un risque de prise de bénéfices.`);
        rsiTag = " + Surachat";
      } else if (rsi <= 30) {
        pointsRead.push(`RSI bas (${Math.round(rsi)}) : zone de survente pouvant favoriser un rebond technique.`);
        rsiTag = " + Survente (rebond possible)";
      }

      // Score de confluence /10 (Technique + Macro/Fondamental)
      let confScore = 5 + score; // base 5/10, technique ±2
      let macroNote = "";
      const vixPts = state?.relayCache?.["^VIX_1d"] || state?.relayCache?.["^VIX_5d"] || state?.macroHistoryCache?.["vix_1J"] || [];
      const vixVal = vixPts.length ? Number(vixPts[vixPts.length - 1].value) : NaN;
      if (Number.isFinite(vixVal)) {
        if (vixVal < 18) { confScore += 1; macroNote = `Macro calme (VIX ${vixVal.toFixed(1).replace(".", ",")}).`; }
        else if (vixVal > 25) { confScore -= 1; macroNote = `Macro tendue (VIX ${vixVal.toFixed(1).replace(".", ",")}).`; }
        else { macroNote = `Macro équilibrée (VIX ${vixVal.toFixed(1).replace(".", ",")}).`; }
      }
      if (meta?.yahooSymbol === "BTC-EUR" || meta?.yahooSymbol === "ETH-EUR" || state?.selectedMacroId === "btc" || state?.selectedMacroId === "eth") {
        if (rsi <= 30) macroNote += " Contexte propice au DCA progressif sur horizon long terme.";
      }
      if (macroNote) pointsRead.push(macroNote);
      confScore = Math.max(1, Math.min(10, Math.round(confScore)));

      let verdict = `Neutre / Consolidation${rsiTag}`;
      let verdictCls = "neutral";
      if (isSqueeze) { verdict = `Squeeze — Mouvement imminent${rsiTag}`; verdictCls = "squeeze"; }
      else if (score >= 2) { verdict = `Biais haussier${rsiTag}`; verdictCls = "bull"; }
      else if (score <= -2) { verdict = `Biais baissier${rsiTag}`; verdictCls = "bear"; }
      else if (score === -1) { verdict = `Biais prudent${rsiTag}`; verdictCls = "bear"; }

      const assetName = meta?.name || state?.selectedPortfolioId || "";
      const assetLogo = meta?.iconImg || "";
      const assetBadgeHtml = assetName
        ? `<span class="ta-asset-id-pill">${assetLogo ? `<img src="${assetLogo}" alt="${assetName}" />` : ""}<strong>${assetName}</strong> <span class="ta-asset-id-price">${fmt(last)}</span></span>`
        : "";

      // ==================== BILAN HUMAIN "EN CLAIR" (5 phrases simples, zéro jargon) ====================
      const s1 = Number.isFinite(lastMa)
        ? (last >= lastMa
          ? `Sur la période <strong>${state?.period || "actuelle"}</strong>, <strong>${assetName}</strong> affiche une dynamique plutôt <strong>positive</strong> : son cours (${fmt(last)}) reste au-dessus de sa tendance moyenne (${fmt(lastMa)}).`
          : `Sur la période <strong>${state?.period || "actuelle"}</strong>, <strong>${assetName}</strong> traverse une phase <strong>prudente</strong> : son cours (${fmt(last)}) évolue sous sa tendance moyenne (${fmt(lastMa)}).`)
        : `Sur la période <strong>${state?.period || "actuelle"}</strong>, <strong>${assetName}</strong> cote actuellement <strong>${fmt(last)}</strong>.`;

      const s2 = posPct >= 80
        ? `Il se situe tout en haut de sa zone récente (${fmt(sup)} à ${fmt(res)}) : il faudra une franche poussée pour dépasser ce plafond.`
        : posPct <= 20
          ? `Il se rapproche de son plancher récent (${fmt(sup)}), une zone souvent défendue par les acheteurs mais sensible en cas de cassure.`
          : `Il évolue au milieu de sa fourchette récente (entre <strong>${fmt(sup)}</strong> et <strong>${fmt(res)}</strong>), sans excès immédiat.`;

      const s3 = isSqueeze
        ? `Les écarts de prix se sont fortement resserrés récemment : statistiquement, ce calme précède souvent un <strong>mouvement plus marqué</strong> (à la hausse comme à la baisse).`
        : rsi <= 30
          ? `La baisse récente a été rapide (RSI à ${Math.round(rsi)}), ce qui ouvre la porte à un <strong>rebond technique</strong> mais ne garantit pas encore la fin du repli.`
          : rsi >= 70
            ? `La hausse récente a été rapide (RSI à ${Math.round(rsi)}), ce qui invite à la prudence face à de possibles <strong>prises de bénéfices</strong>.`
            : `Le rythme d'évolution reste <strong>équilibré</strong> (RSI ${Math.round(rsi)}) et le momentum court terme est ${macdHist >= 0 ? "plutôt porteur" : "plutôt en retrait"}.`;

      const s4 = r2 >= 0.45
        ? `La direction récente est assez nette (régression à <strong>${slopePctTotal >= 0 ? "+" : ""}${slopePctTotal.toFixed(1).replace(".", ",")} %</strong>, fiabilité statistique <strong>R² = ${r2.toFixed(2).replace(".", ",")}</strong>).`
        : `La direction récente reste encore hésitante ou en zigzag (fiabilité <strong>R² = ${r2.toFixed(2).replace(".", ",")}</strong>) : évitez de tirer une conclusion hâtive sur ce seul zoom.`;

      const s5 = macdHist >= 0 && last >= (lastMa || 0)
        ? `<strong>À retenir :</strong> tant que le cours tient au-dessus de <strong>${fmt(lastMa || sup)}</strong>, le scénario reste constructif avec un œil vers <strong>${fmt(res)}</strong> ; une cassure sous <strong>${fmt(sup)}</strong> inviterait à patienter.`
        : `<strong>À retenir :</strong> attendez un retour durable au-dessus de <strong>${fmt(lastMa || fib382)}</strong> pour confirmer une vraie reprise ; en dessous de <strong>${fmt(sup)}</strong>, la prudence s'impose.`;

      const summaryParagraph = `${s1} ${s2} ${s3} ${s4} ${s5}`;

      strip.innerHTML = `
        <div class="ta-strip-top-row">
          ${assetBadgeHtml}
          <span class="ta-verdict-badge ${verdictCls}">${verdict}</span>
          <span class="ta-conf-pill">Confluence : <strong>${confScore}/10</strong></span>
          <div class="ta-live-toggles">
            <button type="button" class="ta-live-pill${layers.sr ? " active" : ""}" data-tl="sr" title="Support & Résistance">S/R</button>
            <button type="button" class="ta-live-pill${layers.ma ? " active" : ""}" data-tl="ma" title="Moyenne Mobile">MM</button>
            <button type="button" class="ta-live-pill${layers.bb ? " active" : ""}" data-tl="bb" title="Bandes de Bollinger">Bollinger</button>
            <button type="button" class="ta-live-pill${layers.fibo ? " active" : ""}" data-tl="fibo" title="Fibonacci">Fibo</button>
            <button type="button" class="ta-live-pill${layers.trend ? " active" : ""}" data-tl="trend" title="Tendance auto">Tendance</button>
            <button type="button" class="ta-live-pill${layers.reg ? " active" : ""}" data-tl="reg" title="Régression linéaire">Régression</button>
            <button type="button" class="ta-live-pill${layers.events ? " active" : ""}" data-tl="events" title="Cercles points clés">🔍 Points</button>
            ${canCandle
              ? `<button type="button" class="ta-live-pill${layers.candle ? " active" : ""}" data-tl="candle" title="Bougies japonaises natives">🕯️ Bougies</button>`
              : `<button type="button" class="ta-live-pill" disabled title="Bougies natives dispo sur actions/indices Yahoo — utilisez « Chandeliers TV » pour la crypto" style="opacity:0.45;cursor:help;">🕯️ TV</button>`}
            <button type="button" class="ta-live-pill${showDetails ? " active" : ""}" id="ta-details-toggle-btn" title="Afficher/masquer les indicateurs techniques détaillés">${showDetails ? "▾ Masquer détails" : "▸ Détails maths"}</button>
          </div>
        </div>

        <div class="ta-plain-summary">
          <div class="ta-plain-kicker">📝 En clair — Ce qu'il faut retenir</div>
          <p>${summaryParagraph}</p>
          ${(() => {
            const mid = String(state?.selectedMacroId || "");
            const ySym = String(meta?.yahooSymbol || "").toUpperCase();
            let dcaBase = 0;
            let dcaUnit = "";
            let dcaExtra = "";
            let dcaLow = "";
            let dcaHigh = "";
            if (mid === "btc" || mid === "eth" || ySym === "BTC-EUR" || ySym === "ETH-EUR") {
              dcaBase = 25; dcaUnit = "€/sem"; dcaLow = "12–25"; dcaHigh = "30–40"; dcaExtra = "5 à 15 €";
            } else if (
              mid === "sp500" || mid === "etf_sp5" || mid === "etf_500" || ySym === "^GSPC" || ySym === "SP5.PA" ||
              mid === "msci" || mid === "etf_cw8" || mid === "etf_ewld" || mid === "etf_dcam" ||
              ySym === "CW8.PA" || ySym === "EWLD.PA" || ySym === "DCAM.PA" ||
              mid === "etf_aeem" || ySym === "AEEM.PA"
            ) {
              dcaBase = 1000; dcaUnit = "€/mois"; dcaLow = "500–1 000"; dcaHigh = "1 250–1 500"; dcaExtra = "250 à 500 €";
            }
            const hasCustom = dcaBase > 0;
            const fmtB = hasCustom ? `${dcaBase.toLocaleString("fr-FR")} ${dcaUnit}` : "";
            let dcaCls = "std";
            let dcaBadge = hasCustom ? `🟢 DCA normal : ${fmtB} (×1)` : "🟢 DCA normal (×1)";
            let dcaMsg = hasCustom
              ? `Conditions équilibrées : maintenez votre arbitrage habituel de ${fmtB}, ni plus ni moins.`
              : "Conditions équilibrées : gardez votre versement habituel (×1).";
            const isTooShortForDca = state?.period === "1J" || valid.length < 18;
            if (isTooShortForDca) {
              dcaCls = "sqz";
              dcaBadge = "ℹ️ Zoom trop court pour le DCA";
              dcaMsg = hasCustom && dcaBase === 25
                ? "Pour votre DCA crypto hebdomadaire (25 €/sem), utilisez plutôt le zoom 1M (ou 1S en complément)."
                : "Pour votre DCA ETF mensuel (le 10 du mois), utilisez plutôt le zoom 3M ou 6M (et 1AN pour la tendance de fond).";
            } else if (isSqueeze) {
              dcaCls = "sqz";
              dcaBadge = hasCustom ? `⚪ Squeeze : ${fmtB} strict (×1)` : "⚪ Squeeze : ×1 strict";
              dcaMsg = hasCustom
                ? `Volatilité comprimée avant un gros mouvement (sens inconnu) : restez strictement sur ${fmtB} sans parier.`
                : "Volatilité comprimée avant cassure : restez strictement sur votre mise habituelle sans parier.";
            } else if (rsi <= 32 || (posPct <= 20 && Number.isFinite(lastMa) && last < lastMa)) {
              dcaCls = "buy";
              dcaBadge = hasCustom ? `🔵 Repli : ${dcaHigh} ${dcaUnit} (×1,25–1,5)` : "🔵 Repli : ×1,25 à ×1,5";
              dcaMsg = hasCustom
                ? `Forte baisse (survente ou bas de canal) : moment statistiquement pertinent pour ajouter un extra de ${dcaExtra} (si réserve dispo) afin d'abaisser votre PRU.`
                : "Repli marqué près du support : moment statistiquement pertinent pour lisser progressivement votre PRU avec un petit renfort.";
            } else if (rsi >= 72 || (posPct >= 90 && Number.isFinite(lastMa) && last > lastMa)) {
              dcaCls = "warn";
              dcaBadge = hasCustom ? `🟡 Surchauffe : ${dcaLow} ${dcaUnit} max (×0,5–1)` : "🟡 Surchauffe : ×0,5 à ×1 max";
              dcaMsg = hasCustom
                ? `Hausse très rapide : aucun bonus ! Vous pouvez arbitrer seulement ${dcaLow.split("–")[0]} ${dcaUnit} et garder le reste en réserve pour le prochain repli.`
                : "Hausse très rapide : aucun bonus, vous pouvez garder une fraction en réserve pour le prochain repli.";
            }
            return `
              <div class="ta-dca-strip ${dcaCls}">
                <span class="ta-dca-badge">${dcaBadge}</span>
                <span class="ta-dca-msg">${dcaMsg} <em>(Règle mathématique — pas un conseil en investissement.)</em></span>
              </div>`;
          })()}
        </div>

        <div class="ta-details-collapse${showDetails ? "" : " hidden"}">
          <div class="ta-math-grid">
            <div class="ta-math-box">
              <strong>📊 MACD (12/26/9) <button type="button" class="pro-info-btn nsd-q" data-ta-term="macd">?</button></strong>
              <span>${macdCrossTxt} (hist. ${macdHist >= 0 ? "+" : ""}${macdHist.toFixed(dec > 2 ? 3 : 2).replace(".", ",")})</span>
            </div>
            <div class="ta-math-box ${rsiDivCls}">
              <strong>🧬 Divergence RSI <button type="button" class="pro-info-btn nsd-q" data-ta-term="rsidiv">?</button></strong>
              <span>${rsiDivTxt}</span>
            </div>
            <div class="ta-math-box">
              <strong>📐 Régression linéaire <button type="button" class="pro-info-btn nsd-q" data-ta-term="reg">?</button></strong>
              <span>Pente ${slopePctTotal >= 0 ? "+" : ""}${slopePctTotal.toFixed(1).replace(".", ",")} % sur ${nR} pts · R² = ${r2.toFixed(2).replace(".", ",")}</span>
            </div>
            ${mtfHtml ? `<div class="ta-math-box"><strong>⏱️ Multi-Timeframe <button type="button" class="pro-info-btn nsd-q" data-ta-term="mtf">?</button></strong><div class="ta-mtf-row">${mtfHtml}</div></div>` : ""}
          </div>
          <div class="ta-scenarios-row" style="margin-top:8px;">
            <div class="ta-scen bull">
              <strong>🟢 Scénario haussier :</strong>
              au-dessus de <strong>${fmt(Math.max(lastMa || last, fib382))}</strong> → objectifs <strong>${fmt(fib500)}</strong> puis <strong>${fmt(res)}</strong>.
            </div>
            <div class="ta-scen bear">
              <strong>🔴 Scénario baissier / Invalidation :</strong>
              cassure sous <strong>${fmt(sup)}</strong> → le rebond est invalidé, prudence.
            </div>
          </div>
          <div class="ta-legend-bar" style="margin-top:8px;">
            <span><i style="background:#10B981;"></i>Support</span>
            <span><i style="background:#EF4444;"></i>Résistance</span>
            <span><i style="background:#FACC15;"></i>MM${winSize}</span>
            <span><i style="background:#A78BFA;"></i>Bollinger (±2σ)</span>
            <span><i style="background:#F59E0B;"></i>Fibo</span>
            <span><i style="background:#38BDF8;"></i>Tendance auto</span>
            <span><i style="background:#F8FAFC;"></i>Régression</span>
            <button type="button" class="ta-live-term" data-ta-term="fibo" style="margin-left:auto;">? Fibo</button>
            <button type="button" class="ta-live-term" data-ta-term="bollinger">? Bollinger</button>
            <button type="button" class="ta-live-term" data-ta-term="rsi">? RSI</button>
          </div>
          <div class="ta-zoom-tip" style="margin-top:6px;">💡 ${zTip} <em>(Molette ou barre du bas pour zoomer.)</em></div>
        </div>
      `;
      const TERM_DEFS = {
        support: {
          title: "🟢 Support (plancher acheteur)",
          body: "Prix le plus bas de la période affichée. C'est une zone où les acheteurs ont stoppé la baisse et fait rebondir le cours.",
          tip: "Astuce : si un support casse nettement vers le bas avec volume, il devient souvent la nouvelle résistance.",
        },
        resist: {
          title: "🔴 Résistance (plafond vendeur)",
          body: "Prix le plus haut de la période affichée. Les vendeurs y prennent souvent leurs bénéfices, freinant la hausse.",
          tip: "Astuce : une cassure franche au-dessus d'une résistance majeure est appelée un « breakout ».",
        },
        mm: {
          title: "🟡 Moyenne Mobile (MM)",
          body: "Moyenne glissante des derniers points affichés. Elle lisse les variations brusques pour montrer la vraie direction de fond.",
          tip: "Repère : prix au-dessus = tendance soutenue · prix en dessous = phase de prudence ou consolidation.",
        },
        rsi: {
          title: "⚡ RSI (Relative Strength Index, 0 à 100)",
          body: "Compare la force moyenne des hausses récentes à celle des baisses récentes sur 14 périodes.",
          tip: "Repère : < 30 = survente (baisse exagérée) · 30–70 = zone neutre · > 70 = surachat (hausse rapide).",
        },
        macd: {
          title: "📊 MACD (12 / 26 / 9)",
          body: "Mesure l'accélération ou le freinage de la tendance en comparant une moyenne rapide (12) et une moyenne lente (26). L'histogramme montre l'écart avec la ligne de signal (9).",
          tip: "Lecture simple : histogramme positif = élan acheteur ; négatif = élan vendeur ; changement de signe = virage de dynamique.",
        },
        rsidiv: {
          title: "🧬 Divergence RSI",
          body: "Détecte un désaccord entre le prix et le RSI. Par exemple, si le prix fait un nouveau plus bas mais que le RSI remonte, les vendeurs s'essoufflent.",
          tip: "Signal d'alerte précoce très surveillé pour repérer la fin possible d'une baisse ou d'une hausse.",
        },
        reg: {
          title: "📐 Régression linéaire & R²",
          body: "Trace la droite statistique qui résume au mieux les derniers points. Le score R² (de 0 à 1) indique si les prix suivent vraiment cette droite ou évoluent en zigzag.",
          tip: "Repère : R² > 0,60 = tendance propre · R² < 0,30 = marché hésitant.",
        },
        mtf: {
          title: "⏱️ Confluence Multi-Timeframe",
          body: "Compare en un coup d'œil si l'actif est au-dessus (vert) ou sous (rouge) sa moyenne sur plusieurs échelles : 1J, 1S, 1M et 1AN.",
          tip: "Règle d'or : les signaux sont plus solides quand toutes les pastilles vont dans le même sens.",
        },
        fibo: {
          title: "📏 Retracements de Fibonacci (38,2 % / 50 % / 61,8 %)",
          body: "Après une forte hausse ou baisse, les prix retracent très souvent une fraction précise du mouvement précédent avant de repartir.",
          tip: "Les paliers 38,2 %, 50 % et surtout 61,8 % servent de repères surveillés par les gérants.",
        },
        bollinger: {
          title: "🎯 Bandes de Bollinger (±2σ)",
          body: "Deux enveloppes autour de la moyenne mobile qui s'écartent quand le marché s'agite et se resserrent quand il se calme.",
          tip: "Un fort resserrement (« squeeze ») précède souvent un mouvement brusque.",
        },
      };
      strip.querySelector("#ta-details-toggle-btn")?.addEventListener("click", () => {
        showDetails = !showDetails;
        applyOverlay();
      });
      strip.querySelectorAll("[data-ta-term]").forEach((tBtn) => {
        tBtn.addEventListener("click", () => {
          const info = TERM_DEFS[tBtn.dataset.taTerm];
          const pop = document.getElementById("pro-info-popover");
          if (!info || !pop) return;
          document.getElementById("pro-info-pop-title").textContent = info.title;
          document.getElementById("pro-info-pop-body").textContent = info.body;
          document.getElementById("pro-info-pop-tip").textContent = info.tip;
          pop.classList.remove("hidden");
        });
      });
      strip.querySelectorAll("[data-tl]").forEach((pBtn) => {
        pBtn.addEventListener("click", () => {
          const k = pBtn.dataset.tl;
          layers[k] = !layers[k];
          applyOverlay();
        });
      });
      strip.classList.remove("hidden");
    }
  };

  const setup = () => {
    const btn = document.getElementById("chart-ta-overlay-btn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      active = !active;
      btn.classList.toggle("active", active);
      applyOverlay();
    });

    // Réapplique proprement si l'utilisateur change de période ou d'actif pendant que Zones AT est actif
    document.addEventListener("click", (e) => {
      if (!active) return;
      if (e.target.closest?.(".period-btn[data-period], .macro-card, .watch-row-btn, .portfolio-card")) {
        setTimeout(() => { if (active) applyOverlay(); }, 650);
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();
