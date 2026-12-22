// ==================== STATUTS DE MARCHÉ EN DIRECT (OUVERT / PRÉ-MARKET / FERMÉ) ====================
(function initMarketStatusIndicators() {
  const getTimeInTz = (tz) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const wd = parts.find((p) => p.type === "weekday")?.value || "Mon";
    const h = Number(parts.find((p) => p.type === "hour")?.value || 0);
    const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const isWknd = wd === "Sat" || wd === "Sun";
    return { wd, mins: (h === 24 ? 0 : h) * 60 + m, isWknd };
  };

  window.getMarketStatus = (macroId) => {
    if (!macroId) return { cls: "closed", label: "Fermé" };
    const meta = MACRO_META?.[macroId] || {};
    const sym = String(meta.yahooSymbol || "").toUpperCase();

    // Crypto 24h/24 · 7j/7
    if (macroId === "btc" || macroId === "eth" || sym === "BTC-EUR" || sym === "ETH-EUR") {
      return { cls: "open", label: "Ouvert 24h/24" };
    }

    // Forex / Pétrole Brent (dimanche soir -> vendredi soir)
    if (macroId === "eurusd" || macroId === "brent" || sym === "EURUSD=X" || sym === "BZ=F") {
      const ny = getTimeInTz("America/New_York");
      const open = !(ny.wd === "Sat" || (ny.wd === "Fri" && ny.mins >= 17 * 60) || (ny.wd === "Sun" && ny.mins < 18 * 60));
      return open ? { cls: "open", label: "Ouvert (24h/5j)" } : { cls: "closed", label: "Fermé" };
    }

    // Tokyo (Nikkei 225) : 09h00-11h30 & 12h30-15h00 JST
    if (macroId === "nikkei" || sym === "^N225" || sym.endsWith(".KS")) {
      const jp = getTimeInTz("Asia/Tokyo");
      if (jp.isWknd) return { cls: "closed", label: "Fermé" };
      if ((jp.mins >= 9 * 60 && jp.mins < 11 * 60 + 30) || (jp.mins >= 12 * 60 + 30 && jp.mins < 15 * 60)) {
        return { cls: "open", label: "Ouvert (Tokyo)" };
      }
      if (jp.mins >= 8 * 60 && jp.mins < 9 * 60) {
        return { cls: "pre", label: "Pré-market (Tokyo)" };
      }
      return { cls: "closed", label: "Fermé (Tokyo)" };
    }

    // Europe (Euronext Paris / Milan / Francfort) : 09h00-17h30 CET, pré-open 08h00-09h00
    if (sym.endsWith(".PA") || sym.endsWith(".MI") || sym.endsWith(".DE")) {
      const par = getTimeInTz("Europe/Paris");
      if (par.isWknd) return { cls: "closed", label: "Fermé" };
      if (par.mins >= 9 * 60 && par.mins < 17 * 60 + 30) return { cls: "open", label: "Ouvert (Paris)" };
      if (par.mins >= 8 * 60 && par.mins < 9 * 60) return { cls: "pre", label: "Pré-market (Paris)" };
      return { cls: "closed", label: "Fermé (Paris)" };
    }

    // US (S&P 500, VIX, US10Y, actions US) : 09h30-16h00 ET, pré-market 04h00-09h30 ET
    const ny = getTimeInTz("America/New_York");
    if (ny.isWknd) return { cls: "closed", label: "Fermé (US)" };
    if (ny.mins >= 9 * 60 + 30 && ny.mins < 16 * 60) return { cls: "open", label: "Ouvert (US)" };
    if (ny.mins >= 4 * 60 && ny.mins < 9 * 60 + 30) {
      const yMeta = state?.relayMeta?.[sym] || {};
      const regPx = Number(yMeta.regularMarketPrice);
      const yPre = Number(yMeta.preMarketPrice);
      let prePx = NaN;
      let prePct = NaN;
      if (Number.isFinite(yPre) && yPre > 0 && (!Number.isFinite(regPx) || Math.abs(yPre - regPx) > 0.001)) {
        prePx = yPre;
        if (Number.isFinite(regPx) && regPx > 0) prePct = ((yPre - regPx) / regPx) * 100;
      }
      const dec = meta.decimals ?? 2;
      const unit = meta.unit || " $";
      const pctStr = Number.isFinite(prePct)
        ? ` (${prePct >= 0 ? "+" : ""}${prePct.toFixed(2).replace(".", ",")} %)`
        : "";
      const preStr = Number.isFinite(prePx)
        ? ` · ${prePx.toFixed(dec).replace(".", ",")}${unit}${pctStr}`
        : "";
      return { cls: "pre", label: `Pré-market${preStr}`, isPre: true, sym };
    }
    return { cls: "closed", label: "Fermé (US)" };
  };

  window.updateHeroMarketStatus = async () => {
    const pill = document.getElementById("hero-market-status");
    if (!pill) return;
    const mid = state?.selectedMacroId;
    if (!mid) {
      pill.classList.add("hidden");
      return;
    }
    let st = window.getMarketStatus(mid);
    pill.className = `market-status-pill ${st.cls}`;
    const prefix = st.cls === "pre" ? "🌅 " : "";
    pill.innerHTML = `<span class="mkt-dot ${st.cls}"></span><span>${prefix}${st.label}</span>`;

    // En pré-market US, tente un vrai prix temps réel via Finnhub (si la clé est enregistrée)
    if (st.isPre && st.sym) {
      const fKey = (localStorage.getItem("patrimoine_finnhub_key_v1") || "").trim();
      const cached = state?.finnhubPreQuote?.[st.sym];
      const stale = !cached || Date.now() - cached.ts > 60000;
      if (fKey && stale && !st.sym.startsWith("^") && !st.sym.includes("=")) {
        try {
          const cleanSym = st.sym.replace("-", ".");
          const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(cleanSym)}&token=${encodeURIComponent(fKey)}`);
          if (res.ok) {
            const q = await res.json();
            if (!state.finnhubPreQuote) state.finnhubPreQuote = {};
            state.finnhubPreQuote[st.sym] = { c: Number(q.c), pc: Number(q.pc), ts: Date.now() };
            st = window.getMarketStatus(mid);
            pill.innerHTML = `<span class="mkt-dot ${st.cls}"></span><span>🌅 ${st.label}</span>`;
          }
        } catch (_e) {}
      }
    }
  };

  document.addEventListener("click", () => {
    setTimeout(window.updateHeroMarketStatus, 80);
  });
  setInterval(window.updateHeroMarketStatus, 30000);
})();

/* ==================== TRADINGVIEW-STYLE RULER (MESURER) ==================== */
(() => {
  const ruler = {
    active: false,
    idxA: null,
    idxB: null,
    locked: false,
    boundZr: null,
    boundChartKey: null,
  };

  function getEls() {
    return {
      btn: document.getElementById("chart-ruler-btn"),
      hud: document.getElementById("ruler-hud"),
      stage: document.querySelector(".main-chart-stage"),
      overlay: document.getElementById("chart-ruler-overlay"),
      box: document.getElementById("chart-ruler-box"),
      tag: document.getElementById("chart-ruler-tag"),
      dotA: document.getElementById("chart-ruler-anchor-a"),
      dotB: document.getElementById("chart-ruler-anchor-b"),
    };
  }

  function formatRulerValue(v) {
    if (!Number.isFinite(v)) return "—";
    if (state?.selectedMacroId && typeof MACRO_META !== "undefined" && MACRO_META[state.selectedMacroId]) {
      return formatMacroValue(v, MACRO_META[state.selectedMacroId]);
    }
    return formatEur(v, 0);
  }

  function formatRulerDelta(diff) {
    if (!Number.isFinite(diff)) return "—";
    const sign = diff >= 0 ? "+" : "";
    if (state?.selectedMacroId && typeof MACRO_META !== "undefined" && MACRO_META[state.selectedMacroId]) {
      const meta = MACRO_META[state.selectedMacroId];
      const dec = meta.decimals ?? 2;
      const unit = meta.unit ? ` ${meta.unit.trim()}` : "";
      return `${sign}${diff.toFixed(dec).replace(".", ",")}${unit}`;
    }
    return formatSignedEur(diff, 0);
  }

  function extractSeriesFromMainChart() {
    const chart = state?.charts?.main;
    if (!chart) return null;
    let opt = null;
    try {
      opt = chart.getOption();
    } catch (_e) {
      return null;
    }
    if (!opt || !opt.xAxis || !opt.xAxis.length || !opt.series || !opt.series.length) return null;
    const xData = opt.xAxis[0].data || [];
    if (xData.length < 2) return null;

    const primary = opt.series.find((s) => s.type === "candlestick") || opt.series[0];
    if (!primary || !Array.isArray(primary.data)) return null;

    const vals = primary.data.map((pt) => {
      if (pt === null || pt === undefined) return NaN;
      if (typeof pt === "number") return pt;
      if (Array.isArray(pt)) {
        if (primary.type === "candlestick") return Number(pt[1]);
        return Number(pt[pt.length - 1]);
      }
      if (typeof pt === "object") {
        if (Array.isArray(pt.value)) {
          return primary.type === "candlestick" ? Number(pt.value[1]) : Number(pt.value[pt.value.length - 1]);
        }
        return Number(pt.value);
      }
      return NaN;
    });

    if (vals.filter((v) => Number.isFinite(v)).length < 2) return null;
    return { xData, vals, chart };
  }

  function nearestValidIndex(vals, rawIdx) {
    if (!vals.length) return null;
    let i = Math.max(0, Math.min(vals.length - 1, Math.round(rawIdx)));
    if (Number.isFinite(vals[i])) return i;
    for (let d = 1; d < vals.length; d++) {
      if (i - d >= 0 && Number.isFinite(vals[i - d])) return i - d;
      if (i + d < vals.length && Number.isFinite(vals[i + d])) return i + d;
    }
    return null;
  }

  function getIndexFromEvent(evt) {
    const data = extractSeriesFromMainChart();
    if (!data) return null;
    const { chart, vals } = data;
    const px = [evt.offsetX, evt.offsetY];
    let pt = null;
    try {
      pt = chart.convertFromPixel({ seriesIndex: 0 }, px);
    } catch (_e) {
      return null;
    }
    if (!pt || !Number.isFinite(pt[0])) return null;
    return nearestValidIndex(vals, pt[0]);
  }

  function hideBoxOnly() {
    const { box, dotA, dotB } = getEls();
    if (box) box.classList.add("hidden");
    if (dotA) dotA.classList.add("hidden");
    if (dotB) dotB.classList.add("hidden");
  }

  function renderHintHud(msg) {
    const { hud } = getEls();
    if (!hud) return;
    hud.className = "ruler-hud";
    hud.innerHTML = `
      <span>📏 <strong>Mode Mesure</strong> — ${msg}</span>
      <span class="ruler-hud-actions">
        <button type="button" class="ruler-mini-btn" data-ruler-action="close">Fermer</button>
      </span>
    `;
  }

  function renderRuler() {
    const { overlay, box, tag, dotA, dotB, hud } = getEls();
    if (!ruler.active || !overlay || !box || !tag || !dotA || !dotB || !hud) return;

    const data = extractSeriesFromMainChart();
    if (!data) return;
    const { xData, vals, chart } = data;

    if (ruler.idxA === null) {
      overlay.classList.remove("hidden");
      hideBoxOnly();
      renderHintHud("cliquez sur le point de départ, puis sur le point d'arrivée.");
      return;
    }

    const iA = nearestValidIndex(vals, ruler.idxA);
    if (iA === null) return;
    const pA = chart.convertToPixel({ seriesIndex: 0 }, [iA, vals[iA]]);
    if (!pA || !Number.isFinite(pA[0]) || !Number.isFinite(pA[1])) return;

    overlay.classList.remove("hidden");
    dotA.style.left = `${pA[0]}px`;
    dotA.style.top = `${pA[1]}px`;
    dotA.className = "chart-ruler-dot";

    if (ruler.idxB === null) {
      box.classList.add("hidden");
      dotB.classList.add("hidden");
      renderHintHud(`départ fixé (${escapeHtml(String(xData[iA] ?? ""))} · <strong>${escapeHtml(formatRulerValue(vals[iA]))}</strong>). Cliquez sur le point d'arrivée.`);
      return;
    }

    const iB = nearestValidIndex(vals, ruler.idxB);
    if (iB === null) return;

    const startIdx = Math.min(iA, iB);
    const endIdx = Math.max(iA, iB);
    const vStart = vals[startIdx];
    const vEnd = vals[endIdx];
    const pStart = chart.convertToPixel({ seriesIndex: 0 }, [startIdx, vStart]);
    const pEnd = chart.convertToPixel({ seriesIndex: 0 }, [endIdx, vEnd]);
    if (!pStart || !pEnd || !Number.isFinite(pStart[0]) || !Number.isFinite(pEnd[0])) return;

    const diff = vEnd - vStart;
    const pct = vStart !== 0 ? (diff / Math.abs(vStart)) * 100 : 0;
    const isUp = diff >= 0;
    const cls = isUp ? "up" : "down";

    let minV = Infinity;
    let maxV = -Infinity;
    for (let k = startIdx; k <= endIdx; k++) {
      if (Number.isFinite(vals[k])) {
        if (vals[k] < minV) minV = vals[k];
        if (vals[k] > maxV) maxV = vals[k];
      }
    }

    const pHigh = chart.convertToPixel({ seriesIndex: 0 }, [startIdx, maxV]);
    const pLow = chart.convertToPixel({ seriesIndex: 0 }, [startIdx, minV]);
    const boxLeft = Math.min(pStart[0], pEnd[0]);
    const boxWidth = Math.max(2, Math.abs(pEnd[0] - pStart[0]));
    const boxTop = Number.isFinite(pHigh?.[1]) && Number.isFinite(pLow?.[1])
      ? Math.min(pHigh[1], pLow[1])
      : Math.min(pStart[1], pEnd[1]);
    const boxHeight = Number.isFinite(pHigh?.[1]) && Number.isFinite(pLow?.[1])
      ? Math.max(24, Math.abs(pLow[1] - pHigh[1]))
      : Math.max(24, Math.abs(pEnd[1] - pStart[1]));

    box.className = `chart-ruler-box ${cls}`;
    box.style.left = `${boxLeft}px`;
    box.style.top = `${boxTop}px`;
    box.style.width = `${boxWidth}px`;
    box.style.height = `${boxHeight}px`;

    dotA.className = `chart-ruler-dot ${cls}`;
    dotB.style.left = `${pEnd[0]}px`;
    dotB.style.top = `${pEnd[1]}px`;
    dotB.className = `chart-ruler-dot ${cls}`;

    const sign = pct >= 0 ? "+" : "";
    const pctStr = `${sign}${pct.toFixed(2).replace(".", ",")} %`;
    const nbPts = endIdx - startIdx + 1;
    const lblStart = String(xData[startIdx] ?? "");
    const lblEnd = String(xData[endIdx] ?? "");

    tag.innerHTML = `<div style="color:${isUp ? "#34D399" : "#F87171"};font-weight:700;">${escapeHtml(pctStr)}</div><div>${escapeHtml(formatRulerDelta(diff))}</div><div style="font-size:10px;color:#94A3B8;">${nbPts} pt${nbPts > 1 ? "s" : ""}</div>`;

    hud.className = `ruler-hud ${cls}`;
    hud.innerHTML = `
      <span>📏 <strong>${escapeHtml(lblStart)}</strong> → <strong>${escapeHtml(lblEnd)}</strong></span>
      <span class="ruler-delta ${cls}">${escapeHtml(formatRulerDelta(diff))} (${escapeHtml(pctStr)})</span>
      <span class="ruler-hud-meta">Départ ${escapeHtml(formatRulerValue(vStart))} → Arrivée ${escapeHtml(formatRulerValue(vEnd))} · Plage ${escapeHtml(formatRulerValue(minV))}–${escapeHtml(formatRulerValue(maxV))} · ${nbPts} pt${nbPts > 1 ? "s" : ""}</span>
      <span class="ruler-hud-actions">
        <button type="button" class="ruler-mini-btn" data-ruler-action="reset">Nouvelle mesure</button>
        <button type="button" class="ruler-mini-btn" data-ruler-action="close">✕</button>
      </span>
    `;
  }

  function unbindZr() {
    if (ruler.boundZr) {
      try {
        ruler.boundZr.off("click", onZrClick);
        ruler.boundZr.off("mousemove", onZrMove);
      } catch (_e) {}
      ruler.boundZr = null;
    }
  }

  function bindZr() {
    const chart = state?.charts?.main;
    if (!chart) return;
    const zr = chart.getZr();
    if (ruler.boundZr === zr) return;
    unbindZr();
    ruler.boundZr = zr;
    zr.on("click", onZrClick);
    zr.on("mousemove", onZrMove);
    chart.on("datazoom", () => { if (ruler.active) renderRuler(); });
  }

  function onZrClick(evt) {
    if (!ruler.active) return;
    const idx = getIndexFromEvent(evt);
    if (idx === null) return;
    if (ruler.idxA === null || ruler.locked) {
      ruler.idxA = idx;
      ruler.idxB = null;
      ruler.locked = false;
    } else {
      ruler.idxB = idx;
      ruler.locked = true;
    }
    renderRuler();
  }

  function onZrMove(evt) {
    if (!ruler.active || ruler.idxA === null || ruler.locked) return;
    const idx = getIndexFromEvent(evt);
    if (idx === null) return;
    ruler.idxB = idx;
    renderRuler();
  }

  function setRulerActive(on) {
    const { btn, hud, stage, overlay } = getEls();
    ruler.active = Boolean(on);
    ruler.idxA = null;
    ruler.idxB = null;
    ruler.locked = false;
    if (btn) btn.classList.toggle("active", ruler.active);
    if (stage) stage.classList.toggle("ruler-active", ruler.active);
    if (ruler.active) {
      ruler.boundChartKey = `${state?.selectedMacroId || state?.selectedPortfolioId}_${state?.period}`;
      if (typeof stopChartReplay === "function") stopChartReplay(false);
      bindZr();
      renderRuler();
    } else {
      unbindZr();
      if (overlay) overlay.classList.add("hidden");
      if (hud) hud.classList.add("hidden");
      hideBoxOnly();
    }
  }

  function initRuler() {
    const { btn, hud } = getEls();
    if (!btn) return;
    btn.addEventListener("click", () => setRulerActive(!ruler.active));
    if (hud) {
      hud.addEventListener("click", (e) => {
        const actBtn = e.target.closest("[data-ruler-action]");
        if (!actBtn) return;
        const act = actBtn.getAttribute("data-ruler-action");
        if (act === "close") setRulerActive(false);
        if (act === "reset") {
          ruler.idxA = null;
          ruler.idxB = null;
          ruler.locked = false;
          renderRuler();
        }
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ruler.active) setRulerActive(false);
    });
    window.addEventListener("resize", () => {
      if (ruler.active) setTimeout(renderRuler, 60);
    });
    setInterval(() => {
      if (!ruler.active) return;
      const curKey = `${state?.selectedMacroId || state?.selectedPortfolioId}_${state?.period}`;
      if (ruler.boundChartKey && ruler.boundChartKey !== curKey) {
        setRulerActive(false);
      }
    }, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRuler);
  } else {
    initRuler();
  }
})();


