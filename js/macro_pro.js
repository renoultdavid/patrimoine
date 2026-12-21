// ==================== MACRO & BANQUES CENTRALES (FED / BCE) ====================
(function initCentralBanksPanel() {
  // Historique exact des taux directeurs (borne haute Fed Funds / taux de dépôt BCE)
  const FED_HISTORY = [
    { d: "2022-03", v: 0.50 }, { d: "2022-05", v: 1.00 }, { d: "2022-06", v: 1.75 },
    { d: "2022-07", v: 2.50 }, { d: "2022-09", v: 3.25 }, { d: "2022-11", v: 4.00 },
    { d: "2022-12", v: 4.50 }, { d: "2023-02", v: 4.75 }, { d: "2023-03", v: 5.00 },
    { d: "2023-05", v: 5.25 }, { d: "2023-07", v: 5.50 }, { d: "2024-09", v: 5.00 },
    { d: "2024-11", v: 4.75 }, { d: "2024-12", v: 4.50 }, { d: "2025-09", v: 4.25 },
    { d: "2025-10", v: 4.00 }, { d: "2025-12", v: 3.75 }, { d: "2026-09", v: 4.00 },
    { d: "2026-12", v: 4.25 },
  ];

  const BCE_HISTORY = [
    { d: "2022-03", v: -0.50 }, { d: "2022-07", v: 0.00 }, { d: "2022-09", v: 0.75 },
    { d: "2022-11", v: 1.50 }, { d: "2022-12", v: 2.00 }, { d: "2023-02", v: 2.50 },
    { d: "2023-03", v: 3.00 }, { d: "2023-05", v: 3.25 }, { d: "2023-06", v: 3.50 },
    { d: "2023-08", v: 3.75 }, { d: "2023-09", v: 4.00 }, { d: "2024-06", v: 3.75 },
    { d: "2024-09", v: 3.50 }, { d: "2024-10", v: 3.25 }, { d: "2024-12", v: 3.00 },
    { d: "2025-02", v: 2.75 }, { d: "2025-03", v: 2.50 }, { d: "2025-04", v: 2.25 },
    { d: "2025-06", v: 2.00 }, { d: "2026-06", v: 2.25 }, { d: "2026-09", v: 2.50 },
    { d: "2026-12", v: 2.75 },
  ];

  // Calendrier officiel 2027 (date de l'annonce)
  const FED_DATES_2027 = [
    "2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09",
    "2027-07-28", "2027-09-15", "2027-11-17",
  ];
  const BCE_DATES_2027 = [
    "2027-02-04", "2027-03-18", "2027-04-29", "2027-06-10",
    "2027-07-22", "2027-09-09", "2027-10-28", "2027-12-16",
  ];

  const getNextDateInfo = (isoList) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nextIso = isoList.find((s) => new Date(s + "T00:00:00") >= today) || isoList[isoList.length - 1];
    const dt = new Date(nextIso + "T00:00:00");
    const diffDays = Math.round((dt - today) / 86400000);
    const label = dt.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
    return {
      label,
      countdown: diffDays === 0 ? "Aujourd'hui" : diffDays > 0 ? `Dans ${diffDays} j` : "Passée",
    };
  };

  let cbChart = null;
  let tvCalLoaded = false;

  const renderChart = () => {
    const el = document.getElementById("cb-rates-chart");
    if (!el || typeof echarts === "undefined") return;
    if (!el.offsetWidth) return;

    const allDates = Array.from(
      new Set([...FED_HISTORY.map((x) => x.d), ...BCE_HISTORY.map((x) => x.d)])
    ).sort();

    const fillSeries = (hist) => {
      const map = new Map(hist.map((x) => [x.d, x.v]));
      let last = hist[0].v;
      return allDates.map((d) => {
        if (map.has(d)) last = map.get(d);
        return last;
      });
    };

    const fedVals = fillSeries(FED_HISTORY);
    const bceVals = fillSeries(BCE_HISTORY);

    if (!cbChart) cbChart = echarts.init(el);
    cbChart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        valueFormatter: (v) => `${Number(v).toFixed(2).replace(".", ",")} %`,
      },
      legend: {
        top: 2,
        textStyle: { color: "#CBD5E1", fontSize: 11.5 },
      },
      grid: { left: 46, right: 20, top: 38, bottom: 32 },
      xAxis: {
        type: "category",
        data: allDates,
        axisLabel: { color: "#94A3B8", fontSize: 10.5 },
        axisLine: { lineStyle: { color: "rgba(148,163,184,0.2)" } },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          color: "#94A3B8",
          fontSize: 10.5,
          formatter: (v) => `${v} %`,
        },
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      },
      series: [
        {
          name: "Fed (US — borne haute)",
          type: "line",
          step: "end",
          data: fedVals,
          symbolSize: 5,
          lineStyle: { color: "#38BDF8", width: 2.5 },
          itemStyle: { color: "#38BDF8" },
          areaStyle: { color: "rgba(56,189,248,0.08)" },
        },
        {
          name: "BCE (Zone Euro — dépôt)",
          type: "line",
          step: "end",
          data: bceVals,
          symbolSize: 5,
          lineStyle: { color: "#A78BFA", width: 2.5 },
          itemStyle: { color: "#A78BFA" },
          areaStyle: { color: "rgba(167,139,250,0.08)" },
        },
      ],
    });
    cbChart.resize();
  };

  const renderTvEconCalendar = () => {
    const container = document.getElementById("tv-econ-calendar-widget");
    if (!container || tvCalLoaded) return;
    tvCalLoaded = true;
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "tradingview-widget-container";
    wrap.style.cssText = "width:100%;height:100%;";
    const inner = document.createElement("div");
    inner.className = "tradingview-widget-container__widget";
    inner.style.cssText = "width:100%;height:100%;";
    wrap.appendChild(inner);
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-events.js";
    script.async = true;
    script.textContent = JSON.stringify({
      colorTheme: "dark",
      isTransparent: true,
      width: "100%",
      height: "100%",
      locale: "fr",
      importanceFilter: "0,1",
      countryFilter: "us,eu,fr,jp",
    });
    wrap.appendChild(script);
    container.appendChild(wrap);
  };

  const setup = () => {
    const grid = document.getElementById("cb-cards-grid");
    const decodeGrid = document.getElementById("cb-decode-grid");
    const calBtn = document.getElementById("toggle-tv-calendar-btn");
    const calWrap = document.getElementById("tv-econ-calendar-wrap");
    if (!grid) return;

    const fedNext = getNextDateInfo(FED_DATES_2027);
    const bceNext = getNextDateInfo(BCE_DATES_2027);

    grid.innerHTML = `
      <div class="cb-card fed">
        <div class="cb-card-top">
          <span class="cb-card-title">🇺🇸 Réserve fédérale (Fed)</span>
          <span class="cb-rate-pill">4,00 – 4,25 %</span>
        </div>
        <div class="cb-card-meta">
          <span class="cb-move-badge">▲ +0,25 pt (9 déc. 2026)</span>
          <span>2e hausse de l'année · vote 12–0</span>
        </div>
        <div class="cb-next-row">
          <span>Prochaine annonce FOMC : <strong>${fedNext.label}</strong> (20h FR)</span>
          <span class="cb-countdown">${fedNext.countdown}</span>
        </div>
      </div>

      <div class="cb-card bce">
        <div class="cb-card-top">
          <span class="cb-card-title">🇪🇺 Banque centrale européenne (BCE)</span>
          <span class="cb-rate-pill">2,75 %</span>
        </div>
        <div class="cb-card-meta">
          <span class="cb-move-badge">▲ +0,25 pt (17 déc. 2026)</span>
          <span>Taux de dépôt · 3e hausse 2026</span>
        </div>
        <div class="cb-next-row">
          <span>Prochaine décision BCE : <strong>${bceNext.label}</strong> (14h15 FR)</span>
          <span class="cb-countdown">${bceNext.countdown}</span>
        </div>
      </div>
    `;

    if (decodeGrid) {
      decodeGrid.innerHTML = `
        <div class="cb-decode-card">
          <strong>🏦 Taux directeurs (Fed/BCE)</strong>
          <p>Hausse = crédit plus cher → pression sur les actions de croissance (Tech, Crypto). Baisse = soutien aux ETF actions et à l'or.</p>
        </div>
        <div class="cb-decode-card">
          <strong>🔥 Inflation (CPI / PCE)</strong>
          <p>Plus élevée qu'attendu = crainte de nouvelles hausses de taux (baisse bourse). En repli = soulagement et hausse du S&amp;P 500.</p>
        </div>
        <div class="cb-decode-card">
          <strong>📈 Taux US 10 ans</strong>
          <p>La boussole mondiale. S'il monte brutalement, les obligations deviennent plus attractives et concurrencent vos ETF actions.</p>
        </div>
        <div class="cb-decode-card">
          <strong>🛢️ Brent &amp; Indice VIX</strong>
          <p>Pétrole en hausse = risque d'inflation (et taux plus hauts). VIX &gt; 25 = nervosité forte, souvent des points d'entrée long terme.</p>
        </div>
      `;
    }

    calBtn?.addEventListener("click", () => {
      const hidden = calWrap?.classList.toggle("hidden");
      calBtn.classList.toggle("active", !hidden);
      if (!hidden) renderTvEconCalendar();
    });

    // Redimensionne / dessine quand on ouvre l'onglet Marchés & Indices
    document.getElementById("tab-btn-indices")?.addEventListener("click", () => {
      setTimeout(renderChart, 120);
    });
    window.addEventListener("resize", () => {
      if (cbChart) cbChart.resize();
    });
    setTimeout(renderChart, 300);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


// ==================== MACRO PRO TOOLS : RÉGIME, FRISE, CORRÉLATIONS & LEXIQUE ====================
(function initMacroProTools() {
  const KEY_EVENTS = [
    { date: "2027-01-08", type: "data", title: "Emploi US (NFP)", sub: "Créations d'emplois & chômage" },
    { date: "2027-01-13", type: "data", title: "Inflation US (CPI)", sub: "Indice prix à la consommation" },
    { date: "2027-01-27", type: "fed",  title: "🇺🇸 Décision Fed", sub: "FOMC — 20h00 FR" },
    { date: "2027-01-28", type: "earn", title: "Résultats Big Tech", sub: "MSFT / META / TSLA (est.)" },
    { date: "2027-01-29", type: "earn", title: "Résultats Apple", sub: "AAPL T4 (est. après clôture)" },
    { date: "2027-02-04", type: "bce",  title: "🇪🇺 Décision BCE", sub: "Taux de dépôt — 14h15 FR" },
    { date: "2027-02-24", type: "earn", title: "Résultats Nvidia", sub: "NVDA (est. après clôture)" },
    { date: "2027-03-17", type: "fed",  title: "🇺🇸 Fed + Dot Plot", sub: "Projections de taux 2027" },
    { date: "2027-03-18", type: "bce",  title: "🇪🇺 Décision BCE", sub: "Projections staff zone euro" },
  ];

  const GLOSSARY_TERMS = [
    { term: "Hawkish (Faucon)", def: "Banque centrale restrictive : priorité contre l'inflation, taux élevés plus longtemps.", impact: "Souvent baissier pour la tech & la crypto." },
    { term: "Dovish (Colombe)", def: "Banque centrale accommodante : prête à baisser les taux pour soutenir l'économie.", impact: "Généralement haussier pour les ETF actions." },
    { term: "Beat / Miss", def: "Résultats trimestriels supérieurs (Beat) ou inférieurs (Miss) aux attentes des analystes.", impact: "Déclenche souvent de forts mouvements à l'ouverture." },
    { term: "Guidance", def: "Prévisions annoncées par la direction pour les prochains trimestres (CA, marges).", impact: "Parfois plus importante que les chiffres passés." },
    { term: "Soft Landing", def: "Atterrissage en douceur : l'inflation baisse sans provoquer de récession.", impact: "Scénario idéal pour le S&P 500 et le MSCI World." },
    { term: "CPI / PCE", def: "Indices d'inflation US (PCE est l'indicateur favori de la Fed).", impact: "S'il surprend à la hausse, les taux US montent." },
    { term: "NFP (Emploi US)", def: "Rapport mensuel sur les créations d'emplois non agricoles aux États-Unis.", impact: "Mesure la santé du marché du travail US." },
    { term: "PER (P/E Ratio)", def: "Prix de l'action divisé par son bénéfice annuel. Mesure si une valeur est chère.", impact: "Élevé (>25) sur les valeurs de croissance US." },
    { term: "QT / QE", def: "Quantitative Tightening (retrait de liquidités) vs Easing (injection de liquidités).", impact: "La liquidité mondiale tire souvent les marchés." },
    { term: "Courbe inversée", def: "Quand le taux court (2 ans) dépasse le taux long (10 ans).", impact: "Signal historique de ralentissement économique." },
  ];

  const CORR_ASSETS = [
    { key: "sp500", symbol: "^GSPC", name: "S&P 500", color: "#38BDF8" },
    { key: "us10y", symbol: "^TNX",  name: "Taux US 10 ans", color: "#F59E0B" },
    { key: "brent", symbol: "BZ=F",  name: "Brent", color: "#A78BFA" },
    { key: "gold",  symbol: "GC=F",  name: "Or", color: "#FACC15" },
    { key: "btc",   symbol: "BTC-EUR", name: "Bitcoin", color: "#10B981" },
  ];

  let corrPeriod = "6M";
  let corrChart = null;
  let corrLoading = false;

  const updateMarketRegime = () => {
    const badge = document.getElementById("market-regime-badge");
    if (!badge) return;

    const vixPts = state.relayCache?.["^VIX_1d"] || state.relayCache?.["^VIX_5d"] || state.macroHistoryCache?.["vix_1J"] || [];
    const vixVal = vixPts.length ? vixPts[vixPts.length - 1].value : NaN;

    const spPts = state.relayCache?.["^GSPC_1d"] || state.relayCache?.["^GSPC_5d"] || state.macroHistoryCache?.["sp500_1J"] || [];
    const spPrev = state.relayPrevClose?.["^GSPC"] ?? (spPts.length >= 2 ? spPts[0].value : NaN);
    const spLast = spPts.length ? spPts[spPts.length - 1].value : NaN;
    const spPct = Number.isFinite(spPrev) && spPrev > 0 && Number.isFinite(spLast) ? ((spLast - spPrev) / spPrev) * 100 : NaN;

    const tnxPts = state.relayCache?.["^TNX_1d"] || state.relayCache?.["^TNX_5d"] || state.macroHistoryCache?.["us10y_1J"] || [];
    const tnxVal = tnxPts.length ? tnxPts[tnxPts.length - 1].value : NaN;

    if (!Number.isFinite(vixVal)) {
      badge.textContent = "Régime : en attente";
      badge.className = "regime-badge";
      return;
    }

    let score = 0;
    if (vixVal < 16) score += 2;
    else if (vixVal < 20) score += 1;
    else if (vixVal > 28) score -= 2;
    else if (vixVal > 22) score -= 1;

    if (Number.isFinite(spPct)) {
      if (spPct > 0.5) score += 1;
      else if (spPct < -1) score -= 1;
    }
    if (Number.isFinite(tnxVal)) {
      if (tnxVal < 4.2) score += 1;
      else if (tnxVal > 4.9) score -= 1;
    }

    let label = "Équilibré";
    let cls = "neutral";
    let icon = "●";
    if (score >= 3) { label = "Risk-On"; cls = "risk-on"; icon = "🟢"; }
    else if (score >= 1) { label = "Favorable"; cls = "risk-on"; icon = "🟢"; }
    else if (score <= -2) { label = "Stress"; cls = "stress"; icon = "🔴"; }
    else if (score < 0) { label = "Prudence"; cls = "caution"; icon = "🟠"; }

    badge.textContent = `${icon} Régime : ${label} (VIX ${vixVal.toFixed(1).replace(".", ",")})`;
    badge.className = `regime-badge ${cls}`;
    const spTxt = Number.isFinite(spPct) ? `${spPct >= 0 ? "+" : ""}${spPct.toFixed(2)}%` : "—";
    const tnxTxt = Number.isFinite(tnxVal) ? `${tnxVal.toFixed(2)}%` : "—";
    badge.title = `Synthèse temps réel — VIX : ${vixVal.toFixed(2)} | S&P 500 : ${spTxt} | Taux US 10 ans : ${tnxTxt}`;
  };

  const renderTimeline = () => {
    const strip = document.getElementById("macro-timeline-strip");
    if (!strip) return;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const upcoming = KEY_EVENTS
      .map((ev) => {
        const dt = new Date(ev.date + "T00:00:00");
        const days = Math.round((dt - today) / 86400000);
        return { ...ev, dt, days };
      })
      .filter((ev) => ev.days >= 0)
      .sort((a, b) => a.dt - b.dt);

    strip.innerHTML = upcoming
      .map((ev) => {
        const dStr = ev.dt.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
        const cd = ev.days === 0 ? "Aujourd'hui" : `J-${ev.days}`;
        return `
          <div class="macro-tl-item ${ev.type}">
            <div class="macro-tl-date"><span>${dStr}</span><strong>${cd}</strong></div>
            <div class="macro-tl-title">${escapeHtml(ev.title)}</div>
            <div class="macro-tl-sub">${escapeHtml(ev.sub)}</div>
          </div>`;
      })
      .join("");
  };

  const renderGlossary = (filter = "") => {
    const grid = document.getElementById("macro-glossary-grid");
    if (!grid) return;
    const q = filter.trim().toLowerCase();
    const rows = q
      ? GLOSSARY_TERMS.filter(
          (g) =>
            g.term.toLowerCase().includes(q) ||
            g.def.toLowerCase().includes(q) ||
            g.impact.toLowerCase().includes(q)
        )
      : GLOSSARY_TERMS;
    grid.innerHTML = rows
      .map(
        (g) => `
        <div class="macro-gloss-card">
          <strong>${escapeHtml(g.term)}</strong>
          <p>${escapeHtml(g.def)}</p>
          <small>↳ ${escapeHtml(g.impact)}</small>
        </div>`
      )
      .join("");
  };

  const periodToYahoo = { "1M": "1mo", "6M": "6mo", "1AN": "1y" };

  const renderCorrelations = async () => {
    const el = document.getElementById("corr-chart");
    if (!el || typeof echarts === "undefined" || !el.offsetWidth || corrLoading) return;
    if (typeof fetchRelayChart !== "function") return;

    corrLoading = true;
    const yRange = periodToYahoo[corrPeriod] || "6mo";
    try {
      const results = await Promise.all(
        CORR_ASSETS.map(async (asset) => {
          try {
            const pts = await fetchRelayChart(asset.symbol, yRange);
            return { asset, pts: Array.isArray(pts) ? pts : [] };
          } catch (_e) {
            return { asset, pts: [] };
          }
        })
      );

      // Union de dates (YYYY-MM-DD)
      const dateSet = new Set();
      const seriesMaps = results.map(({ asset, pts }) => {
        const m = new Map();
        pts.forEach((p) => {
          if (!p || !Number.isFinite(p.value) || p.value <= 0) return;
          const dt = p.dateObj instanceof Date
            ? p.dateObj
            : new Date(typeof p.ts === "number" ? (p.ts < 1e12 ? p.ts * 1000 : p.ts) : (p.time || p.date));
          if (!dt || Number.isNaN(dt.getTime())) return;
          const d = dt.toISOString().slice(0, 10);
          if (d) {
            m.set(d, p.value);
            dateSet.add(d);
          }
        });
        return { asset, map: m };
      });

      const dates = Array.from(dateSet).sort();
      if (!dates.length) return;

      const series = seriesMaps
        .map(({ asset, map }) => {
          let last = null;
          let base = null;
          const vals = dates.map((d) => {
            if (map.has(d)) last = map.get(d);
            if (last !== null && base === null) base = last;
            if (last === null || base === null || base === 0) return null;
            return Number(((last / base) * 100).toFixed(2));
          });
          if (base === null) return null;
          return {
            name: asset.name,
            type: "line",
            showSymbol: false,
            smooth: true,
            data: vals,
            lineStyle: { width: 2, color: asset.color },
            itemStyle: { color: asset.color },
            endLabel: {
              show: true,
              formatter: (params) => {
                const v = Number(params.value);
                if (!Number.isFinite(v)) return "";
                const delta = v - 100;
                return `${asset.name} ${delta >= 0 ? "+" : ""}${delta.toFixed(1).replace(".", ",")}%`;
              },
              color: asset.color,
              fontSize: 10.5,
              fontWeight: 700,
              fontFamily: "JetBrains Mono, monospace",
              distance: 6,
            },
            labelLayout: { moveOverlap: "shiftY" },
          };
        })
        .filter(Boolean);

      if (series.length) {
        series[0].markLine = {
          silent: true,
          symbol: "none",
          lineStyle: { color: "rgba(248, 250, 252, 0.42)", type: "dashed", width: 1.2 },
          label: {
            show: true,
            position: "insideStartTop",
            formatter: "Base 100 (départ)",
            color: "#CBD5E1",
            fontSize: 10,
            fontFamily: "JetBrains Mono, monospace",
          },
          data: [{ yAxis: 100 }],
        };
      }

      if (!corrChart) corrChart = echarts.init(el);
      corrChart.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          backgroundColor: "rgba(11,15,24,0.95)",
          borderColor: "rgba(148,163,184,0.28)",
          textStyle: { color: "#F8FAFC", fontSize: 11.5 },
          valueFormatter: (v) =>
            v == null ? "—" : `${Number(v).toFixed(1).replace(".", ",")} (${v >= 100 ? "+" : ""}${(v - 100).toFixed(1).replace(".", ",")} %)`,
        },
        legend: { top: 0, textStyle: { color: "#CBD5E1", fontSize: 11 } },
        grid: { left: 46, right: 138, top: 34, bottom: 28 },
        xAxis: {
          type: "category",
          data: dates.map((d) => d.slice(5).split("-").reverse().join("/")),
          axisLabel: { color: "#94A3B8", fontSize: 10 },
          axisLine: { lineStyle: { color: "rgba(148,163,184,0.2)" } },
        },
        yAxis: {
          type: "value",
          scale: true,
          axisLabel: { color: "#94A3B8", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
        },
        series,
      }, true);
      corrChart.resize();
    } finally {
      corrLoading = false;
    }
  };

  const setup = () => {
    renderTimeline();
    renderGlossary("");
    updateMarketRegime();
    setInterval(updateMarketRegime, 10000);

    document.getElementById("macro-glossary-search")?.addEventListener("input", (e) => {
      renderGlossary(e.target.value);
    });

    document.querySelectorAll("[data-corr-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        corrPeriod = btn.dataset.corrPeriod;
        document.querySelectorAll("[data-corr-period]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        renderCorrelations();
      });
    });

    document.getElementById("tab-btn-indices")?.addEventListener("click", () => {
      updateMarketRegime();
      setTimeout(renderCorrelations, 180);
    });

    window.addEventListener("resize", () => {
      if (corrChart) corrChart.resize();
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


// ==================== LABORATOIRE D'ANALYSE PRO (7 GRAPHIQUES + BOUTONS ?) ====================
(function initProLabCharts() {
  const INFO_TEXTS = {
    drawdown: {
      title: "📉 Courbe de Drawdown (chutes depuis l'ATH)",
      body: "Mesure à chaque date l'écart en % entre le cours et son plus haut historique atteint jusque-là (0 % = record battu). Plus la zone rouge descend bas, plus la baisse a été profonde et douloureuse.",
      tip: "Astuce : comparez la profondeur des creux (ex. -20 % vs -50 %) et la durée nécessaire pour revenir à 0 %. C'est le meilleur juge de votre tolérance au risque.",
    },
    seasonality: {
      title: "📆 Saisonnalité mensuelle (moyenne 5 ans)",
      body: "Calcule la performance moyenne de chaque mois (de janvier à décembre) sur les 5 dernières années. Permet de repérer les mois historiquement porteurs (barres vertes) ou plus mous (barres rouges).",
      tip: "Attention : la saisonnalité est une tendance statistique passée, pas une garantie. Elle sert surtout à ne pas paniquer lors d'un mois creux classique (ex. septembre).",
    },
    matrix: {
      title: "🧮 Matrice de corrélation (-1 à +1)",
      body: "Mesure mathématiquement si deux actifs bougent ensemble sur 1 an : +1,00 = évoluent parfaitement dans le même sens ; 0,00 = indépendants ; -1,00 = évoluent en sens inverse.",
      tip: "Pour bien diversifier, recherchez des cases grises ou rouges (proches de 0 ou négatives) : quand un actif chute, l'autre amortit le choc.",
    },
    mm200: {
      title: "📏 Distance à la moyenne mobile 200 j (MM200)",
      body: "La MM200 est la moyenne des 200 derniers jours de bourse (environ 10 mois). Au-dessus (vert) = tendance de fond haussière ; en dessous (rouge) = tendance fragile ou correction.",
      tip: "Astuce DCA : quand un ETF solide (S&P 500, MSCI World) revient près ou sous sa MM200, c'est souvent une zone intéressante pour les achats long terme.",
    },
    ratio: {
      title: "⚔️ Ratio de force relative",
      body: "Divise le prix de l'actif de gauche par celui de droite (normalisé en Base 100). Quand la courbe monte, l'actif de gauche surperforme ; quand elle baisse, c'est l'actif de droite qui domine.",
      tip: "Idéal pour voir en 1 seconde si l'Or bat actuellement le S&P 500, si le Bitcoin surperforme Wall Street, ou si les USA dominent le reste du monde.",
    },
    sector: {
      title: "🧩 X-Ray Sectoriel de vos ETF",
      body: "Estime votre exposition réelle par secteur d'activité (Tech, Finance, Santé, Industrie…) en croisant le poids exact de vos ETF en portefeuille (MSCI World, S&P 500, Émergents, Or).",
      tip: "Permet de repérer une éventuelle sur-exposition (souvent la Tech entre 25 % et 35 % avec S&P 500 + MSCI World).",
    },
    spread: {
      title: "🌡️ Pente des taux US (10 ans − 3 mois)",
      body: "Différence entre le rendement des obligations US à 10 ans (^TNX) et à 3 mois (^IRX). Normalement positive (le long terme rapporte plus). Quand elle passe sous 0 (zone rouge), la courbe est « inversée ».",
      tip: "Historiquement, l'inversion signale une politique monétaire très restrictive ; le retour au-dessus de 0 accompagne souvent les grands virages économiques.",
    },
    realrate: {
      title: "⚖️ Taux réel US 10 ans (ce que l'obligation rapporte vraiment)",
      body: "Si un placement « sans risque » (obligation US 10 ans) rapporte 4,5 % mais que l'inflation attendue est de 2,35 %, votre gain réel de pouvoir d'achat n'est que de +2,15 %. C'est ce chiffre que regardent les gérants pour décider entre cash/obligations, Tech et Or.",
      tip: "En clair : > +2 % = le sans-risque est très rémunérateur (pression sur la Tech et l'Or) · 0 % à +1,5 % = zone neutre · < 0 % = l'inflation grignote l'argent qui dort (très favorable aux Actions, à l'Or et à l'Immobilier).",
    },
  };

  let initialized = false;
  let charts = {};

  const makeDateKey = (p) => {
    const dt = p?.dateObj instanceof Date
      ? p.dateObj
      : new Date(typeof p?.ts === "number" ? (p.ts < 1e12 ? p.ts * 1000 : p.ts) : 0);
    if (!dt || Number.isNaN(dt.getTime())) return null;
    return dt.toISOString().slice(0, 10);
  };

  const getChart = (id) => {
    const el = document.getElementById(id);
    if (!el || typeof echarts === "undefined" || !el.offsetWidth) return null;
    if (!charts[id]) charts[id] = echarts.init(el);
    return charts[id];
  };

  // 1. Drawdown
  const renderDrawdown = async () => {
    const sym = document.getElementById("pro-dd-select")?.value || "^GSPC";
    const ch = getChart("pro-dd-chart");
    if (!ch || typeof fetchRelayChart !== "function") return;
    const pts = await fetchRelayChart(sym, "5y").catch(() => []);
    if (!pts.length) return;
    let peak = -Infinity;
    const dates = [];
    const dds = [];
    pts.forEach((p) => {
      if (!Number.isFinite(p.value) || p.value <= 0) return;
      if (p.value > peak) peak = p.value;
      const dd = ((p.value - peak) / peak) * 100;
      const k = makeDateKey(p);
      if (k) { dates.push(k); dds.push(Number(dd.toFixed(2))); }
    });
    ch.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 11.5 },
        valueFormatter: (v) => `${Number(v).toFixed(2).replace(".", ",")} %`,
      },
      grid: { left: 46, right: 14, top: 18, bottom: 26 },
      xAxis: {
        type: "category",
        data: dates.map((d) => d.slice(2, 7)),
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        max: 0,
        axisLabel: { color: "#94A3B8", fontSize: 10, formatter: (v) => `${v}%` },
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      },
      series: [{
        type: "line",
        showSymbol: false,
        data: dds,
        lineStyle: { color: "#EF4444", width: 1.8 },
        areaStyle: { color: "rgba(239,68,68,0.22)" },
      }],
    }, true);
    ch.resize();
  };

  // 2. Saisonnalité mensuelle
  const renderSeasonality = async () => {
    const sym = document.getElementById("pro-seas-select")?.value || "^GSPC";
    const ch = getChart("pro-seas-chart");
    if (!ch || typeof fetchRelayChart !== "function") return;
    const pts = await fetchRelayChart(sym, "5y").catch(() => []);
    if (!pts.length) return;
    // Regroupe le dernier cours de chaque mois (YYYY-MM)
    const monthEnd = new Map();
    pts.forEach((p) => {
      if (!Number.isFinite(p.value) || p.value <= 0) return;
      const k = makeDateKey(p);
      if (k) monthEnd.set(k.slice(0, 7), p.value);
    });
    const keys = Array.from(monthEnd.keys()).sort();
    const buckets = Array.from({ length: 12 }, () => []);
    for (let i = 1; i < keys.length; i++) {
      const prev = monthEnd.get(keys[i - 1]);
      const curr = monthEnd.get(keys[i]);
      const mIdx = Number(keys[i].slice(5, 7)) - 1;
      if (prev > 0 && Number.isFinite(curr) && mIdx >= 0 && mIdx < 12) {
        buckets[mIdx].push(((curr - prev) / prev) * 100);
      }
    }
    const avgs = buckets.map((arr) =>
      arr.length ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(2)) : 0
    );
    const labels = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];
    ch.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 11.5 },
        valueFormatter: (v) => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2).replace(".", ",")} %`,
      },
      grid: { left: 42, right: 12, top: 18, bottom: 26 },
      xAxis: { type: "category", data: labels, axisLabel: { color: "#94A3B8", fontSize: 10 } },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 10, formatter: (v) => `${v}%` },
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      },
      series: [{
        type: "bar",
        barWidth: "60%",
        data: avgs.map((v) => ({
          value: v,
          itemStyle: {
            color: v >= 0 ? "#10B981" : "#EF4444",
            borderRadius: v >= 0 ? [5, 5, 0, 0] : [0, 0, 5, 5],
          },
        })),
      }],
    }, true);
    ch.resize();
  };

  // 3. Matrice de corrélation (Pearson sur rendements journaliers)
  const pearson = (xs, ys) => {
    const n = xs.length;
    if (n < 10) return NaN;
    const mx = xs.reduce((s, v) => s + v, 0) / n;
    const my = ys.reduce((s, v) => s + v, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a = xs[i] - mx, b = ys[i] - my;
      num += a * b; dx += a * a; dy += b * b;
    }
    const den = Math.sqrt(dx * dy);
    return den > 0 ? num / den : NaN;
  };

  const renderMatrix = async () => {
    const wrap = document.getElementById("pro-corr-matrix");
    if (!wrap || typeof fetchRelayChart !== "function") return;
    const assets = [
      { label: "S&P", sym: "^GSPC" },
      { label: "Or", sym: "GC=F" },
      { label: "Brent", sym: "BZ=F" },
      { label: "US10Y", sym: "^TNX" },
      { label: "BTC", sym: "BTC-EUR" },
    ];
    const maps = await Promise.all(
      assets.map(async (a) => {
        const pts = await fetchRelayChart(a.sym, "1y").catch(() => []);
        const m = new Map();
        pts.forEach((p) => {
          const k = makeDateKey(p);
          if (k && Number.isFinite(p.value) && p.value > 0) m.set(k, p.value);
        });
        return m;
      })
    );
    const cellBg = (r) => {
      if (!Number.isFinite(r)) return "rgba(30,41,59,0.5)";
      const a = Math.min(0.85, Math.abs(r) * 0.78 + 0.1);
      return r >= 0 ? `rgba(16,185,129,${a.toFixed(2)})` : `rgba(239,68,68,${a.toFixed(2)})`;
    };
    const head = `<tr><th></th>${assets.map((a) => `<th>${a.label}</th>`).join("")}</tr>`;
    const body = assets.map((a, i) => {
      const tds = assets.map((b, j) => {
        if (i === j) return `<td style="background:rgba(56,189,248,0.22);">1,00</td>`;
        const dates = Array.from(maps[i].keys()).filter((d) => maps[j].has(d)).sort();
        const rx = [], ry = [];
        for (let k = 1; k < dates.length; k++) {
          const x0 = maps[i].get(dates[k - 1]), x1 = maps[i].get(dates[k]);
          const y0 = maps[j].get(dates[k - 1]), y1 = maps[j].get(dates[k]);
          if (x0 > 0 && y0 > 0) {
            rx.push((x1 - x0) / x0);
            ry.push((y1 - y0) / y0);
          }
        }
        const r = pearson(rx, ry);
        return `<td style="background:${cellBg(r)};" title="${a.label} ↔ ${b.label}">${Number.isFinite(r) ? r.toFixed(2).replace(".", ",") : "—"}</td>`;
      }).join("");
      return `<tr><th class="row-lbl">${a.label}</th>${tds}</tr>`;
    }).join("");
    wrap.innerHTML = `<table class="pro-matrix-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  };

  // 4. Distance à la MM200
  const renderMm200 = async () => {
    const list = document.getElementById("pro-mm200-list");
    if (!list || typeof fetchRelayChart !== "function") return;
    const targets = [
      { label: "S&P 500", sym: "^GSPC" },
      { label: "MSCI World", sym: "CW8.PA" },
      { label: "Nikkei 225", sym: "^N225" },
      { label: "Or", sym: "GC=F" },
      { label: "Bitcoin", sym: "BTC-EUR" },
      { label: "Ethereum", sym: "ETH-EUR" },
      { label: "Apple", sym: "AAPL" },
      { label: "Nvidia", sym: "NVDA" },
      { label: "Microsoft", sym: "MSFT" },
    ];
    const rows = await Promise.all(
      targets.map(async (t) => {
        const pts = await fetchRelayChart(t.sym, "1y").catch(() => []);
        const vals = pts.map((p) => p.value).filter((v) => Number.isFinite(v) && v > 0);
        if (vals.length < 100) return null;
        const win = vals.slice(-200);
        const mm200 = win.reduce((s, v) => s + v, 0) / win.length;
        const last = vals[vals.length - 1];
        const dist = ((last - mm200) / mm200) * 100;
        return { label: t.label, dist };
      })
    );
    list.innerHTML = rows
      .filter(Boolean)
      .map((r) => {
        const clamped = Math.min(30, Math.abs(r.dist));
        const widthPct = (clamped / 30) * 50;
        const leftPct = r.dist >= 0 ? 50 : 50 - widthPct;
        const col = r.dist > 1 ? "#10B981" : r.dist < -1 ? "#EF4444" : "#94A3B8";
        const pillCls = r.dist > 1 ? "bull" : r.dist < -1 ? "bear" : "flat";
        const pillTxt = r.dist > 1 ? "Haussier" : r.dist < -1 ? "Sous MM200" : "Zone neutre";
        return `
          <div class="pro-mm200-row">
            <span class="pro-mm200-name">${r.label}</span>
            <div class="pro-mm200-track">
              <div class="pro-mm200-mid"></div>
              <div class="pro-mm200-bar" style="left:${leftPct}%;width:${widthPct}%;background:${col};"></div>
            </div>
            <span class="pro-mm200-dist" style="color:${col};">${r.dist >= 0 ? "+" : ""}${r.dist.toFixed(1).replace(".", ",")} %</span>
            <span class="pro-mm200-pill ${pillCls}">${pillTxt}</span>
          </div>`;
      })
      .join("");
  };

  // 5. Ratio de force relative
  const renderRatio = async () => {
    const mode = document.getElementById("pro-ratio-select")?.value || "gold_sp";
    const ch = getChart("pro-ratio-chart");
    if (!ch || typeof fetchRelayChart !== "function") return;
    const pairs = {
      gold_sp: ["GC=F", "^GSPC", "Or / S&P 500"],
      btc_sp: ["BTC-EUR", "^GSPC", "Bitcoin / S&P 500"],
      sp_msci: ["^GSPC", "CW8.PA", "S&P 500 / MSCI World"],
    };
    const [symA, symB, label] = pairs[mode] || pairs.gold_sp;
    const [ptsA, ptsB] = await Promise.all([
      fetchRelayChart(symA, "1y").catch(() => []),
      fetchRelayChart(symB, "1y").catch(() => []),
    ]);
    const mapA = new Map(), mapB = new Map();
    ptsA.forEach((p) => { const k = makeDateKey(p); if (k && p.value > 0) mapA.set(k, p.value); });
    ptsB.forEach((p) => { const k = makeDateKey(p); if (k && p.value > 0) mapB.set(k, p.value); });
    const dates = Array.from(mapA.keys()).filter((d) => mapB.has(d)).sort();
    if (!dates.length) return;
    const raw = dates.map((d) => mapA.get(d) / mapB.get(d));
    const base = raw[0] || 1;
    const vals = raw.map((x) => Number(((x / base) * 100).toFixed(2)));
    const isUp = vals[vals.length - 1] >= 100;
    ch.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 11.5 },
        valueFormatter: (v) => `${Number(v).toFixed(1).replace(".", ",")} (${v >= 100 ? "+" : ""}${(v - 100).toFixed(1).replace(".", ",")} %)`,
      },
      grid: { left: 44, right: 14, top: 18, bottom: 26 },
      xAxis: { type: "category", data: dates.map((d) => d.slice(5).split("-").reverse().join("/")), axisLabel: { color: "#94A3B8", fontSize: 10 } },
      yAxis: { type: "value", scale: true, axisLabel: { color: "#94A3B8", fontSize: 10 }, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } } },
      series: [{
        name: label,
        type: "line",
        showSymbol: false,
        smooth: true,
        data: vals,
        lineStyle: { color: isUp ? "#10B981" : "#F59E0B", width: 2.2 },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: "rgba(248,250,252,0.35)", type: "dashed" },
          data: [{ yAxis: 100 }],
        },
      }],
    }, true);
    ch.resize();
  };

  // 6. X-Ray Sectoriel (pondération réelle approximative sur vos ETF)
  const renderSectors = () => {
    const ch = getChart("pro-sector-chart");
    if (!ch) return;
    // Répartition sectorielle réaliste des 3 grandes poches ETF + Or
    const etfRows = Array.isArray(state?.bourseSummary) ? state.bourseSummary : [];
    let wWorld = 0, wSp = 0, wEm = 0, wGold = 0;
    etfRows.forEach((r) => {
      const nm = String(r.name || "").toLowerCase();
      const val = Number(r.value || 0);
      if (!val || val <= 0) return;
      if (nm.includes("cw8") || nm.includes("ewld") || nm.includes("dcam") || nm.includes("world")) wWorld += val;
      else if (nm.includes("sp5") || nm.includes("s&p")) wSp += val;
      else if (nm.includes("aeem") || nm.includes("émerg") || nm.includes("emerg")) wEm += val;
      else if (nm.includes("gold") || nm.includes("or")) wGold += val;
    });
    const total = wWorld + wSp + wEm + wGold;
    const pW = total > 0 ? wWorld / total : 0.45;
    const pS = total > 0 ? wSp / total : 0.42;
    const pE = total > 0 ? wEm / total : 0.12;
    const pG = total > 0 ? wGold / total : 0.01;

    const mix = {
      "Technologie":   pW * 26 + pS * 32 + pE * 24,
      "Finance":       pW * 16 + pS * 13 + pE * 23,
      "Santé":         pW * 12 + pS * 11 + pE * 4,
      "Industrie":     pW * 11 + pS * 8  + pE * 7,
      "Consommation":  pW * 16 + pS * 16 + pE * 18,
      "Communication": pW * 8  + pS * 9  + pE * 9,
      "Énergie / Mat.":pW * 7  + pS * 6  + pE * 12,
      "Or & Autres":   pW * 4  + pS * 5  + pE * 3 + pG * 100,
    };
    const data = Object.entries(mix)
      .map(([name, val]) => ({ name, value: Number(val.toFixed(1)) }))
      .sort((a, b) => b.value - a.value);

    ch.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 11.5 },
        formatter: "{b} : <strong>{c} %</strong>",
      },
      legend: { orient: "vertical", right: 4, top: "center", textStyle: { color: "#CBD5E1", fontSize: 10.5 } },
      series: [{
        type: "pie",
        radius: ["48%", "78%"],
        center: ["36%", "50%"],
        label: { show: false },
        itemStyle: { borderRadius: 4, borderColor: "#0B0F17", borderWidth: 2 },
        color: ["#38BDF8", "#A78BFA", "#10B981", "#F59E0B", "#FB7185", "#60A5FA", "#F97316", "#FACC15"],
        data,
      }],
    }, true);
    ch.resize();
  };

  // 7. Pente des taux US (10 ans − 3 mois)
  const renderSpread = async () => {
    const ch = getChart("pro-spread-chart");
    const badge = document.getElementById("pro-spread-badge");
    if (!ch || typeof fetchRelayChart !== "function") return;
    const [pts10, pts3m] = await Promise.all([
      fetchRelayChart("^TNX", "5y").catch(() => []),
      fetchRelayChart("^IRX", "5y").catch(() => []),
    ]);
    const m10 = new Map(), m3 = new Map();
    pts10.forEach((p) => { const k = makeDateKey(p); if (k && Number.isFinite(p.value)) m10.set(k, p.value); });
    pts3m.forEach((p) => { const k = makeDateKey(p); if (k && Number.isFinite(p.value)) m3.set(k, p.value); });
    const dates = Array.from(m10.keys()).filter((d) => m3.has(d)).sort();
    if (!dates.length) return;
    const vals = dates.map((d) => Number((m10.get(d) - m3.get(d)).toFixed(2)));
    const last = vals[vals.length - 1];
    if (badge) {
      badge.textContent = `${last >= 0 ? "+" : ""}${last.toFixed(2).replace(".", ",")} pt · ${last < 0 ? "Courbe inversée" : "Courbe normale"}`;
      badge.style.color = last < 0 ? "#FCA5A5" : "#6EE7B7";
    }
    ch.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(11,15,24,0.95)",
        borderColor: "rgba(148,163,184,0.28)",
        textStyle: { color: "#F8FAFC", fontSize: 11.5 },
        valueFormatter: (v) => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2).replace(".", ",")} pt`,
      },
      grid: { left: 48, right: 16, top: 18, bottom: 26 },
      xAxis: { type: "category", data: dates.map((d) => d.slice(2, 7)), axisLabel: { color: "#94A3B8", fontSize: 10 } },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 10, formatter: (v) => `${v}` },
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      },
      series: [
        {
          name: "Courbe normale (> 0)",
          type: "line",
          showSymbol: false,
          data: vals.map((v) => (v >= 0 ? v : null)),
          lineStyle: { color: "#10B981", width: 2 },
          areaStyle: { color: "rgba(16,185,129,0.2)" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "rgba(248,250,252,0.45)", type: "dashed", width: 1.2 },
            data: [{ yAxis: 0 }],
          },
        },
        {
          name: "Courbe inversée (< 0)",
          type: "line",
          showSymbol: false,
          data: vals.map((v) => (v < 0 ? v : null)),
          lineStyle: { color: "#EF4444", width: 2 },
          areaStyle: { color: "rgba(239,68,68,0.22)" },
        },
      ],
    }, true);
    ch.resize();
  };

  const loadAll = () => {
    renderDrawdown();
    renderSeasonality();
    renderMatrix();
    renderMm200();
    renderRatio();
    renderSectors();
    renderSpread();
  };

  const setup = () => {
    const pop = document.getElementById("pro-info-popover");
    const popTitle = document.getElementById("pro-info-pop-title");
    const popBody = document.getElementById("pro-info-pop-body");
    const popTip = document.getElementById("pro-info-pop-tip");
    const popClose = document.getElementById("pro-info-pop-close");

    document.querySelectorAll(".pro-info-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const info = INFO_TEXTS[btn.dataset.infoKey];
        if (!info || !pop) return;
        popTitle.textContent = info.title;
        popBody.textContent = info.body;
        popTip.textContent = info.tip;
        pop.classList.remove("hidden");
      });
    });

    popClose?.addEventListener("click", () => pop?.classList.add("hidden"));

    document.getElementById("pro-dd-select")?.addEventListener("change", renderDrawdown);
    document.getElementById("pro-seas-select")?.addEventListener("change", renderSeasonality);
    document.getElementById("pro-ratio-select")?.addEventListener("change", renderRatio);

    document.getElementById("tab-btn-indices")?.addEventListener("click", () => {
      setTimeout(() => {
        if (!initialized) {
          initialized = true;
          loadAll();
        } else {
          Object.values(charts).forEach((c) => c?.resize());
          renderSectors();
        }
      }, 220);
    });

    window.addEventListener("resize", () => {
      Object.values(charts).forEach((c) => c?.resize());
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


// ==================== ERGONOMIE : NAV MOBILE, SOMMAIRE, RACCOURCIS & LAB COMPACT ====================
(function initErgoEnhancements() {
  const setup = () => {
    // 1. Sommaire rapide Marchés & Indices
    document.querySelectorAll(".jump-pill[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.querySelector(btn.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // 2. Bouton flottant Retour en haut
    const topBtn = document.getElementById("scroll-top-btn");
    const scroller = document.querySelector(".main-content") || window;
    const getScrollY = () => {
      const m = document.querySelector(".main-content");
      return Math.max(window.scrollY || 0, m ? m.scrollTop : 0);
    };
    const updateTopBtn = () => {
      if (!topBtn) return;
      topBtn.classList.toggle("hidden", getScrollY() < 360);
    };
    window.addEventListener("scroll", updateTopBtn, { passive: true });
    scroller.addEventListener?.("scroll", updateTopBtn, { passive: true });
    topBtn?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.querySelector(".main-content")?.scrollTo({ top: 0, behavior: "smooth" });
    });

    // 3. Barre de navigation basse smartphone
    const mobNav = document.getElementById("mobile-bottom-nav");
    const portfolioIdxMap = { global: 0, bourse: 1, crypto: 2, scpi: 3 };
    const clickPortfolioByIdx = (idx) => {
      const btns = document.querySelectorAll(".portfolio-list .portfolio-card, #portfolio-list .portfolio-card, [data-portfolio-id]");
      if (btns[idx]) {
        btns[idx].click();
        window.scrollTo({ top: 0, behavior: "smooth" });
        document.querySelector(".main-content")?.scrollTo({ top: 0, behavior: "smooth" });
        return true;
      }
      return false;
    };
    mobNav?.querySelectorAll("[data-mob-portfolio]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.mobPortfolio;
        const idx = portfolioIdxMap[key];
        if (idx !== undefined) clickPortfolioByIdx(idx);
        mobNav.querySelectorAll("[data-mob-portfolio]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
      });
    });
    mobNav?.querySelector("[data-mob-action='live']")?.addEventListener("click", () => {
      document.getElementById("live-wall-open-btn")?.click();
    });
    mobNav?.querySelector("[data-mob-action='menu']")?.addEventListener("click", () => {
      document.getElementById("sidebar-open-btn")?.click();
    });

    // 4. Raccourcis clavier (1-4 portefeuilles, L = LIVE, P = Confidentialité, Esc = fermer)
    document.addEventListener("keydown", (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
        clickPortfolioByIdx(Number(e.key) - 1);
      } else if (e.key.toLowerCase() === "l") {
        const modal = document.getElementById("live-wall-modal");
        if (modal && !modal.classList.contains("hidden")) {
          document.getElementById("live-wall-close-btn")?.click();
        } else {
          document.getElementById("live-wall-open-btn")?.click();
        }
      } else if (e.key.toLowerCase() === "p") {
        document.getElementById("privacy-toggle-btn")?.click();
      } else if (e.key === "Escape") {
        document.getElementById("pro-info-popover")?.classList.add("hidden");
        const fsCard = document.querySelector(".card.card-fullscreen");
        if (fsCard) {
          fsCard.classList.remove("card-fullscreen");
          window.dispatchEvent(new Event("resize"));
        }
      }
    });

    // 5. Mode compact + Plein écran dans le Laboratoire Pro
    const labCards = document.querySelectorAll("#pro-lab-section .pro-lab-card");
    const collapseAllBtn = document.getElementById("pro-lab-collapse-all-btn");
    let allCollapsed = false;

    labCards.forEach((card) => {
      const header = card.querySelector(".sub-card-header");
      if (!header || header.querySelector(".pro-card-ctrls")) return;
      const ctrls = document.createElement("div");
      ctrls.className = "pro-card-ctrls";

      const colBtn = document.createElement("button");
      colBtn.type = "button";
      colBtn.className = "pro-card-ctrl-btn";
      colBtn.title = "Replier / Déplier";
      colBtn.textContent = "▾";
      colBtn.addEventListener("click", () => {
        const collapsed = card.classList.toggle("is-collapsed");
        colBtn.textContent = collapsed ? "▸" : "▾";
        if (!collapsed) setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
      });

      const fsBtn = document.createElement("button");
      fsBtn.type = "button";
      fsBtn.className = "pro-card-ctrl-btn";
      fsBtn.title = "Plein écran";
      fsBtn.textContent = "⛶";
      fsBtn.addEventListener("click", () => {
        card.classList.remove("is-collapsed");
        colBtn.textContent = "▾";
        card.classList.toggle("card-fullscreen");
        setTimeout(() => window.dispatchEvent(new Event("resize")), 100);
      });

      ctrls.appendChild(colBtn);
      ctrls.appendChild(fsBtn);
      header.appendChild(ctrls);
    });

    collapseAllBtn?.addEventListener("click", () => {
      allCollapsed = !allCollapsed;
      labCards.forEach((card) => {
        card.classList.toggle("is-collapsed", allCollapsed);
        const btn = card.querySelector(".pro-card-ctrl-btn");
        if (btn) btn.textContent = allCollapsed ? "▸" : "▾";
      });
      collapseAllBtn.textContent = allCollapsed ? "▸ Tout déplier" : "▾ Tout replier";
      if (!allCollapsed) setTimeout(() => window.dispatchEvent(new Event("resize")), 100);
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


