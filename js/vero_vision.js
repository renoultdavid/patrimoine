/* ==================== VÉRO — VISION & STRATÉGIE (100 % ISOLÉ) ==================== */
(function () {
  let _allocChart = null;
  let _bankChart = null;
  let _histChart = null;
  let _projChart = null;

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

  function getInstitution(name) {
    const n = String(name || '').toLowerCase();
    if (
      n.includes('quintessa') ||
      n.includes('livret') ||
      n.includes('chèque') ||
      n.includes('cheque') ||
      n.includes('parts soci') ||
      (n.includes('per') && !n.includes('suravenir'))
    ) {
      return { label: 'Banque Populaire', color: '#3B82F6' };
    }
    if (n.includes('spirit') || n.includes('suravenir')) {
      return { label: 'Linxea', color: '#F97316' };
    }
    if (n.includes('pea') || n.includes('mastercard') || n.includes('gold')) {
      return { label: 'Fortuneo', color: '#10B981' };
    }
    return { label: 'Autre', color: '#94A3B8' };
  }

  function disposeCharts() {
    [_allocChart, _bankChart, _histChart, _projChart].forEach((c) => {
      try {
        c?.dispose();
      } catch (_) {}
    });
    _allocChart = null;
    _bankChart = null;
    _histChart = null;
    _projChart = null;
  }

  window.renderVeroVisionPanel = function renderVeroVisionPanel(container, vp, vAlloc, vTotNet) {
    if (!container || !vp) return;
    disposeCharts();

    const envs = (vp.envelopes || []).filter((e) => (e.latestNet || e.latestBrut) > 0);
    const bankSums = {};
    let cashZero = 0;
    let livretA = 0;

    envs.forEach((e) => {
      const val = Number(e.latestNet || e.latestBrut || 0);
      const bank = getInstitution(e.name).label;
      bankSums[bank] = (bankSums[bank] || 0) + val;
      const low = String(e.name || '').toLowerCase();
      if (low.includes('chèque') || low.includes('cheque') || low.includes('mastercard')) {
        cashZero += val;
      } else if (low.includes('livret')) {
        livretA += val;
      }
    });

    const lossVsLivret = cashZero * 0.017;
    const lossVsEtf = cashZero * 0.068;
    const livretGain = livretA * 0.017;
    const startCap = Math.max(0, vTotNet || Object.values(vAlloc).reduce((a, b) => a + b, 0));

    const wrap = document.createElement('div');
    wrap.id = 'vero-vision-suite';
    wrap.style.marginTop = '18px';
    wrap.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-bottom:16px;">
        <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
          <h4 style="margin:0 0 8px;font-size:13px;color:#E2E8F0;">Répartition par classe d'actifs</h4>
          <div id="vero-alloc-donut" style="height:240px;"></div>
        </div>
        <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
          <h4 style="margin:0 0 8px;font-size:13px;color:#E2E8F0;">Répartition par établissement</h4>
          <div id="vero-bank-donut" style="height:240px;"></div>
        </div>
      </div>

      <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;margin-bottom:16px;">
        <h4 style="margin:0 0 4px;font-size:13px;color:#E2E8F0;">Évolution historique par poche (relevés onglet Vero)</h4>
        <p style="margin:0 0 8px;font-size:11px;color:#94A3B8;">Fonctionne même avec des relevés irréguliers — chaque point reflète un relevé réel de l'onglet <code>Vero</code>.</p>
        <div id="vero-hist-chart" style="height:240px;"></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:16px;">
        <div class="pro-kpi-card">
          <span class="k-label">Cash qui dort (comptes à 0 %)</span>
          <strong class="k-val down tabular-nums">${fmtEur(cashZero)}</strong>
          <span style="font-size:11px;color:#94A3B8;">Chèque + Mastercard</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">Manque à gagner vs Livret A (1,7 %)</span>
          <strong class="k-val tabular-nums" style="color:#F59E0B;">-${fmtEur(lossVsLivret)} / an</strong>
          <span style="font-size:11px;color:#94A3B8;">Si déplacé sur livret réglementé</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">Manque à gagner vs ETF (6,8 % net)</span>
          <strong class="k-val down tabular-nums">-${fmtEur(lossVsEtf)} / an</strong>
          <span style="font-size:11px;color:#94A3B8;">Coût d'opportunité long terme</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">Intérêts Livret A estimés (1,7 %)</span>
          <strong class="k-val up tabular-nums">+${fmtEur(livretGain)} / an</strong>
          <span style="font-size:11px;color:#94A3B8;">Sur ${fmtEur(livretA)} nets d'impôts</span>
        </div>
      </div>

      <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <h4 style="margin:0;font-size:14px;color:#E2E8F0;">🎯 Simulateur de projection — Véro</h4>
            <p style="margin:2px 0 0;font-size:11px;color:#94A3B8;">Capital de départ : <strong>${fmtEur(startCap)}</strong> (100 % Véro)</p>
          </div>
          <span id="vero-proj-final" class="sub-card-badge" style="font-size:12px;">—</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:12px;">
          <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
            <span>Versement mensuel : <strong id="vero-proj-m-val" class="tabular-nums">600 €</strong></span>
            <input id="vero-proj-m" type="range" min="0" max="3000" step="50" value="600" />
          </label>
          <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
            <span>Rendement annuel net : <strong id="vero-proj-r-val" class="tabular-nums">5,0 %</strong></span>
            <input id="vero-proj-r" type="range" min="1" max="10" step="0.2" value="5" />
          </label>
          <label style="font-size:12px;color:#CBD5E1;display:flex;flex-direction:column;gap:4px;">
            <span>Horizon : <strong id="vero-proj-y-val" class="tabular-nums">10 ans</strong></span>
            <input id="vero-proj-y" type="range" min="2" max="25" step="1" value="10" />
          </label>
        </div>
        <div id="vero-proj-chart" style="height:240px;"></div>
        <div id="vero-proj-caps" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;font-size:11px;color:#CBD5E1;"></div>
      </div>
    `;
    container.appendChild(wrap);

    if (typeof echarts === 'undefined') return;

    // 1. Donut classes d'actifs
    const allocEl = document.getElementById('vero-alloc-donut');
    if (allocEl) {
      _allocChart = echarts.init(allocEl);
      _allocChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
        legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        series: [
          {
            type: 'pie',
            radius: ['46%', '72%'],
            center: ['50%', '44%'],
            itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
            label: {
              show: true,
              position: 'inside',
              formatter: (p) => (p.percent >= 4 ? `${p.percent.toFixed(1).replace('.', ',')} %` : ''),
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 700,
            },
            data: [
              { name: 'Actions & ETF', value: Math.round(vAlloc.actions || 0), itemStyle: { color: '#38BDF8' } },
              { name: 'Obligations & Fonds €', value: Math.round(vAlloc.obligations || 0), itemStyle: { color: '#818CF8' } },
              { name: 'Immobilier SCPI', value: Math.round(vAlloc.immobilier || 0), itemStyle: { color: '#10B981' } },
              { name: 'Monétaire & Livrets', value: Math.round(vAlloc.monetaire || 0), itemStyle: { color: '#F59E0B' } },
            ].filter((d) => d.value > 0),
          },
        ],
      });
    }

    // 2. Donut établissements
    const bankEl = document.getElementById('vero-bank-donut');
    if (bankEl) {
      _bankChart = echarts.init(bankEl);
      const bankColors = { 'Banque Populaire': '#3B82F6', Linxea: '#F97316', Fortuneo: '#10B981', Autre: '#94A3B8' };
      _bankChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
        legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        series: [
          {
            type: 'pie',
            radius: ['46%', '72%'],
            center: ['50%', '44%'],
            itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
            label: {
              show: true,
              position: 'inside',
              formatter: (p) => (p.percent >= 4 ? `${p.percent.toFixed(1).replace('.', ',')} %` : ''),
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 700,
            },
            data: Object.entries(bankSums)
              .filter(([, v]) => v > 0)
              .map(([name, value]) => ({ name, value: Math.round(value), itemStyle: { color: bankColors[name] || '#94A3B8' } })),
          },
        ],
      });
    }

    // 3. Courbe historique par poche
    const histEl = document.getElementById('vero-hist-chart');
    if (histEl && Array.isArray(vp.dates) && vp.dates.length >= 2) {
      _histChart = echarts.init(histEl);
      const labels = vp.dates.map((d) => d.label);
      _histChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', valueFormatter: (v) => fmtEur(v) },
        legend: { top: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        grid: { top: 34, left: 58, right: 18, bottom: 28 },
        xAxis: { type: 'category', data: labels, axisLabel: { color: '#94A3B8', fontSize: 10 } },
        yAxis: {
          type: 'value',
          axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => `${Math.round(v / 1000)} k€` },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
        },
        series: [
          { name: 'Total net', type: 'line', smooth: 0.25, data: (vp.bilanNetHistory || []).map((v) => Math.round(v || 0)), lineStyle: { color: '#E2E8F0', width: 2.5 }, itemStyle: { color: '#E2E8F0' } },
          { name: 'Actions & ETF', type: 'line', smooth: 0.25, data: (vp.bourseHistory || []).map((v) => Math.round(v || 0)), lineStyle: { color: '#38BDF8', width: 2 }, itemStyle: { color: '#38BDF8' } },
          { name: 'Immobilier SCPI', type: 'line', smooth: 0.25, data: (vp.immoHistory || []).map((v) => Math.round(v || 0)), lineStyle: { color: '#10B981', width: 2 }, itemStyle: { color: '#10B981' } },
        ],
      });
    }

    // 4. Simulateur interactif
    const projEl = document.getElementById('vero-proj-chart');
    const mIn = document.getElementById('vero-proj-m');
    const rIn = document.getElementById('vero-proj-r');
    const yIn = document.getElementById('vero-proj-y');
    const updateProj = () => {
      const m = Number(mIn?.value || 600);
      const r = Number(rIn?.value || 5) / 100;
      const y = Number(yIn?.value || 10);
      const mVal = document.getElementById('vero-proj-m-val');
      const rVal = document.getElementById('vero-proj-r-val');
      const yVal = document.getElementById('vero-proj-y-val');
      const finalEl = document.getElementById('vero-proj-final');
      const capsEl = document.getElementById('vero-proj-caps');
      if (mVal) mVal.textContent = fmtEur(m);
      if (rVal) rVal.textContent = `${(r * 100).toFixed(1).replace('.', ',')} %`;
      if (yVal) yVal.textContent = `${y} ans`;

      const years = [];
      const vals = [];
      const invested = [];
      let cur = startCap;
      let inv = startCap;
      const rm = Math.pow(1 + r, 1 / 12) - 1;
      const yearNow = new Date().getFullYear();
      const milestones = { 300000: null, 350000: null, 500000: null };
      for (let yr = 0; yr <= y; yr++) {
        years.push(String(yearNow + yr));
        vals.push(Math.round(cur));
        invested.push(Math.round(inv));
        Object.keys(milestones).forEach((k) => {
          if (milestones[k] === null && cur >= Number(k)) milestones[k] = yearNow + yr;
        });
        for (let mo = 0; mo < 12; mo++) {
          cur = cur * (1 + rm) + m;
          inv += m;
        }
      }
      const endVal = vals[vals.length - 1];
      if (finalEl) finalEl.textContent = `Horizon ${y} ans : ${fmtEur(endVal)}`;
      if (capsEl) {
        capsEl.innerHTML = Object.entries(milestones)
          .filter(([k]) => Number(k) > startCap)
          .map(([k, yr]) => `<span style="background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.28);padding:4px 10px;border-radius:999px;">Cap ${Number(k) / 1000} k€ : <strong>${yr ? yr : `> ${yearNow + y}`}</strong></span>`)
          .join('');
      }
      if (projEl) {
        if (!_projChart) _projChart = echarts.init(projEl);
        _projChart.setOption({
          backgroundColor: 'transparent',
          tooltip: { trigger: 'axis', valueFormatter: (v) => fmtEur(v) },
          legend: { top: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
          grid: { top: 32, left: 60, right: 18, bottom: 26 },
          xAxis: { type: 'category', data: years, axisLabel: { color: '#94A3B8', fontSize: 10 } },
          yAxis: {
            type: 'value',
            axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => `${Math.round(v / 1000)} k€` },
            splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
          },
          series: [
            { name: 'Capital projeté', type: 'line', smooth: 0.25, data: vals, lineStyle: { color: '#10B981', width: 2.5 }, itemStyle: { color: '#10B981' }, areaStyle: { color: 'rgba(16,185,129,0.15)' } },
            { name: 'Capital versé', type: 'line', smooth: 0.2, data: invested, lineStyle: { color: '#94A3B8', width: 1.5, type: 'dashed' }, itemStyle: { color: '#94A3B8' } },
          ],
        });
      }
    };
    [mIn, rIn, yIn].forEach((el) => el?.addEventListener('input', updateProj));
    updateProj();

    setTimeout(() => {
      [_allocChart, _bankChart, _histChart, _projChart].forEach((c) => c?.resize());
    }, 60);
  };

  let _vbEtfChart = null;
  let _vbGeoChart = null;
  let _vbSecChart = null;

  window.renderVeroBourseAnalysesPanel = function renderVeroBourseAnalysesPanel(container, vSum, vp) {
    if (!container) return;
    [_vbEtfChart, _vbGeoChart, _vbSecChart].forEach((c) => {
      try { c?.dispose(); } catch (_) {}
    });
    _vbEtfChart = _vbGeoChart = _vbSecChart = null;

    const vpEnvs = vp?.envelopes || [];
    const findLine = (envRe, lineRe) => {
      const env = vpEnvs.find((e) => envRe.test(String(e.name || '')));
      if (!env) return 0;
      const sl = (env.subLines || []).find((s) => lineRe.test(String(s.label || '')));
      return sl ? Number(sl.latestVal || 0) : 0;
    };

    const valSp500 = Number(vSum?.sp500?.total || 0) || findLine(/spirit/i, /sp500|s&p|500/i);
    const valWld = (Number(vSum?.msciSur?.total || 0) || findLine(/suravenir/i, /msci|world|wld/i));
    const valEwld = Number(vSum?.ewld?.total || 0);
    const valDcam = Number(vSum?.dcam?.total || 0);
    const valPea = valEwld + valDcam > 0 ? valEwld + valDcam : Number(vpEnvs.find((e) => /^pea$/i.test(String(e.name || '').trim()))?.latestBrut || 0);
    const valComgest = Number(vSum?.comgest?.total || 0) || findLine(/suravenir/i, /comgest/i);
    const valNatixis = findLine(/^per$/i, /conserv/i) + findLine(/^per$/i, /dynamic/i);

    const valWorldAll = valWld + valPea;
    const total = Math.max(1, valSp500 + valWorldAll + valComgest + valNatixis);

    // Exposition géographique pondérée réelle
    const geoUsa = valSp500 * 0.99 + valWorldAll * 0.72 + valComgest * 0.56 + valNatixis * 0.45;
    const geoEur = valWorldAll * 0.16 + valComgest * 0.28 + valNatixis * 0.40;
    const geoJp = valWorldAll * 0.06 + valComgest * 0.06 + valNatixis * 0.05;
    const geoOther = Math.max(0, total - geoUsa - geoEur - geoJp);

    // Exposition sectorielle estimée (X-Ray S&P 500 + MSCI World + Comgest)
    const sectors = [
      { name: 'Technologie & IA', pct: (valSp500 * 0.31 + valWorldAll * 0.25 + valComgest * 0.24 + valNatixis * 0.18) / total * 100, color: '#38BDF8' },
      { name: 'Finance', pct: (valSp500 * 0.13 + valWorldAll * 0.15 + valComgest * 0.08 + valNatixis * 0.16) / total * 100, color: '#818CF8' },
      { name: 'Santé', pct: (valSp500 * 0.12 + valWorldAll * 0.12 + valComgest * 0.26 + valNatixis * 0.14) / total * 100, color: '#10B981' },
      { name: 'Consommation', pct: (valSp500 * 0.16 + valWorldAll * 0.15 + valComgest * 0.22 + valNatixis * 0.14) / total * 100, color: '#F59E0B' },
      { name: 'Industrie', pct: (valSp500 * 0.09 + valWorldAll * 0.11 + valComgest * 0.10 + valNatixis * 0.14) / total * 100, color: '#F472B6' },
      { name: 'Communication', pct: (valSp500 * 0.09 + valWorldAll * 0.08 + valComgest * 0.06 + valNatixis * 0.08) / total * 100, color: '#22D3EE' },
      { name: 'Énergie & Autres', pct: (valSp500 * 0.10 + valWorldAll * 0.14 + valComgest * 0.04 + valNatixis * 0.16) / total * 100, color: '#94A3B8' },
    ].sort((a, b) => b.pct - a.pct);

    // Top 12 entreprises détenues en transparence (poids indicatifs S&P 500 + MSCI World + Comgest)
    const stocks = [
      { name: 'Apple', ticker: 'AAPL', wSp: 0.070, wWld: 0.050, wCom: 0.00 },
      { name: 'Microsoft', ticker: 'MSFT', wSp: 0.065, wWld: 0.045, wCom: 0.08 },
      { name: 'NVIDIA', ticker: 'NVDA', wSp: 0.066, wWld: 0.047, wCom: 0.00 },
      { name: 'Amazon', ticker: 'AMZN', wSp: 0.039, wWld: 0.028, wCom: 0.00 },
      { name: 'Meta Platforms', ticker: 'META', wSp: 0.026, wWld: 0.018, wCom: 0.00 },
      { name: 'Alphabet (Google)', ticker: 'GOOGL', wSp: 0.039, wWld: 0.027, wCom: 0.04 },
      { name: 'Broadcom', ticker: 'AVGO', wSp: 0.021, wWld: 0.014, wCom: 0.00 },
      { name: 'Tesla', ticker: 'TSLA', wSp: 0.019, wWld: 0.013, wCom: 0.00 },
      { name: 'Eli Lilly', ticker: 'LLY', wSp: 0.015, wWld: 0.011, wCom: 0.07 },
      { name: 'Berkshire Hathaway', ticker: 'BRK.B', wSp: 0.017, wWld: 0.012, wCom: 0.00 },
      { name: 'JPMorgan Chase', ticker: 'JPM', wSp: 0.014, wWld: 0.010, wCom: 0.00 },
      { name: 'ASML / LVMH / Essilor', ticker: 'EUR', wSp: 0.000, wWld: 0.012, wCom: 0.14 },
    ]
      .map((s) => {
        const eur = valSp500 * s.wSp + valWorldAll * s.wWld + valComgest * s.wCom;
        return { ...s, eur, pct: (eur / total) * 100 };
      })
      .sort((a, b) => b.eur - a.eur);

    const wrap = document.createElement('div');
    wrap.id = 'vero-bourse-xray';
    wrap.style.marginTop = '18px';
    wrap.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px;margin-bottom:16px;">
        <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
          <h4 style="margin:0 0 8px;font-size:13px;color:#E2E8F0;">Répartition par ETF / Fonds</h4>
          <div id="vb-etf-donut" style="height:240px;"></div>
        </div>
        <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
          <h4 style="margin:0 0 8px;font-size:13px;color:#E2E8F0;">Exposition géographique (X-Ray)</h4>
          <div id="vb-geo-donut" style="height:240px;"></div>
        </div>
      </div>

      <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;margin-bottom:16px;">
        <h4 style="margin:0 0 8px;font-size:13px;color:#E2E8F0;">Sectorisation estimée (transparence ETF)</h4>
        <div id="vb-sec-bar" style="height:240px;"></div>
      </div>

      <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:14px;padding:14px;">
        <h4 style="margin:0 0 4px;font-size:13px;color:#E2E8F0;">🏆 Meilleures entreprises détenues en transparence (Top 12)</h4>
        <p style="margin:0 0 12px;font-size:11px;color:#94A3B8;">Montants estimés à travers les ETF S&amp;P 500, MSCI World &amp; Comgest de Véro (${fmtEur(total)}).</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
          ${stocks
            .map(
              (s, idx) => `<div style="background:rgba(30,41,59,0.55);border:1px solid rgba(148,163,184,0.14);border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <div style="font-size:12px;font-weight:600;color:#F8FAFC;">${idx + 1}. ${s.name}</div>
                  <div style="font-size:10px;color:#94A3B8;">${s.ticker}</div>
                </div>
                <div style="text-align:right;">
                  <div class="tabular-nums" style="font-size:12px;font-weight:700;color:#38BDF8;">${fmtEur(s.eur)}</div>
                  <div class="tabular-nums" style="font-size:10px;color:#94A3B8;">${s.pct.toFixed(1).replace('.', ',')} %</div>
                </div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
    container.appendChild(wrap);

    if (typeof echarts === 'undefined') return;
    const pieLabel = {
      show: true,
      position: 'inside',
      formatter: (p) => (p.percent >= 4 ? `${p.percent.toFixed(1).replace('.', ',')} %` : ''),
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: 700,
    };

    const etfEl = document.getElementById('vb-etf-donut');
    if (etfEl) {
      _vbEtfChart = echarts.init(etfEl);
      _vbEtfChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
        legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        series: [{
          type: 'pie', radius: ['45%', '74%'], center: ['50%', '43%'],
          itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
          label: pieLabel,
          data: [
            { name: 'S&P 500 (500.PA)', value: Math.round(valSp500), itemStyle: { color: '#38BDF8' } },
            { name: 'MSCI World (WLD/PEA)', value: Math.round(valWorldAll), itemStyle: { color: '#10B981' } },
            { name: 'Comgest Monde C', value: Math.round(valComgest), itemStyle: { color: '#F59E0B' } },
            { name: 'Natixis ESG (PER)', value: Math.round(valNatixis), itemStyle: { color: '#818CF8' } },
          ].filter((d) => d.value > 0),
        }],
      });
    }

    const geoEl = document.getElementById('vb-geo-donut');
    if (geoEl) {
      _vbGeoChart = echarts.init(geoEl);
      _vbGeoChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', valueFormatter: (v) => fmtEur(v) },
        legend: { bottom: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        series: [{
          type: 'pie', radius: ['45%', '74%'], center: ['50%', '43%'],
          itemStyle: { borderRadius: 6, borderColor: '#0F172A', borderWidth: 2 },
          label: pieLabel,
          data: [
            { name: 'États-Unis', value: Math.round(geoUsa), itemStyle: { color: '#38BDF8' } },
            { name: 'Europe', value: Math.round(geoEur), itemStyle: { color: '#10B981' } },
            { name: 'Japon / Asie', value: Math.round(geoJp), itemStyle: { color: '#F59E0B' } },
            { name: 'Reste du Monde', value: Math.round(geoOther), itemStyle: { color: '#94A3B8' } },
          ].filter((d) => d.value > 0),
        }],
      });
    }

    const secEl = document.getElementById('vb-sec-bar');
    if (secEl) {
      _vbSecChart = echarts.init(secEl);
      _vbSecChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => `${Number(v).toFixed(1).replace('.', ',')} %` },
        grid: { top: 10, left: 118, right: 48, bottom: 18 },
        xAxis: { type: 'value', axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => `${v} %` }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } } },
        yAxis: { type: 'category', data: sectors.map((s) => s.name).reverse(), axisLabel: { color: '#CBD5E1', fontSize: 11 } },
        series: [{
          type: 'bar',
          barMaxWidth: 22,
          data: sectors.slice().reverse().map((s) => ({ value: Number(s.pct.toFixed(1)), itemStyle: { color: s.color, borderRadius: [0, 6, 6, 0] } })),
          label: { show: true, position: 'right', color: '#E2E8F0', fontSize: 11, formatter: (p) => `${Number(p.value).toFixed(1).replace('.', ',')} %` },
        }],
      });
    }

    setTimeout(() => {
      [_vbEtfChart, _vbGeoChart, _vbSecChart].forEach((c) => c?.resize());
    }, 60);
  };
})();

