/* ==================== FULL-SCREEN LIVE PULSE WALL ==================== */

let __liveWallClockTimer = null;
let __liveWallRefreshTimer = null;

function getHeatmapColor(pct) {
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.02) return "#334155";
  if (pct >= 3) return "#047857";
  if (pct >= 1.5) return "#059669";
  if (pct >= 0.5) return "#10B981";
  if (pct > 0) return "#34D399";
  if (pct <= -3) return "#991B1B";
  if (pct <= -1.5) return "#DC2626";
  if (pct <= -0.5) return "#EF4444";
  return "#F87171";
}

function getTzParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const map = {};
  fmt.formatToParts(date).forEach((p) => { map[p.type] = p.value; });
  return {
    day: map.weekday,
    h: Number(map.hour),
    m: Number(map.minute),
    s: Number(map.second),
    mins: Number(map.hour) * 60 + Number(map.minute),
    timeStr: `${map.hour}:${map.minute}:${map.second}`,
  };
}

function formatCountdownMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0m";
  const totS = Math.floor(ms / 1000);
  const d = Math.floor(totS / 86400);
  const h = Math.floor((totS % 86400) / 3600);
  const m = Math.floor((totS % 3600) / 60);
  const s = totS % 60;
  if (d > 0) return `${d}j ${h}h ${m}m`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function getMarketClockState(tz, openMin, preMin, closeMin) {
  const now = new Date();
  const p = getTzParts(now, tz);
  const isWeekend = p.day === "Sat" || p.day === "Sun";
  const secInDay = p.mins * 60 + p.s;

  if (!isWeekend && p.mins >= openMin && p.mins < closeMin) {
    const left = (closeMin * 60 - secInDay) * 1000;
    return { status: "open", timeStr: p.timeStr, label: "OUVERT", detail: `Ferme dans ${formatCountdownMs(left)}` };
  }
  if (!isWeekend && preMin !== null && p.mins >= preMin && p.mins < openMin) {
    const left = (openMin * 60 - secInDay) * 1000;
    return { status: "pre", timeStr: p.timeStr, label: "PRÉ-MARCHÉ", detail: `Ouvre dans ${formatCountdownMs(left)}` };
  }

  // Prochaine ouverture (jour ouvré)
  const dayOrder = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };
  const dow = dayOrder[p.day] ?? 1;
  let daysAhead = 0;
  const targetMin = preMin !== null ? preMin : openMin;
  if (isWeekend) {
    daysAhead = dow === 6 ? 2 : 1;
  } else if (p.mins >= closeMin) {
    daysAhead = dow === 5 ? 3 : 1;
  }
  const secToTarget = daysAhead * 86400 + (targetMin * 60 - secInDay);
  const targetLbl = preMin !== null ? "Pré-marché" : "Ouverture";
  return {
    status: "closed",
    timeStr: p.timeStr,
    label: isWeekend ? "WEEK-END" : "FERMÉ",
    detail: `${targetLbl} dans ${formatCountdownMs(Math.max(0, secToTarget * 1000))}`,
  };
}

function updateLiveWallClocks() {
  const el = document.getElementById("live-market-clocks");
  if (!el) return;
  const paris = getMarketClockState("Europe/Paris", 9 * 60, null, 17 * 60 + 30);
  const ny = getMarketClockState("America/New_York", 9 * 60 + 30, 4 * 60, 16 * 60);

  const cls = (st) => (st === "open" ? "st-open" : st === "pre" ? "st-pre" : "st-closed");
  el.innerHTML = `
    <div class="live-clock-pill">
      <span>🇫🇷 Paris</span>
      <strong>${paris.timeStr}</strong>
      <span class="${cls(paris.status)}">${paris.label}</span>
      <span class="live-clock-detail">09h–17h30 · ${paris.detail}</span>
    </div>
    <div class="live-clock-pill">
      <span>🇺🇸 New York</span>
      <strong>${ny.timeStr}</strong>
      <span class="${cls(ny.status)}">${ny.label}</span>
      <span class="live-clock-detail">15h30–22h FR · ${ny.detail}</span>
    </div>
    <div class="live-clock-pill">
      <span>₿ Crypto</span>
      <span class="st-open">24h/24 · 7j/7 LIVE</span>
    </div>
  `;
  return { parisOpen: paris.status === "open", isWeekend: paris.label === "WEEK-END" };
}

function getLiveBarStats(ticker, parts) {
  const pts = state.relayCache[`${ticker}_1d`] || [];
  const officialPrev = state.relayPrevClose?.[ticker];
  let pct = NaN;
  let last = NaN;
  let prev = NaN;
  if (pts && pts.length >= 1) {
    prev = Number.isFinite(officialPrev) && officialPrev > 0 ? officialPrev : pts[0].value;
    last = pts[pts.length - 1].value;
    if (Number.isFinite(prev) && prev > 0 && Number.isFinite(last)) {
      pct = ((last - prev) / prev) * 100;
    }
  }
  const eur = Number.isFinite(pct) && Number.isFinite(prev) && parts > 0 ? (last - prev) * parts : 0;
  return { pct, eur, last, prev, parts };
}

