/* ==================== EFFET BOULE DE NEIGE & RECORDS PERSONNELS (DAVID & VÉRO ISOLÉS) ==================== */
(function () {
  let _snowChart = null;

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

  const fmtSigned = (n) => `${n >= 0 ? '+' : ''}${fmtEur(n, 0)}`;
  const fmtPct = (n) => `${n >= 0 ? '+' : ''}${Number(n).toFixed(1).replace('.', ',')} %`;

  function computeRecords(series) {
    // series: [{ label, val }] chronologically ordered, val > 0
    if (!Array.isArray(series) || series.length < 2) {
      return { bestEur: null, bestPct: null, longestStreak: 0, maxRebound: null, lastStreak: 0 };
    }
    let bestEur = null;
    let bestPct = null;
    let longestStreak = 0;
    let curStreak = 0;
    let peak = series[0].val;
    let trough = series[0].val;
    let maxRebound = null;

    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1].val;
      const cur = series[i].val;
      const diff = cur - prev;
      const pct = prev > 0 ? (diff / prev) * 100 : 0;

      if (!bestEur || diff > bestEur.diff) {
        bestEur = { diff, pct, label: series[i].label };
      }
      if (!bestPct || pct > bestPct.pct) {
        bestPct = { diff, pct, label: series[i].label };
      }

      if (diff >= 0) {
        curStreak++;
        if (curStreak > longestStreak) longestStreak = curStreak;
      } else {
        curStreak = 0;
      }

      if (cur > peak) {
        peak = cur;
        trough = cur;
      } else if (cur < trough) {
        trough = cur;
      } else if (trough > 0) {
        const reb = cur - trough;
        const rebPct = (reb / trough) * 100;
        if (!maxRebound || reb > maxRebound.diff) {
          maxRebound = { diff: reb, pct: rebPct, label: series[i].label };
        }
      }
    }

    return { bestEur, bestPct, longestStreak, maxRebound, lastStreak: curStreak };
  }

  window.renderSnowballRecordsPanel = function renderSnowballRecordsPanel(portfolioId) {
    const isDavid = portfolioId === 'david_global';
    const isVero = portfolioId === 'vero_global';
    const existing = document.getElementById('snowball-records-panel');

    if (!isDavid && !isVero) {
      if (existing) existing.classList.add('hidden');
      return;
    }

    const st = typeof state !== 'undefined' ? state : (window.state || {});
    const insightsTab = document.getElementById('tab-insights');
    if (!insightsTab) return;

    const portfolios = typeof buildPortfolios === 'function' && st.rawData ? buildPortfolios(st.rawData) : [];
    const pf = portfolios.find((p) => p.id === portfolioId);
    const totalVal = Number(pf?.displayVal || 0);
    // Utiliser la VRAIE plus-value (pf.displayPv) plutôt que totalVal - pf.pru,
    // car sur vero_global pf.pru n'inclut pas le cash, les livrets et les fonds euros (~160 k€).
    const marketGain = Math.max(0, Number(pf?.displayPv ?? 0));
    const totalPru = Math.max(0, totalVal - marketGain);
    const marketShare = totalVal > 0 ? (marketGain / totalVal) * 100 : 0;

    let series = [];
    if (isDavid) {
      series = (st.rawData?.history || [])
        .filter((h) => Number(h.david) > 0)
        .map((h) => ({
          label: h.dateObj instanceof Date
            ? h.dateObj.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
            : String(h.dateLabel || ''),
          val: Number(h.david),
        }));
    } else {
      const vp = st.veroPerso || {};
      const dates = Array.isArray(vp.dates) ? vp.dates : [];
      const vals = Array.isArray(vp.bilanNetHistory) ? vp.bilanNetHistory : [];
      series = dates
        .map((d, i) => ({ label: d.label, val: Number(vals[i] || 0) }))
        .filter((p) => p.val > 0);
    }

    const rec = computeRecords(series);
    const ownerLabel = isDavid ? 'David' : 'Véro';
    const accent = isDavid ? '#38BDF8' : '#F97316';

    let panel = existing;
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'snowball-records-panel';
      panel.className = 'card sub-card';
      panel.style.marginBottom = '16px';
      insightsTab.appendChild(panel);
    }
    panel.classList.remove('hidden');

    panel.innerHTML = `
      <div class="sub-card-header">
        <div>
          <h3>🏆 Records personnels &amp; ❄️ Effet boule de neige — ${ownerLabel}</h3>
          <p class="sub-card-subtitle">Vos meilleurs jalons et la part réellement gagnée par le marché vs votre effort d'épargne.</p>
        </div>
        <span class="sub-card-badge" style="color:${accent};border-color:${accent}66;">${ownerLabel.toUpperCase()}</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;margin:12px 0 16px;">
        <div class="pro-kpi-card">
          <span class="k-label">🥇 Meilleur mois (€)</span>
          <strong class="k-val up tabular-nums">${rec.bestEur ? fmtSigned(rec.bestEur.diff) : '—'}</strong>
          <span style="font-size:11px;color:#94A3B8;">${rec.bestEur ? `${rec.bestEur.label} (${fmtPct(rec.bestEur.pct)})` : 'En attente de relevés'}</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">🚀 Meilleur mois (%)</span>
          <strong class="k-val up tabular-nums">${rec.bestPct ? fmtPct(rec.bestPct.pct) : '—'}</strong>
          <span style="font-size:11px;color:#94A3B8;">${rec.bestPct ? `${rec.bestPct.label} (${fmtSigned(rec.bestPct.diff)})` : 'En attente de relevés'}</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">🔥 Plus longue série verte</span>
          <strong class="k-val tabular-nums" style="color:#10B981;">${rec.longestStreak} relevé${rec.longestStreak > 1 ? 's' : ''}</strong>
          <span style="font-size:11px;color:#94A3B8;">Série en cours : ${rec.lastStreak}</span>
        </div>
        <div class="pro-kpi-card">
          <span class="k-label">📈 Plus gros rebond</span>
          <strong class="k-val tabular-nums" style="color:#38BDF8;">${rec.maxRebound ? fmtSigned(rec.maxRebound.diff) : '—'}</strong>
          <span style="font-size:11px;color:#94A3B8;">${rec.maxRebound ? `${rec.maxRebound.label} (${fmtPct(rec.maxRebound.pct)})` : 'Aucun repli majeur'}</span>
        </div>
      </div>

      <div style="background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.16);border-radius:12px;padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <strong style="font-size:13px;color:#E2E8F0;">❄️ Effort d'épargne vs Gains du marché</strong>
          <span style="font-size:12px;color:#10B981;font-weight:700;">${marketShare.toFixed(1).replace('.', ',')} % généré par le marché</span>
        </div>
        <div style="height:210px;" id="snowball-bar-chart"></div>
      </div>
    `;

    const chartEl = document.getElementById('snowball-bar-chart');
    if (typeof echarts !== 'undefined' && chartEl) {
      try { _snowChart?.dispose(); } catch (_) {}
      _snowChart = echarts.init(chartEl);
      _snowChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => fmtEur(v) },
        legend: { top: 0, textStyle: { color: '#CBD5E1', fontSize: 11 } },
        grid: { top: 30, left: 60, right: 16, bottom: 26 },
        xAxis: { type: 'category', data: [ownerLabel], axisLabel: { color: '#E2E8F0', fontSize: 12, fontWeight: 600 } },
        yAxis: {
          type: 'value',
          axisLabel: { color: '#94A3B8', fontSize: 10, formatter: (v) => `${Math.round(v / 1000)} k€` },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
        },
        series: [
          {
            name: 'Effort d\'épargne (PRU)',
            type: 'bar',
            stack: 'snow',
            barMaxWidth: 110,
            data: [Math.round(totalPru)],
            itemStyle: { color: accent, borderRadius: [0, 0, 6, 6] },
            label: { show: true, position: 'inside', color: '#0F172A', fontWeight: 700, formatter: (p) => fmtEur(p.value) },
          },
          {
            name: 'Gains / Intérêts composés',
            type: 'bar',
            stack: 'snow',
            barMaxWidth: 110,
            data: [Math.round(marketGain)],
            itemStyle: { color: '#10B981', borderRadius: [6, 6, 0, 0] },
            label: { show: true, position: 'inside', color: '#0F172A', fontWeight: 700, formatter: (p) => p.value > 0 ? `+${fmtEur(p.value)}` : '' },
          },
        ],
      });
    }
  };
})();

