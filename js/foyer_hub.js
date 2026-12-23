/* ==================== VUE CONSOLIDÉE FOYER (DAVID + VÉRO) ==================== */
(function () {
  let _allocChart = null;
  let _splitChart = null;
  let _ratioChart = null;
  let _projChart = null;
  let _isNet = false;

  const fmtEur = (n, dec = 0) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return '0 €';
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(v);
  };

  function disposeAll() {
    [_allocChart, _splitChart, _ratioChart, _projChart].forEach((c) => {
      try { c?.dispose(); } catch (_) {}
    });
    _allocChart = _splitChart = _ratioChart = _projChart = null;
  }

  function computeHouseholdData(useNet) {
    const st = typeof state !== 'undefined' ? state : (window.state || {});
    const portfolios = typeof buildPortfolios === 'function' && st.rawData ? buildPortfolios(st.rawData) : [];
    const pD = portfolios.find((p) => p.id === 'david_global');
    const pV = portfolios.find((p) => p.id === 'vero_global');
    const pick = (p) => {
      if (!p) return 0;
      const brut = Number(p.brut || p.displayVal || 0);
      const tax = Number(p.tax || 0);
      return useNet ? Math.max(0, brut - tax) : brut;
    };
    const davidTot = pick(pD);
    const veroTot = pick(pV);
    const foyerTot = davidTot + veroTot;

    // Allocation David (dernier point alloc dans _DATA_API)
    const hist = st.rawData?.history || [];
    const lastH = [...hist].reverse().find((h) => h.alloc && (h.alloc.actions > 0 || h.alloc.monetaire > 0)) || {};
    const dAlloc = lastH.alloc || {};
    const dActions = Number(dAlloc.actions || 0);
    const dOblig = Number(dAlloc.obligations || 0);
    const dImmo = Number(dAlloc.immo || 0);
    const dCash = Number(dAlloc.monetaire || 0);
    const dCryptoOr = Number(dAlloc.crypto || 0) + Number(dAlloc.or || 0);

    // Allocation Véro (dernier relevé de l'onglet Vero)
    const vAlloc = { actions: 0, oblig: 0, immo: 0, cash: 0 };
    (st.veroPerso?.envelopes || []).forEach((e) => {
      (e.subLines || []).forEach((sl) => {
        const val = Number(sl.latestVal || 0);
        if (val <= 0) return;
        if (sl.alloc.includes('action')) vAlloc.actions += val;
        else if (sl.alloc.includes('oblig')) vAlloc.oblig += val;
        else if (sl.alloc.includes('immob')) vAlloc.immo += val;
        else vAlloc.cash += val;
      });
      if (!e.subLines?.length) {
        const val = Number(e.latestNet || e.latestBrut || 0);
        if (e.category.includes('action')) vAlloc.actions += val;
        else if (e.category.includes('oblig')) vAlloc.oblig += val;
        else if (e.category.includes('immob')) vAlloc.immo += val;
        else vAlloc.cash += val;
      }
    });

    // Historique de la répartition David vs Véro (%)
    const ratioHistory = hist
      .filter((h) => Number(h.david) > 0 && Number(h.vero) > 0)
      .map((h) => {
        const d = Number(h.david);
        const v = Number(h.vero);
        const sum = d + v;
        const lbl = h.dateObj instanceof Date
          ? h.dateObj.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
          : String(h.dateLabel || '');
        return {
          label: lbl,
          dPct: Number(((d / sum) * 100).toFixed(1)),
          vPct: Number(((v / sum) * 100).toFixed(1)),
          dVal: Math.round(d),
          vVal: Math.round(v),
        };
      });

    return {
      davidTot,
      veroTot,
      foyerTot,
      actions: dActions + vAlloc.actions,
      oblig: dOblig + vAlloc.oblig,
      immo: dImmo + vAlloc.immo,
      cash: dCash + vAlloc.cash,
      cryptoOr: dCryptoOr,
      ratioHistory,
    };
  }

  function closeFoyerModal() {
    const modal = document.getElementById('foyer-modal-overlay');
    if (modal) modal.style.display = 'none';
    disposeAll();
  }

  function renderFoyerContent() {
    const modal = document.getElementById('foyer-modal-overlay');
    if (!modal) return;
    disposeAll();
    const data = computeHouseholdData(_isNet);
    const dPct = data.foyerTot > 0 ? (data.davidTot / data.foyerTot) * 100 : 50;
    const vPct = 100 - dPct;

    modal.innerHTML = `
      <div style="width:100%;max-width:1120px;background:#1E242D;border:1px solid rgba(148,163,184,0.24);border-radius:18px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.5);color:#F1F5F9;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <h2 style="margin:0;font-size:1.35rem;">👨‍👩‍👧 Patrimoine consolidé du Foyer</h2>
            <p style="margin:3px 0 0;font-size:12px;color:#94A3B8;">David + Véro réunis (${_isNet ? "Net d'impôts" : 'Brut'}) — 100 % lecture seule.</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:inline-flex;background:#0F172A;border:1px solid rgba(148,163,184,0.25);border-radius:10px;padding:3px;">
              <button type="button" id="foyer-mode-brut" style="cursor:pointer;padding:6px 12px;border-radius:7px;border:none;font-size:12px;font-weight:600;background:${!_isNet ? '#38BDF8' : 'transparent'};color:${!_isNet ? '#0F172A' : '#CBD5E1'};">Brut</button>
              <button type="button" id="foyer-mode-net" style="cursor:pointer;padding:6px 12px;border-radius:7px;border:none;font-size:12px;font-weight:600;background:${_isNet ? '#38BDF8' : 'transparent'};color:${_isNet ? '#0F172A' : '#CBD5E1'};">Net d'impôts</button>
            </div>
            <button type="button" id="foyer-modal-close" style="cursor:pointer;padding:8px 14px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#28303D;color:#F8FAFC;font-weight:600;">✕ Fermer</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
          <div class="pro-kpi-card" style="border-color:rgba(56,189,248,0.45);">
            <span class="k-label">Capital Total Foyer (${_isNet ? 'Net' : 'Brut'})</span>
            <strong class="k-val tabular-nums" style="color:#38BDF8;font-size:1.35rem;">${fmtEur(data.foyerTot)}</strong>
          </div>
          <div class="pro-kpi-card">
            <span class="k-label">Part David</span>
            <strong class="k-val tabular-nums">${fmtEur(data.davidTot)}</strong>
            <span style="font-size:11px;color:#94A3B8;">${dPct.toFixed(1).replace('.', ',')} % du foyer</span>
          </div>
          <div class="pro-kpi-card">
            <span class="k-label">Part Véro</span>
            <strong class="k-val tabular-nums">${fmtEur(data.veroTot)}</strong>
            <span style="font-size:11px;color:#94A3B8;">${vPct.toFixed(1).replace('.', ',')} % du foyer</span>
          </div>
          <div class="pro-kpi-card">
            <span class="k-label">Cap 1 M€ (reste à parcourir)</span>
            <strong class="k-val tabular-nums" style="color:#10B981;">${fmtEur(Math.max(0, 1000000 - data.foyerTot))}</strong>
            <span style="font-size:11px;color:#94A3B8;">${((data.foyerTot / 1000000) * 100).toFixed(1).replace('.', ',')} % atteint</span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-bottom:16px;">
          <div style="background:rgba(15,23,42,0.48);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
            <h4 style="margin:0 0 8px;font-size:13px;">Répartition globale du foyer</h4>
            <div id="foyer-alloc-donut" style="height:245px;"></div>
          </div>
          <div style="background:rgba(15,23,42,0.48);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
            <h4 style="margin:0 0 8px;font-size:13px;">Répartition David vs Véro</h4>
            <div id="foyer-split-donut" style="height:245px;"></div>
          </div>
        </div>

        ${
          data.ratioHistory.length >= 2
            ? `<div style="background:rgba(15,23,42,0.48);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;margin-bottom:16px;">
                <h4 style="margin:0 0 4px;font-size:13px;">Évolution de la répartition David vs Véro (%) au fil du temps</h4>
                <p style="margin:0 0 8px;font-size:11px;color:#94A3B8;">Base 100 % sur les relevés communs David + Véro (net historique).</p>
                <div id="foyer-ratio-chart" style="height:220px;"></div>
              </div>`
            : ''
        }

        <div style="background:rgba(15,23,42,0.48);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <h4 style="margin:0;font-size:14px;">🎯 Simulateur de projection &amp; 🏖️ Indépendance financière (règle des 4 %)</h4>
            <span id="foyer-proj-final" class="sub-card-badge" style="font-size:12px;">—</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-bottom:10px;">
            <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
              <span>Versement mensuel foyer : <strong id="fp-m-val" class="tabular-nums">3 000 €</strong></span>
              <input id="fp-m" type="range" min="0" max="8000" step="100" value="3000" />
            </label>
            <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
              <span>Rendement annuel net : <strong id="fp-r-val" class="tabular-nums">6,0 %</strong></span>
              <input id="fp-r" type="range" min="1" max="11" step="0.2" value="6" />
            </label>
            <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
              <span>Horizon : <strong id="fp-y-val" class="tabular-nums">12 ans</strong></span>
              <input id="fp-y" type="range" min="2" max="25" step="1" value="12" />
            </label>
            <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
              <span>Objectif rente mensuelle : <strong id="fp-fi-val" class="tabular-nums" style="color:#FBBF24;">3 000 € / mois</strong></span>
              <input id="fp-fi" type="range" min="1000" max="8000" step="250" value="3000" />
            </label>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div style="background:rgba(251,191,36,0.12);border:1px solid rgba(251,191,36,0.35);border-radius:10px;padding:7px 12px;font-size:12px;color:#FDE68A;">
              Rente actuelle (4 %/an) : <strong id="fp-fi-now">${fmtEur((data.foyerTot * 0.04) / 12)} / mois</strong>
            </div>
            <div style="background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);border-radius:10px;padding:7px 12px;font-size:12px;color:#6EE7B7;">
              Rente à l'horizon : <strong id="fp-fi-end">—</strong>
            </div>
            <div style="background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);border-radius:10px;padding:7px 12px;font-size:12px;color:#7DD3FC;">
              Date cible atteinte : <strong id="fp-fi-year">—</strong>
            </div>
          </div>
          <div id="foyer-proj-chart" style="height:230px;"></div>
          <div id="foyer-proj-caps" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:11px;"></div>
        </div>
      </div>
    `;

    modal.querySelector('#foyer-modal-close')?.addEventListener('click', closeFoyerModal);
    modal.querySelector('#foyer-mode-brut')?.addEventListener('click', () => {
      if (_isNet) { _isNet = false; renderFoyerContent(); }
    });
    modal.querySelector('#foyer-mode-net')?.addEventListener('click', () => {
      if (!_isNet) { _isNet = true; renderFoyerContent(); }
    });

    if (typeof echarts === 'undefined') return;
    const pieLabel = {
      show: true,
      position: 'inside',
      formatter: (p) => (p.percent >= 4 ? `${p.percent.toFixed(1).replace('.', ',')} %` : ''),
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: 700,
    };

    _allocChart = echarts.init(document.getElementById('foyer-alloc-donut'));
    _allocChart.setOption({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
      legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['45%', '74%'], center: ['50%', '43%'],
        itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
        label: pieLabel,
        data: [
          { name: 'Actions & ETF', value: Math.round(data.actions), itemStyle: { color: '#38BDF8' } },
          { name: 'Obligations & Fonds €', value: Math.round(data.oblig), itemStyle: { color: '#818CF8' } },
          { name: 'Immobilier SCPI', value: Math.round(data.immo), itemStyle: { color: '#10B981' } },
          { name: 'Monétaire & Livrets', value: Math.round(data.cash), itemStyle: { color: '#F59E0B' } },
          { name: 'Crypto & Or', value: Math.round(data.cryptoOr), itemStyle: { color: '#F472B6' } },
        ].filter((d) => d.value > 0),
      }],
    });

    _splitChart = echarts.init(document.getElementById('foyer-split-donut'));
    _splitChart.setOption({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
      legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['45%', '74%'], center: ['50%', '43%'],
        itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
        label: pieLabel,
        data: [
          { name: 'David', value: Math.round(data.davidTot), itemStyle: { color: '#38BDF8' } },
          { name: 'Véro', value: Math.round(data.veroTot), itemStyle: { color: '#F97316' } },
        ].filter((d) => d.value > 0),
      }],
    });

    const ratioEl = document.getElementById('foyer-ratio-chart');
    if (ratioEl && data.ratioHistory.length >= 2) {
      _ratioChart = echarts.init(ratioEl);
      _ratioChart.setOption({
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          formatter: (params) => {
            const idx = params?.[0]?.dataIndex ?? 0;
            const row = data.ratioHistory[idx];
            if (!row) return '';
            return `<div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${row.label}</div>
              <div style="color:#38BDF8;">● David : <strong>${row.dPct.toFixed(1).replace('.', ',')} %</strong> (${fmtEur(row.dVal)})</div>
              <div style="color:#F97316;">● Véro : <strong>${row.vPct.toFixed(1).replace('.', ',')} %</strong> (${fmtEur(row.vVal)})</div>`;
          },
        },
        legend: { top: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        grid: { top: 30, left: 46, right: 16, bottom: 26 },
        xAxis: { type: 'category', data: data.ratioHistory.map((r) => r.label), axisLabel: { color: '#94A3B8', fontSize: 10 } },
        yAxis: {
          type: 'value', min: 0, max: 100,
          axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => `${v} %` },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
        },
        series: [
          {
            name: 'David (%)', type: 'line', stack: 'ratio', smooth: 0.2,
            data: data.ratioHistory.map((r) => r.dPct),
            lineStyle: { color: '#38BDF8', width: 2 }, itemStyle: { color: '#38BDF8' },
            areaStyle: { color: 'rgba(56,189,248,0.45)' },
          },
          {
            name: 'Véro (%)', type: 'line', stack: 'ratio', smooth: 0.2,
            data: data.ratioHistory.map((r) => r.vPct),
            lineStyle: { color: '#F97316', width: 2 }, itemStyle: { color: '#F97316' },
            areaStyle: { color: 'rgba(249,115,22,0.45)' },
          },
        ],
      });
    }

    const mIn = document.getElementById('fp-m');
    const rIn = document.getElementById('fp-r');
    const yIn = document.getElementById('fp-y');
    const fiIn = document.getElementById('fp-fi');
    const projEl = document.getElementById('foyer-proj-chart');
    const updateProj = () => {
      const m = Number(mIn?.value || 3000);
      const r = Number(rIn?.value || 6) / 100;
      const y = Number(yIn?.value || 12);
      const fiTarget = Number(fiIn?.value || 3000);
      document.getElementById('fp-m-val').textContent = fmtEur(m);
      document.getElementById('fp-r-val').textContent = `${(r * 100).toFixed(1).replace('.', ',')} %`;
      document.getElementById('fp-y-val').textContent = `${y} ans`;
      document.getElementById('fp-fi-val').textContent = `${fmtEur(fiTarget)} / mois`;

      const labels = [];
      const vals = [];
      const invs = [];
      const rents = [];
      let cur = data.foyerTot;
      let inv = data.foyerTot;
      const rm = Math.pow(1 + r, 1 / 12) - 1;
      const yNow = new Date().getFullYear();
      const caps = { 750000: null, 1000000: null, 1500000: null };
      let fiYear = null;
      for (let yr = 0; yr <= y; yr++) {
        const monthlyRent = (cur * 0.04) / 12;
        labels.push(String(yNow + yr));
        vals.push(Math.round(cur));
        invs.push(Math.round(inv));
        rents.push(Math.round(monthlyRent));
        if (fiYear === null && monthlyRent >= fiTarget) fiYear = yNow + yr;
        Object.keys(caps).forEach((k) => {
          if (caps[k] === null && cur >= Number(k)) caps[k] = yNow + yr;
        });
        for (let mo = 0; mo < 12; mo++) {
          cur = cur * (1 + rm) + m;
          inv += m;
        }
      }
      const endRent = rents[rents.length - 1];
      document.getElementById('fp-fi-end').textContent = `${fmtEur(endRent)} / mois`;
      document.getElementById('fp-fi-year').textContent = fiYear ? `${fiYear} (cap ${fmtEur(fiTarget * 300)})` : `> ${yNow + y}`;
      document.getElementById('foyer-proj-final').textContent = `Horizon ${y} ans : ${fmtEur(vals[vals.length - 1])}`;
      document.getElementById('foyer-proj-caps').innerHTML = Object.entries(caps)
        .filter(([k]) => Number(k) > data.foyerTot)
        .map(([k, yr]) => `<span style="background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);padding:4px 10px;border-radius:999px;">Cap ${Number(k) >= 1000000 ? `${Number(k) / 1000000} M€` : `${Number(k) / 1000} k€`} : <strong>${yr ? yr : `> ${yNow + y}`}</strong></span>`)
        .join('');

      if (!_projChart) _projChart = echarts.init(projEl);
      _projChart.setOption({
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          formatter: (params) => {
            const idx = params?.[0]?.dataIndex ?? 0;
            return `<div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${labels[idx]}</div>
              <div style="color:#10B981;">● Capital projeté : <strong>${fmtEur(vals[idx])}</strong></div>
              <div style="color:#94A3B8;">● Capital cumulé : <strong>${fmtEur(invs[idx])}</strong></div>
              <div style="color:#FBBF24;">● Rente 4 %/an : <strong>${fmtEur(rents[idx])} / mois</strong></div>`;
          },
        },
        legend: { top: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        grid: { top: 30, left: 62, right: 56, bottom: 26 },
        xAxis: { type: 'category', data: labels, axisLabel: { color: '#94A3B8', fontSize: 10 } },
        yAxis: [
          {
            type: 'value',
            axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => v >= 1000000 ? `${(v / 1000000).toFixed(1)} M€` : `${Math.round(v / 1000)} k€` },
            splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
          },
          {
            type: 'value',
            axisLabel: { color: '#FBBF24', fontSize: 10, formatter: (v) => `${fmtEur(v)}` },
            splitLine: { show: false },
          },
        ],
        series: [
          { name: 'Patrimoine foyer projeté', type: 'line', smooth: 0.25, data: vals, lineStyle: { color: '#10B981', width: 2.5 }, itemStyle: { color: '#10B981' }, areaStyle: { color: 'rgba(16,185,129,0.16)' } },
          { name: 'Capital cumulé', type: 'line', smooth: 0.2, data: invs, lineStyle: { color: '#94A3B8', width: 1.5, type: 'dashed' }, itemStyle: { color: '#94A3B8' } },
          { name: 'Rente mensuelle (4 %)', type: 'line', yAxisIndex: 1, smooth: 0.25, data: rents, lineStyle: { color: '#FBBF24', width: 2, type: 'dotted' }, itemStyle: { color: '#FBBF24' } },
        ],
      });
    };
    [mIn, rIn, yIn, fiIn].forEach((el) => el?.addEventListener('input', updateProj));
    updateProj();
  }

  window.openFoyerModal = function openFoyerModal() {
    let modal = document.getElementById('foyer-modal-overlay');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'foyer-modal-overlay';
      modal.style.cssText =
        'position:fixed;inset:0;z-index:9998;background:rgba(15,23,42,0.88);backdrop-filter:blur(8px);overflow-y:auto;padding:18px;display:flex;justify-content:center;align-items:flex-start;';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeFoyerModal();
      });
      document.body.appendChild(modal);
    }
    const st = typeof state !== 'undefined' ? state : (window.state || {});
    _isNet = Boolean(st.taxModeNet);
    modal.style.display = 'flex';
    renderFoyerContent();
  };

  // Rendre le badge "Foyer : XXX XXX €" cliquable automatiquement avec mini icône cible
  function bindHouseholdBadge() {
    const el = document.getElementById('brand-household-total');
    if (!el || el.dataset.foyerBound) return;
    el.dataset.foyerBound = '1';
    el.style.cursor = 'pointer';
    el.style.display = 'inline-flex';
    el.style.alignItems = 'center';
    el.style.gap = '5px';
    el.style.padding = '2px 7px';
    el.style.borderRadius = '6px';
    el.style.border = '1px solid rgba(56,189,248,0.4)';
    el.style.background = 'rgba(56,189,248,0.1)';
    el.style.transition = 'background 0.15s ease, border-color 0.15s ease';
    el.title = 'Cliquer pour ouvrir la vue consolidée du Foyer (David + Véro)';

    const icon = document.createElement('span');
    icon.id = 'brand-household-open-icon';
    icon.textContent = '↗';
    icon.style.cssText = 'font-size:11px;color:#38BDF8;font-weight:700;cursor:pointer;line-height:1;';
    if (el.parentNode && !document.getElementById('brand-household-open-icon')) {
      el.parentNode.insertBefore(icon, el.nextSibling);
      icon.style.marginLeft = '4px';
      icon.title = el.title;
      icon.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.openFoyerModal();
      });
    }

    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.openFoyerModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindHouseholdBadge);
  } else {
    bindHouseholdBadge();
  }
  setTimeout(bindHouseholdBadge, 600);
})();