function renderLiveWall() {
  const totalsEl = document.getElementById("live-wall-totals");
  const groupsEl = document.getElementById("live-wall-groups");
  const updEl = document.getElementById("live-wall-updated");
  if (!totalsEl || !groupsEl) return;

  const clockState = updateLiveWallClocks();
  const isParisOpen = Boolean(clockState?.parisOpen);
  const isWeekend = Boolean(clockState?.isWeekend);
  if (updEl) updEl.textContent = `MàJ ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

  // Lecture fiable dans state.etfSummary (propriétés exactes : e.name, e.parts, e.gainJ, e.cours)
  const findEtfRow = (sub) =>
    (state.etfSummary || []).find((e) => String(e.name || e.label || "").toLowerCase().includes(sub.toLowerCase())) || null;

  // Fallback précis sur les transactions si etfSummary absent
  const sumTxParts = (sym) =>
    (state.transactionsByOwner?.david || [])
      .filter((t) => t.inPortfolio && String(t.ticker || "").toUpperCase().includes(sym) && Number.isFinite(t.nbParts))
      .reduce((s, t) => s + t.nbParts, 0);

  const rowCw8 = findEtfRow("cw8");
  const rowEwld = findEtfRow("ewld");
  const rowDcam = findEtfRow("dcam");
  const rowSp5Av = findEtfRow("sp5 av");
  const rowSp5Per = findEtfRow("sp5 per");
  const rowAeem = findEtfRow("aeem");
  const rowGold = findEtfRow("gold");

  // Respecte strictement parts = 0 (ex: CW8 vendu) sans retomber sur sumTxParts() qui ajoutait un gain fantôme
  const pCw8 = rowCw8 && Number.isFinite(rowCw8.parts) ? rowCw8.parts : 0;
  const pEwld = rowEwld && Number.isFinite(rowEwld.parts) ? rowEwld.parts : sumTxParts("EWLD");
  const pDcam = rowDcam && Number.isFinite(rowDcam.parts) ? rowDcam.parts : sumTxParts("DCAM");
  const pSp5Av = rowSp5Av && Number.isFinite(rowSp5Av.parts) ? rowSp5Av.parts : 0;
  const pSp5Per = rowSp5Per && Number.isFinite(rowSp5Per.parts) ? rowSp5Per.parts : 0;
  const pAeem = rowAeem && Number.isFinite(rowAeem.parts) ? rowAeem.parts : sumTxParts("AEEM");
  const pGold = rowGold && Number.isFinite(rowGold.parts) ? rowGold.parts : sumTxParts("GOLD");

  // Combine cours live + fallback gainJ du tableur si relay non dispo
  const buildEtfBar = (label, sub, ticker, parts, refRow) => {
    const st = getLiveBarStats(ticker, parts);
    const pts = state.relayCache[`${ticker}_1d`] || [];
    const sparkSvg = pts.length >= 2 ? buildMiniSparklineSvg(pts, !Number.isFinite(st.pct) || st.pct >= 0) : "";
    let eur = st.eur;
    if ((!Number.isFinite(eur) || Math.abs(eur) < 0.01) && refRow && Number.isFinite(refRow.gainJ)) {
      eur = refRow.gainJ;
    }
    const last = Number.isFinite(st.last) ? st.last : (refRow && Number.isFinite(refRow.cours) ? refRow.cours : NaN);
    return { label, sub, pct: st.pct, eur, last, sparkSvg };
  };

  // Crypto live : SOURCE UNIQUE CoinGecko 24h (aligné à 100 % avec le volet gauche et MES ACTIFS — zéro saut au clic)
  const btcInfo = getCryptoCoinStats("btc");
  const ethInfo = getCryptoCoinStats("eth");
  const btcPts = state.macroHistoryCache["btc_1J"] || [];
  const ethPts = state.macroHistoryCache["eth_1J"] || [];
  const syncCrypto = state.cryptoDavidJourSync || {};
  const btcPct = Number.isFinite(syncCrypto.btcPct)
    ? syncCrypto.btcPct
    : (Number.isFinite(btcInfo.change24h) ? btcInfo.change24h : (Number.isFinite(btcInfo.changeToday) ? btcInfo.changeToday : NaN));
  const ethPct = Number.isFinite(syncCrypto.ethPct)
    ? syncCrypto.ethPct
    : (Number.isFinite(ethInfo.change24h) ? ethInfo.change24h : (Number.isFinite(ethInfo.changeToday) ? ethInfo.changeToday : NaN));
  const btcEur = Number.isFinite(syncCrypto.btcEur)
    ? syncCrypto.btcEur
    : (Number.isFinite(btcPct) && btcInfo.val > 0 ? btcInfo.val - btcInfo.val / (1 + btcPct / 100) : 0);
  const ethEur = Number.isFinite(syncCrypto.ethEur)
    ? syncCrypto.ethEur
    : (Number.isFinite(ethPct) && ethInfo.val > 0 ? ethInfo.val - ethInfo.val / (1 + ethPct / 100) : 0);

  const groups = [
    {
      key: "world",
      title: "🌍 MSCI World (PEA)",
      color: "#38BDF8",
      closed: !isParisOpen,
      bars: [
        { ...buildEtfBar("CW8", "Capitalisant", "CW8.PA", pCw8, rowCw8), icon: "icons/msci-world.svg", macroId: "etf_cw8" },
        { ...buildEtfBar("EWLD", "Distribuant", "EWLD.PA", pEwld, rowEwld), icon: "icons/msci-world.svg", macroId: "etf_ewld" },
        { ...buildEtfBar("DCAM", "Capitalisant", "DCAM.PA", pDcam, rowDcam), icon: "icons/msci-world.svg", macroId: "etf_dcam" },
      ],
    },
    {
      key: "sp500",
      title: "🇺🇸 S&P 500",
      color: "#10B981",
      closed: !isParisOpen,
      bars: [
        { ...buildEtfBar("SP5 AV", "Assurance-Vie", "SP5.PA", pSp5Av, rowSp5Av), icon: "icons/SP500.jpg", macroId: "etf_sp5" },
        { ...buildEtfBar("SP5 PER", "PER Individuel", "SP5.PA", pSp5Per, rowSp5Per), icon: "icons/SP500.jpg", macroId: "etf_sp5" },
      ],
    },
    {
      key: "div",
      title: "🌐 Émergents & Or",
      color: "#A78BFA",
      closed: !isParisOpen,
      bars: [
        { ...buildEtfBar("AEEM", "Émergents", "AEEM.PA", pAeem, rowAeem), icon: "icons/emergingmarkets.jpg", macroId: "etf_aeem" },
        { ...buildEtfBar("GOLD", "Or Physique", "GOLD.MI", pGold, rowGold), icon: "icons/gold.jpg", macroId: "etf_gold" },
      ],
    },
    {
      key: "crypto",
      title: "₿ Crypto (24h/24)",
      color: "#F59E0B",
      closed: false,
      bars: [
        { label: "BTC", sub: "Bitcoin", pct: btcPct, eur: btcEur, last: btcInfo.price, icon: "icons/Bitcoin.jpg", macroId: "btc", sparkSvg: btcPts.length >= 2 ? buildMiniSparklineSvg(btcPts, !Number.isFinite(btcPct) || btcPct >= 0) : "", isCrypto: true },
        { label: "ETH", sub: "Ethereum", pct: ethPct, eur: ethEur, last: ethInfo.price, icon: "icons/eth-diamond.svg", macroId: "eth", sparkSvg: ethPts.length >= 2 ? buildMiniSparklineSvg(ethPts, !Number.isFinite(ethPct) || ethPct >= 0) : "", isCrypto: true },
      ],
    },
  ];

  // Bandeau Momentum (Top / Flop / Ratio vert-rouge)
  const momEl = document.getElementById("live-wall-momentum");
  const allBars = groups.flatMap((g) => g.bars.filter((b) => Number.isFinite(b.pct)));
  if (momEl && allBars.length) {
    const sorted = [...allBars].sort((a, b) => b.pct - a.pct);
    const top = sorted[0];
    const flop = sorted[sorted.length - 1];
    const upCount = allBars.filter((b) => b.pct >= 0).length;
    const ratioPct = Math.round((upCount / allBars.length) * 100);
    momEl.innerHTML = `
      <div class="live-mom-pill">
        <span>🏆 Meilleure perf : <strong>${top.label}</strong></span>
        <strong style="color:${top.pct >= 0 ? "#10B981" : "#EF4444"};">${formatPct(top.pct, 2)}</strong>
      </div>
      <div class="live-mom-pill">
        <span>📉 Plus faible : <strong>${flop.label}</strong></span>
        <strong style="color:${flop.pct >= 0 ? "#10B981" : "#EF4444"};">${formatPct(flop.pct, 2)}</strong>
      </div>
      <div class="live-mom-pill">
        <span>Tendance : <strong>${upCount} / ${allBars.length}</strong> en hausse</span>
        <div class="live-ratio-bar"><div class="live-ratio-fill" style="width:${ratioPct}%;"></div></div>
      </div>
    `;

    // Idée 3 : Alertes & Opportunités DCA automatiques (distance au plus haut 52S)
    const dcaTargets = [
      { id: "etf_sp5", ticker: "SP5.PA", label: "S&P 500" },
      { id: "etf_ewld", ticker: "EWLD.PA", label: "EWLD" },
      { id: "etf_dcam", ticker: "DCAM.PA", label: "DCAM" },
      { id: "etf_aeem", ticker: "AEEM.PA", label: "AEEM" },
      { id: "etf_gold", ticker: "GOLD.MI", label: "GOLD" },
    ];
    const alerts = [];
    dcaTargets.forEach((t) => {
      const meta = state.relayMeta?.[t.ticker];
      const hi = Number(meta?.fiftyTwoWeekHigh);
      const px = Number(meta?.regularMarketPrice);
      if (!Number.isFinite(hi) || hi <= 0 || !Number.isFinite(px) || px <= 0) return;
      const dd = ((px - hi) / hi) * 100;
      if (dd <= -10) alerts.push({ ...t, dd, txt: `🔥 ${t.label} ${dd.toFixed(1).replace(".", ",")} %`, col: "#10B981" });
      else if (dd <= -5) alerts.push({ ...t, dd, txt: `🎯 ${t.label} ${dd.toFixed(1).replace(".", ",")} %`, col: "#38BDF8" });
      else if (dd >= -0.8) alerts.push({ ...t, dd, txt: `🏆 ${t.label} ATH`, col: "#FBBF24" });
    });
    if (alerts.length) {
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px;width:100%;";
      const lbl = document.createElement("span");
      lbl.textContent = "Opportunités :";
      lbl.style.cssText = "font-size:11px;font-weight:600;color:#94A3B8;margin-right:2px;";
      wrap.appendChild(lbl);
      alerts.forEach((a) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "live-mom-pill";
        b.style.cssText = `cursor:pointer;border-color:${a.col}66;color:${a.col};font-size:11px;padding:4px 10px;background:rgba(15,23,42,0.55);`;
        b.textContent = a.txt;
        b.title = "Cliquer pour ouvrir la courbe";
        b.addEventListener("click", () => {
          state.selectedMacroId = a.id;
          if (typeof setDefaultPeriod === "function") setDefaultPeriod("6M");
          if (typeof closeLiveWall === "function") closeLiveWall();
          if (typeof renderAll === "function") renderAll();
          if (typeof loadMacroChart === "function") loadMacroChart(a.id);
        });
        wrap.appendChild(b);
      });
      momEl.appendChild(wrap);
    }
  }

  // Échelle commune vs individuelle
  const useCommonScale = state.liveWallScale === "common";
  const maxAbsGlobal = allBars.length ? Math.max(...allBars.map((b) => Math.abs(b.pct))) : 1;
  const commonScaleMax = Math.max(1.5, Math.ceil(maxAbsGlobal * 1.15 * 2) / 2);

  // Calcul des totaux : le week-end, TOTAL ABSOLU DU JOUR = uniquement la Crypto !
  const totalEtfEur = groups
    .filter((g) => g.key !== "crypto")
    .reduce((s, g) => s + g.bars.reduce((sb, b) => sb + (Number.isFinite(b.eur) ? b.eur : 0), 0), 0);
  const totalCryptoEur = btcEur + ethEur;
  const grandTotalEur = isWeekend ? totalCryptoEur : totalEtfEur + totalCryptoEur;

  const totalCard = (lbl, val, sub = "", extraCls = "") => `
    <div class="live-total-card ${extraCls}">
      <span class="live-total-label">${lbl}</span>
      <span class="live-total-val ${val > 0 ? "up" : val < 0 ? "down" : ""} money-mask tabular-nums">${formatSignedEur(val, 2)}</span>
      ${sub ? `<span style="font-size:10.5px;color:#94A3B8;">${sub}</span>` : ""}
    </div>
  `;

  const getLastClosedParisLabel = () => {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Paris",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date());
      const wd = parts.find((p) => p.type === "weekday")?.value || "Mon";
      const h = Number(parts.find((p) => p.type === "hour")?.value || 0);
      const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
      const mins = (h === 24 ? 0 : h) * 60 + m;
      const frDay = { Mon: "lundi", Tue: "mardi", Wed: "mercredi", Thu: "jeudi", Fri: "vendredi" };
      if (wd === "Sat" || wd === "Sun" || (wd === "Mon" && mins < 9 * 60)) {
        return "Bourse fermée — clôture de vendredi";
      }
      if (mins >= 17 * 60 + 30 && frDay[wd]) {
        return `Bourse fermée — clôture de ${frDay[wd]}`;
      }
      return "Bourse fermée — clôture d'hier";
    } catch (_e) {
      return "Bourse fermée — dernière clôture";
    }
  };

  totalsEl.innerHTML =
    totalCard(
      isParisOpen ? "TOTAL Actions & ETF (live)" : "TOTAL Actions & ETF (dernière séance)",
      totalEtfEur,
      isParisOpen ? "Séance Paris en cours" : getLastClosedParisLabel()
    ) +
    totalCard("TOTAL Crypto (24h/24)", totalCryptoEur, "BTC + ETH en direct") +
    totalCard(
      isWeekend ? "TOTAL ABSOLU DU JOUR (Week-end)" : "TOTAL ABSOLU DU JOUR",
      grandTotalEur,
      isWeekend ? "Marchés actions fermés — Crypto seule" : "Actions/ETF + Crypto",
      `grand${grandTotalEur < 0 ? " neg" : ""}`
    );

  // 1) Thermomètre Macro compact (S&P 500, VIX, US10Y, Brent, EUR/USD)
  const macroStripEl = document.getElementById("live-wall-macro-strip");
  const getMacroLive = (macroId, sym) => {
    const pts = state.relayCache?.[`${sym}_1d`] || state.macroHistoryCache?.[`${macroId}_1J`] || [];
    const yMeta = state.relayMeta?.[sym] || {};
    let last = Number(state.macroPrices?.[macroId]?.price ?? state.macroPrices?.[macroId]?.val ?? yMeta.regularMarketPrice);
    let prev = Number(yMeta.chartPreviousClose ?? yMeta.previousClose);
    if ((!Number.isFinite(last) || last <= 0) && Array.isArray(pts) && pts.length) {
      last = Number(pts[pts.length - 1].value);
    }
    if ((!Number.isFinite(prev) || prev <= 0) && Array.isArray(pts) && pts.length >= 2) {
      prev = Number(pts[0].value);
    }
    const pct = Number.isFinite(last) && Number.isFinite(prev) && prev > 0 ? ((last - prev) / prev) * 100 : NaN;
    return { last, pct };
  };
  const sp500Live = getMacroLive("sp500", "^GSPC");
  if (macroStripEl) {
    const macroDefs = [
      { id: "sp500", sym: "^GSPC", name: "🇺🇸 S&P 500", dec: 0, unit: "" },
      { id: "vix", sym: "^VIX", name: "😰 VIX", dec: 2, unit: "" },
      { id: "us10y", sym: "^TNX", name: "🏦 US 10Y", dec: 2, unit: " %" },
      { id: "brent", sym: "BZ=F", name: "🛢️ Brent", dec: 2, unit: " $" },
      { id: "eurusd", sym: "EURUSD=X", name: "💶 EUR/USD", dec: 4, unit: "" },
    ];
    macroStripEl.innerHTML = macroDefs
      .map((d) => {
        const { last, pct } = d.id === "sp500" ? sp500Live : getMacroLive(d.id, d.sym);
        const valStr = Number.isFinite(last) ? `${last.toFixed(d.dec).replace(".", ",")}${d.unit}` : "—";
        const pctCls = Number.isFinite(pct) ? (pct > 0 ? "up" : pct < 0 ? "down" : "flat") : "flat";
        const pctStr = Number.isFinite(pct) ? formatPct(pct, 2) : "—";
        return `
          <button type="button" class="live-macro-pill" data-live-macro-jump="${d.id}" title="Ouvrir la courbe ${d.name}">
            <span class="lm-name">${d.name}</span>
            <span class="lm-vals">
              <span class="lm-price">${valStr}</span>
              <span class="lm-pct ${pctCls}">${pctStr}</span>
            </span>
          </button>`;
      })
      .join("");
    macroStripEl.querySelectorAll("[data-live-macro-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mid = btn.dataset.liveMacroJump;
        if (!mid) return;
        closeLiveWall();
        state.selectedMacroId = mid;
        setDefaultPeriod("1J");
        renderAll();
        loadMacroChart(mid);
      });
    });
  }

  // 2) Impact estimé du S&P 500 US *après* la clôture de Paris (17h30) uniquement
  const ahEl = document.getElementById("live-wall-afterhours");
  if (ahEl) {
    const getSpMoveSinceParisClose = () => {
      const pts = state.relayCache?.["^GSPC_1d"] || state.macroHistoryCache?.["sp500_1J"] || [];
      if (!Array.isArray(pts) || pts.length < 2) return NaN;
      const last = Number(pts[pts.length - 1].value);
      if (!Number.isFinite(last) || last <= 0) return NaN;
      // Cherche le point le plus proche de 17h30 heure de Paris
      const parisCloseMin = 17 * 60 + 30;
      let closePt = null;
      let bestDiff = Infinity;
      for (const p of pts) {
        const d = p.dateObj ? p.dateObj : (Number.isFinite(p.ts) ? new Date(p.ts > 1e12 ? p.ts : p.ts * 1000) : null);
        if (!d || Number.isNaN(d.getTime())) continue;
        try {
          const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: "Europe/Paris",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).formatToParts(d);
          const hh = Number(parts.find((x) => x.type === "hour")?.value || 0);
          const mm = Number(parts.find((x) => x.type === "minute")?.value || 0);
          const mins = (hh === 24 ? 0 : hh) * 60 + mm;
          const diff = Math.abs(mins - parisCloseMin);
          if (diff < bestDiff) {
            bestDiff = diff;
            closePt = p;
          }
        } catch (_e) {}
      }
      if (!closePt || bestDiff > 45 || !Number.isFinite(Number(closePt.value)) || Number(closePt.value) <= 0) {
        return NaN;
      }
      return ((last - Number(closePt.value)) / Number(closePt.value)) * 100;
    };

    const afterParisPct = getSpMoveSinceParisClose();
    if (!isParisOpen && !isWeekend && Number.isFinite(afterParisPct)) {
      const bourseBrut = Number(state.rawData?.kv?.BOURSE_DAVID_BRUT || 0);
      const estEur = bourseBrut > 0 ? (bourseBrut * afterParisPct) / 100 : 0;
      const cls = afterParisPct >= 0.02 ? "up" : afterParisPct <= -0.02 ? "down" : "";
      ahEl.className = `live-afterhours-banner ${cls}`;
      ahEl.innerHTML = `
        <span>🔮 <strong>Projection ouverture Paris demain</strong> — mouvement US <em>depuis 17h30</em> (<strong style="font-family:'JetBrains Mono',monospace;">${formatPct(afterParisPct, 2)}</strong>)</span>
        <span class="money-mask" style="font-family:'JetBrains Mono',monospace;font-weight:700;">≈ ${formatSignedEur(estEur, 0)} <span style="font-weight:400;font-size:10.5px;color:#94A3B8;">(vs ${formatPct(sp500Live.pct, 2)} sur toute la séance US)</span></span>
      `;
    } else {
      ahEl.className = "live-afterhours-banner hidden";
    }
  }

  // 3) Compteurs ATH Bourse & Prochain cap Patrimoine
  const athStripEl = document.getElementById("live-wall-ath-bar");
  if (athStripEl && state.rawData?.kv) {
    const kv = state.rawData.kv;
    const ath = Number(kv.BOURSE_DAVID_ATH || 0);
    const curPv = Number(kv.BOURSE_DAVID_PV || 0);
    const curBrut = Number(kv.BOURSE_DAVID_BRUT || 0);
    const refVal = ath > 0 && ath < curBrut * 0.7 ? curPv : curBrut;
    const athPct = ath > 0 ? Math.min(100, Math.max(0, (refVal / ath) * 100)) : 0;
    const athGap = ath > 0 ? refVal - ath : 0;
    const isAtAth = ath > 0 && ((refVal - ath) / ath) * 100 >= -0.5;

    const pGlobal = buildPortfolios(state.rawData).find((p) => p.id === "david_global");
    const globalVal = Number.isFinite(pGlobal?.net)
      ? Number(pGlobal.net)
      : Math.max(0, Number(pGlobal?.brut || 0) - Number(pGlobal?.tax || 0));
    const milestones = [350000, 400000, 450000, 500000, 600000, 750000, 1000000];
    const nextCap = milestones.find((m) => m > globalVal) || 1000000;
    const prevCap = [...milestones].reverse().find((m) => m <= globalVal) || 0;
    const capPct = nextCap > prevCap ? Math.min(100, Math.max(0, ((globalVal - prevCap) / (nextCap - prevCap)) * 100)) : 100;
    const capLbl = nextCap >= 1000000 ? "1 M€" : `${Math.round(nextCap / 1000)} k€`;

    athStripEl.innerHTML = `
      ${ath > 0 ? `
      <div class="live-ath-card${isAtAth ? " at-ath" : ""}">
        <div class="live-ath-head">
          <span>${isAtAth ? "🏆 NOUVEL ATH Bourse" : "🏆 Distance à l'ATH Bourse"}</span>
          <strong class="money-mask">${isAtAth ? formatEur(refVal, 0) : `${formatSignedEur(athGap, 0)} (${athPct.toFixed(1).replace(".", ",")} %)`}</strong>
        </div>
        <div class="live-ath-track"><div class="live-ath-fill" style="width:${athPct.toFixed(1)}%;"></div></div>
      </div>` : ""}
      ${globalVal > 0 ? `
      <div class="live-ath-card">
        <div class="live-ath-head">
          <span>🎯 Cap Patrimoine (${capLbl})</span>
          <strong class="money-mask">${formatEur(globalVal, 0)} / ${capLbl} · reste ${formatEur(Math.max(0, nextCap - globalVal), 0)}</strong>
        </div>
        <div class="live-ath-track"><div class="live-ath-fill" style="width:${capPct.toFixed(1)}%;"></div></div>
      </div>` : ""}
    `;
  }

  groupsEl.innerHTML = groups
    .map((g) => {
      const grpEur = g.bars.reduce((s, b) => s + (Number.isFinite(b.eur) ? b.eur : 0), 0);
      const grpCls = grpEur > 0 ? "up" : grpEur < 0 ? "down" : "";
      const barsHtml = g.bars
        .map((b) => {
          const hasPct = Number.isFinite(b.pct);
          const absP = hasPct ? Math.abs(b.pct) : 0;
          // 4) Alerte de mouvement fort (±2 % ETF/Or, ±5 % Crypto)
          const alertThreshold = b.isCrypto ? 5 : 2;
          const isAlert = hasPct && absP >= alertThreshold;
          const alertCls = isAlert ? (b.pct >= 0 ? " live-bar-alert-up" : " live-bar-alert-down") : "";
          const alertBadge = isAlert ? `<span class="live-alert-badge ${b.pct >= 0 ? "up" : "down"}">⚡</span>` : "";
          // Échelle verticale individuelle OU commune
          const scaleMax = useCommonScale
            ? commonScaleMax
            : Math.max(0.5, Math.ceil(absP * 1.35 * 2) / 2);
          const heightPct = hasPct ? Math.min(48, (absP / scaleMax) * 48) : 0;
          const dir = !hasPct || b.pct >= 0 ? "up" : "down";
          const fillCol = getHeatmapColor(b.pct);
          const glow = hasPct && !g.closed ? `box-shadow:0 0 18px ${fillCol}77;` : "";
          const priceStr = Number.isFinite(b.last) ? formatEur(b.last, b.last >= 1000 ? 0 : 2) : "";
          return `
            <div class="live-bar-col${alertCls}" data-live-macro="${b.macroId || ""}" title="Cliquer pour ouvrir la courbe 1J de ${b.label}">
              ${alertBadge}
              ${b.icon ? `<img src="${b.icon}" alt="${b.label}" class="live-bar-logo" loading="lazy" />` : ""}
              <div class="live-bar-ticker">${b.label}</div>
              <div style="font-size:10px;color:#64748B;">${b.sub}</div>
              <div class="live-bar-stage" title="${b.label} : ${hasPct ? formatPct(b.pct, 2) : "—"} (échelle ±${scaleMax.toFixed(1).replace(".", ",")} %)">
                <span class="live-bar-scale top">+${scaleMax.toFixed(1).replace(".", ",")}%</span>
                <div class="live-bar-zero"></div>
                ${g.closed ? `<span class="live-closed-pill">FERMÉ</span>` : ""}
                <div class="live-bar-fill ${dir}${!g.closed ? " is-live-active" : ""}" style="height:${heightPct.toFixed(1)}%;background:${fillCol};${glow}"></div>
                <span class="live-bar-scale bot">-${scaleMax.toFixed(1).replace(".", ",")}%</span>
              </div>
              <div class="live-bar-pct" style="color:${hasPct ? (b.pct >= 0 ? "#10B981" : "#EF4444") : "#64748B"};">${hasPct ? formatPct(b.pct, 2) : "—"}</div>
              <div class="live-bar-eur money-mask">${hasPct ? formatSignedEur(b.eur, 2) : "—"}</div>
              ${priceStr ? `<div class="live-bar-price">${priceStr}</div>` : ""}
              ${b.sparkSvg ? `<div style="width:100%;max-width:74px;opacity:0.85;">${b.sparkSvg}</div>` : ""}
            </div>
          `;
        })
        .join("");

      return `
        <div class="live-group-card${g.closed ? " is-closed" : ""}" style="--grp-color:${g.color};">
          <div class="live-group-head">
            <span class="live-group-title">${g.title}</span>
            <span class="live-group-sum ${grpCls} money-mask" style="color:${grpEur > 0 ? "#10B981" : grpEur < 0 ? "#EF4444" : "#94A3B8"};">Cumul : ${formatSignedEur(grpEur, 2)}</span>
          </div>
          <div class="live-bars-row">${barsHtml}</div>
        </div>
      `;
    })
    .join("");

  // Clic sur une barre -> ferme le LIVE Wall et ouvre sa courbe 1J en direct
  groupsEl.querySelectorAll("[data-live-macro]").forEach((col) => {
    col.addEventListener("click", () => {
      const mid = col.dataset.liveMacro;
      if (!mid) return;
      closeLiveWall();
      state.selectedMacroId = mid;
      setDefaultPeriod("1J");
      renderAll();
      loadMacroChart(mid);
    });
  });
}

async function refreshLiveWallData() {
  const tickers = ["CW8.PA", "EWLD.PA", "DCAM.PA", "SP5.PA", "AEEM.PA", "GOLD.MI", "^GSPC", "^VIX", "^TNX", "BZ=F", "EURUSD=X"];
  await Promise.allSettled(
    tickers.map((tk) => {
      delete state.relayCache[`${tk}_1d`];
      return fetchRelayChart(tk, "1d");
    })
  );
  if (typeof fetchCryptoPrices === "function") {
    try { await fetchCryptoPrices(); } catch (_) {}
  }
  renderLiveWall();
  if (typeof renderAll === "function" && state.rawData) {
    renderSidebar(buildPortfolios(state.rawData));
  }
  if (typeof window.initAndLoadLiveTimeline === "function") {
    window.initAndLoadLiveTimeline(true);
  }
}

function openLiveWall() {
  const modal = document.getElementById("live-wall-modal");
  if (!modal) return;
  modal.classList.remove("hidden");
  if (typeof window.initAndLoadLiveTimeline === "function") {
    window.initAndLoadLiveTimeline();
  }
  document.body.style.overflow = "hidden";
  renderLiveWall();
  refreshLiveWallData();
  if (__liveWallClockTimer) clearInterval(__liveWallClockTimer);
  if (__liveWallRefreshTimer) clearInterval(__liveWallRefreshTimer);
  __liveWallClockTimer = setInterval(updateLiveWallClocks, 1000);
  __liveWallRefreshTimer = setInterval(refreshLiveWallData, 60000);
  if (window.lucide) window.lucide.createIcons();
}

function closeLiveWall() {
  const modal = document.getElementById("live-wall-modal");
  if (modal) modal.classList.add("hidden");
  document.body.style.overflow = "";
  if (__liveWallClockTimer) { clearInterval(__liveWallClockTimer); __liveWallClockTimer = null; }
  if (__liveWallRefreshTimer) { clearInterval(__liveWallRefreshTimer); __liveWallRefreshTimer = null; }
}

function initLiveWall() {
  const modal = document.getElementById("live-wall-modal");
  if (!modal || modal.dataset.bound) return;
  modal.dataset.bound = "1";
  document.getElementById("live-wall-open-btn")?.addEventListener("click", openLiveWall);
  document.getElementById("live-wall-close-btn")?.addEventListener("click", closeLiveWall);
  document.getElementById("live-wall-refresh-btn")?.addEventListener("click", refreshLiveWallData);
  document.querySelectorAll("[data-live-scale]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-live-scale]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.liveWallScale = btn.dataset.liveScale || "individual";
      renderLiveWall();
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeLiveWall();
  });
}

/* ==================== LIVE WALL: FRISE CHRONOLOGIQUE DE LA JOURNÉE ==================== */
(() => {
  const tl = {
    inited: false,
    items: [],
    activeCat: "all",
    selectedInfo: null,
    lastFetchTs: 0,
    windowLabel: "24h",
  };

  const START_MIN = 8 * 60;
  const END_MIN = 22 * 60;
  const MILESTONES = [
    { h: 9, m: 0, label: "09h00", title: "Ouverture Euronext Paris", desc: "Début de la séance européenne (CAC 40, ETF CW8 / SP5 / EWLD / AEEM)." },
    { h: 10, m: 0, label: "10h00", title: "Pré-market US", desc: "Début des échanges pré-ouverture sur les actions américaines (04h00 ET)." },
    { h: 14, m: 30, label: "14h30", title: "Stats US majeures", desc: "Créneau habituel des publications macro américaines (CPI, NFP, ventes au détail, PIB)." },
    { h: 15, m: 30, label: "15h30", title: "Ouverture Wall Street", desc: "Début de séance NYSE & Nasdaq (forte volatilité sur S&P 500 et valeurs tech)." },
    { h: 17, m: 30, label: "17h30", title: "Clôture Paris", desc: "Fin de séance Euronext Paris (dernier cours officiel de vos ETF)." },
    { h: 20, m: 0, label: "20h00", title: "Fed / FOMC", desc: "Créneau des décisions de taux et conférences de presse de la Fed." },
    { h: 22, m: 0, label: "22h00", title: "Clôture US", desc: "Fin de séance régulière américaine (les résultats after-market tombent ensuite)." },
  ];

  const CAT_LABELS = {
    macro: "📊 Macro",
    earnings: "💼 Earnings",
    cb: "🎤 Fed / BCE",
    market: "📰 Marchés",
  };

  function getParisNowMins() {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Paris",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(new Date());
      const h = Number(parts.find((p) => p.type === "hour")?.value || 0);
      const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
      return { h: h === 24 ? 0 : h, m, mins: (h === 24 ? 0 : h) * 60 + m };
    } catch (_e) {
      const d = new Date();
      return { h: d.getHours(), m: d.getMinutes(), mins: d.getHours() * 60 + d.getMinutes() };
    }
  }

  function classifyItem(title) {
    const t = String(title || "").toLowerCase();
    if (/(fed|bce|powell|lagarde|fomc|banque centrale|taux directeur|discours)/.test(t)) return "cb";
    if (/(résultat|resultats|bénéfice|benefice|chiffre d'affaires|trimestr|earnings|prévision|prevision|guidance|dividende|nvidia|apple|microsoft|tesla|amazon|lvmh)/.test(t)) return "earnings";
    if (/(inflation|cpi|pib|emploi|chômage|chomage|pmi|taux|obligat|macro|dette|déficit|deficit|croissance)/.test(t)) return "macro";
    return "market";
  }

  function fmtHm(dateObj) {
    try {
      return new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        hour: "2-digit",
        minute: "2-digit",
      }).format(dateObj);
    } catch (_e) {
      return `${String(dateObj.getHours()).padStart(2, "0")}:${String(dateObj.getMinutes()).padStart(2, "0")}`;
    }
  }

  function fmtRelativeAge(dateObj) {
    if (!dateObj) return "—";
    const diffMin = Math.max(0, Math.round((Date.now() - dateObj.getTime()) / 60000));
    if (diffMin < 2) return "à l'instant";
    if (diffMin < 60) return `il y a ${diffMin} min`;
    const diffH = Math.round(diffMin / 60);
    if (diffH < 24) return `il y a ${diffH}h · ${fmtHm(dateObj)}`;
    return `hier · ${fmtHm(dateObj)}`;
  }

  function stripHtml(raw) {
    if (!raw) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = raw;
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  }

  function pctPos(mins) {
    const clamped = Math.max(START_MIN, Math.min(END_MIN, mins));
    return ((clamped - START_MIN) / (END_MIN - START_MIN)) * 100;
  }

  function renderSummary() {
    const el = document.getElementById("live-tl-summary");
    if (!el) return;
    if (!tl.items.length) {
      el.classList.add("hidden");
      return;
    }
    const counts = { macro: 0, earnings: 0, cb: 0, market: 0 };
    tl.items.forEach((it) => { counts[it.cat] = (counts[it.cat] || 0) + 1; });

    // Construit une vraie synthèse instantanée sans sortir de l'appli
    const bullets = [];
    const pick = (cat) => tl.items.find((i) => i.cat === cat);
    const topCb = pick("cb");
    const topMacro = pick("macro");
    const topEarn = pick("earnings");
    const topMkt = pick("market");

    if (topMkt) bullets.push(`<strong>Marchés (${escapeHtml(topMkt.relAge)}) :</strong> ${escapeHtml(topMkt.title)}`);
    if (topMacro) bullets.push(`<strong>Macro (${escapeHtml(topMacro.relAge)}) :</strong> ${escapeHtml(topMacro.title)}`);
    if (topCb) bullets.push(`<strong>Fed / BCE (${escapeHtml(topCb.relAge)}) :</strong> ${escapeHtml(topCb.title)}`);
    if (topEarn) bullets.push(`<strong>Entreprises (${escapeHtml(topEarn.relAge)}) :</strong> ${escapeHtml(topEarn.title)}`);

    // Complète si une catégorie est vide
    if (bullets.length < 3) {
      tl.items.slice(0, 4).forEach((it) => {
        const line = `<strong>${CAT_LABELS[it.cat]} (${escapeHtml(it.relAge)}) :</strong> ${escapeHtml(it.title)}`;
        if (bullets.length < 4 && !bullets.includes(line)) bullets.push(line);
      });
    }

    // Ajoute une ligne de contexte chiffré en direct (VIX / Brent / Crypto)
    const vix = Number(state?.macroPrices?.vix?.val ?? state?.macroPrices?.vix?.price);
    const brent = Number(state?.macroPrices?.brent?.val ?? state?.macroPrices?.brent?.price);
    const btcChg = Number(state?.cryptoPrices?.btc?.changeToday ?? state?.cryptoPrices?.btc?.change24h);
    const ctxParts = [];
    if (Number.isFinite(vix)) ctxParts.push(`VIX ${vix.toFixed(1).replace(".", ",")} (${vix < 18 ? "calme" : vix <= 25 ? "tension" : "nerveux"})`);
    if (Number.isFinite(brent)) ctxParts.push(`Brent ${brent.toFixed(2).replace(".", ",")} $`);
    if (Number.isFinite(btcChg)) ctxParts.push(`BTC ${btcChg >= 0 ? "+" : ""}${btcChg.toFixed(2).replace(".", ",")} %`);
    const ctxLine = ctxParts.length ? `<div style="margin-top:5px;font-size:11px;color:#94A3B8;">Contexte direct : ${ctxParts.join(" · ")}</div>` : "";

    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="live-tl-summary-head">🧠 Synthèse en bref — ${tl.items.length} dépêches fraîches (&lt; ${tl.windowLabel})</div>
      <ul>${bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
      ${ctxLine}
    `;
  }

  function renderAxis() {
    const axisEl = document.getElementById("live-tl-axis");
    if (!axisEl) return;
    const now = getParisNowMins();
    const nowLbl = `${String(now.h).padStart(2, "0")}h${String(now.m).padStart(2, "0")}`;

    const msHtml = MILESTONES.map((ms, idx) => {
      const mTotal = ms.h * 60 + ms.m;
      const past = now.mins >= mTotal;
      return `
        <button type="button" class="live-tl-milestone ${past ? "past" : ""}" style="left:${pctPos(mTotal)}%;" data-tl-ms="${idx}" title="${escapeHtml(ms.title)} (${ms.label})">
          <span class="live-tl-ms-dot"></span>
          <span class="live-tl-ms-lbl">${ms.label}</span>
        </button>`;
    }).join("");

    const filtered = tl.activeCat === "all" ? tl.items : tl.items.filter((i) => i.cat === tl.activeCat);
    const todayStr = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
    const dotsHtml = filtered
      .filter((it) => it.dateObj && it.dateObj.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) === todayStr)
      .slice(0, 24)
      .map((it) => {
        if (it.mins < START_MIN || it.mins > END_MIN) return "";
        return `<button type="button" class="live-tl-news-dot ${it.cat}" style="left:${pctPos(it.mins)}%;" data-tl-news-title="${escapeHtml(it.title)}" data-tl-news-link="${escapeHtml(it.link)}" data-tl-news-hm="${escapeHtml(it.relAge)}" data-tl-news-snip="${escapeHtml(it.snippet || "")}" title="${escapeHtml(it.hm + " — " + it.title)}"></button>`;
      })
      .join("");

    const nowHtml = now.mins >= START_MIN && now.mins <= END_MIN
      ? `<div class="live-tl-now" style="left:${pctPos(now.mins)}%;"><span class="live-tl-now-lbl">${nowLbl}</span></div>`
      : "";

    axisEl.innerHTML = `<div class="live-tl-track"></div>${msHtml}${dotsHtml}${nowHtml}`;

    axisEl.querySelectorAll("[data-tl-ms]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ms = MILESTONES[Number(btn.dataset.tlMs)];
        if (!ms) return;
        tl.selectedInfo = { html: `<strong>${ms.label} — ${escapeHtml(ms.title)}</strong> : ${escapeHtml(ms.desc)}` };
        renderSelected();
      });
    });

    axisEl.querySelectorAll("[data-tl-news-title]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.tlNewsTitle || "";
        const l = btn.dataset.tlNewsLink || "#";
        const hm = btn.dataset.tlNewsHm || "";
        const snip = btn.dataset.tlNewsSnip || "";
        tl.selectedInfo = {
          html: `<strong>${escapeHtml(hm)}</strong> — ${escapeHtml(t)}${snip ? `<br><span style="color:#94A3B8;font-size:11px;">${escapeHtml(snip)}</span>` : ""} <a href="${escapeHtml(l)}" target="_blank" rel="noopener" style="color:#38BDF8;margin-left:6px;">Source ↗</a>`,
        };
        renderSelected();
      });
    });
  }

  function renderSelected() {
    const el = document.getElementById("live-tl-selected");
    if (!el) return;
    if (!tl.selectedInfo) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    el.innerHTML = `<span>${tl.selectedInfo.html}</span><button type="button" class="ruler-mini-btn" id="live-tl-sel-close">✕</button>`;
    document.getElementById("live-tl-sel-close")?.addEventListener("click", () => {
      tl.selectedInfo = null;
      renderSelected();
    });
  }

  function renderFeed() {
    const feedEl = document.getElementById("live-tl-feed");
    if (!feedEl) return;
    const filtered = tl.activeCat === "all" ? tl.items : tl.items.filter((i) => i.cat === tl.activeCat);
    if (!filtered.length) {
      feedEl.innerHTML = `<div class="live-tl-empty">Aucune dépêche fraîche (&lt; ${tl.windowLabel}) dans cette catégorie pour le moment.</div>`;
      return;
    }
    feedEl.innerHTML = filtered
      .slice(0, 18)
      .map(
        (it) => `
        <a class="live-tl-item" href="${escapeHtml(it.link)}" target="_blank" rel="noopener">
          <div class="live-tl-item-meta">
            <span class="live-tl-badge ${it.cat}">${CAT_LABELS[it.cat] || "Actu"}</span>
            <span>${escapeHtml(it.relAge)}${it.source ? " · " + escapeHtml(it.source) : ""}</span>
          </div>
          <div class="live-tl-item-title">${escapeHtml(it.title)}</div>
          ${it.snippet && it.snippet.toLowerCase() !== it.title.toLowerCase() ? `<div class="live-tl-item-snippet">${escapeHtml(it.snippet)}</div>` : ""}
        </a>`
      )
      .join("");
  }

  async function fetchRssQuery(query) {
    if (typeof URL_RELAIS === "undefined" || !URL_RELAIS) return [];
    try {
      const res = await fetchWithTimeout(`${URL_RELAIS}?rss=${encodeURIComponent(query)}`, 8000);
      if (!res.ok) return [];
      const xmlText = await res.text();
      const doc = new DOMParser().parseFromString(xmlText, "text/xml");
      const nodes = [...doc.querySelectorAll("item")];
      return nodes.slice(0, 14).map((n) => {
        const rawTitle = n.querySelector("title")?.textContent?.trim() || "";
        const link = n.querySelector("link")?.textContent?.trim() || "#";
        const pubRaw = n.querySelector("pubDate")?.textContent?.trim() || "";
        const srcTag = n.querySelector("source")?.textContent?.trim() || "";
        const descRaw = n.querySelector("description")?.textContent?.trim() || "";
        const dateObj = pubRaw ? new Date(pubRaw) : null;
        const validDate = dateObj && !Number.isNaN(dateObj.getTime()) ? dateObj : null;
        let mins = 0;
        if (validDate) {
          try {
            const p = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(validDate);
            const hh = Number(p.find((x) => x.type === "hour")?.value || 0);
            const mm = Number(p.find((x) => x.type === "minute")?.value || 0);
            mins = (hh === 24 ? 0 : hh) * 60 + mm;
          } catch (_e) {}
        }
        const cleanTitle = rawTitle.replace(/\s*-\s*[^-]+$/, "").trim() || rawTitle;
        let snippet = stripHtml(descRaw);
        if (snippet.startsWith(cleanTitle)) snippet = snippet.slice(cleanTitle.length).trim();
        if (srcTag && snippet.endsWith(srcTag)) snippet = snippet.slice(0, -srcTag.length).trim();
        snippet = snippet.replace(/^[-–—\s]+/, "").trim();
        return {
          title: cleanTitle,
          snippet: snippet.length > 12 ? snippet : "",
          source: srcTag,
          link,
          dateObj: validDate,
          hm: validDate ? fmtHm(validDate) : "--:--",
          relAge: fmtRelativeAge(validDate),
          mins,
          cat: classifyItem(rawTitle),
        };
      });
    } catch (_e) {
      return [];
    }
  }

  async function loadTimeline(force = false) {
    const feedEl = document.getElementById("live-tl-feed");
    const stale = Date.now() - tl.lastFetchTs > 3 * 60 * 1000;
    renderAxis();
    if (!force && !stale && tl.items.length) {
      renderSummary();
      renderFeed();
      return;
    }
    if (feedEl) feedEl.innerHTML = `<div class="live-tl-empty">Recherche des dépêches fraîches du jour (&lt; 24h)…</div>`;
    // Force Google News FR à ne renvoyer QUE les infos des dernières 24h (when:1d)
    const [a, b, c] = await Promise.all([
      fetchRssQuery("bourse marchés CAC 40 Wall Street when:1d"),
      fetchRssQuery("Fed BCE inflation taux économie when:1d"),
      fetchRssQuery("résultats actions S&P 500 Nasdaq bitcoin when:1d"),
    ]);
    const seen = new Set();
    let merged = [...a, ...b, ...c].filter((it) => {
      const k = it.title.toLowerCase().slice(0, 48);
      if (!k || seen.has(k) || !it.dateObj) return false;
      seen.add(k);
      return true;
    });
    merged.sort((x, y) => y.dateObj.getTime() - x.dateObj.getTime());

    // Filtre strictement < 24h (ou < 48h le week-end / tôt le matin si moins de 4 dépêches)
    const nowMs = Date.now();
    const fresh24 = merged.filter((it) => nowMs - it.dateObj.getTime() <= 24 * 3600 * 1000);
    if (fresh24.length >= 4) {
      tl.items = fresh24;
      tl.windowLabel = "24h";
    } else {
      const fresh48 = merged.filter((it) => nowMs - it.dateObj.getTime() <= 48 * 3600 * 1000);
      tl.items = fresh48.length ? fresh48 : merged.slice(0, 12);
      tl.windowLabel = fresh48.length ? "48h" : "dernières actus";
    }

    tl.lastFetchTs = Date.now();
    renderSummary();
    renderAxis();
    renderFeed();
  }

  function bindOnce() {
    if (tl.inited) return;
    tl.inited = true;
    document.querySelectorAll("[data-tl-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        tl.activeCat = btn.dataset.tlCat || "all";
        document.querySelectorAll("[data-tl-cat]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAxis();
        renderFeed();
      });
    });
    document.getElementById("live-tl-refresh-btn")?.addEventListener("click", () => loadTimeline(true));
  }

  window.initAndLoadLiveTimeline = (force = false) => {
    bindOnce();
    loadTimeline(Boolean(force));
  };

  setInterval(() => {
    const modal = document.getElementById("live-wall-modal");
    if (modal && !modal.classList.contains("hidden")) {
      renderAxis();
    }
  }, 30000);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { bindOnce(); renderAxis(); });
  } else {
    bindOnce();
    renderAxis();
  }
})();


