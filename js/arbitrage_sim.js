/* ==========================================================================
   Intérêts en cours, Cash qui dort & Simulateur d'arbitrage
   Module autonome (100 % statique, persistance localStorage)
   ========================================================================== */

(() => {
  const LS_KEY = "patrimoine_arbitrage_prefs_v1";
  const PFU_RATE = 0.314;

  const DEFAULT_PREFS = {
    livretARate: 1.70,
    livretAAccrued: 234.32,
    lddsRate: 1.70,
    lddsAccrued: 114.04,
    livretPlusSolde: 19568.50,
    livretPlusBrutRate: 1.80,
    livretPlusBaseAccrued: 271.70,
    livretPlusPromoAccrued: 333.30,
    feSuravenirRate: 3.00, // Taux distribué l'an passé (Suravenir)
    feAvenirRate: 3.08,    // Taux distribué l'an passé (Avenir)
    simSource: "livret_plus",
    simTarget: "dcam",
    simAmount: 15000,
    simYears: 10,
    simReturnPct: 7.0,
  };

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
      return { ...DEFAULT_PREFS, ...(saved && typeof saved === "object" ? saved : {}) };
    } catch (_e) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(p) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(p));
    } catch (_e) {}
  }

  let prefs = loadPrefs();
  let arbChart = null;

  function fmtEurLocal(v, dec = 0) {
    if (!Number.isFinite(v)) return "—";
    if (typeof formatEur === "function") return formatEur(v, dec);
    return `${v.toFixed(dec).replace(".", ",")} €`;
  }

  function detectBalances() {
    const davidRows = state?.bilanPerso?.david || [];
    const latestHist = (state?.rawData?.history || []).slice().reverse().find((h) => h.alloc);

    let ldds = 12000;
    let livretA = 22950;
    let cashZero = 0;
    let feSuravenir = 0;
    let feAvenir = 0;
    let feTotal = Number(latestHist?.alloc?.obligations || 0);

    davidRows.forEach((row) => {
      const nm = String(row.name || "").toLowerCase();
      const val = Number(row.net ?? row.brut ?? 0) || 0;
      if (nm.includes("ldds")) {
        if (val > 0) ldds = val;
      } else if (nm.includes("livret a") && val >= 20000) {
        livretA = 22950; // Plafond réglementé atteint
      } else if (row.catKey === "comptes" || nm.includes("compte courant") || nm.includes("courant") || nm.includes("ccp") || nm.includes("espèces")) {
        cashZero += val;
      } else if (nm.includes("fonds euro") || nm.includes("suravenir") || nm.includes("spirit") || nm.includes("avenir")) {
        // Ventile via subLines si disponible
        (row.subLines || []).forEach((s) => {
          const sn = String(s.label || "").toLowerCase();
          if (s.catKey === "obligations" || sn.includes("fonds euro") || sn.includes("euro")) {
            if (nm.includes("avenir")) feAvenir += Number(s.value || 0);
            else feSuravenir += Number(s.value || 0);
          }
        });
      }
    });

    // Si la ventilation fine AV n'a pas été détectée, répartit 50/50 sur le total obligations/fonds €
    if (feSuravenir + feAvenir <= 0 && feTotal > 0) {
      feSuravenir = feTotal * 0.55;
      feAvenir = feTotal * 0.45;
    }

    // Fallback réaliste pour le cash à 0 % si non isolé dans bilanPerso
    if (cashZero <= 0 && latestHist?.alloc) {
      const totalMon = Number(latestHist.alloc.monetaire || 0);
      cashZero = Math.max(0, totalMon - (livretA + ldds + Number(prefs.livretPlusSolde || 0)));
    }

    return {
      livretA,
      ldds,
      livretPlus: Number(prefs.livretPlusSolde) || 0,
      cashZero,
      feSuravenir,
      feAvenir,
    };
  }

  function renderChart(years, keepRateNetPct, targetNetPct, amount, taxRate) {
    const chartEl = document.getElementById("arb-compare-chart");
    if (!chartEl || typeof echarts === "undefined") return;
    // Important : ré-attache ECharts si body.innerHTML a recréé le div #arb-compare-chart
    if (arbChart && arbChart.getDom() !== chartEl) {
      try { arbChart.dispose(); } catch (_e) {}
      arbChart = null;
    }
    if (!arbChart) arbChart = echarts.init(chartEl);

    const labels = [];
    const keepSeries = [];
    const moveSeries = [];
    for (let y = 0; y <= years; y++) {
      labels.push(y === 0 ? "Auj." : `An ${y}`);
      keepSeries.push(Math.round(amount * Math.pow(1 + keepRateNetPct / 100, y)));
      const grossAtY = amount * Math.pow(1 + targetNetPct / 100, y);
      const gainAtY = Math.max(0, grossAtY - amount);
      moveSeries.push(Math.round(grossAtY - gainAtY * taxRate));
    }

    arbChart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0F172A",
        borderColor: "#334155",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        valueFormatter: (v) => fmtEurLocal(v, 0),
      },
      legend: {
        top: 0,
        textStyle: { color: "#CBD5E1", fontSize: 11 },
      },
      grid: { left: 10, right: 16, top: 32, bottom: 20, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: "rgba(148,163,184,0.25)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.12)", type: "dashed" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${Math.round(v / 1000)} k€` },
      },
      series: [
        {
          name: "Rester (support actuel)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: keepSeries,
          lineStyle: { color: "#94A3B8", width: 2, type: "dashed" },
          itemStyle: { color: "#94A3B8" },
        },
        {
          name: "Arbitrer (net frais + impôts sortie)",
          type: "line",
          smooth: true,
          symbol: "none",
          data: moveSeries,
          lineStyle: { color: "#10B981", width: 2.5 },
          itemStyle: { color: "#10B981" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(16,185,129,0.28)" },
                { offset: 1, color: "rgba(16,185,129,0.02)" },
              ],
            },
          },
        },
      ],
    });
  }

  function renderArbitrageCard() {
    const body = document.getElementById("pro-arbitrage-body");
    if (!body) return;

    const b = detectBalances();
    const lpNetRate = Number(prefs.livretPlusBrutRate) * (1 - PFU_RATE);
    const lpAccruedBrut = Number(prefs.livretPlusBaseAccrued) + Number(prefs.livretPlusPromoAccrued);
    const lpAccruedNet = lpAccruedBrut * (1 - PFU_RATE);

    const feSuravProj = (b.feSuravenir * Number(prefs.feSuravenirRate)) / 100;
    const feAvProj = (b.feAvenir * Number(prefs.feAvenirRate)) / 100;
    const laProj = (b.livretA * Number(prefs.livretARate)) / 100;
    const lddsProj = (b.ldds * Number(prefs.lddsRate)) / 100;
    const lpProjBrut = (b.livretPlus * Number(prefs.livretPlusBrutRate)) / 100;
    const lpProjNet = lpProjBrut * (1 - PFU_RATE);

    const rows = [
      { name: "Livret A (Fortuneo · plafond)", solde: b.livretA, brut: `${prefs.livretARate.toFixed(2).replace(".", ",")} %`, net: `${prefs.livretARate.toFixed(2).replace(".", ",")} %`, accrued: Number(prefs.livretAAccrued), projNet: laProj, note: "Exonéré d'impôts" },
      { name: "LDDS (Fortuneo · plafond)", solde: b.ldds, brut: `${prefs.lddsRate.toFixed(2).replace(".", ",")} %`, net: `${prefs.lddsRate.toFixed(2).replace(".", ",")} %`, accrued: Number(prefs.lddsAccrued), projNet: lddsProj, note: "Exonéré d'impôts" },
      { name: "Livret + (Fortuneo · base + promo)", solde: b.livretPlus, brut: `${prefs.livretPlusBrutRate.toFixed(2).replace(".", ",")} %`, net: `${lpNetRate.toFixed(2).replace(".", ",")} %`, accrued: lpAccruedNet, projNet: lpProjNet, note: `Brut ${fmtEurLocal(lpAccruedBrut, 0)} (PFU 31,4 %)` },
      { name: "Fonds € Suravenir / Spirit 2", solde: b.feSuravenir, brut: "—", net: `${prefs.feSuravenirRate.toFixed(2).replace(".", ",")} %`, accrued: feSuravProj, projNet: feSuravProj, note: "Base taux distribué 2025" },
      { name: "Fonds € Avenir 2", solde: b.feAvenir, brut: "—", net: `${prefs.feAvenirRate.toFixed(2).replace(".", ",")} %`, accrued: feAvProj, projNet: feAvProj, note: "Base taux distribué 2025" },
      { name: "Comptes courants (cash à 0 %)", solde: b.cashZero, brut: "0,00 %", net: "0,00 %", accrued: 0, projNet: 0, note: "Argent qui dort" },
    ];

    const totAccruedNet = rows.reduce((s, r) => s + r.accrued, 0);
    const totProjNet = rows.reduce((s, r) => s + r.projNet, 0);

    // Radar "Ce qui freine ma progression"
    const dragCashVsEtf = b.cashZero * 0.068; // 6,8 % net DCAM
    const dragLpVsEtf = b.livretPlus * Math.max(0, 0.068 - lpNetRate / 100);
    const dragCashVsLivret = b.cashZero * 0.017;

    const sources = {
      livret_plus: { label: `Livret + (${fmtEurLocal(b.livretPlus, 0)} · ${lpNetRate.toFixed(2).replace(".", ",")} % net)`, rate: lpNetRate, max: b.livretPlus },
      cash_zero: { label: `Cash courant (${fmtEurLocal(b.cashZero, 0)} · 0,00 %)`, rate: 0, max: b.cashZero },
      livrets_reg: { label: `Livret A / LDDS (${fmtEurLocal(b.livretA + b.ldds, 0)} · ${prefs.livretARate.toFixed(2).replace(".", ",")} % net)`, rate: prefs.livretARate, max: b.livretA + b.ldds },
      fe_surav: { label: `Fonds € Suravenir / Spirit 2 (${fmtEurLocal(b.feSuravenir, 0)} · ${prefs.feSuravenirRate.toFixed(2).replace(".", ",")} %)`, rate: prefs.feSuravenirRate, max: b.feSuravenir },
      fe_avenir: { label: `Fonds € Avenir 2 (${fmtEurLocal(b.feAvenir, 0)} · ${prefs.feAvenirRate.toFixed(2).replace(".", ",")} %)`, rate: prefs.feAvenirRate, max: b.feAvenir },
    };
    const targets = {
      dcam: { label: "DCAM (PEA · frais 0,20 % · PS 18,4 %)", fee: 0.20, taxRate: 0.184, taxLabel: "18,4 % PS (PEA > 5 ans)" },
      cw8: { label: "CW8 / EWLD (PEA · frais 0,38 % · PS 18,4 %)", fee: 0.38, taxRate: 0.184, taxLabel: "18,4 % PS (PEA > 5 ans)" },
      sp5: { label: "S&P 500 (AV/PER · frais 0,65 % · PS 17,2 %)", fee: 0.65, taxRate: 0.172, taxLabel: "17,2 % PS (AV > 8 ans)" },
      aeem: { label: "AEEM (Spirit 2 · frais 0,70 % · PS 17,2 %)", fee: 0.70, taxRate: 0.172, taxLabel: "17,2 % PS (AV > 8 ans)" },
      gold: { label: "Or ETC (PEA · frais 0,12 % · PS 18,4 %)", fee: 0.12, taxRate: 0.184, taxLabel: "18,4 % PS (PEA > 5 ans)" },
    };

    const src = sources[prefs.simSource] || sources.livret_plus;
    const tgt = targets[prefs.simTarget] || targets.dcam;
    const maxSlider = Math.max(5000, Math.round(src.max || 20000));
    const amt = Math.min(Number(prefs.simAmount) || 10000, maxSlider);
    const years = Number(prefs.simYears) || 10;
    const targetNetPct = Math.max(0, (Number(prefs.simReturnPct) || 7.0) - tgt.fee);

    const endKeep = amt * Math.pow(1 + src.rate / 100, years);
    const endMoveGross = amt * Math.pow(1 + targetNetPct / 100, years);
    const moveGrossGain = Math.max(0, endMoveGross - amt);
    const exitTax = moveGrossGain * tgt.taxRate;
    const endMove = endMoveGross - exitTax;
    const delta = endMove - endKeep;
    const deltaPerMonth = delta / (years * 12);

    body.innerHTML = `
      <div class="arb-kpis">
        <div class="arb-kpi">
          <span class="ak-lbl">Intérêts acquis 2026 (net est.)</span>
          <span class="ak-val up money-mask">${fmtEurLocal(totAccruedNet, 0)}</span>
          <span class="ak-sub">Livrets réels Fortuneo + Fonds € est.</span>
        </div>
        <div class="arb-kpi">
          <span class="ak-lbl">Projection année pleine (net)</span>
          <span class="ak-val money-mask">${fmtEurLocal(totProjNet, 0)} / an</span>
          <span class="ak-sub">À taux constants (hors promo boost)</span>
        </div>
        <div class="arb-kpi">
          <span class="ak-lbl">Cash qui dort (0 %)</span>
          <span class="ak-val down money-mask">${fmtEurLocal(b.cashZero, 0)}</span>
          <span class="ak-sub">Manque à gagner ≈ ${fmtEurLocal(dragCashVsLivret, 0)}/an vs Livret A</span>
        </div>
        <div class="arb-kpi">
          <span class="ak-lbl">Frein Livret + hors promo</span>
          <span class="ak-val warn money-mask">≈ ${fmtEurLocal(dragLpVsEtf, 0)} / an</span>
          <span class="ak-sub">Écart face à un ETF net (6,8 %/an)</span>
        </div>
      </div>

      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Enveloppe</th>
              <th class="num">Solde</th>
              <th class="num">Taux brut</th>
              <th class="num">Taux net</th>
              <th class="num">Intérêts 2026 (net)</th>
              <th class="num">Proj. / an (net)</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>
                  <div>${r.name}</div>
                  <div style="font-size:10px;color:#64748B;">${r.note}</div>
                </td>
                <td class="num money-mask">${fmtEurLocal(r.solde, 0)}</td>
                <td class="num">${r.brut}</td>
                <td class="num" style="font-weight:600;color:#E2E8F0;">${r.net}</td>
                <td class="num money-mask" style="color:${r.accrued > 0 ? "#34D399" : "#64748B"};font-weight:600;">${r.accrued > 0 ? "+" + fmtEurLocal(r.accrued, 0) : "0 €"}</td>
                <td class="num money-mask">${r.projNet > 0 ? "+" + fmtEurLocal(r.projNet, 0) : "0 €"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <div class="arb-rates-row">
        <label>Solde Livret + (€) <input type="number" id="arb-in-lp" step="100" value="${Math.round(prefs.livretPlusSolde)}" /></label>
        <label>Taux Suravenir (%) <input type="number" id="arb-in-surav" step="0.05" value="${prefs.feSuravenirRate}" /></label>
        <label>Taux Avenir (%) <input type="number" id="arb-in-av" step="0.05" value="${prefs.feAvenirRate}" /></label>
        <label>Livret A / LDDS (%) <input type="number" id="arb-in-la" step="0.05" value="${prefs.livretARate}" /></label>
      </div>

      <div class="arb-sim-box">
        <div class="arb-sim-title">🚀 Simulateur d'arbitrage — « Et si je déplaçais cet argent vers un ETF ? »</div>
        <div class="arb-sim-controls">
          <label>Source (départ)
            <select id="arb-sel-src">
              ${Object.entries(sources).map(([k, v]) => `<option value="${k}"${k === prefs.simSource ? " selected" : ""}>${v.label}</option>`).join("")}
            </select>
          </label>
          <label>Cible (arrivée, frais inclus)
            <select id="arb-sel-tgt">
              ${Object.entries(targets).map(([k, v]) => `<option value="${k}"${k === prefs.simTarget ? " selected" : ""}>${v.label}</option>`).join("")}
            </select>
          </label>
          <label>Montant : <strong id="arb-lbl-amt">${fmtEurLocal(amt, 0)}</strong>
            <input type="range" id="arb-rng-amt" min="500" max="${maxSlider}" step="500" value="${amt}" />
          </label>
          <label>Horizon : <strong id="arb-lbl-yrs">${years} ans</strong>
            <input type="range" id="arb-rng-yrs" min="1" max="20" step="1" value="${years}" />
          </label>
          <label>Rendement brut cible : <strong id="arb-lbl-ret">${Number(prefs.simReturnPct).toFixed(1).replace(".", ",")} % / an</strong>
            <input type="range" id="arb-rng-ret" min="2" max="12" step="0.5" value="${prefs.simReturnPct}" />
          </label>
        </div>

        <div class="arb-sim-results">
          <div class="arb-res"><span>En restant (${src.rate.toFixed(2).replace(".", ",")} % net)</span><strong class="money-mask">${fmtEurLocal(endKeep, 0)}</strong></div>
          <div class="arb-res"><span>En arbitrant (net frais + impôts)</span><strong class="money-mask" style="color:#34D399;">${fmtEurLocal(endMove, 0)}</strong></div>
          <div class="arb-res"><span>Impôts de sortie déduits</span><strong class="money-mask" style="color:#F87171;">-${fmtEurLocal(exitTax, 0)}</strong></div>
          <div class="arb-res highlight"><span>Gain net réel en poche</span><strong class="money-mask" style="color:${delta >= 0 ? "#34D399" : "#F87171"};">${delta >= 0 ? "+" : ""}${fmtEurLocal(delta, 0)}</strong></div>
          <div class="arb-res"><span>Soit par mois d'horizon</span><strong class="money-mask">${delta >= 0 ? "+" : ""}${fmtEurLocal(deltaPerMonth, 0)} / mois</strong></div>
        </div>
        <div style="margin-top:6px;font-size:10.5px;color:#94A3B8;">Fiscalité appliquée sur la plus-value à la sortie : <strong>${tgt.taxLabel}</strong> (avant fiscalité : ${fmtEurLocal(endMoveGross, 0)}). Les livrets A/LDDS (0 %), Livret + (PFU 31,4 %) et Fonds € sont déjà exprimés en net annuel.</div>

        <div id="arb-compare-chart" style="width:100%;height:240px;margin-top:10px;"></div>
      </div>
    `;

    renderChart(years, src.rate, targetNetPct, amt, tgt.taxRate);

    const bindNum = (id, key) => {
      document.getElementById(id)?.addEventListener("change", (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val) && val >= 0) {
          prefs[key] = val;
          if (key === "livretARate") prefs.lddsRate = val;
          savePrefs(prefs);
          renderArbitrageCard();
        }
      });
    };
    bindNum("arb-in-lp", "livretPlusSolde");
    bindNum("arb-in-surav", "feSuravenirRate");
    bindNum("arb-in-av", "feAvenirRate");
    bindNum("arb-in-la", "livretARate");

    document.getElementById("arb-sel-src")?.addEventListener("change", (e) => {
      prefs.simSource = e.target.value;
      savePrefs(prefs);
      renderArbitrageCard();
    });
    document.getElementById("arb-sel-tgt")?.addEventListener("change", (e) => {
      prefs.simTarget = e.target.value;
      savePrefs(prefs);
      renderArbitrageCard();
    });
    ["arb-rng-amt", "arb-rng-yrs", "arb-rng-ret"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", (e) => {
        if (id === "arb-rng-amt") prefs.simAmount = Number(e.target.value);
        if (id === "arb-rng-yrs") prefs.simYears = Number(e.target.value);
        if (id === "arb-rng-ret") prefs.simReturnPct = Number(e.target.value);
        savePrefs(prefs);
        renderArbitrageCard();
      });
    });
  }

  window.renderArbitrageCard = renderArbitrageCard;

  function boot() {
    renderArbitrageCard();
    window.addEventListener("resize", () => arbChart?.resize());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 400));
  } else {
    setTimeout(boot, 400);
  }
  document.addEventListener("click", (e) => {
    // Ne jamais re-rendre (et fermer un <select> ouvert) quand l'utilisateur clique dans la carte !
    if (e.target.closest?.("#pro-arbitrage-card")) return;
    setTimeout(renderArbitrageCard, 250);
  });
})();