/* ==================== HEATMAP FULLSCREEN, REAL RATE & ANNUAL PERF TABLE ==================== */
(() => {
  // 1) Plein écran sur la Heatmap en direct (S&P 500 / ETF / Crypto)
  function initHeatmapFullscreen() {
    const btn = document.getElementById("heatmap-fs-btn");
    const card = document.getElementById("indices-heatmap-anchor");
    if (!btn || !card || btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => {
      const isFs = card.classList.toggle("card-fullscreen");
      document.body.classList.toggle("has-card-fs", isFs);
      const ic = btn.querySelector("i");
      if (ic) ic.setAttribute("data-lucide", isFs ? "minimize-2" : "maximize-2");
      if (window.lucide) window.lucide.createIcons();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && card.classList.contains("card-fullscreen")) {
        card.classList.remove("card-fullscreen");
        document.body.classList.remove("has-card-fs");
      }
    });
  }

  // 2) Taux réel US 10 ans (US10Y nominal − Inflation attendue / Breakeven 10 ans)
  let simInflation = 2.35; // Référence breakeven 10Y US
  function getNominalUs10y() {
    const pts = state?.relayCache?.["^TNX_1d"] || state?.macroHistoryCache?.["us10y_1J"] || [];
    const yMeta = state?.relayMeta?.["^TNX"] || {};
    const v = Number(state?.macroPrices?.us10y?.price ?? state?.macroPrices?.us10y?.val ?? yMeta.regularMarketPrice ?? (pts.length ? pts[pts.length - 1].value : NaN));
    return Number.isFinite(v) && v > 0 ? v : NaN;
  }

  function renderRealRateCard() {
    const body = document.getElementById("real-rate-body");
    const badge = document.getElementById("real-rate-badge");
    if (!body) return;

    const nominal = getNominalUs10y();
    if (!Number.isFinite(nominal)) {
      body.innerHTML = `<div style="font-size:12px;color:#94A3B8;">Taux US 10 ans (^TNX) en cours de chargement… Cliquez sur <strong>US 10Y</strong> dans le menu pour l'actualiser.</div>`;
      if (badge) badge.textContent = "En attente";
      return;
    }
    const real = nominal - simInflation;
    const toneCls = real >= 2.0 ? "down" : real >= 0.8 ? "warn" : "up";
    const statusTxt = real >= 2.0
      ? "Restrictif (pression sur la Tech & l'Or)"
      : real >= 0.8
        ? "Équilibré (normalisation monétaire)"
        : real >= 0
          ? "Souple (soutien aux actions)"
          : "Négatif (très favorable aux actions & à l'Or)";

    const verdictDetail = real >= 2.0
      ? `À <strong>${real.toFixed(2).replace(".", ",")} %</strong> réel, le cash et les obligations US redeviennent très rémunérateurs face aux actions chères (Nasdaq / croissance) et à l'Or (qui ne verse pas de coupon).`
      : real >= 0.8
        ? `À <strong>${real.toFixed(2).replace(".", ",")} %</strong> réel, l'environnement reste gérable : les bénéfices des entreprises (et non la baisse des taux) tirent le marché.`
        : `À <strong>${real.toFixed(2).replace(".", ",")} %</strong> réel, l'inflation absorbe tout ou partie du rendement obligataire : historiquement favorable aux actifs réels (Actions, Or, Immobilier).`;

    if (badge) {
      badge.textContent = `Taux réel ${real >= 0 ? "+" : ""}${real.toFixed(2).replace(".", ",")} %`;
    }

    body.innerHTML = `
      <div class="real-rate-kpis">
        <div class="real-rate-kpi">
          <span class="rr-lbl">US 10Y Nominal (^TNX)</span>
          <span class="rr-val">${nominal.toFixed(2).replace(".", ",")} %</span>
        </div>
        <div class="real-rate-kpi">
          <span class="rr-lbl">Inflation attendue (10 ans)</span>
          <span class="rr-val" id="rr-inf-val">${simInflation.toFixed(2).replace(".", ",")} %</span>
        </div>
        <div class="real-rate-kpi">
          <span class="rr-lbl">Taux réel (Nominal − Inflation)</span>
          <span class="rr-val ${toneCls}">${real >= 0 ? "+" : ""}${real.toFixed(2).replace(".", ",")} %</span>
        </div>
      </div>
      <div class="real-rate-sim">
        <span>Simuler l'inflation attendue :</span>
        <input type="range" id="rr-inf-slider" min="1.0" max="5.0" step="0.05" value="${simInflation.toFixed(2)}" />
        <span style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#94A3B8;">Défaut : 2,35 % (breakeven 10Y)</span>
      </div>
      <div class="real-rate-verdict">
        <strong>Lecture : ${statusTxt}</strong> — ${verdictDetail}
      </div>
    `;

    const slider = document.getElementById("rr-inf-slider");
    slider?.addEventListener("input", () => {
      simInflation = Number(slider.value);
      renderRealRateCard();
    });
  }

  // 3) Tableau de performance annuelle (style Portfolio Visualizer / Finary)
  function renderAnnualPerfTable() {
    const wrap = document.getElementById("annual-perf-table-wrap");
    const badge = document.getElementById("annual-perf-badge");
    if (!wrap) return;

    const hist = state?.rawData?.history || [];
    if (hist.length < 2) {
      wrap.innerHTML = `<div style="padding:12px;color:#94A3B8;font-size:12px;">Historique insuffisant.</div>`;
      return;
    }

    const portfolios = typeof buildPortfolios === "function" ? buildPortfolios(state.rawData) : [];
    const cur = portfolios.find((p) => p.id === state.selectedPortfolioId) || portfolios[0];
    const hKey = cur?.historyKey || "david";
    if (badge && cur) badge.textContent = cur.shortName || cur.name;

    const getVal = (row) => {
      if (hKey === "david") return Number(row.david);
      return Number(row.alloc?.[hKey] ?? row[hKey]);
    };

    const byYear = new Map();
    hist.forEach((row) => {
      const v = getVal(row);
      if (!row.dateObj || !Number.isFinite(v) || v <= 0) return;
      const y = row.dateObj.getFullYear();
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push({ dateObj: row.dateObj, label: row.label, val: v });
    });

    const years = [...byYear.keys()].sort((a, b) => b - a);
    if (!years.length) {
      wrap.innerHTML = `<div style="padding:12px;color:#94A3B8;font-size:12px;">Aucune donnée annuelle disponible pour ce portefeuille.</div>`;
      return;
    }

    const rowsHtml = years
      .map((y) => {
        const arr = byYear.get(y).sort((a, b) => a.dateObj - b.dateObj);
        const start = arr[0].val;
        const end = arr[arr.length - 1].val;
        const diff = end - start;
        const pct = start > 0 ? (diff / start) * 100 : 0;

        let best = null;
        let worst = null;
        let peak = arr[0].val;
        let maxDd = 0;
        for (let i = 0; i < arr.length; i++) {
          if (arr[i].val > peak) peak = arr[i].val;
          const dd = peak > 0 ? ((arr[i].val - peak) / peak) * 100 : 0;
          if (dd < maxDd) maxDd = dd;
          if (i > 0 && arr[i - 1].val > 0) {
            const mPct = ((arr[i].val - arr[i - 1].val) / arr[i - 1].val) * 100;
            if (!best || mPct > best.pct) best = { pct: mPct, label: arr[i].label };
            if (!worst || mPct < worst.pct) worst = { pct: mPct, label: arr[i].label };
          }
        }
        const cls = diff >= 0 ? "pos" : "neg";
        return `
          <tr>
            <td><span class="yr-pill">${y}</span></td>
            <td class="num money-mask tabular-nums">${formatEur(start, 0)} → ${formatEur(end, 0)}</td>
            <td class="num money-mask tabular-nums ${cls}">${formatSignedEur(diff, 0)}</td>
            <td class="num tabular-nums ${cls}">${formatPct(pct, 1)}</td>
            <td class="num tabular-nums pos">${best ? `${formatPct(best.pct, 1)} <span style="color:#64748B;font-size:10px;">(${escapeHtml(best.label)})</span>` : "—"}</td>
            <td class="num tabular-nums neg">${worst ? `${formatPct(worst.pct, 1)} <span style="color:#64748B;font-size:10px;">(${escapeHtml(worst.label)})</span>` : "—"}</td>
            <td class="num tabular-nums neg">${maxDd < -0.05 ? formatPct(maxDd, 1) : "0,0 %"}</td>
            <td class="num" style="color:#94A3B8;font-size:11px;">${arr.length} mois</td>
          </tr>`;
      })
      .join("");

    wrap.innerHTML = `
      <table class="data-table annual-perf-table">
        <thead>
          <tr>
            <th>Année</th>
            <th class="num">Début → Fin</th>
            <th class="num">Variation (€)</th>
            <th class="num">Perf. (%)</th>
            <th class="num">Meilleur mois</th>
            <th class="num">Pire mois</th>
            <th class="num">Drawdown max</th>
            <th class="num">Relevés</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  function attachSubCardFullscreenButtons() {
    const cards = document.querySelectorAll("#tab-insights .sub-card, #tab-history .sub-card, #tab-crypto-onchain .sub-card");
    cards.forEach((card) => {
      if (card.dataset.fsAutoBound) return;
      const head = card.querySelector(".sub-card-header");
      if (!head) return;
      if (head.querySelector(".fs-toggle-btn")) {
        card.dataset.fsAutoBound = "1";
        return;
      }
      card.dataset.fsAutoBound = "1";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fs-toggle-btn";
      btn.title = "Agrandir en plein écran";
      btn.setAttribute("aria-label", "Agrandir en plein écran");
      btn.style.marginLeft = "8px";
      btn.style.flexShrink = "0";
      btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isFs = card.classList.toggle("card-fullscreen");
        document.body.classList.toggle("has-card-fs", isFs);
        setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
      });
      head.appendChild(btn);
    });
    if (!window.__subCardFsEscBound) {
      window.__subCardFsEscBound = true;
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        document.querySelectorAll(".sub-card.card-fullscreen").forEach((c) => c.classList.remove("card-fullscreen"));
        document.body.classList.remove("has-card-fs");
        setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
      });
    }
  }

  function refreshAllNew() {
    initHeatmapFullscreen();
    attachSubCardFullscreenButtons();
    renderRealRateCard();
    renderAnnualPerfTable();
    renderCryptoMonthlyHeatmap();
    updateHeroEtfIsinButton();
  }

  /* ==================== FICHE ETF / ETC (BOUTON ISIN CLIQUABLE) ==================== */
  const ETF_SHEETS = {
    etf_gold: {
      name: "Amundi Physical Gold ETC (C)",
      isin: "FR0013416716",
      ticker: "GOLD.MI",
      enveloppe: "CTO (Fortuneo) · PFU 31,4 %",
      ter: "0,12 % / an",
      aum: "10 408,93 M USD",
      emission: "21/05/2019",
      domicile: "Irlande",
      structure: "ETC (titre de créance)",
      replication: "Directe (physique)",
      distribution: "Capitalisant (C)",
      currency: "USD (coté EUR sur Milan)",
      horizon: "5 ans min.",
      index: "LBMA Gold Price PM USD (GOLDLNPM)",
      sri: 4,
      objective: "Reproduire fidèlement la valeur de l'or physique au comptant (London Bullion Market Association), déduction faite des frais de gestion (0,12 %/an). Chaque part est adossée à des lingots d'or stockés en coffre.",
      url: "https://www.amundietf.fr/fr/particuliers/produits/commodities/amundi-physical-gold-etc-c/fr0013416716",
    },
    etf_cw8: {
      name: "Amundi MSCI World UCITS ETF — EUR (C)",
      isin: "LU1681043599",
      ticker: "CW8.PA",
      enveloppe: "PEA (Fortuneo) · PS 18,4 %",
      ter: "0,38 % / an",
      aum: "≈ 3,5 Mrd EUR",
      emission: "18/04/2018",
      domicile: "Luxembourg",
      structure: "ETF UCITS",
      replication: "Synthétique (swap)",
      distribution: "Capitalisant (C)",
      currency: "EUR (non couvert)",
      horizon: "5 ans min.",
      index: "MSCI World Net Total Return (≈ 1 400 actions, 23 pays développés)",
      sri: 4,
      objective: "Exposer le PEA aux grandes et moyennes capitalisations des marchés développés mondiaux (~70 % États-Unis). Les dividendes sont automatiquement réinvestis dans l'ETF.",
      url: "https://www.amundietf.fr/fr/particuliers/produits/equity/amundi-msci-world-ucits-etf-eur-c/lu1681043599",
    },
    etf_ewld: {
      name: "Amundi MSCI World Swap UCITS ETF EUR Dist",
      isin: "LU2655993207",
      ticker: "EWLD.PA",
      enveloppe: "PEA (Fortuneo) · PS 18,4 %",
      ter: "0,38 % / an",
      aum: "≈ 450 M EUR",
      emission: "15/02/2024",
      domicile: "Luxembourg",
      structure: "ETF UCITS",
      replication: "Synthétique (swap)",
      distribution: "Distribuant (D)",
      currency: "EUR (non couvert)",
      horizon: "5 ans min.",
      index: "MSCI World Net Total Return",
      sri: 4,
      objective: "Même indice que CW8 mais à prix de part plus faible et en version distribuante (dividendes versés sur le compte espèces du PEA). En cours de consolidation vers DCAM (0,20 %).",
      url: "https://www.amundietf.fr/fr/particuliers/produits/equity/amundi-msci-world-swap-ucits-etf-eur-dist/lu2655993207",
    },
    etf_dcam: {
      name: "Amundi PEA Monde (MSCI World) UCITS ETF",
      isin: "FR001400U5Q4",
      ticker: "DCAM.PA",
      enveloppe: "PEA (Fortuneo) · PS 18,4 %",
      ter: "0,20 % / an",
      aum: "Nouvelle gamme PEA",
      emission: "2025",
      domicile: "France",
      structure: "ETF UCITS éligible PEA",
      replication: "Synthétique (swap)",
      distribution: "Capitalisant (C)",
      currency: "EUR (non couvert)",
      horizon: "5 ans min.",
      index: "MSCI World Net Total Return",
      sri: 4,
      objective: "Alternative Amundi plus récente et nettement moins chère (0,20 % vs 0,38 % sur CW8/EWLD) pour répliquer le MSCI World dans un PEA avec un prix de part très accessible (~5–6 €).",
      url: "https://www.amundietf.fr/fr/particuliers/produits/equity/amundi-pea-monde-msci-world-ucits-etf/fr001400u5q4",
    },
    etf_sp5: {
      name: "Amundi S&P 500 UCITS ETF — EUR (C)",
      isin: "LU0496786574",
      ticker: "SP5.PA",
      enveloppe: "AV Avenir 2 / PER Suravenir (0,60 % env. + 0,05 % ETF)",
      ter: "0,05 % / an",
      aum: "≈ 3 Mrd EUR",
      emission: "22/03/2010",
      domicile: "Luxembourg",
      structure: "ETF UCITS",
      replication: "Synthétique (swap)",
      distribution: "Capitalisant (C)",
      currency: "EUR (non couvert)",
      horizon: "5 ans min.",
      index: "S&P 500 Net Total Return (500 plus grandes entreprises US)",
      sri: 5,
      objective: "Suivre les 500 plus grandes sociétés américaines (Apple, Nvidia, Microsoft, Amazon, Alphabet…) en réinvestissant automatiquement les dividendes.",
      url: "https://www.amundietf.fr/fr/particuliers/produits/equity/amundi-sp-500-ucits-etf-eur-c/lu0496786574",
    },
    etf_aeem: {
      name: "Amundi MSCI Emerging Markets Swap UCITS ETF EUR",
      isin: "LU1681045370",
      ticker: "AEEM.PA",
      enveloppe: "AV Linxea Spirit 2 (0,50 % env. + 0,20 % ETF)",
      ter: "0,20 % / an",
      aum: "≈ 3,5 Mrd EUR",
      emission: "18/04/2018",
      domicile: "Luxembourg",
      structure: "ETF UCITS",
      replication: "Synthétique (swap)",
      distribution: "Capitalisant (C)",
      currency: "EUR (non couvert)",
      horizon: "5 ans min.",
      index: "MSCI Emerging Markets (Chine, Inde, Taïwan, Corée, Brésil…)",
      sri: 5,
      objective: "Exposer le portefeuille aux marchés émergents (TSMC, Tencent, Samsung, Alibaba, HDFC Bank…) en complément du MSCI World et du S&P 500.",
      url: "https://www.amundietf.fr/fr/particuliers/produits/equity/amundi-msci-emerging-markets-swap-ucits-etf-eur-c/lu1681045370",
    },
  };

  function ensureEtfModal() {
    let modal = document.getElementById("etf-isin-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "etf-isin-modal";
    modal.className = "etf-isin-modal hidden";
    modal.innerHTML = `<div class="etf-isin-backdrop" data-etf-close="1"></div><div class="etf-isin-panel" role="dialog" aria-modal="true" aria-label="Fiche ETF"></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target.closest?.("[data-etf-close]")) modal.classList.add("hidden");
      const cp = e.target.closest?.("[data-copy-isin]");
      if (cp) {
        const val = cp.dataset.copyIsin;
        navigator.clipboard?.writeText(val).catch(() => {});
        cp.textContent = "✓ Copié !";
        setTimeout(() => { cp.textContent = "📋 Copier ISIN"; }, 1400);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modal.classList.add("hidden");
    });
    return modal;
  }

  function openEtfModal(macroId) {
    const info = ETF_SHEETS[macroId];
    if (!info) return;
    const modal = ensureEtfModal();
    const panel = modal.querySelector(".etf-isin-panel");
    const sriHtml = [1, 2, 3, 4, 5, 6, 7]
      .map((n) => `<span class="sri-dot${n === info.sri ? " active" : ""}">${n}</span>`)
      .join("");
    panel.innerHTML = `
      <div class="etf-isin-head">
        <div>
          <span class="etf-isin-kicker">FICHE OFFICIELLE · ${escapeHtml(info.ticker)}</span>
          <h3>${escapeHtml(info.name)}</h3>
        </div>
        <button type="button" class="fs-toggle-btn" data-etf-close="1" aria-label="Fermer">✕</button>
      </div>
      <div class="etf-isin-top">
        <div class="etf-isin-code-box">
          <span class="lbl">Code ISIN</span>
          <strong>${escapeHtml(info.isin)}</strong>
          <button type="button" class="ruler-mini-btn" data-copy-isin="${escapeHtml(info.isin)}">📋 Copier ISIN</button>
        </div>
        <div class="etf-isin-ter-box">
          <span class="lbl">Frais (TER)</span>
          <strong>${escapeHtml(info.ter)}</strong>
        </div>
        <div class="etf-isin-ter-box">
          <span class="lbl">Encours</span>
          <strong>${escapeHtml(info.aum)}</strong>
        </div>
      </div>
      <div class="etf-isin-obj">
        <strong>Objectif</strong>
        <p>${escapeHtml(info.objective)}</p>
      </div>
      <div class="etf-isin-grid">
        <div><span>Enveloppe &amp; Fiscalité</span><strong>${escapeHtml(info.enveloppe)}</strong></div>
        <div><span>Indice de référence</span><strong>${escapeHtml(info.index)}</strong></div>
        <div><span>Structure juridique</span><strong>${escapeHtml(info.structure)}</strong></div>
        <div><span>Réplication</span><strong>${escapeHtml(info.replication)}</strong></div>
        <div><span>Politique de distribution</span><strong>${escapeHtml(info.distribution)}</strong></div>
        <div><span>Devise</span><strong>${escapeHtml(info.currency)}</strong></div>
        <div><span>Domiciliation</span><strong>${escapeHtml(info.domicile)}</strong></div>
        <div><span>Émission · Horizon</span><strong>${escapeHtml(info.emission)} · ${escapeHtml(info.horizon)}</strong></div>
      </div>
      <div class="etf-isin-foot">
        <div class="etf-sri-wrap">
          <span style="font-size:11px;color:#94A3B8;">Indicateur de risque (SRI) :</span>
          <div class="sri-row">${sriHtml}</div>
        </div>
        <a href="${escapeHtml(info.url)}" target="_blank" rel="noopener" class="etf-amundi-link">Page Amundi ↗</a>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function updateHeroEtfIsinButton() {
    const titleRow = document.querySelector(".hero-title-row");
    if (!titleRow) return;
    let btn = document.getElementById("hero-etf-isin-btn");
    const mid = state?.selectedMacroId;
    const info = mid ? ETF_SHEETS[mid] : null;
    if (!info) {
      if (btn) btn.classList.add("hidden");
      return;
    }
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "hero-etf-isin-btn";
      btn.className = "hero-etf-isin-btn";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state?.selectedMacroId) openEtfModal(state.selectedMacroId);
      });
      titleRow.appendChild(btn);
    }
    btn.classList.remove("hidden");
    btn.innerHTML = `ISIN <strong>${escapeHtml(info.isin)}</strong> · Fiche ↗`;
    btn.title = `Ouvrir la fiche détaillée de ${info.name}`;
  }

  let cryptoHmLoaded = false;
  let cryptoHmBusy = false;
  async function renderCryptoMonthlyHeatmap() {
    const el = document.getElementById("crypto-heatmap-grid");
    if (!el || cryptoHmLoaded || cryptoHmBusy) return;
    if (typeof fetchRelayChart !== "function") return;
    cryptoHmBusy = true;
    el.innerHTML = `<div style="padding:12px;color:#94A3B8;font-size:12px;">Calcul des vrais rendements mensuels marché BTC/ETH (hors dépôts)…</div>`;

    try {
      const [btcPts, ethPts] = await Promise.all([
        fetchRelayChart("BTC-EUR", "5y"),
        fetchRelayChart("ETH-EUR", "5y"),
      ]);
      if (!btcPts.length || !ethPts.length) {
        el.innerHTML = `<div style="padding:12px;color:#94A3B8;font-size:12px;">Historique BTC/ETH indisponible pour le moment.</div>`;
        cryptoHmBusy = false;
        return;
      }

      // Pondération réelle actuelle du portefeuille Crypto (par défaut 65 % BTC / 35 % ETH)
      let wBtc = 0.65;
      let wEth = 0.35;
      if (typeof getCryptoCoinStats === "function") {
        const b = getCryptoCoinStats("btc");
        const e = getCryptoCoinStats("eth");
        const tot = (Number(b?.val) || 0) + (Number(e?.val) || 0);
        if (tot > 0) {
          wBtc = (Number(b?.val) || 0) / tot;
          wEth = (Number(e?.val) || 0) / tot;
        }
      }

      // Dernier cours de clôture de chaque mois (YYYY-MM)
      const toMonthlyCloses = (pts) => {
        const m = new Map();
        pts.forEach((p) => {
          const d = p.dateObj;
          if (!d || !Number.isFinite(p.value) || p.value <= 0) return;
          const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          m.set(k, p.value);
        });
        return m;
      };

      const btcM = toMonthlyCloses(btcPts);
      const ethM = toMonthlyCloses(ethPts);
      const keys = [...btcM.keys()].filter((k) => ethM.has(k)).sort();

      const byYear = {};
      for (let i = 1; i < keys.length; i++) {
        const kPrev = keys[i - 1];
        const kCur = keys[i];
        const rBtc = ((btcM.get(kCur) - btcM.get(kPrev)) / btcM.get(kPrev)) * 100;
        const rEth = ((ethM.get(kCur) - ethM.get(kPrev)) / ethM.get(kPrev)) * 100;
        const pct = wBtc * rBtc + wEth * rEth;
        const [yr, moStr] = kCur.split("-");
        const yrNum = Number(yr);
        const moIdx = Number(moStr) - 1;
        if (yrNum < 2023) continue;
        if (!byYear[yrNum]) byYear[yrNum] = {};
        byYear[yrNum][moIdx] = pct;
      }

      const monthsLabels = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
      const heatBg = (v) => {
        if (!Number.isFinite(v)) return "background:rgba(30,41,59,0.35);color:#64748B;";
        const clamped = Math.max(-25, Math.min(25, v));
        const a = 0.14 + (Math.abs(clamped) / 25) * 0.56;
        return v >= 0
          ? `background:rgba(16,185,129,${a.toFixed(2)});color:#ECFDF5;font-weight:600;`
          : `background:rgba(239,68,68,${a.toFixed(2)});color:#FEF2F2;font-weight:600;`;
      };

      const yearsList = Object.keys(byYear).sort((a, b) => b - a);
      const badge = document.getElementById("crypto-hm-badge");
      if (badge && yearsList.length) {
        badge.textContent = `${Math.round(wBtc * 100)}% BTC · ${Math.round(wEth * 100)}% ETH`;
      }
      const desc = el.closest(".sub-card")?.querySelector(".sub-card-desc");
      if (desc) {
        desc.textContent = "Performance réelle du marché (hors vos dépôts/achats) — pondérée sur votre mix BTC/ETH actuel";
      }

      const rowsHtml = yearsList
        .map((yr) => {
          let compound = 1;
          let hasAny = false;
          const cells = monthsLabels
            .map((_, mIdx) => {
              const val = byYear[yr][mIdx];
              if (Number.isFinite(val)) {
                compound *= 1 + val / 100;
                hasAny = true;
                return `<td style="${heatBg(val)}">${val > 0 ? "+" : ""}${val.toFixed(1).replace(".", ",")}</td>`;
              }
              return `<td style="${heatBg(NaN)}">—</td>`;
            })
            .join("");
          const yrTot = hasAny ? (compound - 1) * 100 : NaN;
          return `<tr><td class="yr-col">${yr}</td>${cells}<td class="tot-col" style="${heatBg(yrTot)}">${Number.isFinite(yrTot) ? `${yrTot > 0 ? "+" : ""}${yrTot.toFixed(1).replace(".", ",")} %` : "—"}</td></tr>`;
        })
        .join("");

      el.innerHTML = `<table class="pp-hm-table"><thead><tr><th style="text-align:left;padding-left:8px;">Année</th>${monthsLabels.map((m) => `<th>${m}</th>`).join("")}<th>Total</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
      cryptoHmLoaded = true;
    } catch (_e) {
      el.innerHTML = `<div style="padding:12px;color:#94A3B8;font-size:12px;">Impossible de charger l'historique BTC/ETH.</div>`;
    } finally {
      cryptoHmBusy = false;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refreshAllNew);
  } else {
    refreshAllNew();
  }
  document.addEventListener("click", () => setTimeout(refreshAllNew, 140));
  setInterval(renderRealRateCard, 15000);
})();


