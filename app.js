/* ==========================================================================
   Patrimoine & Bourse — Application Logic
   100% Static (GitHub Pages ready) — CSV Google Sheets + CoinGecko + ECharts
   ========================================================================== */

const URL_RELAIS =
  'https://script.google.com/macros/s/AKfycbwL2aQVpHj6WTizptwuTrTrZ4ghizarMbGBTW2g4JcMyhmD6TMP1yyULvB2C3MuHyg/exec';

const CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=2051716530&single=true&output=csv';

const TRANSACTIONS_URLS = {
  david:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=506843529&single=true&output=csv',
  crypto:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=970088830&single=true&output=csv',
  vero:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=1198709616&single=true&output=csv',
  alexis:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=448966120&single=true&output=csv',
};

const IMMO_DAVID_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=1250881757&single=true&output=csv';

const BILAN_PERSO_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=0&single=true&output=csv';

const COINGECKO_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=eur&include_24hr_change=true';

const REFRESH_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const PFU_RATE = 0.314; // 31.4% PFU (Crypto / CTO)
const PS_AV_RATE = 0.172; // 17.2% Prélèvements sociaux (Assurance-Vie / PEA)

const COLORS = {
  up: '#10B981',
  down: '#EF4444',
  accent: '#38BDF8',
  warn: '#F59E0B',
  purple: '#A78BFA',
  pink: '#F472B6',
  teal: '#2DD4BF',
  slate: '#94A3B8',
  border: '#475569',
  bgMain: '#1E222A',
  bgSurface: '#353B45',
};

// Application State
const state = {
  rawData: null,
  transactionsByOwner: {
    david: [],
    crypto: [],
    vero: [],
    alexis: [],
  },
  immoDavidDetail: {
    summary: [],
    moves: [],
  },
  etfSummary: [],
  cryptoSummary: { btc: null, eth: null },
  bilanPerso: {
    david: [],
    alexis: [],
    monthLabel: '',
  },
  marketIndices: {
    activeIndex: 'sp500',
    sp500: { level: NaN, varPct: NaN, capMrd: NaN, items: [] },
    msci: { capMrd: NaN, items: [] },
    em: { capMrd: NaN, items: [] },
  },
  txFilters: {
    owner: 'david',
    asset: 'ALL',
    org: 'ALL',
    inPortfolioOnly: true,
  },
  cryptoPrices: {
    btc: { eur: null, change24h: null, midnightEur: null, changeToday: null },
    eth: { eur: null, change24h: null, midnightEur: null, changeToday: null },
  },
  selectedPortfolioId: 'david_global',
  selectedMacroId: null,
  chartMode: "line",
  lastTvChartKey: null,
  explorerCategory: null,
  selectedSupportName: null,
  macroHistoryCache: {},
  relayCache: {},
  intradayPortfolioCache: {},
  taxModeNet: false,
  period: 'MAX',
  comparePru: false,
  assetFilter: 'ALL',
  activeTab: 'avoirs',
  lastUpdated: null,
  refreshTimer: null,
  charts: {
    main: null,
    geoDonut: null,
    allocationBar: null,
  },
};

/* ==================== NUMBER & DATE UTILITIES ==================== */

/**
 * Nettoie un nombre au format français (espaces insécables, €, virgule décimale).
 */
function parseFrenchNumber(val) {
  if (val === null || val === undefined) return NaN;
  if (typeof val === 'number') return val;
  const cleaned = String(val)
    .replace(/[\u00A0\u202F\s]/g, '')
    .replace(/€/g, '')
    .replace(/%/g, '')
    .replace(/,/g, '.')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return NaN;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Parse une date DD/MM/YYYY en objet Date UTC-safe.
 */
function parseFrDate(str) {
  if (!str) return null;
  const parts = String(str).trim().split('/');
  if (parts.length !== 3) return null;
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  let year = parseInt(parts[2], 10);
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null;
  if (year < 100) year += 2000;
  return new Date(year, month, day);
}

function formatEur(val, decimals = 0) {
  if (!Number.isFinite(val)) return '-- €';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function formatSignedEur(val, decimals = 0) {
  if (!Number.isFinite(val)) return '-- €';
  const sign = val > 0 ? '+' : '';
  return `${sign}${formatEur(val, decimals)}`;
}

function formatPct(val, decimals = 2) {
  if (!Number.isFinite(val)) return '-- %';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals).replace('.', ',')} %`;
}

function formatMonthLabel(dateObj) {
  return dateObj.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
}

function formatShortDate(dateObj) {
  return dateObj.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
}

/* ==================== CSV PARSING (_DATA_API) ==================== */

function parseCsvRows(rows) {
  // Bloc A: Colonnes A (0) et B (1), lignes 2 à 24+ (index 1 à 34)
  const kv = {};
  for (let r = 1; r < Math.min(rows.length, 35); r++) {
    const key = (rows[r][0] || '').trim();
    const rawVal = rows[r][1];
    if (key) {
      kv[key] = parseFrenchNumber(rawVal);
    }
  }

  // Bloc B: Colonnes D (3) et E (4), lignes 2 à 8 (index 1 à 7)
  const geoAndEtf = [];
  for (let r = 1; r < Math.min(rows.length, 12); r++) {
    const label = (rows[r][3] || '').trim();
    const amount = parseFrenchNumber(rows[r][4]);
    if (label && Number.isFinite(amount)) {
      geoAndEtf.push({ label, amount });
    }
  }

  // Bloc C: Colonnes G à K (6 à 10), lignes 2 à 3 (index 1 à 2)
  const scpi = [];
  for (let r = 1; r < Math.min(rows.length, 6); r++) {
    const titulaire = (rows[r][6] || '').trim();
    if (!titulaire) continue;
    const investi = parseFrenchNumber(rows[r][7]);
    const fraisBaisse = parseFrenchNumber(rows[r][8]);
    const loyersHausse = parseFrenchNumber(rows[r][9]);
    const netAvoir = parseFrenchNumber(rows[r][10]);
    if (Number.isFinite(investi) || Number.isFinite(netAvoir)) {
      scpi.push({
        titulaire,
        investi: Number.isFinite(investi) ? investi : 0,
        fraisBaisse: Number.isFinite(fraisBaisse) ? fraisBaisse : 0,
        loyersHausse: Number.isFinite(loyersHausse) ? loyersHausse : 0,
        netAvoir: Number.isFinite(netAvoir) ? netAvoir : 0,
      });
    }
  }

  // Bloc D: À partir de la colonne M (index 12)
  // Ligne 1 (index 0) contient les en-têtes
  const history = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length <= 13) continue;
    const dateStr = (row[12] || '').trim();
    const dateObj = parseFrDate(dateStr);
    if (!dateObj) continue;

    const david = parseFrenchNumber(row[13]);
    const vero = parseFrenchNumber(row[14]);
    const total = parseFrenchNumber(row[16]);

    // Colonnes S à X (index 19 à 24)
    const monetaire = parseFrenchNumber(row[19]);
    const immo = parseFrenchNumber(row[20]);
    const actions = parseFrenchNumber(row[21]);
    const obligations = parseFrenchNumber(row[22]);
    const crypto = parseFrenchNumber(row[23]);
    const or = parseFrenchNumber(row[24]);

    history.push({
      dateStr,
      dateObj,
      timestamp: dateObj.getTime(),
      david: Number.isFinite(david) ? david : null,
      vero: Number.isFinite(vero) ? vero : null,
      total: Number.isFinite(total) ? total : null,
      alloc: {
        monetaire: Number.isFinite(monetaire) ? monetaire : 0,
        immo: Number.isFinite(immo) ? immo : 0,
        actions: Number.isFinite(actions) ? actions : 0,
        obligations: Number.isFinite(obligations) ? obligations : 0,
        crypto: Number.isFinite(crypto) ? crypto : 0,
        or: Number.isFinite(or) ? or : 0,
      },
    });
  }

  // Tri chronologique croissant (janvier 2023 -> novembre 2026)
  history.sort((a, b) => a.timestamp - b.timestamp);

  // Calcul d'une série consolidée continue (utile quand Véro n'est pas relevée tous les mois)
  let lastVero = null;
  history.forEach((pt) => {
    if (pt.vero !== null) lastVero = pt.vero;
    pt.totalEstimated =
      pt.total !== null
        ? pt.total
        : pt.david !== null && lastVero !== null
          ? pt.david + lastVero
          : null;
  });

  return { kv, geoAndEtf, scpi, history };
}

/* ==================== PORTFOLIO COMPUTATION ==================== */

function getTaxDeduction(pv, rate) {
  if (!Number.isFinite(pv) || pv <= 0) return 0;
  return pv * rate;
}

function buildPortfolios(data) {
  const { kv, scpi, history } = data;
  const latestHist = history.length ? history[history.length - 1] : null;
  const latestTotalRow = [...history].reverse().find((h) => h.total !== null) || latestHist;

  const bourseDavidBrut = kv.BOURSE_DAVID_BRUT || 0;
  const bourseDavidPru = kv.BOURSE_DAVID_PRU || 0;
  const bourseDavidPv = Number.isFinite(kv.BOURSE_DAVID_PV)
    ? kv.BOURSE_DAVID_PV
    : bourseDavidBrut - bourseDavidPru;
  const bourseDavidJour = kv.BOURSE_DAVID_JOUR || 0;

  const cryptoDavidBrut = kv.CRYPTO_DAVID_BRUT || 0;
  const cryptoDavidPru = kv.CRYPTO_DAVID_PRU || 0;
  const cryptoDavidPv = Number.isFinite(kv.CRYPTO_DAVID_PV)
    ? kv.CRYPTO_DAVID_PV
    : cryptoDavidBrut - cryptoDavidPru;

  const bourseVeroBrut = kv.BOURSE_VERO_BRUT || 0;
  const bourseVeroPru = kv.BOURSE_VERO_PRU || 0;
  const bourseVeroPv = bourseVeroBrut - bourseVeroPru;
  const bourseVeroJour = kv.BOURSE_VERO_JOUR || 0;

  const bourseAlexisBrut = kv.BOURSE_ALEXIS_BRUT || 0;
  const bourseAlexisPru = kv.BOURSE_ALEXIS_PRU || 0;
  const bourseAlexisPv = bourseAlexisBrut - bourseAlexisPru;
  const bourseAlexisJour = kv.BOURSE_ALEXIS_JOUR || 0;

  const immoInvesti = scpi.reduce((acc, s) => acc + s.investi, 0);
  const immoNet = scpi.reduce((acc, s) => acc + s.netAvoir, 0);
  const immoPv = immoNet - immoInvesti;

  // Ventilation fiscale : 17,2 % PS sur PEA et Assurance-Vie/PER/SCPI, 31,4 % PFU sur Crypto
  const bourseDavidTax = getTaxDeduction(bourseDavidPv, PS_AV_RATE);
  const cryptoDavidTax = getTaxDeduction(cryptoDavidPv, PFU_RATE);
  const bourseVeroTax = getTaxDeduction(bourseVeroPv, PS_AV_RATE);
  const bourseAlexisTax = getTaxDeduction(bourseAlexisPv, PS_AV_RATE);
  const immoTax = getTaxDeduction(immoPv, PS_AV_RATE);

  const davidGlobalNet = latestHist && latestHist.david !== null
    ? latestHist.david
    : bourseDavidBrut - bourseDavidTax + (cryptoDavidBrut - cryptoDavidTax);
  const davidImmoRow = scpi.find((s) => s.titulaire.toLowerCase().includes('david'));
  const davidImmoPvNet = davidImmoRow ? davidImmoRow.netAvoir - davidImmoRow.investi : 0;
  const davidGlobalTax = bourseDavidTax + cryptoDavidTax + getTaxDeduction(davidImmoPvNet, PS_AV_RATE);
  const davidGlobalBrut = davidGlobalNet + davidGlobalTax;
  const davidGlobalPvBrut = bourseDavidPv + cryptoDavidPv + davidImmoPvNet + getTaxDeduction(davidImmoPvNet, PS_AV_RATE);
  const davidGlobalPru = davidGlobalBrut - davidGlobalPvBrut;

  const totalFoyerNet =
    (latestTotalRow?.totalEstimated ?? davidGlobalNet + (bourseVeroBrut - bourseVeroTax)) +
    (bourseAlexisBrut - bourseAlexisTax);
  const totalFoyerTax = bourseDavidTax + cryptoDavidTax + bourseVeroTax + bourseAlexisTax + immoTax;
  const totalFoyerBrut = totalFoyerNet + totalFoyerTax;
  const totalFoyerPvBrut = bourseDavidPv + cryptoDavidPv + bourseVeroPv + bourseAlexisPv + immoPv + immoTax;
  const totalFoyerPru = totalFoyerBrut - totalFoyerPvBrut;
  const totalFoyerJour = bourseDavidJour + bourseVeroJour + bourseAlexisJour;

  const cryptoTx = state.transactionsByOwner.crypto || [];
  const btcParts = cryptoTx
    .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes('BTC') && Number.isFinite(t.nbParts))
    .reduce((s, t) => s + t.nbParts, 0);
  const ethParts = cryptoTx
    .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes('ETH') && Number.isFinite(t.nbParts))
    .reduce((s, t) => s + t.nbParts, 0);
  const btcPrice = state.cryptoPrices.btc.eur;
  const ethPrice = state.cryptoPrices.eth.eur;
  const getMidnightFromCache = (key) => {
    const pts = state.macroHistoryCache?.[`${key}_1J`];
    if (Array.isArray(pts) && pts.length >= 2) {
      const m = new Date();
      m.setHours(0, 0, 0, 0);
      if (pts[0].dateObj >= m && Number.isFinite(Number(pts[0].value)) && Number(pts[0].value) > 0) {
        return Number(pts[0].value);
      }
    }
    return state.cryptoPrices[key]?.midnightEur;
  };
  const btcMid = getMidnightFromCache('btc');
  const ethMid = getMidnightFromCache('eth');
  const btcChg = Number.isFinite(state.cryptoPrices.btc.changeToday)
    ? state.cryptoPrices.btc.changeToday
    : state.cryptoPrices.btc.change24h;
  const ethChg = Number.isFinite(state.cryptoPrices.eth.changeToday)
    ? state.cryptoPrices.eth.changeToday
    : state.cryptoPrices.eth.change24h;
  let cryptoDavidJour = NaN;
  if (Number.isFinite(btcPrice) && Number.isFinite(ethPrice)) {
    if (Number.isFinite(btcMid) && Number.isFinite(ethMid)) {
      cryptoDavidJour = btcParts * (btcPrice - btcMid) + ethParts * (ethPrice - ethMid);
    } else if (Number.isFinite(btcChg) && Number.isFinite(ethChg)) {
      const bVal = btcParts * btcPrice;
      const eVal = ethParts * ethPrice;
      cryptoDavidJour = (bVal - bVal / (1 + btcChg / 100)) + (eVal - eVal / (1 + ethChg / 100));
    }
  }

  const rawList = [
    {
      id: 'david_global',
      name: 'David — Patrimoine Global',
      shortName: 'David — Global',
      tag: 'Global',
      subtitle: 'Actions/ETF, Obligations, SCPI, Monétaire, Crypto & Or',
      icon: 'user-check',
      favicon: 'icons/euro-global.svg',
      brut: davidGlobalBrut,
      pru: davidGlobalPru,
      pv: davidGlobalPvBrut,
      jour: bourseDavidJour + (Number.isFinite(cryptoDavidJour) ? cryptoDavidJour : 0),
      tax: davidGlobalTax,
      taxNote: '17,2 % PS (PEA/AV) + 31,4 % PFU Crypto',
      historyKey: 'david',
    },
    {
      id: 'david_bourse',
      name: 'David — Bourse & ETF',
      shortName: 'David — Bourse & ETF',
      tag: 'PEA / AV / PER',
      subtitle: 'Fortuneo, Linxea Spirit 2 & PER',
      favicon: 'icons/bourse-candles.svg',
      brut: bourseDavidBrut,
      pru: bourseDavidPru,
      pv: bourseDavidPv,
      jour: bourseDavidJour,
      tax: bourseDavidTax,
      taxNote: '17,2 % PS (PEA & Assurance-Vie)',
      historyKey: 'actions',
    },
    {
      id: 'david_crypto',
      name: 'David — Crypto',
      shortName: 'David — Crypto',
      tag: 'BTC / ETH',
      subtitle: 'Actifs numériques (Bitcoin, Ethereum)',
      favicon: 'icons/Bitcoin.jpg',
      brut: cryptoDavidBrut,
      pru: cryptoDavidPru,
      pv: cryptoDavidPv,
      jour: cryptoDavidJour,
      tax: cryptoDavidTax,
      taxNote: 'PFU 31,4 % sur plus-value nette',
      historyKey: 'crypto',
    },
    {
      id: 'immo_scpi',
      name: 'Immobilier SCPI / SCI',
      shortName: 'Immobilier SCPI',
      tag: 'Remake Live',
      subtitle: 'SCPI active de David (Linxea Spirit 2 — Remake Live)',
      favicon: 'icons/immo-building.svg',
      brut: latestHist?.alloc?.immo > 0 ? latestHist.alloc.immo : immoNet,
      pru: 26801.5,
      pv: (latestHist?.alloc?.immo > 0 ? latestHist.alloc.immo : immoNet) - 26801.5,
      jour: NaN,
      tax: 0,
      taxNote: 'SCPI active Remake Live (nette de frais)',
      historyKey: 'immo',
    },
  ];

  return rawList.map((p) => {
    const val = state.taxModeNet ? p.brut - p.tax : p.brut;
    const pvNet = state.taxModeNet ? p.pv - p.tax : p.pv;
    const pvPct = p.pru > 0 ? (pvNet / p.pru) * 100 : 0;
    const dayPct = val > 0 && Number.isFinite(p.jour) ? (p.jour / val) * 100 : NaN;
    return {
      ...p,
      displayVal: val,
      displayPv: pvNet,
      pvPct,
      dayPct,
    };
  });
}

/* ==================== RENDERING: SIDEBAR ==================== */

function renderSidebarPortfolios(portfolios) {
  const container = document.getElementById('portfolio-list');
  container.innerHTML = '';

  portfolios.forEach((p) => {
    const isActive = !state.selectedMacroId && p.id === state.selectedPortfolioId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `portfolio-card${isActive ? ' active' : ''}`;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');

    const iconHtml = p.favicon
      ? `<img src="${p.favicon}" alt="" loading="lazy" />`
      : `<i data-lucide="${p.icon || 'wallet'}"></i>`;

    const pvClass = p.displayPv > 0 ? 'up' : p.displayPv < 0 ? 'down' : 'neutral';
    const dayClass = p.jour > 0 ? 'up' : p.jour < 0 ? 'down' : 'neutral';
    const dayStr = Number.isFinite(p.jour) ? `${formatSignedEur(p.jour, 0)}` : '—';

    btn.innerHTML = `
      <div class="portfolio-card-top">
        <div class="portfolio-name-wrap">
          <span class="portfolio-mini-icon">${iconHtml}</span>
          <span class="portfolio-name">${p.shortName}</span>
        </div>
        <span class="portfolio-card-val tabular-nums">${formatEur(p.displayVal, 0)}</span>
      </div>
      <div class="portfolio-card-bottom">
        <span class="pv-text ${pvClass} tabular-nums">PV <span class="money-mask">${formatSignedEur(p.displayPv, 0)}</span> (${formatPct(p.pvPct, 1)})</span>
        <span class="day-text ${dayClass} money-mask tabular-nums">${dayStr}</span>
      </div>
    `;

    btn.addEventListener('click', () => {
      state.selectedPortfolioId = p.id;
      state.selectedMacroId = null;
      state.selectedSupportName = null;
      setDefaultPeriod(p.id === 'immo_scpi' ? 'MAX' : '1J');
      if (p.id !== 'david_global') {
        state.explorerCategory = null;
      }
      // Synchronise le titulaire de l'onglet "Achats par actif" avec le portefeuille cliqué
      let nextOwner = state.txFilters.owner;
      if (p.id === 'david_crypto') nextOwner = 'crypto';
      else if (p.id === 'david_bourse' || p.id === 'david_global') nextOwner = 'david';
      if (nextOwner !== state.txFilters.owner) {
        state.txFilters.owner = nextOwner;
        state.txFilters.asset = 'ALL';
        state.txFilters.org = 'ALL';
      }
      closeMobileSidebar();
      renderAll();
    });

    container.appendChild(btn);
  });
}

function buildMiniSparklineSvg(points, isUp) {
  if (!points || points.length < 2) return '';
  const w = 56;
  const h = 22;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const coords = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const color = isUp ? COLORS.up : COLORS.down;
  return `<svg class="macro-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/></svg>`;
}

function renderMacroWidgets(kv) {
  const container = document.getElementById('macro-list');
  const vix = kv.MACRO_VIX;
  let vixClass = 'calm';
  let vixLabel = 'Calme';
  if (Number.isFinite(vix)) {
    if (vix > 25) {
      vixClass = 'panic';
      vixLabel = 'Panique';
    } else if (vix >= 18) {
      vixClass = 'tension';
      vixLabel = 'Tension';
    }
  }

  const btc = state.cryptoPrices.btc;
  const eth = state.cryptoPrices.eth;
  const sp500Idx = state.marketIndices?.sp500;
  const msciIdx = state.marketIndices?.msci;
  const cw8Item = state.etfSummary?.find((e) => e.name.startsWith('CW8'));

  const items = [
    {
      id: 'sp500',
      icon: '<img src="icons/SP500.jpg" alt="S&P 500" style="width:18px;height:18px;border-radius:4px;object-fit:cover;" />',
      label: 'S&P 500',
      sub: sp500Idx && Number.isFinite(sp500Idx.capMrd) ? `Cap. ${formatEur(sp500Idx.capMrd, 0).replace('€', 'Mrd $')}` : 'Indice US (^GSPC)',
      val: sp500Idx && Number.isFinite(sp500Idx.level) ? sp500Idx.level.toFixed(2).replace('.', ',') : '--',
      extra:
        sp500Idx && Number.isFinite(sp500Idx.varPct)
          ? `<span class="crypto-change ${sp500Idx.varPct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(sp500Idx.varPct, 2)}</span>`
          : '',
    },
    {
      id: 'eurusd',
      icon: '<img src="icons/EURUS.jpg" alt="EUR/USD" style="width:18px;height:18px;border-radius:4px;object-fit:cover;" />',
      label: 'EUR / USD',
      sub: 'Taux de change (BCE / Yahoo)',
      val: Number.isFinite(kv.MACRO_EURUSD) ? kv.MACRO_EURUSD.toFixed(4).replace('.', ',') : '--',
      extra: '',
    },
    {
      id: 'us10y',
      icon: '<i data-lucide="landmark"></i>',
      label: 'Taux US 10 ans',
      sub: 'US10Y Treasury (^TNX)',
      val: Number.isFinite(kv.MACRO_US10Y) ? `${kv.MACRO_US10Y.toFixed(3).replace('.', ',')} %` : '--',
      extra: '',
    },
    {
      id: 'vix',
      icon: '<i data-lucide="activity"></i>',
      label: 'Indice VIX',
      sub: 'Volatilité S&P 500 (^VIX)',
      val: Number.isFinite(vix) ? vix.toFixed(2).replace('.', ',') : '--',
      extra: Number.isFinite(vix) ? `<span class="vix-badge ${vixClass}">${vixLabel}</span>` : '',
    },
    {
      id: 'brent',
      icon: '<img src="icons/brent-oil.svg" alt="Brent" style="width:100%;height:100%;object-fit:cover;border-radius:7px;" />',
      label: 'Baril de Brent',
      sub: 'Pétrole (BZ=F)',
      val: (() => {
        const pts = state.relayCache['BZ=F_1d'] || state.relayCache['BZ=F_5d'] || state.macroHistoryCache['brent_1J'];
        const last = pts && pts.length ? pts[pts.length - 1].value : NaN;
        return Number.isFinite(last) ? `${last.toFixed(2).replace('.', ',')} $` : '—';
      })(),
      extra: (() => {
        const pts = state.relayCache['BZ=F_1d'] || state.relayCache['BZ=F_5d'] || state.macroHistoryCache['brent_1J'] || [];
        const prev = state.relayPrevClose?.['BZ=F'] ?? (pts.length >= 2 ? pts[0].value : NaN);
        const last = pts.length ? pts[pts.length - 1].value : NaN;
        const pct = Number.isFinite(prev) && prev > 0 && Number.isFinite(last) ? ((last - prev) / prev) * 100 : NaN;
        if (!Number.isFinite(pct)) return '';
        return `<span class="crypto-change ${pct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(pct, 2)}</span>`;
      })(),
    },
    {
      id: 'nikkei',
      icon: '<img src="icons/nikkei.svg" alt="Nikkei 225" style="width:100%;height:100%;object-fit:cover;border-radius:7px;" />',
      label: 'Nikkei 225',
      sub: 'Tokyo (^N225)',
      val: (() => {
        const pts = state.relayCache['^N225_1d'] || state.relayCache['^N225_5d'] || state.macroHistoryCache['nikkei_1J'];
        const last = pts && pts.length ? pts[pts.length - 1].value : NaN;
        return Number.isFinite(last) ? `${Math.round(last).toLocaleString('fr-FR')} pts` : '—';
      })(),
      extra: (() => {
        const pts = state.relayCache['^N225_1d'] || state.relayCache['^N225_5d'] || state.macroHistoryCache['nikkei_1J'] || [];
        const prev = state.relayPrevClose?.['^N225'] ?? (pts.length >= 2 ? pts[0].value : NaN);
        const last = pts.length ? pts[pts.length - 1].value : NaN;
        const pct = Number.isFinite(prev) && prev > 0 && Number.isFinite(last) ? ((last - prev) / prev) * 100 : NaN;
        if (!Number.isFinite(pct)) return '';
        return `<span class="crypto-change ${pct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(pct, 2)}</span>`;
      })(),
    },
  ];

  container.innerHTML = items
    .map((item) => {
      const sparkPts = state.macroHistoryCache[`${item.id}_1J`] || state.relayCache[`${MACRO_META[item.id]?.yahooSymbol}_1d`];
      const sparkUp = sparkPts && sparkPts.length >= 2 ? sparkPts[sparkPts.length - 1].value >= sparkPts[0].value : true;
      const sparkSvg = sparkPts ? buildMiniSparklineSvg(sparkPts, sparkUp) : '';
      return `
    <button type="button" class="macro-card${state.selectedMacroId === item.id ? ' active' : ''}" data-macro-id="${item.id}">
      <div class="macro-left">
        <div class="macro-icon">${item.icon}</div>
        <div>
          <span class="macro-label">${item.label}</span>
          <span class="macro-sub macro-sub-status"><span class="mkt-dot ${window.getMarketStatus ? window.getMarketStatus(item.id).cls : 'closed'}" title="${window.getMarketStatus ? window.getMarketStatus(item.id).label : ''}"></span>${item.sub}</span>
        </div>
      </div>
      ${sparkSvg}
      <div class="macro-right">
        <span class="macro-val tabular-nums">${item.val}</span>
        ${item.extra}
      </div>
    </button>
  `;
    })
    .join('');

  container.querySelectorAll('.macro-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedMacroId = btn.dataset.macroId;
      setDefaultPeriod('1J');
      closeMobileSidebar();
      renderAll();
      loadMacroChart(state.selectedMacroId);
    });
  });

  renderEtfSidebarWidgets();
}

function renderEtfSidebarWidgets() {
  const container = document.getElementById('etf-sidebar-list');
  if (!container) return;

  const findEtf = (prefix) => state.etfSummary?.find((e) => e.name.startsWith(prefix));

  const etfItems = [
    { id: 'etf_sp5', ticker: 'SP5.PA', label: 'S&P 500 (AV/PER)', sub: 'Amundi SP5.PA', ref: findEtf('SP5 Av'), iconImg: 'icons/SP500.jpg' },
    { id: 'etf_cw8', ticker: 'CW8.PA', label: 'MSCI World (CW8)', sub: 'Amundi CW8.PA', ref: findEtf('CW8'), iconImg: 'icons/msci-world.svg' },
    { id: 'etf_ewld', ticker: 'EWLD.PA', label: 'MSCI World (EWLD)', sub: 'Amundi EWLD.PA', ref: findEtf('EWLD'), iconImg: 'icons/msci-world.svg' },
    { id: 'etf_dcam', ticker: 'DCAM.PA', label: 'MSCI World (DCAM)', sub: 'Amundi DCAM.PA', ref: findEtf('DCAM'), iconImg: 'icons/msci-world.svg' },
    { id: 'etf_aeem', ticker: 'AEEM.PA', label: 'Émergents (AEEM)', sub: 'Amundi AEEM.PA', ref: findEtf('AEEM'), iconImg: 'icons/emergingmarkets.jpg' },
    { id: 'etf_gold', ticker: 'GOLD.MI', label: 'Or Physique (GOLD)', sub: 'Amundi GOLD.MI', ref: findEtf('GOLD'), iconImg: 'icons/gold.jpg' },
    { id: 'btc', ticker: 'BTC', label: 'Bitcoin (BTC)', sub: 'CoinGecko Live', isCrypto: true, cryptoObj: state.cryptoPrices?.btc, iconImg: 'icons/Bitcoin.jpg' },
    { id: 'eth', ticker: 'ETH', label: 'Ethereum (ETH)', sub: 'CoinGecko Live', isCrypto: true, cryptoObj: state.cryptoPrices?.eth, iconImg: 'icons/eth-diamond.svg' },
  ];

  container.innerHTML = etfItems
    .map((item) => {
      const sparkPts = state.macroHistoryCache[`${item.id}_1J`] || state.relayCache[`${item.ticker}_1d`];
      const sparkUp = sparkPts && sparkPts.length >= 2 ? sparkPts[sparkPts.length - 1].value >= sparkPts[0].value : true;
      const sparkSvg = sparkPts ? buildMiniSparklineSvg(sparkPts, sparkUp) : '';
      const lastVal = item.isCrypto
        ? (item.cryptoObj?.eur ?? NaN)
        : sparkPts && sparkPts.length
          ? sparkPts[sparkPts.length - 1].value
          : item.ref && Number.isFinite(item.ref.cours)
            ? item.ref.cours
            : NaN;
      const chgHtml = item.isCrypto && Number.isFinite(item.cryptoObj?.change24h)
        ? `<span class="crypto-change ${item.cryptoObj.change24h >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(item.cryptoObj.change24h, 2)} (24h)</span>`
        : '';
      const iconHtml = item.iconImg
        ? `<img src="${item.iconImg}" alt="${item.label}" style="width:20px;height:20px;border-radius:5px;object-fit:cover;" />`
        : '<i data-lucide="line-chart"></i>';

      return `
    <button type="button" class="macro-card${state.selectedMacroId === item.id ? ' active' : ''}" data-macro-id="${item.id}">
      <div class="macro-left">
        <div class="macro-icon">${iconHtml}</div>
        <div>
          <span class="macro-label">${item.label}</span>
          <span class="macro-sub macro-sub-status"><span class="mkt-dot ${window.getMarketStatus ? window.getMarketStatus(item.id).cls : 'closed'}" title="${window.getMarketStatus ? window.getMarketStatus(item.id).label : ''}"></span>${item.sub}</span>
        </div>
      </div>
      ${sparkSvg}
      <div class="macro-right">
        <span class="macro-val tabular-nums">${Number.isFinite(lastVal) ? formatEur(lastVal, item.isCrypto ? 0 : 2) : '--'}</span>
        ${chgHtml}
      </div>
    </button>
  `;
    })
    .join('');

  container.querySelectorAll('.macro-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedMacroId = btn.dataset.macroId;
      setDefaultPeriod('1J');
      closeMobileSidebar();
      renderAll();
      loadMacroChart(state.selectedMacroId);
    });
  });
}

/* ==================== RENDERING: HERO HEADER ==================== */

function updateHeroAthBadge({ ath, current, labelPrefix = 'ATH', fmtFn, fmtDiffFn }) {
  const badge = document.getElementById('ath-badge');
  const txt = document.getElementById('ath-text');
  if (!badge || !txt || !Number.isFinite(ath) || ath <= 0 || !Number.isFinite(current)) return;

  const diff = current - ath;
  const distPct = ((current - ath) / ath) * 100;
  const isAtAth = distPct >= -0.5;
  badge.classList.remove('hidden');
  badge.classList.toggle('at-ath', isAtAth);

  if (isAtAth) {
    txt.textContent = `ATH · ${fmtFn(ath)}`;
    badge.title = `${labelPrefix} atteint (${fmtFn(ath)}) !`;
  } else {
    const toRecoverPct = current > 0 ? ((ath - current) / current) * 100 : 0;
    const diffStr = fmtDiffFn ? fmtDiffFn(diff) : `${diff.toFixed(2).replace('.', ',')}`;
    txt.textContent = `${labelPrefix} : ${fmtFn(ath)} · ${diffStr} (${formatPct(distPct, 1)})`;
    badge.title = `${labelPrefix} : ${fmtFn(ath)} — il faudrait ${formatPct(toRecoverPct, 1)} pour retrouver ce plus haut.`;
  }
}
window.updateHeroAthBadge = updateHeroAthBadge;

function renderHeroHeader(portfolio, kv) {
  document.getElementById('breadcrumb-active').textContent = portfolio.name;
  document.getElementById('hero-title').textContent = portfolio.name;
  document.getElementById('hero-tag').textContent = portfolio.tag;
  document.getElementById('hero-subtitle').textContent = portfolio.subtitle;

  // Réafficher les badges portefeuille (masqués sur les pages Indices & Macro)
  document.getElementById('hero-pv-pill')?.classList.remove('hidden');
  document.getElementById('hero-pru-pill')?.classList.remove('hidden');
  document.querySelector('.tax-toggle')?.classList.remove('hidden');

  const iconBadge = document.getElementById('hero-icon-badge');
  if (portfolio.favicon) {
    iconBadge.innerHTML = `<img src="${portfolio.favicon}" alt="" />`;
  } else {
    iconBadge.innerHTML = `<i data-lucide="${portfolio.icon || 'landmark'}"></i>`;
  }

  animateHeroOdometer(portfolio.displayVal, 2);

  const taxNote = document.getElementById('hero-tax-note');
  if (state.taxModeNet) {
    taxNote.textContent = `Net d'impôts (${portfolio.taxNote})`;
    taxNote.classList.remove('hidden');
  } else {
    taxNote.classList.add('hidden');
  }

  // Day pill
  const dayPill = document.getElementById('hero-day-pill');
  const dayValEl = document.getElementById('hero-day-value');
  dayPill.classList.remove('up', 'down', 'neutral');
  if (Number.isFinite(portfolio.jour)) {
    dayPill.classList.add(portfolio.jour > 0 ? 'up' : portfolio.jour < 0 ? 'down' : 'neutral');
    dayValEl.textContent = `${formatSignedEur(portfolio.jour, 2)} (${formatPct(portfolio.dayPct, 2)})`;
  } else {
    dayPill.classList.add('neutral');
    dayValEl.textContent = 'N/A (mensuel)';
  }

  // PV pill
  const pvPill = document.getElementById('hero-pv-pill');
  const pvValEl = document.getElementById('hero-pv-value');
  pvPill.classList.remove('up', 'down', 'neutral');
  pvPill.classList.add(portfolio.displayPv > 0 ? 'up' : portfolio.displayPv < 0 ? 'down' : 'neutral');
  pvValEl.textContent = `${formatSignedEur(portfolio.displayPv, 2)} (${formatPct(portfolio.pvPct, 2)})`;

  // PRU pill
  document.getElementById('hero-pru-value').textContent = formatEur(portfolio.pru, 2);

  // ATH Badge universel (tous les portefeuilles)
  const athBadge = document.getElementById('ath-badge');
  const athText = document.getElementById('ath-text');
  if (athBadge && athText) {
    athBadge.classList.remove('hidden');
    let athVal = NaN;
    let refVal = portfolio.displayVal;
    let athLabel = 'ATH';

    if (portfolio.id === 'david_global' || portfolio.id === 'david_bourse') {
      const ath = kv.BOURSE_DAVID_ATH;
      const boursePv = kv.BOURSE_DAVID_PV;
      const bourseBrut = kv.BOURSE_DAVID_BRUT;
      if (Number.isFinite(ath) && ath > 0) {
        athVal = ath;
        refVal = ath < bourseBrut * 0.7 ? boursePv : bourseBrut;
        athLabel = 'ATH Bourse';
      }
    } else if (portfolio.historyKey && Array.isArray(state.rawData?.history)) {
      const histVals = state.rawData.history
        .map((h) => Number(h.alloc?.[portfolio.historyKey] ?? h[portfolio.historyKey]))
        .filter((v) => Number.isFinite(v) && v > 0);
      if (histVals.length) {
        athVal = Math.max(...histVals, Number.isFinite(portfolio.brut) ? portfolio.brut : 0);
        refVal = Number.isFinite(portfolio.brut) ? portfolio.brut : portfolio.displayVal;
        athLabel = 'ATH';
      }
    }

    if (Number.isFinite(athVal) && athVal > 0 && Number.isFinite(refVal)) {
      updateHeroAthBadge({
        ath: athVal,
        current: refVal,
        labelPrefix: athLabel,
        fmtFn: (v) => formatEur(v, 0),
        fmtDiffFn: (d) => formatSignedEur(d, 0),
      });
    } else {
      athBadge.classList.remove('at-ath');
      athText.textContent = 'ATH : --';
    }
  }

  // Boutons rapides BTC & ETH dans le bandeau supérieur uniquement pour David — Crypto
  const cryptoChipsEl = document.getElementById('crypto-hero-chips');
  if (cryptoChipsEl) {
    if (portfolio.id === 'david_crypto') {
      cryptoChipsEl.classList.remove('hidden');
      const btcInfo = getCryptoCoinStats('btc');
      const ethInfo = getCryptoCoinStats('eth');
      const chipHtml = (coin) => {
        const sparkPts = state.macroHistoryCache[`${coin.id}_1J`];
        const sparkSvg = sparkPts
          ? buildMiniSparklineSvg(sparkPts, sparkPts[sparkPts.length - 1].value >= sparkPts[0].value)
          : '';
        const chgCls = Number.isFinite(coin.change24h) ? (coin.change24h >= 0 ? 'up' : 'down') : '';
        return `
        <button type="button" class="crypto-chip-btn" data-open-macro="${coin.id}">
          <span class="crypto-chip-icon ${coin.id}">${coin.symbol}</span>
          <span class="crypto-chip-meta">
            <span class="crypto-chip-name">${coin.name} · ${coin.weightPct.toFixed(1).replace('.', ',')} %</span>
            <span class="crypto-chip-val tabular-nums">${formatEur(coin.val, 0)} <span class="${chgCls}" style="font-size:11px;">${Number.isFinite(coin.change24h) ? formatPct(coin.change24h, 2) : ''}</span></span>
          </span>
          ${sparkSvg}
        </button>
      `;
      };
      // Indicateurs revenus passifs Bitvavo Earn (BTC & Staking ETH)
      const cryptoTxs = state.transactionsByOwner.crypto || [];
      const calcEarn = (sym) => {
        const rows = cryptoTxs.filter(
          (t) =>
            String(t.organisme || '').toLowerCase().includes('earn') &&
            String(t.ticker || '').toUpperCase().includes(sym)
        );
        const valEur = rows.reduce((s, t) => s + (Number.isFinite(t.valActuelle) ? t.valActuelle : 0), 0);
        const qty = rows.reduce((s, t) => s + (Number.isFinite(t.nbParts) ? t.nbParts : 0), 0);
        return { count: rows.length, valEur, qty };
      };
      const earnBtc = calcEarn('BTC');
      const earnEth = calcEarn('ETH');
      const earnChipHtml = (label, sym, cls, stats) => `
        <div class="crypto-chip-btn" style="cursor:default;" title="${stats.count} versements Bitvavo Earn (${stats.qty.toFixed(6).replace('.', ',')} ${sym})">
          <span class="crypto-chip-icon ${cls}" style="font-size:11px;">✦</span>
          <span class="crypto-chip-meta">
            <span class="crypto-chip-name">${label} · ${stats.count}</span>
            <span class="crypto-chip-val up tabular-nums">+${formatEur(stats.valEur, 2)}</span>
          </span>
        </div>
      `;

      cryptoChipsEl.innerHTML =
        chipHtml(btcInfo) +
        chipHtml(ethInfo) +
        earnChipHtml('Earn BTC', 'BTC', 'btc', earnBtc) +
        earnChipHtml('Staking ETH', 'ETH', 'eth', earnEth);
      cryptoChipsEl.querySelectorAll('[data-open-macro]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedMacroId = btn.dataset.openMacro;
          renderAll();
          loadMacroChart(state.selectedMacroId);
        });
      });
    } else {
      cryptoChipsEl.classList.add('hidden');
      cryptoChipsEl.innerHTML = '';
    }
  }
}

function getCryptoCoinStats(coinId) {
  const isBtc = coinId === 'btc';
  const tickerMatch = isBtc ? 'BTC' : 'ETH';
  const txList = state.transactionsByOwner.crypto || [];
  const partsTx = txList
    .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes(tickerMatch) && Number.isFinite(t.nbParts))
    .reduce((s, t) => s + t.nbParts, 0);
  const sumObj = state.cryptoSummary?.[coinId] || {};
  const live = state.cryptoPrices?.[coinId] || {};
  const parts = Number.isFinite(sumObj.q) && sumObj.q > 0 ? sumObj.q : partsTx;
  const price = Number.isFinite(live.eur) ? live.eur : NaN;
  const val = Number.isFinite(price) && parts > 0 ? price * parts : sumObj.val || 0;
  const pru = Number.isFinite(sumObj.pru) ? sumObj.pru : 0;
  const prm = Number.isFinite(sumObj.prm) ? sumObj.prm : parts > 0 && pru > 0 ? pru / parts : 0;
  const gain = Number.isFinite(sumObj.val) && pru > 0 ? val - pru : sumObj.gainT || 0;
  const gainPct = pru > 0 ? (gain / pru) * 100 : 0;

  const otherId = isBtc ? 'eth' : 'btc';
  const otherSum = state.cryptoSummary?.[otherId] || {};
  const otherLive = state.cryptoPrices?.[otherId] || {};
  const otherPartsTx = txList
    .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes(isBtc ? 'ETH' : 'BTC') && Number.isFinite(t.nbParts))
    .reduce((s, t) => s + t.nbParts, 0);
  const otherParts = Number.isFinite(otherSum.q) && otherSum.q > 0 ? otherSum.q : otherPartsTx;
  const otherVal = Number.isFinite(otherLive.eur) && otherParts > 0 ? otherLive.eur * otherParts : otherSum.val || 0;
  const totVal = val + otherVal;

  return {
    id: coinId,
    name: isBtc ? 'Bitcoin (BTC)' : 'Ethereum (ETH)',
    symbol: isBtc ? '₿' : 'Ξ',
    color: isBtc ? '#F7931A' : '#627EEA',
    parts,
    price,
    val,
    pru,
    prm,
    gain,
    gainPct,
    change24h: Number.isFinite(live.change24h) ? live.change24h : NaN,
    midnightEur: Number.isFinite(live.midnightEur) ? live.midnightEur : NaN,
    changeToday: Number.isFinite(live.changeToday) ? live.changeToday : NaN,
    weightPct: totVal > 0 ? (val / totVal) * 100 : 50,
  };
}

/* ==================== RENDERING: MAIN ECHART ==================== */

function filterHistoryByPeriod(history, period) {
  if (!history.length || period === 'MAX') return history;
  const latest = history[history.length - 1].dateObj;
  let cutoff = new Date(latest);

  if (period === '3M') cutoff.setMonth(cutoff.getMonth() - 3);
  else if (period === '6M') cutoff.setMonth(cutoff.getMonth() - 6);
  else if (period === '1Y') cutoff.setFullYear(cutoff.getFullYear() - 1);
  else if (period === '3Y') cutoff.setFullYear(cutoff.getFullYear() - 3);
  else if (period === 'YTD') cutoff = new Date(latest.getFullYear(), 0, 1);

  const filtered = history.filter((h) => h.dateObj >= cutoff);
  return filtered.length ? filtered : history;
}

function renderMainChart(portfolio, data) {
  if (typeof stopChartReplay === 'function') stopChartReplay(false);
  const el = document.getElementById('main-chart');
  if (!state.charts.main) {
    state.charts.main = echarts.init(el);
  }

  let dates = [];
  let seriesName = portfolio.shortName;
  let values = [];

  if ((state.period === '1J' || state.period === '1S') && state.assetFilter === 'ALL') {
    const cacheKey = `${portfolio.id}_${state.period}_${state.taxModeNet ? 'net' : 'brut'}`;
    const cachedIntraday = state.intradayPortfolioCache[cacheKey];
    if (cachedIntraday && cachedIntraday.length >= 2) {
      dates = cachedIntraday.map((p) =>
        p.dateObj.toLocaleString('fr-FR', {
          day: state.period === '1S' ? '2-digit' : undefined,
          month: state.period === '1S' ? '2-digit' : undefined,
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      values = cachedIntraday.map((p) => Math.round(p.value));
      seriesName = `${portfolio.shortName} (Intraday 15 min)`;
    } else if (state.period === '1J') {
      const todayVal = Math.round(portfolio.displayVal);
      const yesterdayVal = Number.isFinite(portfolio.jour)
        ? Math.round(portfolio.displayVal - portfolio.jour)
        : todayVal;
      dates = ['Clôture veille', "Aujourd'hui (Direct)"];
      values = [yesterdayVal, todayVal];
      // Lancer le calcul intraday 15 min en arrière-plan
      loadIntradayPortfolioChart(portfolio);
    } else {
      const pts = filterHistoryByPeriod(data.history, '3M');
      const slicePts = pts.slice(-2);
      dates = slicePts.map((p) => formatShortDate(p.dateObj));
      values = slicePts.map((p) =>
        portfolio.historyKey === 'totalEstimated'
          ? p.totalEstimated
          : portfolio.historyKey === 'david'
            ? p.david
            : portfolio.historyKey === 'vero'
              ? p.vero
              : p.alloc[portfolio.historyKey] ?? p.david
      );
      if (state.assetFilter === 'ALL' && portfolio.id !== 'immo_scpi') {
        dates.push("Aujourd'hui");
        values.push(Math.round(portfolio.displayVal));
      }
      loadIntradayPortfolioChart(portfolio);
    }
  } else {
    const pts = filterHistoryByPeriod(
      data.history,
      state.period === '1M' || state.period === '1S' ? '3M' : state.period
    );
    const slicePts = state.period === '1M' || state.period === '1S' ? pts.slice(-2) : pts;
    dates = slicePts.map((p) => formatShortDate(p.dateObj));

    if (state.assetFilter !== 'ALL') {
      const filterLabels = {
        actions: 'Actions / ETF (David)',
        immo: 'Immobilier SCPI / SCI (David)',
        obligations: 'Obligations / Fonds Euros (David)',
        monetaire: 'Monétaire / Livrets (David)',
        crypto: 'Cryptomonnaie (David)',
        or: 'Or (David)',
      };
      seriesName = filterLabels[state.assetFilter] || seriesName;
      values = slicePts.map((p) => p.alloc[state.assetFilter]);
    } else if (portfolio.historyKey === 'totalEstimated') {
      values = slicePts.map((p) => p.totalEstimated);
    } else if (portfolio.historyKey === 'david') {
      values = slicePts.map((p) => p.david);
    } else if (portfolio.historyKey === 'vero') {
      values = slicePts.map((p) => p.vero);
    } else {
      values = slicePts.map((p) => p.alloc[portfolio.historyKey] ?? p.david);
    }

    if ((state.period === '1M' || state.period === '1S') && state.assetFilter === 'ALL' && portfolio.id !== 'immo_scpi') {
      dates.push("Aujourd'hui");
      values.push(Math.round(portfolio.displayVal));
    }
  }

  const isCrypto1J = portfolio.id === 'david_crypto' && state.period === '1J' && values.length >= 2;
  const baselineVal = isCrypto1J ? values[0] : null;
  let splitRatio = 0.5;
  let yMinC = undefined;
  let yMaxC = undefined;
  if (isCrypto1J) {
    const rawMin = Math.min(...values, baselineVal);
    const rawMax = Math.max(...values, baselineVal);
    const pad = (rawMax - rawMin || Math.abs(baselineVal) * 0.01 || 1) * 0.08;
    yMinC = rawMin - pad;
    yMaxC = rawMax + pad;
    splitRatio = Math.min(1, Math.max(0, (yMaxC - baselineVal) / (yMaxC - yMinC)));
  }

  const lineObj = {
    name: seriesName,
    type: 'line',
    smooth: isCrypto1J ? false : 0.25,
    connectNulls: true,
    symbol: 'circle',
    symbolSize: 6,
    showSymbol: false,
    data: values,
    lineStyle: {
      width: 2.2,
      color: isCrypto1J
        ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: COLORS.up },
            { offset: splitRatio, color: COLORS.up },
            { offset: Math.min(1, splitRatio + 0.0001), color: COLORS.down },
            { offset: 1, color: COLORS.down },
          ])
        : COLORS.accent,
    },
    itemStyle: {
      color: isCrypto1J ? (params) => (params.value >= baselineVal ? COLORS.up : COLORS.down) : COLORS.accent,
    },
    areaStyle: {
      color: isCrypto1J
        ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(16, 185, 129, 0.28)' },
            { offset: splitRatio, color: 'rgba(16, 185, 129, 0.04)' },
            { offset: Math.min(1, splitRatio + 0.0001), color: 'rgba(239, 68, 68, 0.04)' },
            { offset: 1, color: 'rgba(239, 68, 68, 0.28)' },
          ])
        : new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(56, 189, 248, 0.36)' },
            { offset: 1, color: 'rgba(56, 189, 248, 0.02)' },
          ]),
    },
  };

  const series = [lineObj];

  if (isCrypto1J) {
    series.push({
      name: 'Minuit 00:00',
      type: 'line',
      symbol: 'none',
      silent: true,
      data: dates.map(() => baselineVal),
      lineStyle: { type: 'dotted', color: '#94A3B8', width: 1.5 },
      endLabel: {
        show: true,
        formatter: () => `Minuit 00:00 · ${formatEur(baselineVal, 0)}`,
        color: '#F8FAFC',
        backgroundColor: 'rgba(53, 59, 69, 0.94)',
        borderColor: '#475569',
        borderWidth: 1,
        borderRadius: 4,
        padding: [3, 7],
        fontSize: 11,
        offset: [-6, 0],
      },
    });
  }

  // Optional: Superposer Capital Investi (PRU)
  if (state.comparePru && Number.isFinite(portfolio.pru) && portfolio.pru > 0) {
    series.push({
      name: 'Capital investi (PRU actuel)',
      type: 'line',
      symbol: 'none',
      data: dates.map(() => Math.round(portfolio.pru)),
      lineStyle: {
        width: 2,
        type: 'dashed',
        color: COLORS.warn,
      },
      itemStyle: {
        color: COLORS.warn,
      },
    });
  }

  const option = {
    animation: !isCrypto1J,
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1E222A',
      borderColor: '#475569',
      textStyle: { color: '#F8FAFC', fontFamily: 'Inter, sans-serif', fontSize: 12 },
      formatter: isCrypto1J
        ? (params) => {
            const p = params[0];
            if (!p || p.value === null || p.value === undefined) return '';
            const delta = p.value - baselineVal;
            const pct = baselineVal !== 0 ? (delta / baselineVal) * 100 : 0;
            const col = delta >= 0 ? '#10B981' : '#EF4444';
            return `
              <div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${p.axisValue}</div>
              <div><strong>${formatEur(p.value, 2)}</strong></div>
              <div style="font-size:11.5px;color:#94A3B8;">Minuit 00:00 : ${formatEur(baselineVal, 2)}</div>
              <div style="font-weight:700;color:${col};margin-top:2px;">${formatSignedEur(delta, 2)} (${formatPct(pct, 2)})</div>
            `;
          }
        : undefined,
      valueFormatter: (value) => (value !== null && value !== undefined ? formatEur(value, 0) : '—'),
    },
    legend: {
      show: state.comparePru,
      top: 0,
      right: 10,
      textStyle: { color: '#94A3B8', fontSize: 12 },
    },
    grid: {
      left: 16,
      right: isCrypto1J ? 148 : 18,
      top: state.comparePru ? 36 : 16,
      bottom: 24,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates,
      axisLine: { lineStyle: { color: '#475569' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      scale: true,
      min: yMinC,
      max: yMaxC,
      splitLine: { lineStyle: { color: 'rgba(71, 85, 105, 0.35)', type: 'dashed' } },
      axisLabel: {
        color: '#94A3B8',
        fontSize: 11,
        formatter: (val) =>
          isCrypto1J || state.period === '1J' || state.period === '1S' || val < 10000
            ? `${Math.round(val).toLocaleString('fr-FR')} €`
            : `${Math.round(val / 1000)} k€`,
      },
    },
    series,
  };

  window.__cleanMainChartOption = option;
  window.__cleanMainChartKey = `${state.selectedMacroId || state.selectedPortfolioId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  state.charts.main.setOption(option, true);
}

/* ==================== TAB 1: AVOIRS & ENVELOPPES (EXPLORER + SUNBURST) ==================== */

const EXPLORER_CATEGORIES = {
  monetaire: { label: 'Liquidités / Monétaire', icon: '💶', color: '#2DD4BF', order: 1 },
  actions: { label: 'Actions / ETF', icon: '📈', color: '#38BDF8', order: 2 },
  obligations: { label: 'Obligations / Fonds Euros', icon: '🛡️', color: '#A78BFA', order: 3 },
  immo: { label: 'Immobilier (SCPI / SCI)', icon: '🏢', color: '#10B981', order: 4 },
  crypto: { label: 'Cryptomonnaies', icon: '₿', color: '#F59E0B', order: 5 },
  or: { label: 'Or / Mat. premières', icon: '🪙', color: '#F472B6', order: 6 },
};

function normalizeCategoryKey(rawCat, name) {
  const c = (rawCat || '').toLowerCase().trim();
  const n = (name || '').toLowerCase().trim();
  // Priorité stricte à la colonne "allocation" (col3) du tableur
  if (c.includes('crypto')) return 'crypto';
  if (c.includes('monétaire') || c.includes('monetaire')) return 'monetaire';
  if (c.includes('mat') || c.includes('première') || c === 'or') return 'or';
  if (c.includes('immobilier') || c.includes('immo')) return 'immo';
  if (c.includes('obligation')) return 'obligations';
  if (c.includes('action')) return 'actions';
  // Repli sans faux positifs (ex: ne jamais tester "sci" qui matche "msci" !)
  if (n.includes('livret') || n.includes('ldds') || n.includes('visa') || n.includes('mastercard') || n.includes('chèque') || n.includes('liquide')) return 'monetaire';
  if (n.includes('exchange') || n.includes('bitcoin') || n.includes('ethereum')) return 'crypto';
  if (n.includes('gold') || n.includes('cto')) return 'or';
  if (n.includes('scpi') || n.includes('remake') || n.includes('pierval') || n.includes('epargne pierre') || n.includes('capim')) return 'immo';
  if (n.includes('fonds euro')) return 'obligations';
  return 'actions';
}

function renderSupportHero(env) {
  const hist = env.history || [];
  const filtered = filterHistoryByPeriod(hist, state.period === '1J' || state.period === '1S' ? '3M' : state.period);
  const currentVal = state.taxModeNet ? env.net : env.brut;
  const catMeta = EXPLORER_CATEGORIES[env.catKey] || EXPLORER_CATEGORIES.actions;

  document.getElementById('breadcrumb-active').textContent = `${catMeta.label} › ${env.name}`;
  document.getElementById('hero-title').textContent = env.name;
  document.getElementById('hero-tag').textContent = catMeta.label;
  document.getElementById('hero-subtitle').textContent = env.detail || 'Historique mensuel du solde (source : Bilan perso)';
  document.getElementById('hero-icon-badge').innerHTML = env.favicon
    ? `<img src="${env.favicon}" alt="" style="width:24px;height:24px;border-radius:6px;object-fit:contain;" />`
    : `<span style="font-size:20px;">${env.emoji || catMeta.icon}</span>`;
  document.getElementById('hero-value').textContent = formatEur(currentVal, 2);
  document.getElementById('hero-tax-note').classList.toggle('hidden', !state.taxModeNet || env.tax <= 0);
  if (state.taxModeNet && env.tax > 0) {
    document.getElementById('hero-tax-note').textContent = `Fiscalité estimée : ${formatEur(env.tax, 0)}`;
  }
  const envHistVals = (env.history || []).map((p) => Number(p.value)).filter((v) => Number.isFinite(v) && v > 0);
  if (envHistVals.length) {
    const envAth = Math.max(...envHistVals, Number.isFinite(currentVal) ? currentVal : 0);
    updateHeroAthBadge({
      ath: envAth,
      current: currentVal,
      labelPrefix: 'ATH',
      fmtFn: (v) => formatEur(v, 0),
      fmtDiffFn: (d) => formatSignedEur(d, 0),
    });
  } else {
    document.getElementById('ath-badge')?.classList.remove('at-ath');
    document.getElementById('ath-text').textContent = `Période : ${state.period}`;
  }

  const dayPill = document.getElementById('hero-day-pill');
  const dayValEl = document.getElementById('hero-day-value');
  const pvPill = document.getElementById('hero-pv-pill');
  const pvValEl = document.getElementById('hero-pv-value');
  dayPill.classList.remove('up', 'down', 'neutral');
  pvPill.classList.remove('up', 'down', 'neutral');

  if (filtered.length >= 2) {
    const prev = filtered[filtered.length - 2].value;
    const last = filtered[filtered.length - 1].value;
    const deltaM = last - prev;
    const pctM = prev !== 0 ? (deltaM / Math.abs(prev)) * 100 : 0;
    const dayLbl = dayPill.querySelector('.delta-label');
    if (dayLbl) dayLbl.textContent = 'Relevé mensuel';
    dayPill.classList.add(deltaM > 0 ? 'up' : deltaM < 0 ? 'down' : 'neutral');
    dayValEl.textContent = `M-1 : ${formatSignedEur(deltaM, 0)} (${formatPct(pctM, 1)})`;

    const vals = filtered.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const pvLbl = pvPill.querySelector('.delta-label');
    if (pvLbl) pvLbl.textContent = `Fourchette (${filtered.length} mois)`;
    pvPill.classList.add('neutral');
    pvValEl.textContent = `Min ${formatEur(minVal, 0)} / Max ${formatEur(maxVal, 0)}`;
  } else {
    dayPill.classList.add('neutral');
    dayValEl.textContent = `${filtered.length} relevé`;
    pvPill.classList.add('neutral');
    pvValEl.textContent = '--';
  }

  document.getElementById('hero-pru-value').textContent = formatEur(currentVal - (state.taxModeNet ? env.ben - env.tax : env.ben), 0);
}

function renderSupportChart(env) {
  if (typeof stopChartReplay === 'function') stopChartReplay(false);
  const el = document.getElementById('main-chart');
  if (!state.charts.main) {
    state.charts.main = echarts.init(el);
  }
  const hist = env.history || [];
  const filtered = filterHistoryByPeriod(hist, state.period === '1J' || state.period === '1S' ? '3M' : state.period);
  if (!filtered.length) {
    state.charts.main.clear();
    return;
  }

  const catMeta = EXPLORER_CATEGORIES[env.catKey] || EXPLORER_CATEGORIES.actions;
  const dates = filtered.map((p) => formatShortDate(p.dateObj));
  const values = filtered.map((p) => p.value);

  state.charts.main.setOption(
    {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1E222A',
        borderColor: '#475569',
        textStyle: { color: '#F8FAFC', fontFamily: 'Inter, sans-serif', fontSize: 12 },
        valueFormatter: (v) => formatEur(v, 0),
      },
      legend: { show: false },
      grid: { left: 16, right: 20, top: 18, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: dates,
        axisLine: { lineStyle: { color: '#475569' } },
        axisLabel: { color: '#94A3B8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { lineStyle: { color: 'rgba(71, 85, 105, 0.35)', type: 'dashed' } },
        axisLabel: {
          color: '#94A3B8',
          fontSize: 11,
          formatter: (val) => (Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)} k€` : `${val} €`),
        },
      },
      series: [
        {
          name: env.name,
          type: 'line',
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: false,
          data: values,
          lineStyle: { width: 2.5, color: catMeta.color },
          itemStyle: { color: catMeta.color },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${catMeta.color}55` },
              { offset: 1, color: `${catMeta.color}05` },
            ]),
          },
        },
      ],
    },
    true
  );

}

function cleanShortLabel(raw) {
  let s = String(raw || "")
    .replace(/\b[A-Z]{2}[A-Z0-9]{8,10}\b/g, "")
    .replace(/\b(ETF|UCITS|EUR D|EUR C|Acc|Dist|Swap|CM|CA|Suravenir|Spirica|Amundi|Mark|Emerg)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const low = s.toLowerCase();
  if (low.includes("remake")) return "Remake Live";
  if (low.includes("sp500") && low.includes("avenir")) return "AV S&P 500";
  if (low.includes("msci") && low.includes("spirit")) return "AV Émergents";
  if (low.includes("emerg") || low.includes("aeem")) return "AV Émergents";
  if (low.includes("fonds euro") && low.includes("spirit")) return "Spirit Fonds €";
  if (low.includes("fonds euro") && low.includes("avenir")) return "Avenir Fonds €";
  if (low.includes("per")) return "PER S&P 500";
  if (low.includes("pea-pme")) return "PEA-PME";
  if (low.includes("pea")) return "PEA Fortuneo";
  if (low.includes("livret a")) return "Livret A";
  if (low.includes("ldds")) return "LDDS";
  if (low.includes("chèque")) return "Chèque";
  if (low.includes("visa")) return "Visa Premier";
  if (low.includes("mastercard")) return "Mastercard";
  if (low.includes("exchange") || low.includes("crypto")) return "Crypto";
  if (low.includes("cto")) return "Or (CTO)";
  if (low.includes("parts soci")) return "Parts Soc.";
  if (low.includes("liquide")) return "Liquide";
  return s.length > 16 ? s.slice(0, 15) + "…" : s;
}

function renderExplorerSunburst(supports) {
  const el = document.getElementById("explorer-sunburst");
  if (!el) return;
  if (!state.charts.sunburst) {
    state.charts.sunburst = echarts.init(el);
    state.charts.sunburst.on("click", (params) => {
      if (!params.data) return;
      // Clic sur le centre (retour en arrière d'un niveau)
      if (params.data.isCenterBack) {
        if (state.selectedSupportName) {
          state.selectedSupportName = null;
        } else if (state.explorerCategory) {
          state.explorerCategory = null;
        }
        renderAll();
        return;
      }
      // Clic sur une catégorie -> zoomer dans la catégorie
      if (params.data.catKey && !params.data.supportName) {
        state.explorerCategory = params.data.catKey;
        state.selectedSupportName = null;
        renderAll();
        return;
      }
      // Clic sur un support -> afficher sa courbe mensuelle
      if (params.data.supportName) {
        state.explorerCategory = params.data.catKey;
        state.selectedSupportName = params.data.supportName;
        state.selectedMacroId = null;
        renderAll();
      }
    });
  }

  const grouped = {};
  supports.forEach((env) => {
    const k = env.catKey || "actions";
    if (!grouped[k]) grouped[k] = [];
    grouped[k].push(env);
  });

  const isDrilled = Boolean(state.explorerCategory);
  const treeData = Object.keys(grouped)
    .sort((a, b) => (EXPLORER_CATEGORIES[a]?.order || 99) - (EXPLORER_CATEGORIES[b]?.order || 99))
    .filter((k) => !isDrilled || state.explorerCategory === k)
    .map((k) => {
      const meta = EXPLORER_CATEGORIES[k] || EXPLORER_CATEGORIES.actions;
      const children = grouped[k]
        .map((env) => ({
          name: cleanShortLabel(env.name),
          fullName: cleanShortLabel(env.name),
          value: Math.max(0, Math.round(state.taxModeNet ? env.net : env.brut)),
          catKey: k,
          supportName: env.name,
          itemStyle: { color: meta.color, opacity: env.name === state.selectedSupportName ? 1 : 0.85 },
        }))
        .filter((c) => c.value > 0);
      const shortCat = meta.label.split("/")[0].replace("(SCPI", "").trim();
      return {
        name: shortCat,
        fullName: meta.label,
        catKey: k,
        itemStyle: { color: meta.color },
        children,
      };
    });

  const totValSb = treeData.reduce((s, cat) => s + cat.children.reduce((a, c) => a + c.value, 0), 0);
  const centerLabel = isDrilled
    ? `← Retour\n${formatEur(totValSb, 0)}`
    : `Global\n${formatEur(totValSb, 0)}`;

  const seriesList = [
    {
      name: "Patrimoine",
      type: "sunburst",
      radius: ["26%", "92%"],
      sort: "desc",
      nodeClick: false,
      emphasis: { focus: "ancestor" },
      itemStyle: { borderRadius: 5, borderColor: "#1E222A", borderWidth: 2 },
      label: {
        color: "#F8FAFC",
        overflow: "truncate",
      },
      levels: [
        {},
        { r0: "22%", r: "52%", label: { rotate: 0, fontWeight: 700, minAngle: 18, fontSize: 10.5 } },
        { r0: "52%", r: "96%", label: { rotate: "radial", align: "center", minAngle: 14, fontSize: 9.5, width: 98, overflow: "truncate" } },
      ],
      data: treeData,
    },
    {
      name: "Centre",
      type: "pie",
      radius: ["0%", "21%"],
      silent: !isDrilled,
      label: {
        show: true,
        position: "center",
        color: isDrilled ? "#38BDF8" : "#F8FAFC",
        fontSize: 11.5,
        fontWeight: 700,
        lineHeight: 16,
      },
      itemStyle: {
        color: isDrilled ? "rgba(56, 189, 248, 0.14)" : "#272C36",
        borderColor: isDrilled ? "#38BDF8" : "#475569",
        borderWidth: 1.5,
      },
      data: [{ value: 1, name: centerLabel, isCenterBack: true }],
    },
  ];

  state.charts.sunburst.setOption(
    {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#1E222A",
        borderColor: "#475569",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        formatter: (p) => {
          if (p.data?.isCenterBack) return isDrilled ? "Cliquer pour revenir à la vue globale" : `Total : ${formatEur(totValSb, 0)}`;
          const title = p.data?.fullName || p.name;
          const pct = totValSb > 0 ? ((p.value / totValSb) * 100).toFixed(1).replace(".", ",") : "0";
          return `<strong>${title}</strong><br/>${formatEur(p.value, 0)} (${pct} %)`;
        },
      },
      series: seriesList,
    },
    true
  );
}

function expandDavidSupportsForExplorer(rawSupports) {
  const expanded = [];
  rawSupports.forEach((env) => {
    const subs = env.subLines || [];
    const distinctCats = new Set(subs.map((s) => s.catKey));
    // Si un contrat (ex: AV Spirit 2, AV Avenir 2) contient plusieurs classes d'actifs, on le ventile !
    if (subs.length > 1 && distinctCats.size > 1) {
      const sumBrut = subs.reduce((a, s) => a + s.value, 0) || 1;
      subs.forEach((s) => {
        const ratio = s.value / sumBrut;
        const taxShare = env.tax * ratio;
        const benShare = env.ben * ratio;
        expanded.push({
          ...env,
          name: `${env.name.split(' ')[0]} ${env.name.split(' ')[1] || ''} — ${s.label}`.trim(),
          catKey: s.catKey,
          brut: s.value,
          net: Math.max(0, s.value - taxShare),
          ben: benShare,
          tax: taxShare,
          history: s.history && s.history.length ? s.history : env.history,
          detail: env.name,
        });
      });
    } else {
      expanded.push({
        ...env,
        catKey: normalizeCategoryKey(env.category, env.name),
      });
    }
  });
  return expanded;
}

function renderEnvelopesTab(data) {
  const { kv, geoAndEtf, scpi } = data;
  const container = document.getElementById('envelopes-grid');
  const explorerPanel = document.getElementById('explorer-panel');

  // Vue hiérarchique interactive (Explorer + Sunburst) pour "David — Patrimoine Global"
  if (state.selectedPortfolioId === 'david_global' && state.bilanPerso.david.length > 0) {
    explorerPanel?.classList.remove('hidden');

    const supports = expandDavidSupportsForExplorer(state.bilanPerso.david);
    const totDavid = supports.reduce((s, e) => s + (state.taxModeNet ? e.net : e.brut), 0);

    // Breadcrumb
    const bcEl = document.getElementById('explorer-breadcrumb');
    const resetBtn = document.getElementById('explorer-reset-btn');
    if (bcEl) {
      const catMeta = state.explorerCategory ? EXPLORER_CATEGORIES[state.explorerCategory] : null;
      let html = `<button type="button" class="crumb-btn${!state.explorerCategory && !state.selectedSupportName ? ' active' : ''}" data-crumb="root">Patrimoine Global (${formatEur(totDavid, 0)})</button>`;
      if (catMeta) {
        html += `<span class="crumb-sep">›</span><button type="button" class="crumb-btn${!state.selectedSupportName ? ' active' : ''}" data-crumb="cat">${catMeta.icon} ${catMeta.label}</button>`;
      }
      if (state.selectedSupportName) {
        html += `<span class="crumb-sep">›</span><span class="crumb-btn active">${state.selectedSupportName}</span>`;
      }
      bcEl.innerHTML = html;
      bcEl.querySelector('[data-crumb="root"]')?.addEventListener('click', () => {
        state.explorerCategory = null;
        state.selectedSupportName = null;
        renderAll();
      });
      bcEl.querySelector('[data-crumb="cat"]')?.addEventListener('click', () => {
        state.selectedSupportName = null;
        renderAll();
      });
    }
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', !state.explorerCategory && !state.selectedSupportName);
      resetBtn.onclick = () => {
        state.explorerCategory = null;
        state.selectedSupportName = null;
        renderAll();
      };
    }

    // Category KPI cards
    const catsContainer = document.getElementById('explorer-categories');
    if (catsContainer) {
      const byCat = {};
      supports.forEach((e) => {
        if (!byCat[e.catKey]) byCat[e.catKey] = { sum: 0, count: 0 };
        byCat[e.catKey].sum += state.taxModeNet ? e.net : e.brut;
        byCat[e.catKey].count += 1;
      });
      catsContainer.innerHTML = Object.keys(byCat)
        .sort((a, b) => byCat[b].sum - byCat[a].sum)
        .map((k) => {
          const meta = EXPLORER_CATEGORIES[k] || EXPLORER_CATEGORIES.actions;
          const pct = totDavid > 0 ? (byCat[k].sum / totDavid) * 100 : 0;
          const isActive = state.explorerCategory === k;
          return `
          <button type="button" class="cat-card${isActive ? ' active' : ''}" data-cat-key="${k}">
            <div class="cat-card-top">
              <span class="cat-card-title"><span class="cat-dot" style="background:${meta.color}"></span>${meta.icon} ${meta.label}</span>
              <span class="pill-count">${pct.toFixed(1).replace('.', ',')} %</span>
            </div>
            <span class="cat-card-val tabular-nums">${formatEur(byCat[k].sum, 0)}</span>
            <span class="cat-card-sub">${byCat[k].count} support${byCat[k].count > 1 ? 's' : ''} — cliquer pour détailler</span>
          </button>
        `;
        })
        .join('');

      catsContainer.querySelectorAll('.cat-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.catKey;
          state.explorerCategory = state.explorerCategory === k ? null : k;
          state.selectedSupportName = null;
          renderAll();
        });
      });
    }

    renderExplorerSunburst(supports);
    setTimeout(() => state.charts.sunburst?.resize(), 20);

    // Vue par 6 thèmes visuels avec fonds IA floutés + tiroir éclaté par enveloppe
    const THEMES = [
      {
        key: 'actions',
        label: 'Actions & ETF',
        sub: 'PEA, Assurance-Vie, PER, PEA-PME',
        icon: '📈',
        color: '#38BDF8',
        bg: 'icons/themes/actions.jpg?v=2',
        pills: ['PEA 150 k€', 'AV sans plafond', 'PER déductible IR'],
      },
      {
        key: 'obligations',
        label: 'Obligations & Fonds Euros',
        sub: 'Capital garanti en Assurance-Vie',
        icon: '🛡️',
        color: '#818CF8',
        bg: 'icons/themes/obligations.jpg?v=2',
        pills: ['Capital garanti', 'Abattement 8 ans', 'Pas de plafond'],
      },
      {
        key: 'immo',
        label: 'Immobilier SCPI / SCI',
        sub: 'Revenus passifs & pierre-papier',
        icon: '🏢',
        color: '#10B981',
        bg: 'icons/themes/immo.jpg?v=2',
        pills: ['Loyers mensuels', 'Remake Live', 'Long terme'],
      },
      {
        key: 'livrets',
        label: "Livrets d'épargne",
        sub: 'Épargne de précaution réglementée',
        icon: '🏦',
        color: '#14B8A6',
        bg: 'icons/themes/livrets.jpg?v=2',
        pills: ['Exonéré IR & PS', 'Dispo immédiate', 'Livret A & LDDS'],
      },
      {
        key: 'comptes',
        label: 'Comptes courants & Cartes',
        sub: 'Liquidités du quotidien & espèces',
        icon: '💳',
        color: '#06B6D4',
        bg: 'icons/themes/comptes.jpg?v=2',
        pills: ['Dispo 24h/24', '0 % impôt', 'Sans plafond'],
      },
      {
        key: 'crypto',
        label: 'Crypto & Or',
        sub: 'Bitcoin, Ethereum & matières premières',
        icon: '₿',
        color: '#F59E0B',
        bg: 'icons/themes/crypto.jpg?v=2',
        pills: ['PFU 31,4 %', 'Pas de plafond', 'Haute volatilité'],
      },
    ];

    const getSupportThemeKey = (env) => {
      const n = String(env.name || '').toLowerCase();
      if (env.catKey === 'actions') return 'actions';
      if (env.catKey === 'obligations') return 'obligations';
      if (env.catKey === 'immo') return 'immo';
      if (env.catKey === 'crypto' || env.catKey === 'or') return 'crypto';
      if (n.includes('livret') || n.includes('ldds') || n.includes('lep')) return 'livrets';
      return 'comptes';
    };

    const getSupportMetaInfo = (env) => {
      const n = String(env.name || '').toLowerCase();
      const d = String(env.detail || '').toLowerCase();
      let icon = env.favicon || null;
      let pills = [];
      let bg = null;

      if (n.includes('fortuneo') && n.includes('pea')) {
        icon = 'icons/Fortuneo.jpg';
        bg = 'icons/themes/sub_world.jpg?v=1';
        pills = ['Plafond 150 000 €', 'PS 18,6 % > 5 ans', 'Exonéré IR', 'CW8 · EWLD · DCAM'];
      } else if (n.includes('pea-pme') || n.includes('pea pme')) {
        icon = 'icons/Fortuneo.jpg';
        bg = 'icons/themes/sub_peapme.jpg?v=1';
        pills = ['Plafond 225 000 €', 'Exonéré IR > 5 ans'];
      } else if (n.includes('pea')) {
        icon = 'icons/Fortuneo.jpg';
        bg = 'icons/themes/sub_world.jpg?v=1';
        pills = ['Plafond 150 000 €', 'PS 18,6 % > 5 ans', 'Exonéré IR', 'CW8 · EWLD · DCAM'];
      } else if (n.includes('livret a')) {
        icon = 'icons/Fortuneo.jpg';
        pills = ['Plafond 22 950 €', '0 % impôt & PS', 'Dispo immédiate'];
      } else if (n.includes('ldds')) {
        icon = 'icons/Fortuneo.jpg';
        pills = ['Plafond 12 000 €', '0 % impôt & PS', 'Dispo immédiate'];
      } else if (n.includes('chèque') || n.includes('cheque') || d.includes('hello')) {
        icon = 'icons/HelloBank.jpg';
        pills = ['Compte courant', '0 % impôt', 'Dispo immédiate'];
      } else if (n.includes('mastercard')) {
        icon = 'icons/Fortuneo.jpg';
        pills = ['Carte bancaire', 'Sans plafond légal'];
      } else if (n.includes('visa')) {
        icon = 'icons/HelloBank.jpg';
        pills = ['Hello Bank', 'Carte bancaire', 'Sans plafond légal'];
      } else if (n.includes('parts soc')) {
        icon = 'icons/banquepopulaire.jpg';
        pills = ['Banque Populaire', 'Déblocable sur demande'];
      } else if (n.includes('remake')) {
        icon = 'icons/remakelive.jpg';
        pills = ['SCPI sans frais entrée', 'Loyers mensuels', 'Pas de plafond'];
      } else if (n.includes('émergent') || n.includes('emerg')) {
        icon = 'icons/emergingmarkets.jpg';
        bg = 'icons/themes/sub_emergents.jpg?v=1';
        pills = ['Assurance-Vie', 'Abattement 4 600 € > 8 ans'];
      } else if (n.includes('sp500') || n.includes('s&p') || d.includes('sp500') || d.includes('s&p')) {
        icon = 'icons/SP500.jpg';
        bg = 'icons/themes/sub_sp500.jpg?v=1';
        if (n.includes('per')) {
          pills = ['Déductible IR', 'Bloqué retraite', 'Pas de plafond'];
        } else {
          pills = ['Assurance-Vie', 'Abattement 4 600 € > 8 ans'];
        }
      } else if (n.includes('fonds euro')) {
        pills = ['Capital garanti', 'Abattement 8 ans', 'Pas de plafond'];
      } else if (n.includes('crypto')) {
        icon = 'icons/Bitvavo.jpg';
        pills = ['PFU 31,4 %', 'Pas de plafond', 'BTC / ETH'];
      } else if (n.includes('or') || n.includes('gold')) {
        icon = 'icons/gold.jpg';
        pills = ['CTO · PFU 31,4 %', 'Pas de plafond', 'Valeur refuge'];
      } else if (n.includes('liquide')) {
        pills = ['Espèces', 'Dispo immédiate', '0 % impôt'];
      }

      if (d.includes('fortuneo') && !icon) icon = 'icons/Fortuneo.jpg';
      if (d.includes('banque populaire') && !icon) icon = 'icons/banquepopulaire.jpg';
      if (d.includes('hello') && !icon) icon = 'icons/HelloBank.jpg';

      return { icon, pills, bg };
    };

    const grouped = {};
    THEMES.forEach((t) => { grouped[t.key] = { meta: t, items: [], sum: 0 }; });
    supports.forEach((env) => {
      const tk = getSupportThemeKey(env);
      grouped[tk].items.push(env);
      grouped[tk].sum += state.taxModeNet ? env.net : env.brut;
    });

    const activeTheme = state.activeThemeKey || null;

    const buildChildCards = (g, t) =>
      g.items
        .slice()
        .sort((a, b) => (state.taxModeNet ? b.net : b.brut) - (state.taxModeNet ? a.net : a.brut))
        .map((env) => {
          const val = state.taxModeNet ? env.net : env.brut;
          const pv = state.taxModeNet ? env.ben - env.tax : env.ben;
          const pru = val - pv;
          const pvPct = pru > 0 && pv !== 0 ? (pv / pru) * 100 : 0;
          const share = totDavid > 0 ? (val / totDavid) * 100 : 0;
          const pvClass = pv > 0 ? 'up' : pv < 0 ? 'down' : '';
          const metaInfo = getSupportMetaInfo(env);
          const isWideLight = metaInfo.icon && metaInfo.icon.includes('Fortuneo');
          const isWideDark = metaInfo.icon && metaInfo.icon.includes('banquepopulaire');
          const logoCls = isWideLight ? 'env-logo-contain' : isWideDark ? 'env-logo-contain-dark' : 'env-logo-full';
          const logoHtml = metaInfo.icon
            ? `<img src="${metaInfo.icon}" alt="${escapeHtml(env.name)}" class="${logoCls}" loading="lazy" />`
            : `<span>${env.emoji || t.icon}</span>`;
          const isSelected = state.selectedSupportName === env.name;
          const sparkPts = env.history && env.history.length >= 2 ? env.history.slice(-12) : null;
          const sparkSvg = sparkPts
            ? buildMiniSparklineSvg(sparkPts, sparkPts[sparkPts.length - 1].value >= sparkPts[0].value)
            : '';
          const cleanName = cleanShortLabel(env.name);
          const cleanSub = String(env.detail || t.label)
            .replace(/\bLU[0-9A-Z]{8,}\b/gi, '')
            .replace(/\bFR[0-9A-Z]{8,}\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

          const bgLayer = metaInfo.bg
            ? `<div class="env-child-bg" style="background-image:url('${metaInfo.bg}');"></div><div class="env-child-overlay"></div>`
            : '';

          return `
          <article class="envelope-card themed-child clickable${isSelected ? ' active-support' : ''}" data-support-name="${escapeHtml(env.name)}" style="--theme-accent:${t.color};">
            ${bgLayer}
            <div class="env-child-content">
            <div class="envelope-header">
              <div class="envelope-id">
                <div class="envelope-logo" style="overflow:hidden;padding:0;">${logoHtml}</div>
                <div>
                  <span class="envelope-name">${escapeHtml(cleanName)}</span>
                  <span class="envelope-provider">${escapeHtml(cleanSub || t.label)}</span>
                </div>
              </div>
              ${sparkSvg || `<span class="envelope-badge">${share.toFixed(1).replace('.', ',')} %</span>`}
            </div>

            ${metaInfo.pills.length ? `<div class="theme-badges-row" style="margin:6px 0 8px;">${metaInfo.pills.map((p) => `<span class="fiscal-pill">${p}</span>`).join('')}</div>` : ''}

            <div class="envelope-metrics">
              <div>
                <span class="env-metric-label">${state.taxModeNet ? 'Valeur Nette' : 'Valeur Brute'}</span>
                <span class="env-metric-val money-mask tabular-nums">${formatEur(val, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">${pv !== 0 ? 'Plus-value latente' : 'Relevés'}</span>
                <span class="env-metric-val ${pvClass} tabular-nums">${
            pv !== 0 ? `<span class="money-mask">${formatSignedEur(pv, 0)}</span> (${formatPct(pvPct, 1)})` : `${env.history?.length || 0} mois`
          }</span>
              </div>
              <div>
                <span class="env-metric-label">Capital / PRU</span>
                <span class="env-metric-val money-mask tabular-nums" style="font-size:13px;color:var(--text-secondary);">${formatEur(pru, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">Poids dans David</span>
                <span class="env-metric-val tabular-nums" style="font-size:13px;color:${t.color};">${share.toFixed(1).replace('.', ',')} %</span>
              </div>
            </div>

            <div class="progress-track">
              <div class="progress-fill" style="width:${Math.min(100, Math.max(3, share))}%;background:${t.color};"></div>
            </div>

            <div class="envelope-footer">
              <span>Cliquer pour voir l'évolution du solde (${env.history?.length || 0} mois)</span>
            </div>
            </div>
          </article>
        `;
        })
        .join('');

    if (activeTheme && grouped[activeTheme]) {
      const g = grouped[activeTheme];
      const t = g.meta;
      const pct = totDavid > 0 ? (g.sum / totDavid) * 100 : 0;
      const inlineEnv = state.inlineSupportName
        ? g.items.find((e) => e.name === state.inlineSupportName)
        : null;

      let inlineDrawerHtml = '';
      if (inlineEnv) {
        const iVal = state.taxModeNet ? inlineEnv.net : inlineEnv.brut;
        const iPv = state.taxModeNet ? inlineEnv.ben - inlineEnv.tax : inlineEnv.ben;
        const iPru = iVal - iPv;
        const iPvPct = iPru > 0 && iPv !== 0 ? (iPv / iPru) * 100 : 0;
        const iHist = inlineEnv.history || [];
        let m1Text = '—';
        let m1Cls = '';
        if (iHist.length >= 2) {
          const prevM = iHist[iHist.length - 2].value;
          const lastM = iHist[iHist.length - 1].value;
          const dM = lastM - prevM;
          const pM = prevM !== 0 ? (dM / Math.abs(prevM)) * 100 : 0;
          m1Text = `${formatSignedEur(dM, 0)} (${formatPct(pM, 1)})`;
          m1Cls = dM > 0 ? 'up' : dM < 0 ? 'down' : '';
        }
        const lastDateStr = iHist.length ? formatShortDate(iHist[iHist.length - 1].dateObj) : '';

        // Si PEA Fortuneo : afficher la répartition détaillée des 3 ETF MSCI World (CW8, EWLD, DCAM)
        let peaSplitHtml = '';
        const iNameLow = String(inlineEnv.name || '').toLowerCase();
        if (iNameLow.includes('pea') && !iNameLow.includes('pme')) {
          const peaTxs = (state.transactionsByOwner?.david || []).filter((tx) => {
            const tk = String(tx.ticker || '').toUpperCase();
            return tx.inPortfolio && (tk.includes('CW8') || tk.includes('EWLD') || tk.includes('DCAM'));
          });
          const etfDefs = [
            { key: 'CW8', label: 'Amundi MSCI World (CW8)', color: '#38BDF8', type: 'Capitalisant' },
            { key: 'EWLD', label: 'Amundi MSCI World (EWLD)', color: '#10B981', type: 'Distribuant' },
            { key: 'DCAM', label: 'Amundi PEA Monde (DCAM)', color: '#A78BFA', type: 'Capitalisant' },
          ];
          const buckets = etfDefs.map((def) => {
            const rows = peaTxs.filter((tx) => String(tx.ticker || '').toUpperCase().includes(def.key));
            const val = rows.reduce((s, r) => s + (Number.isFinite(r.valActuelle) ? r.valActuelle : 0), 0);
            const pru = rows.reduce((s, r) => s + (Number.isFinite(r.valPru) ? r.valPru : 0), 0);
            return { ...def, count: rows.length, val, pru, pv: val - pru };
          }).filter((b) => b.count > 0);
          const sumPea = buckets.reduce((s, b) => s + b.val, 0);
          if (buckets.length > 0 && sumPea > 0) {
            const segs = buckets
              .map((b) => {
                const w = (b.val / sumPea) * 100;
                return `<div class="pea-split-seg" style="width:${w.toFixed(1)}%;background:${b.color};" title="${b.key} : ${w.toFixed(1).replace('.', ',')} %"></div>`;
              })
              .join('');
            const cards = buckets
              .sort((a, b) => b.val - a.val)
              .map((b) => {
                const w = (b.val / sumPea) * 100;
                const pctPv = b.pru > 0 ? (b.pv / b.pru) * 100 : 0;
                return `
                  <div class="pea-etf-mini">
                    <div class="pea-etf-mini-top">
                      <span><span class="pea-etf-dot" style="background:${b.color};"></span>${b.key}.PA</span>
                      <span style="color:${b.color};font-family:'JetBrains Mono',monospace;">${w.toFixed(1).replace('.', ',')} %</span>
                    </div>
                    <div style="font-size:10.5px;color:var(--text-secondary);">${b.type} · ${b.count} ordres</div>
                    <div class="money-mask tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;color:#F8FAFC;margin-top:2px;">${formatEur(b.val, 0)}</div>
                    <div class="${b.pv >= 0 ? 'val-up' : 'val-down'} tabular-nums" style="font-size:11px;font-family:'JetBrains Mono',monospace;">
                      PV <span class="money-mask">${formatSignedEur(b.pv, 0)}</span> (${formatPct(pctPv, 1)})
                    </div>
                  </div>
                `;
              })
              .join('');
            peaSplitHtml = `
              <div class="pea-split-section">
                <div class="pea-split-title">
                  <span>🌍 Répartition de vos ${buckets.length} ETF MSCI World dans le PEA</span>
                  <span class="money-mask" style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary);">Total titres : ${formatEur(sumPea, 0)}</span>
                </div>
                <div class="pea-split-bar">${segs}</div>
                <div class="pea-split-grid">${cards}</div>
              </div>
            `;
          }
        }

        inlineDrawerHtml = `
          <div id="inline-support-drawer" class="inline-support-drawer" style="--theme-accent:${t.color};">
            <div class="inline-drawer-head">
              <div>
                <h4 style="margin:0;font-size:16px;color:#F8FAFC;">${escapeHtml(cleanShortLabel(inlineEnv.name))}</h4>
                <span style="font-size:11.5px;color:var(--text-secondary);">Évolution mensuelle du solde (${iHist.length} relevés${lastDateStr ? ` — dernier : ${lastDateStr}` : ''})</span>
              </div>
              <button type="button" id="close-inline-support" class="theme-back-btn">✕ Fermer la courbe</button>
            </div>
            <div class="pro-kpi-grid" style="margin-bottom:12px;">
              <div class="pro-kpi-card">
                <span class="k-label">${state.taxModeNet ? 'Valeur nette actuelle' : 'Valeur brute actuelle'}</span>
                <span class="k-val money-mask tabular-nums">${formatEur(iVal, 0)}</span>
                <span class="k-sub">Solde issu du relevé Google Sheets</span>
              </div>
              <div class="pro-kpi-card">
                <span class="k-label">Plus-value latente</span>
                <span class="k-val ${iPv >= 0 ? 'up' : 'down'} money-mask tabular-nums">${iPv !== 0 ? `${formatSignedEur(iPv, 0)} (${formatPct(iPvPct, 1)})` : '—'}</span>
                <span class="k-sub">Capital investi (PRU) : <span class="money-mask">${formatEur(iPru, 0)}</span></span>
              </div>
              <div class="pro-kpi-card">
                <span class="k-label">Variation relevé mensuel (M-1)</span>
                <span class="k-val ${m1Cls} money-mask tabular-nums">${m1Text}</span>
                <span class="k-sub">Écart entre les 2 derniers mois enregistrés</span>
              </div>
            </div>
            ${peaSplitHtml}
            <div id="inline-support-chart" style="width:100%;height:270px;"></div>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="theme-zoom-wrapper" style="--theme-accent:${t.color};">
          <div class="theme-hero-card zoomed-banner active" style="--theme-accent:${t.color};cursor:default;">
            <div class="theme-hero-bg" style="background-image:url('${t.bg}');"></div>
            <div class="theme-hero-overlay"></div>
            <div class="theme-hero-content">
              <div class="theme-hero-top">
                <div class="theme-hero-title-wrap">
                  <span class="theme-icon-orb" style="width:44px;height:44px;font-size:21px;">${t.icon}</span>
                  <div>
                    <span class="theme-hero-title">${t.label}</span>
                    <span class="theme-hero-sub">${t.sub} · ${g.items.length} enveloppe${g.items.length > 1 ? 's' : ''}</span>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="theme-pct-pill">${pct.toFixed(1).replace('.', ',')} % du patrimoine</span>
                  <button type="button" id="close-theme-exploded" class="theme-back-btn">← Tous les thèmes</button>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px;">
                <div class="theme-hero-val money-mask tabular-nums">${formatEur(g.sum, 0)}</div>
                <div class="theme-badges-row">
                  ${t.pills.map((p) => `<span class="fiscal-pill accent">${p}</span>`).join('')}
                </div>
              </div>
            </div>
          </div>
          <div class="theme-exploded-grid">${buildChildCards(g, t)}</div>
          ${inlineDrawerHtml}
        </div>
      `;

      if (inlineEnv && inlineEnv.history && inlineEnv.history.length >= 2) {
        const chEl = document.getElementById('inline-support-chart');
        if (chEl) {
          if (state.charts.inlineSupport) state.charts.inlineSupport.dispose();
          state.charts.inlineSupport = echarts.init(chEl);
          const ih = inlineEnv.history;
          state.charts.inlineSupport.setOption({
            backgroundColor: 'transparent',
            tooltip: {
              trigger: 'axis',
              backgroundColor: '#1E222A',
              borderColor: '#475569',
              textStyle: { color: '#F8FAFC', fontSize: 12 },
              valueFormatter: (v) => formatEur(v, 0),
            },
            grid: { left: 10, right: 16, top: 14, bottom: 22, containLabel: true },
            xAxis: {
              type: 'category',
              boundaryGap: false,
              data: ih.map((p) => formatShortDate(p.dateObj)),
              axisLine: { lineStyle: { color: '#475569' } },
              axisLabel: { color: '#94A3B8', fontSize: 10.5 },
            },
            yAxis: {
              type: 'value',
              scale: true,
              splitLine: { lineStyle: { color: 'rgba(71,85,105,0.3)', type: 'dashed' } },
              axisLabel: { color: '#94A3B8', fontSize: 10.5, formatter: (v) => `${Math.round(v / 1000)} k€` },
            },
            series: [
              {
                name: cleanShortLabel(inlineEnv.name),
                type: 'line',
                smooth: true,
                symbol: 'circle',
                symbolSize: 4,
                data: ih.map((p) => Math.round(p.value)),
                lineStyle: { width: 2.4, color: t.color },
                itemStyle: { color: t.color },
                areaStyle: {
                  color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: `${t.color}55` },
                    { offset: 1, color: `${t.color}05` },
                  ]),
                },
              },
            ],
          });
          requestAnimationFrame(() => state.charts.inlineSupport?.resize());
        }
      }
    } else {
      const themeCardsHtml = THEMES.filter((t) => grouped[t.key].items.length > 0)
        .map((t) => {
          const g = grouped[t.key];
          const pct = totDavid > 0 ? (g.sum / totDavid) * 100 : 0;
          return `
          <button type="button" class="theme-hero-card" data-theme-key="${t.key}" style="--theme-accent:${t.color};">
            <div class="theme-hero-bg" style="background-image:url('${t.bg}');"></div>
            <div class="theme-hero-overlay"></div>
            <div class="theme-hero-content">
              <div class="theme-hero-top">
                <div class="theme-hero-title-wrap">
                  <span class="theme-icon-orb">${t.icon}</span>
                  <div>
                    <span class="theme-hero-title">${t.label}</span>
                    <span class="theme-hero-sub">${t.sub}</span>
                  </div>
                </div>
                <span class="theme-pct-pill">${pct.toFixed(1).replace('.', ',')} %</span>
              </div>
              <div class="theme-hero-val money-mask tabular-nums">${formatEur(g.sum, 0)}</div>
              <div class="theme-badges-row">
                ${t.pills.map((p) => `<span class="fiscal-pill accent">${p}</span>`).join('')}
              </div>
              <div class="theme-hero-foot">
                <span>${g.items.length} enveloppe${g.items.length > 1 ? 's' : ''} / support${g.items.length > 1 ? 's' : ''}</span>
                <span>▼ Cliquer pour ouvrir</span>
              </div>
            </div>
          </button>
        `;
        })
        .join('');
      container.innerHTML = `<div class="theme-cards-grid">${themeCardsHtml}</div>`;
    }

    container.querySelectorAll('[data-theme-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tk = btn.dataset.themeKey;
        state.activeThemeKey = state.activeThemeKey === tk ? null : tk;
        renderEnvelopesTab(data);
      });
    });

    document.getElementById('close-theme-exploded')?.addEventListener('click', () => {
      state.activeThemeKey = null;
      state.inlineSupportName = null;
      renderEnvelopesTab(data);
    });

    document.getElementById('close-inline-support')?.addEventListener('click', () => {
      state.inlineSupportName = null;
      renderEnvelopesTab(data);
    });

    container.querySelectorAll('[data-support-name]').forEach((card) => {
      card.addEventListener('click', () => {
        const sName = card.dataset.supportName;
        state.inlineSupportName = state.inlineSupportName === sName ? null : sName;
        renderEnvelopesTab(data);
        if (state.inlineSupportName) {
          setTimeout(() => {
            document.getElementById('inline-support-drawer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 50);
        }
      });
    });
    return;
  }

  // Vue dédiée CRYPTO : UNIQUEMENT BTC & ETH (aucune autre enveloppe)
  if (state.selectedPortfolioId === 'david_crypto') {
    explorerPanel?.classList.add('hidden');
    const coins = [getCryptoCoinStats('btc'), getCryptoCoinStats('eth')];
    container.innerHTML = coins
      .map((coin) => {
        const taxDed = state.taxModeNet ? getTaxDeduction(coin.gain, PFU_RATE) : 0;
        const displayVal = coin.val - taxDed;
        const displayGain = coin.gain - taxDed;
        const gainPct = coin.pru > 0 ? (displayGain / coin.pru) * 100 : 0;
        const pvCls = displayGain >= 0 ? 'up' : 'down';
        const sparkPts = state.macroHistoryCache[`${coin.id}_1J`];
        const sparkSvg = sparkPts
          ? buildMiniSparklineSvg(sparkPts, sparkPts[sparkPts.length - 1].value >= sparkPts[0].value)
          : '';
        return `
        <article class="envelope-card clickable" data-open-macro="${coin.id}">
          <div class="envelope-header">
            <div class="envelope-id">
              <div class="envelope-logo"><span class="crypto-chip-icon ${coin.id}" style="width:100%;height:100%;border:none;">${coin.symbol}</span></div>
              <div>
                <span class="envelope-name">${coin.name}</span>
                <span class="envelope-provider">${Number.isFinite(coin.price) ? `Cours live : ${formatEur(coin.price, 0)}` : 'CoinGecko Live'} ${Number.isFinite(coin.change24h) ? `(${formatPct(coin.change24h, 2)} 24h)` : ''}</span>
              </div>
            </div>
            ${sparkSvg || `<span class="envelope-badge">${coin.weightPct.toFixed(1).replace('.', ',')} %</span>`}
          </div>

          <div class="envelope-metrics">
            <div>
              <span class="env-metric-label">${state.taxModeNet ? 'Solde Net (PFU)' : 'Solde Brut'}</span>
              <span class="env-metric-val tabular-nums">${formatEur(displayVal, 2)}</span>
            </div>
            <div>
              <span class="env-metric-label">Plus / Moins-value</span>
              <span class="env-metric-val ${pvCls} tabular-nums">${formatSignedEur(displayGain, 0)} (${formatPct(gainPct, 1)})</span>
            </div>
            <div>
              <span class="env-metric-label">PRU / PRM</span>
              <span class="env-metric-val tabular-nums" style="font-size:13px;color:var(--text-secondary);">${formatEur(coin.pru, 0)} / ${formatEur(coin.prm, 0)}</span>
            </div>
            <div>
              <span class="env-metric-label">Quantité détenue</span>
              <span class="env-metric-val tabular-nums" style="font-size:13px;color:var(--color-accent);">${coin.parts.toFixed(coin.id === 'btc' ? 6 : 4).replace('.', ',')} ${coin.id.toUpperCase()}</span>
            </div>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.max(4, coin.weightPct)}%;background:${coin.color};"></div>
          </div>

          <div class="envelope-footer">
            <span>Poids : ${coin.weightPct.toFixed(1).replace('.', ',')} % du portefeuille crypto</span>
            <span>Cliquer pour voir la courbe ${coin.id.toUpperCase()}</span>
          </div>
        </article>
      `;
      })
      .join('');

    container.querySelectorAll('[data-open-macro]').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedMacroId = card.dataset.openMacro;
        renderAll();
        loadMacroChart(state.selectedMacroId);
      });
    });
    return;
  }

  // Vue dédiée IMMOBILIER : UNIQUEMENT SCPI Remake Live active
  if (state.selectedPortfolioId === 'immo_scpi') {
    explorerPanel?.classList.add('hidden');
    const remake = state.immoDavidDetail?.summary?.find((s) => s.support.toLowerCase().includes('remake'));
    const curVal = state.rawData?.history?.[state.rawData.history.length - 1]?.alloc?.immo || 26657;
    const inv = remake?.investi || 26801.5;
    const loyers = remake?.loyers || 0;
    const bal = remake?.balance || curVal - inv;
    const pvCls = bal >= 0 ? 'up' : 'down';
    container.innerHTML = `
      <article class="envelope-card">
        <div class="envelope-header">
          <div class="envelope-id">
            <div class="envelope-logo"><img src="https://www.google.com/s2/favicons?domain=louveinvest.com&sz=64" alt="Remake Live" loading="lazy" /></div>
            <div>
              <span class="envelope-name">SCPI Remake Live</span>
              <span class="envelope-provider">Linxea Spirit 2 (Seule SCPI active)</span>
            </div>
          </div>
          <span class="envelope-badge">SCPI</span>
        </div>
        <div class="envelope-metrics">
          <div>
            <span class="env-metric-label">Valorisation actuelle</span>
            <span class="env-metric-val tabular-nums">${formatEur(curVal, 2)}</span>
          </div>
          <div>
            <span class="env-metric-label">Balance (avec loyers)</span>
            <span class="env-metric-val ${pvCls} tabular-nums">${formatSignedEur(bal, 2)}</span>
          </div>
          <div>
            <span class="env-metric-label">Capital investi</span>
            <span class="env-metric-val tabular-nums" style="font-size:13px;color:var(--text-secondary);">${formatEur(inv, 2)}</span>
          </div>
          <div>
            <span class="env-metric-label">Loyers cumulés</span>
            <span class="env-metric-val up tabular-nums" style="font-size:13px;">${formatSignedEur(loyers, 2)}</span>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:100%;background:#10B981;"></div>
        </div>
      </article>
    `;
    return;
  }

  explorerPanel?.classList.add('hidden');

  // Si "Alexis — Bourse & ETF" est sélectionné et que gid=0 est chargé, on affiche les avoirs d'Alexis
  if (state.selectedPortfolioId === 'alexis_bourse' && state.bilanPerso.alexis.length > 0) {
    const totAlexis = state.bilanPerso.alexis.reduce(
      (s, e) => s + (state.taxModeNet ? e.net : e.brut),
      0
    );
    container.innerHTML = state.bilanPerso.alexis
      .map((env) => {
        const val = state.taxModeNet ? env.net : env.brut;
        const pv = state.taxModeNet ? env.ben - env.tax : env.ben;
        const pru = val - pv;
        const pvPct = pru > 0 && pv !== 0 ? (pv / pru) * 100 : 0;
        const share = totAlexis > 0 ? (val / totAlexis) * 100 : 0;
        const pvClass = pv > 0 ? 'up' : pv < 0 ? 'down' : '';
        return `
        <article class="envelope-card">
          <div class="envelope-header">
            <div class="envelope-id">
              <div class="envelope-logo"><span>${env.emoji || '🏦'}</span></div>
              <div>
                <span class="envelope-name">${env.name}</span>
                <span class="envelope-provider">${env.detail || env.category}</span>
              </div>
            </div>
            <span class="envelope-badge">Alexis</span>
          </div>
          <div class="envelope-metrics">
            <div>
              <span class="env-metric-label">Valorisation</span>
              <span class="env-metric-val tabular-nums">${formatEur(val, 0)}</span>
            </div>
            <div>
              <span class="env-metric-label">${pv !== 0 ? 'Plus-value' : 'Type'}</span>
              <span class="env-metric-val ${pvClass} tabular-nums">${pv !== 0 ? `${formatSignedEur(pv, 0)} (${formatPct(pvPct, 1)})` : 'Épargne'}</span>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%"></div>
          </div>
        </article>
      `;
      })
      .join('');
    return;
  }

  const getEtf = (key) => geoAndEtf.find((g) => g.label === key)?.amount || 0;
  const sp500Av = getEtf('SP500_AV');
  const sp500Per = getEtf('SP500_PER');
  const msciWorld = getEtf('MSCI_WORLD_TOT');
  const emergents = getEtf('Emergents (AEEM)');
  const gold = getEtf('Or (GOLD)');

  const bourseDavidBrut = kv.BOURSE_DAVID_BRUT || 0;
  const bourseDavidPru = kv.BOURSE_DAVID_PRU || 0;
  const peaVal = msciWorld + emergents + gold;

  const peaPru = Number.isFinite(kv.PEA_DAVID_PRU)
    ? kv.PEA_DAVID_PRU
    : bourseDavidBrut > 0
      ? bourseDavidPru * (peaVal / bourseDavidBrut)
      : 0;
  const peaPv = Number.isFinite(kv.PEA_DAVID_PV) ? kv.PEA_DAVID_PV : peaVal - peaPru;

  const sp5AvPru = Number.isFinite(kv.SP5_AV_PRU)
    ? kv.SP5_AV_PRU
    : bourseDavidBrut > 0
      ? bourseDavidPru * (sp500Av / bourseDavidBrut)
      : 0;
  const sp5AvPv = Number.isFinite(kv.SP5_AV_PV) ? kv.SP5_AV_PV : sp500Av - sp5AvPru;

  const sp5PerPru = Number.isFinite(kv.SP5_PER_PRU)
    ? kv.SP5_PER_PRU
    : bourseDavidBrut > 0
      ? bourseDavidPru * (sp500Per / bourseDavidBrut)
      : 0;
  const sp5PerPv = Number.isFinite(kv.SP5_PER_PV) ? kv.SP5_PER_PV : sp500Per - sp5PerPru;

  const immoInvesti = scpi.reduce((s, r) => s + r.investi, 0);
  const immoNet = scpi.reduce((s, r) => s + r.netAvoir, 0);

  const envelopes = [
    {
      name: 'PEA — Fortuneo',
      provider: 'MSCI World + Émergents + Or',
      badge: 'PEA',
      favicon: 'https://www.google.com/s2/favicons?domain=fortuneo.fr&sz=64',
      val: peaVal || peaPru + peaPv,
      pru: peaPru,
      pv: peaPv,
      taxRate: PS_AV_RATE,
      share: bourseDavidBrut > 0 ? (peaVal / bourseDavidBrut) * 100 : 0,
      footerLeft: 'Prélèvements sociaux 17,2 % (exonéré IR > 5 ans)',
    },
    {
      name: 'Assurance-Vie — Linxea Spirit 2',
      provider: 'ETF S&P 500 (SP500_AV)',
      badge: 'Assurance-Vie',
      favicon: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
      val: sp500Av || sp5AvPru + sp5AvPv,
      pru: sp5AvPru,
      pv: sp5AvPv,
      taxRate: PS_AV_RATE,
      share: bourseDavidBrut > 0 ? (sp500Av / bourseDavidBrut) * 100 : 0,
      footerLeft: 'Prélèvements sociaux 17,2 %',
    },
    {
      name: 'PER Individuel — Linxea',
      provider: 'ETF S&P 500 (SP500_PER)',
      badge: 'PER',
      favicon: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
      val: sp500Per || sp5PerPru + sp5PerPv,
      pru: sp5PerPru,
      pv: sp5PerPv,
      taxRate: PS_AV_RATE,
      share: bourseDavidBrut > 0 ? (sp500Per / bourseDavidBrut) * 100 : 0,
      footerLeft: 'Épargne retraite',
    },
  ];

  container.innerHTML = envelopes
    .map((env) => {
      const rawPv = Number.isFinite(env.pv) ? env.pv : env.val - env.pru;
      const taxDeduction = state.taxModeNet ? getTaxDeduction(rawPv, env.taxRate) : 0;
      const displayVal = env.val - taxDeduction;
      const pv = rawPv - taxDeduction;
      const pvPct = env.pru > 0 ? (pv / env.pru) * 100 : 0;
      const pvClass = pv >= 0 ? 'up' : 'down';
      const logoHtml = env.favicon
        ? `<img src="${env.favicon}" alt="${env.name}" loading="lazy" />`
        : `<span style="color:#F7931A;font-weight:700;">${env.emoji || '💎'}</span>`;

      return `
      <article class="envelope-card">
        <div class="envelope-header">
          <div class="envelope-id">
            <div class="envelope-logo">${logoHtml}</div>
            <div>
              <span class="envelope-name">${env.name}</span>
              <span class="envelope-provider">${env.provider}</span>
            </div>
          </div>
          <span class="envelope-badge">${env.badge}</span>
        </div>

        <div class="envelope-metrics">
          <div>
            <span class="env-metric-label">Valorisation</span>
            <span class="env-metric-val tabular-nums">${formatEur(displayVal, 0)}</span>
          </div>
          <div>
            <span class="env-metric-label">Plus-value latente</span>
            <span class="env-metric-val ${pvClass} tabular-nums">${formatSignedEur(pv, 0)} (${formatPct(pvPct, 1)})</span>
          </div>
          <div>
            <span class="env-metric-label">Capital investi (PRU)</span>
            <span class="env-metric-val tabular-nums" style="font-size:13px;color:var(--text-secondary);">${formatEur(env.pru, 0)}</span>
          </div>
          <div>
            <span class="env-metric-label">Poids / Ratio</span>
            <span class="env-metric-val tabular-nums" style="font-size:13px;color:var(--color-accent);">${env.share.toFixed(1).replace('.', ',')} %</span>
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.min(100, Math.max(4, env.share))}%"></div>
        </div>

        <div class="envelope-footer">
          <span>${env.footerLeft}</span>
        </div>
      </article>
    `;
    })
    .join('');
}

/* ==================== TAB 2: INSIGHTS & RAYONS X ==================== */


/* ==================== PORTFOLIO PERFORMANCE ANALYTICS SUITE ==================== */

function heatColor(pct) {
  if (!Number.isFinite(pct)) return "background: rgba(30,34,42,0.5); color: #64748B;";
  const clamped = Math.max(-8, Math.min(8, pct));
  const alpha = 0.14 + (Math.abs(clamped) / 8) * 0.56;
  if (pct > 0.01) return `background: rgba(16, 185, 129, ${alpha.toFixed(2)}); color: #F8FAFC;`;
  if (pct < -0.01) return `background: rgba(239, 68, 68, ${alpha.toFixed(2)}); color: #F8FAFC;`;
  return "background: rgba(100, 116, 139, 0.25); color: #CBD5E1;";
}

function populatePpScopeSelect() {
  const sel = document.getElementById("pp-scope-select");
  if (!sel) return;
  const current = state.ppScope || "david";
  const baseOpts = [
    { value: "david", label: "David — Patrimoine Global" },
    { value: "cat:actions", label: "Classe — Actions / ETF" },
    { value: "cat:obligations", label: "Classe — Obligations / Fonds Euros" },
    { value: "cat:immo", label: "Classe — Immobilier SCPI" },
    { value: "cat:monetaire", label: "Classe — Liquidités / Monétaire" },
    { value: "cat:crypto", label: "Classe — Cryptomonnaies" },
    { value: "cat:or", label: "Classe — Or" },
  ];
  const expanded = state.bilanPerso?.david?.length
    ? expandDavidSupportsForExplorer(state.bilanPerso.david)
    : [];
  const envOpts = [];
  const seen = new Set();
  expanded.forEach((e) => {
    if (!e.history || e.history.length < 3) return;
    const lbl = cleanShortLabel(e.name);
    if (seen.has(lbl)) return;
    seen.add(lbl);
    envOpts.push({ value: `env:${e.name}`, label: `Enveloppe — ${lbl}` });
  });

  sel.innerHTML =
    `<optgroup label="Global & Classes">${baseOpts
      .map((o) => `<option value="${o.value}">${o.label}</option>`)
      .join("")}</optgroup>` +
    (envOpts.length
      ? `<optgroup label="Par enveloppe (Bilan perso)">${envOpts
          .map((o) => `<option value="${o.value}">${o.label}</option>`)
          .join("")}</optgroup>`
      : "");
  sel.value = [...baseOpts, ...envOpts].some((o) => o.value === current) ? current : "david";
}

function getPpSeries(data, scope) {
  if (scope.startsWith("cat:")) {
    const key = scope.slice(4);
    const labels = {
      actions: "Actions / ETF",
      obligations: "Obligations / Fonds Euros",
      immo: "Immobilier SCPI",
      monetaire: "Liquidités / Monétaire",
      crypto: "Cryptomonnaies",
      or: "Or",
    };
    const pts = (data.history || [])
      .filter((h) => Number.isFinite(h.alloc?.[key]) && h.alloc[key] > 0)
      .map((h) => ({ dateObj: h.dateObj, value: h.alloc[key] }));
    return { label: labels[key] || key, pts };
  }
  if (scope.startsWith("env:")) {
    const envName = scope.slice(4);
    const expanded = state.bilanPerso?.david?.length
      ? expandDavidSupportsForExplorer(state.bilanPerso.david)
      : [];
    const env = expanded.find((e) => e.name === envName);
    if (env && env.history?.length) {
      return {
        label: cleanShortLabel(env.name),
        pts: env.history.filter((p) => Number.isFinite(p.value) && p.value > 0),
      };
    }
  }
  return {
    label: "David Global",
    pts: (data.history || [])
      .filter((h) => h.david !== null && h.david > 0)
      .map((h) => ({ dateObj: h.dateObj, value: h.david })),
  };
}

function renderPortfolioPerformanceWidgets(data) {
  populatePpScopeSelect();
  const scope = state.ppScope || "david";
  const { label: scopeLabel, pts: hist } = getPpSeries(data, scope);
  const titleEl = document.getElementById("pp-section-title");
  if (titleEl) titleEl.textContent = `Performance & Indicateurs de risque — ${scopeLabel}`;
  if (hist.length < 2) return;

  // Calcul des rendements mensuels & drawdown
  const monthlyReturns = [];
  const ddSeries = [];
  let peak = hist[0].value;
  let maxDd = 0;

  for (let i = 0; i < hist.length; i++) {
    const v = hist[i].value;
    if (v > peak) peak = v;
    const dd = peak > 0 ? ((v - peak) / peak) * 100 : 0;
    if (dd < maxDd) maxDd = dd;
    ddSeries.push({ dateObj: hist[i].dateObj, dd: Math.round(dd * 100) / 100 });
    if (i > 0) {
      const prev = hist[i - 1].value;
      const pct = prev > 0 ? ((v - prev) / prev) * 100 : 0;
      monthlyReturns.push({
        year: hist[i].dateObj.getFullYear(),
        month: hist[i].dateObj.getMonth(),
        pct,
        delta: v - prev,
      });
    }
  }

  const first = hist[0];
  const last = hist[hist.length - 1];
  const years = Math.max(0.25, (last.dateObj - first.dateObj) / (365.25 * 24 * 3600 * 1000));
  const cagr = first.value > 0 ? (Math.pow(last.value / first.value, 1 / years) - 1) * 100 : 0;

  const meanM = monthlyReturns.reduce((s, r) => s + r.pct, 0) / monthlyReturns.length;
  const varianceM =
    monthlyReturns.reduce((s, r) => s + Math.pow(r.pct - meanM, 2), 0) / Math.max(1, monthlyReturns.length - 1);
  const volAnn = Math.sqrt(varianceM) * Math.sqrt(12);
  const riskFree = 2.5; // Taux sans risque EUR approx.
  const sharpe = volAnn > 0 ? (cagr - riskFree) / volAnn : 0;

  // 1. KPIs Risk Row
  const kpiEl = document.getElementById("pp-risk-kpis");
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="pp-kpi-box">
        <span class="pp-kpi-label">Rendement annualisé (CAGR)</span>
        <span class="pp-kpi-val ${cagr >= 0 ? "up" : "down"} tabular-nums">${formatPct(cagr, 2)}</span>
      </div>
      <div class="pp-kpi-box">
        <span class="pp-kpi-label">Diminution max (Drawdown)</span>
        <span class="pp-kpi-val down tabular-nums">${maxDd.toFixed(2).replace(".", ",")} %</span>
      </div>
      <div class="pp-kpi-box">
        <span class="pp-kpi-label">Volatilité annualisée</span>
        <span class="pp-kpi-val tabular-nums">${volAnn.toFixed(2).replace(".", ",")} %</span>
      </div>
      <div class="pp-kpi-box">
        <span class="pp-kpi-label">Ratio de Sharpe</span>
        <span class="pp-kpi-val ${sharpe >= 1 ? "up" : ""} tabular-nums">${sharpe.toFixed(2).replace(".", ",")}</span>
      </div>
      <div class="pp-kpi-box">
        <span class="pp-kpi-label">Variation totale</span>
        <span class="pp-kpi-val ${last.value - first.value >= 0 ? "up" : "down"} tabular-nums">${formatSignedEur(last.value - first.value, 0)}</span>
      </div>
    `;
  }

  // 2. Calcul de Performance Block
  const perfEl = document.getElementById("pp-perf-block");
  if (perfEl) {
    const kv = data.kv || {};
    const deltaTot = last.value - first.value;
    const pctTot = first.value > 0 ? (deltaTot / first.value) * 100 : 0;
    let taxRowHtml = `<div class="pp-perf-row"><span>Impôts latents (est.)</span><span class="tabular-nums" style="color:var(--text-secondary);">Non isolé sur ce filtre</span></div>`;
    let finalLabel = `Valeur finale (${formatShortDate(last.dateObj)})`;
    let varLabel = `+ Variation cumulée du solde`;
    if (scope === "david") {
      const totalTaxEst =
        getTaxDeduction(kv.BOURSE_DAVID_PV || 0, PS_AV_RATE) +
        getTaxDeduction(kv.CRYPTO_DAVID_PV || 0, PFU_RATE);
      taxRowHtml = `<div class="pp-perf-row"><span>Impôts latents déduits (est.)</span><span class="tabular-nums val-down">-${formatEur(totalTaxEst, 0)}</span></div>`;
      finalLabel = `Valeur finale nette (${formatShortDate(last.dateObj)})`;
      varLabel = `+ Variation cumulée nette`;
    } else if (scope === "cat:actions") {
      const actionsTaxEst = getTaxDeduction(kv.BOURSE_DAVID_PV || 0, PS_AV_RATE);
      taxRowHtml = `<div class="pp-perf-row"><span>Impôts latents Bourse (est. 17,2 %)</span><span class="tabular-nums val-down">-${formatEur(actionsTaxEst, 0)}</span></div>`;
    } else if (scope === "cat:crypto") {
      const cryptoTaxEst = getTaxDeduction(kv.CRYPTO_DAVID_PV || 0, PFU_RATE);
      taxRowHtml = `<div class="pp-perf-row"><span>Impôts latents Crypto (est. 31,4 %)</span><span class="tabular-nums val-down">-${formatEur(cryptoTaxEst, 0)}</span></div>`;
    }
    perfEl.innerHTML = `
      <div class="pp-perf-row"><span>Valeur initiale (${formatShortDate(first.dateObj)})</span><span class="tabular-nums">${formatEur(first.value, 0)}</span></div>
      <div class="pp-perf-row"><span>${varLabel}</span><span class="tabular-nums ${deltaTot >= 0 ? "val-up" : "val-down"}">${formatSignedEur(deltaTot, 0)} (${formatPct(pctTot, 1)})</span></div>
      ${taxRowHtml}
      <div class="pp-perf-row"><span>= ${finalLabel}</span><span class="tabular-nums">${formatEur(last.value, 0)}</span></div>
      <p style="margin: 8px 0 0; font-size: 11px; color: var(--text-secondary); line-height: 1.4;">⚠️ Calcul basé sur l'évolution du solde mensuel (inclut les apports / versements — différent d'un rendement TWR ou TRI).</p>
    `;
  }

  // 3. Graphique d'abaissement (Drawdown)
  const ddEl = document.getElementById("pp-drawdown-chart");
  if (ddEl) {
    if (!state.charts.ppDrawdown) state.charts.ppDrawdown = echarts.init(ddEl);
    state.charts.ppDrawdown.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1E222A",
        borderColor: "#475569",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        valueFormatter: (v) => `${v.toFixed(2).replace(".", ",")} %`,
      },
      grid: { left: 12, right: 12, top: 10, bottom: 20, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: ddSeries.map((d) => formatShortDate(d.dateObj)),
        axisLine: { lineStyle: { color: "#475569" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5 },
      },
      yAxis: {
        type: "value",
        max: 0,
        splitLine: { lineStyle: { color: "rgba(71,85,105,0.35)", type: "dashed" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${v} %` },
      },
      series: [
        {
          name: "Drawdown",
          type: "line",
          symbol: "none",
          data: ddSeries.map((d) => d.dd),
          lineStyle: { width: 1.8, color: "#EF4444" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(239, 68, 68, 0.08)" },
              { offset: 1, color: "rgba(239, 68, 68, 0.38)" },
            ]),
          },
        },
      ],
    });
  }

  // 4. Carte de chaleur des rendements mensuels & annuels
  const hmEl = document.getElementById("pp-heatmap-grid");
  if (hmEl) {
    const monthsLabels = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
    const byYear = {};
    monthlyReturns.forEach((r) => {
      if (!byYear[r.year]) byYear[r.year] = {};
      byYear[r.year][r.month] = r.pct;
    });
    const yearsList = Object.keys(byYear).sort((a, b) => b - a);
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
              return `<td style="${heatColor(val)}">${val > 0 ? "+" : ""}${val.toFixed(1).replace(".", ",")}</td>`;
            }
            return `<td style="${heatColor(NaN)}">—</td>`;
          })
          .join("");
        const yrTot = hasAny ? (compound - 1) * 100 : NaN;
        return `<tr><td class="yr-col">${yr}</td>${cells}<td class="tot-col" style="${heatColor(yrTot)}">${Number.isFinite(yrTot) ? `${yrTot > 0 ? "+" : ""}${yrTot.toFixed(1).replace(".", ",")} %` : "—"}</td></tr>`;
      })
      .join("");
    hmEl.innerHTML = `<table class="pp-hm-table"><thead><tr><th style="text-align:left;padding-left:8px;">Année</th>${monthsLabels.map((m) => `<th>${m}</th>`).join("")}<th>Total</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  }

  // 5. Anneau État des actifs — Positions (% à l'intérieur)
  const posEl = document.getElementById("pp-positions-donut");
  if (posEl && state.bilanPerso?.david?.length) {
    if (!state.charts.ppPositions) state.charts.ppPositions = echarts.init(posEl);
    const expanded = expandDavidSupportsForExplorer(state.bilanPerso.david);
    const mergedMap = {};
    expanded.forEach((e) => {
      const lbl = cleanShortLabel(e.name);
      const val = Math.max(0, Math.round(state.taxModeNet ? e.net : e.brut));
      if (val <= 0) return;
      mergedMap[lbl] = (mergedMap[lbl] || 0) + val;
    });
    const totPos = Object.values(mergedMap).reduce((s, v) => s + v, 0) || 1;
    const posData = Object.entries(mergedMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const palette = ["#A78BFA", "#E879F9", "#F472B6", "#FB7185", "#F59E0B", "#84CC16", "#22C55E", "#10B981", "#2DD4BF", "#38BDF8", "#60A5FA", "#818CF8"];
    state.charts.ppPositions.setOption({
      backgroundColor: "transparent",
      color: palette,
      tooltip: {
        trigger: "item",
        backgroundColor: "#1E222A",
        borderColor: "#475569",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        formatter: (p) => `<strong>${p.name}</strong><br/>${formatEur(p.value, 0)} (${p.percent}%)`,
      },
      series: [
        {
          name: "Positions",
          type: "pie",
          radius: ["42%", "74%"],
          itemStyle: { borderColor: "#353B45", borderWidth: 2, borderRadius: 4 },
          label: {
            show: true,
            position: "outside",
            color: "#CBD5E1",
            fontSize: 11,
            formatter: (p) => (p.percent >= 2 ? `${p.name}\n${p.percent}%` : ""),
          },
          labelLine: { length: 10, length2: 8 },
          data: posData,
        },
      ],
    });
  }

  // 6. Calendrier mensuel des revenus passifs SCPI / SCI
  const rentEl = document.getElementById("pp-rents-heatmap");
  if (rentEl) {
    const moves = state.immoDavidDetail?.moves || [];
    if (!moves.length) {
      rentEl.innerHTML = `<div class="muted" style="padding:10px;font-size:12px;">Aucun loyer SCPI chargé.</div>`;
    } else {
      const mShort = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
      const byYr = {};
      moves.forEach((m) => {
        const dt = parseFrMonthHeader(m.dateLabel);
        if (!dt) return;
        const yr = dt.getFullYear();
        const mo = dt.getMonth();
        if (!byYr[yr]) byYr[yr] = {};
        byYr[yr][mo] = (byYr[yr][mo] || 0) + (m.total || 0);
      });
      const yList = Object.keys(byYr).sort((a, b) => b - a);
      const rHtml = yList
        .map((yr) => {
          let tot = 0;
          const cells = mShort
            .map((_, mIdx) => {
              const val = byYr[yr][mIdx];
              if (Number.isFinite(val)) {
                tot += val;
                const style = val >= 0 ? "background:rgba(16,185,129,0.22);color:#A7F3D0;" : "background:rgba(239,68,68,0.22);color:#FECACA;";
                return `<td style="${style}">${Math.round(val)}</td>`;
              }
              return `<td style="background:rgba(30,34,42,0.4);color:#64748B;">—</td>`;
            })
            .join("");
          const tStyle = tot >= 0 ? "background:rgba(16,185,129,0.32);color:#F8FAFC;" : "background:rgba(239,68,68,0.32);color:#F8FAFC;";
          return `<tr><td class="yr-col">${yr}</td>${cells}<td class="tot-col" style="${tStyle}">${Math.round(tot)} €</td></tr>`;
        })
        .join("");
      rentEl.innerHTML = `<table class="pp-hm-table"><thead><tr><th style="text-align:left;padding-left:8px;">Année</th>${mShort.map((m) => `<th>${m}</th>`).join("")}<th>Total</th></tr></thead><tbody>${rHtml}</tbody></table>`;
    }
  }
}

function renderInsightsTab(data) {
  renderPortfolioPerformanceWidgets(data);
  if (typeof renderProAnalyticsSuite === "function") renderProAnalyticsSuite(data);
  const { geoAndEtf, history, scpi } = data;

  // 1. Geo Donut Chart (USA, Reste du Monde, Emergents, Or)
  const geoZones = [
    { key: 'USA (SP500 + 71% World)', label: 'États-Unis', flag: '🇺🇸', color: '#38BDF8' },
    { key: 'Reste du Monde (29% World)', label: 'Reste du Monde', flag: '🌍', color: '#10B981' },
    { key: 'Emergents (AEEM)', label: 'Marchés Émergents', flag: '🌏', color: '#A78BFA' },
    { key: 'Or (GOLD)', label: 'Or (GOLD)', flag: '🪙', color: '#F59E0B' },
  ];

  const geoData = geoZones
    .map((z) => {
      const found = geoAndEtf.find((g) => g.label === z.key);
      return {
        name: z.label,
        value: found ? found.amount : 0,
        flag: z.flag,
        itemStyle: { color: z.color },
      };
    })
    .filter((d) => d.value > 0);

  const geoTotal = geoData.reduce((s, d) => s + d.value, 0);

  const donutEl = document.getElementById('geo-donut-chart');
  if (!state.charts.geoDonut) {
    state.charts.geoDonut = echarts.init(donutEl);
  }
  state.charts.geoDonut.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1E222A',
      borderColor: '#475569',
      textStyle: { color: '#F8FAFC', fontSize: 12 },
      formatter: (p) => `${p.name}<br/><strong>${formatEur(p.value, 0)}</strong> (${p.percent}%)`,
    },
    series: [
      {
        name: 'Exposition géographique',
        type: 'pie',
        radius: ['52%', '78%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: '#353B45', borderWidth: 2 },
        label: { show: false },
        data: geoData,
      },
    ],
  });

  document.getElementById('geo-legend-list').innerHTML = geoData
    .map((d) => {
      const pct = geoTotal > 0 ? ((d.value / geoTotal) * 100).toFixed(1).replace('.', ',') : '0';
      return `
      <div class="geo-legend-item">
        <div class="geo-legend-left">
          <span class="geo-color-dot" style="background:${d.itemStyle.color}"></span>
          <span class="geo-flag">${d.flag}</span>
          <span class="geo-name">${d.name}</span>
        </div>
        <span class="tabular-nums" style="font-weight:600;">${pct} %</span>
      </div>
    `;
    })
    .join('');

  // 2. Stacked Bar Chart — Allocation patrimoniale complète (David)
  const barEl = document.getElementById('allocation-bar-chart');
  if (!state.charts.allocationBar) {
    state.charts.allocationBar = echarts.init(barEl);
  }

  const recentHist = history.slice(-12); // Derniers 12 mois pour lisibilité
  const barDates = recentHist.map((h) => formatShortDate(h.dateObj));

  const allocSeriesConfig = [
    { key: 'actions', name: 'Actions / ETF', color: '#38BDF8' },
    { key: 'obligations', name: 'Obligations / Fonds €', color: '#A78BFA' },
    { key: 'monetaire', name: 'Monétaire / Livrets', color: '#2DD4BF' },
    { key: 'immo', name: 'Immobilier SCPI', color: '#10B981' },
    { key: 'crypto', name: 'Crypto', color: '#F59E0B' },
    { key: 'or', name: 'Or', color: '#F472B6' },
  ];

  state.charts.allocationBar.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: '#1E222A',
      borderColor: '#475569',
      textStyle: { color: '#F8FAFC', fontSize: 12 },
      valueFormatter: (v) => formatEur(v, 0),
    },
    legend: {
      bottom: 0,
      textStyle: { color: '#94A3B8', fontSize: 11 },
      itemWidth: 10,
      itemHeight: 10,
    },
    grid: { left: 12, right: 12, top: 14, bottom: 44, containLabel: true },
    xAxis: {
      type: 'category',
      data: barDates,
      axisLine: { lineStyle: { color: '#475569' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(71, 85, 105, 0.35)', type: 'dashed' } },
      axisLabel: {
        color: '#94A3B8',
        fontSize: 11,
        formatter: (val) => `${Math.round(val / 1000)} k€`,
      },
    },
    series: allocSeriesConfig.map((s) => ({
      name: s.name,
      type: 'bar',
      stack: 'total',
      emphasis: { focus: 'series' },
      itemStyle: { color: s.color },
      data: recentHist.map((h) => h.alloc[s.key] || 0),
    })),
  });

  // 3. SCPI / SCI Table
  const scpiTbody = document.getElementById('scpi-tbody');
  let totInv = 0;
  let totFrais = 0;
  let totLoyers = 0;
  let totNet = 0;

  const rowsHtml = scpi
    .map((row) => {
      totInv += row.investi;
      totFrais += row.fraisBaisse;
      totLoyers += row.loyersHausse;
      totNet += row.netAvoir;
      const perf = row.netAvoir - row.investi;
      const perfPct = row.investi > 0 ? (perf / row.investi) * 100 : 0;
      const perfCls = perf >= 0 ? 'val-up' : 'val-down';

      return `
      <tr>
        <td><strong>${row.titulaire}</strong></td>
        <td class="num">${formatEur(row.investi, 2)}</td>
        <td class="num val-down">${formatSignedEur(row.fraisBaisse, 2)}</td>
        <td class="num val-up">${formatSignedEur(row.loyersHausse, 2)}</td>
        <td class="num"><strong>${formatEur(row.netAvoir, 2)}</strong></td>
        <td class="num ${perfCls}">${formatSignedEur(perf, 2)} (${formatPct(perfPct, 2)})</td>
      </tr>
    `;
    })
    .join('');

  const totPerf = totNet - totInv;
  const totPerfPct = totInv > 0 ? (totPerf / totInv) * 100 : 0;
  const totCls = totPerf >= 0 ? 'val-up' : 'val-down';

  scpiTbody.innerHTML =
    rowsHtml +
    `
    <tr class="total-row">
      <td>TOTAL SCPI / SCI</td>
      <td class="num">${formatEur(totInv, 2)}</td>
      <td class="num val-down">${formatSignedEur(totFrais, 2)}</td>
      <td class="num val-up">${formatSignedEur(totLoyers, 2)}</td>
      <td class="num">${formatEur(totNet, 2)}</td>
      <td class="num ${totCls}">${formatSignedEur(totPerf, 2)} (${formatPct(totPerfPct, 2)})</td>
    </tr>
  `;
}

/* ==================== TAB 3: HISTORIQUE MENSUEL ==================== */

function renderHistoryTab(data) {
  const { history } = data;
  const tbody = document.getElementById('history-tbody');
  const summaryEl = document.getElementById('history-summary-pills');

  if (!history.length) {
    tbody.innerHTML = '<tr><td colspan="12">Aucune donnée historique disponible.</td></tr>';
    return;
  }

  const first = history[0];
  const last = history[history.length - 1];
  const globalDelta = last.david !== null && first.david !== null ? last.david - first.david : NaN;
  const globalPct = first.david > 0 ? (globalDelta / first.david) * 100 : NaN;

  summaryEl.innerHTML = `
    <span class="sub-card-badge">${history.length} relevés mensuels</span>
    <span class="sub-card-badge" style="background:var(--color-up-bg);color:var(--color-up);">
      David : ${formatSignedEur(globalDelta, 0)} (${formatPct(globalPct, 1)}) depuis ${formatShortDate(first.dateObj)}
    </span>
  `;

  // Afficher du plus récent au plus ancien dans le tableau pour lecture rapide
  const desc = [...history].reverse();
  tbody.innerHTML = desc
    .map((pt, idx) => {
      const prev = desc[idx + 1]; // mois précédent chronologique
      let varEur = NaN;
      let varPct = NaN;
      if (prev && pt.david !== null && prev.david !== null && prev.david !== 0) {
        varEur = pt.david - prev.david;
        varPct = (varEur / prev.david) * 100;
      }

      const varCls = Number.isFinite(varEur) ? (varEur >= 0 ? 'val-up' : 'val-down') : '';

      return `
      <tr>
        <td><strong>${formatMonthLabel(pt.dateObj)}</strong></td>
        <td class="num">${pt.david !== null ? formatEur(pt.david, 0) : '—'}</td>
        <td class="num ${varCls}">${Number.isFinite(varEur) ? formatSignedEur(varEur, 0) : '—'}</td>
        <td class="num ${varCls}">${Number.isFinite(varPct) ? formatPct(varPct, 2) : '—'}</td>
        <td class="num">${pt.vero !== null ? formatEur(pt.vero, 0) : '—'}</td>
        <td class="num"><strong>${pt.total !== null ? formatEur(pt.total, 0) : '—'}</strong></td>
        <td class="num">${formatEur(pt.alloc.actions, 0)}</td>
        <td class="num">${formatEur(pt.alloc.obligations, 0)}</td>
        <td class="num">${formatEur(pt.alloc.immo, 0)}</td>
        <td class="num">${formatEur(pt.alloc.monetaire, 0)}</td>
        <td class="num">${formatEur(pt.alloc.crypto, 0)}</td>
        <td class="num">${formatEur(pt.alloc.or, 0)}</td>
      </tr>
    `;
    })
    .join('');
}

/* ==================== TAB 4: ACHATS PAR ACTIF ==================== */

function parseTransactionsRows(rows) {
  const list = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 11) continue;
    const ticker = (row[1] || '').trim();
    const organisme = (row[2] || '').trim();
    const nom = (row[3] || '').trim();
    const dateStr = (row[6] || '').trim();
    const dateObj = parseFrDate(dateStr);

    if (!ticker || !organisme || !nom || !dateObj) continue;

    const inPortfolioRaw = (row[4] || '').trim().toUpperCase();
    const inPortfolio = inPortfolioRaw === 'TRUE' || inPortfolioRaw === 'VRAI';
    const cours = parseFrenchNumber(row[5]);
    const nbParts = parseFrenchNumber(row[7]);
    const pruUnit = parseFrenchNumber(row[8]);
    const valPru = parseFrenchNumber(row[9]);
    const valActuelle = parseFrenchNumber(row[10]);
    const gainEur = parseFrenchNumber(row[11]);
    const gainPct = parseFrenchNumber(row[12]);
    const gainJour = parseFrenchNumber(row[13]);

    list.push({
      ticker,
      organisme,
      nom,
      inPortfolio,
      cours,
      dateStr,
      dateObj,
      timestamp: dateObj.getTime(),
      nbParts,
      pruUnit,
      valPru,
      valActuelle,
      gainEur,
      gainPct,
      gainJour,
    });
  }

  // Tri du plus récent au plus ancien
  list.sort((a, b) => b.timestamp - a.timestamp);
  return list;
}

function populateTransactionFilterOptions() {
  const ownerSelect = document.getElementById('tx-owner-filter');
  const assetSelect = document.getElementById('tx-asset-filter');
  const orgSelect = document.getElementById('tx-org-filter');
  if (!assetSelect || !orgSelect) return;

  if (ownerSelect) ownerSelect.value = state.txFilters.owner;

  const ownerList = state.transactionsByOwner[state.txFilters.owner] || [];
  const currentAsset = state.txFilters.asset;
  const currentOrg = state.txFilters.org;

  const assets = [...new Set(ownerList.map((t) => `${t.ticker}|||${t.nom}`))].sort();
  assetSelect.innerHTML = '<option value="ALL">Tous les actifs / ETF</option>';
  assets.forEach((entry) => {
    const [ticker, nom] = entry.split('|||');
    const opt = document.createElement('option');
    opt.value = ticker;
    opt.textContent = `${ticker} — ${nom}`;
    assetSelect.appendChild(opt);
  });
  assetSelect.value = assets.some((a) => a.startsWith(`${currentAsset}|||`)) ? currentAsset : 'ALL';

  const orgs = [...new Set(ownerList.map((t) => t.organisme))].sort();
  orgSelect.innerHTML = '<option value="ALL">Tous les organismes</option>';
  orgs.forEach((org) => {
    const opt = document.createElement('option');
    opt.value = org;
    opt.textContent = org;
    orgSelect.appendChild(opt);
  });
  orgSelect.value = orgs.includes(currentOrg) ? currentOrg : 'ALL';
}

function renderTransactionsTab() {
  const tbody = document.getElementById('tx-tbody');
  const summaryEl = document.getElementById('tx-summary-pills');
  const headingEl = document.getElementById('tx-heading');
  if (!tbody || !summaryEl) return;

  const ownerNames = {
    david: 'David (Bourse)',
    crypto: 'David (Crypto BTC & ETH)',
    vero: 'Véro',
    alexis: 'Alexis',
  };
  if (headingEl) {
    headingEl.textContent = `Historique des achats par actif — ${ownerNames[state.txFilters.owner] || 'David'}`;
  }

  populateTransactionFilterOptions();

  const ownerList = state.transactionsByOwner[state.txFilters.owner] || [];
  const filtered = ownerList.filter((tx) => {
    if (state.txFilters.inPortfolioOnly && !tx.inPortfolio) return false;
    if (state.txFilters.asset !== 'ALL' && tx.ticker !== state.txFilters.asset) return false;
    if (state.txFilters.org !== 'ALL' && tx.organisme !== state.txFilters.org) return false;
    return true;
  });

  if (!filtered.length) {
    summaryEl.innerHTML = '<span class="sub-card-badge">0 ordre</span>';
    tbody.innerHTML = '<tr><td colspan="10">Aucun achat trouvé pour ces critères.</td></tr>';
    return;
  }

  let totPru = 0;
  let totActuel = 0;
  let totGain = 0;

  filtered.forEach((tx) => {
    if (Number.isFinite(tx.valPru)) totPru += tx.valPru;
    if (Number.isFinite(tx.valActuelle)) totActuel += tx.valActuelle;
    if (Number.isFinite(tx.gainEur)) totGain += tx.gainEur;
  });

  const totPct = totPru > 0 ? (totGain / totPru) * 100 : 0;
  const gainBg = totGain >= 0 ? 'var(--color-up-bg)' : 'var(--color-down-bg)';
  const gainCol = totGain >= 0 ? 'var(--color-up)' : 'var(--color-down)';

  summaryEl.innerHTML = `
    <span class="sub-card-badge">${filtered.length} ordres</span>
    <span class="sub-card-badge">PRU : ${formatEur(totPru, 0)}</span>
    <span class="sub-card-badge">Actuel : ${formatEur(totActuel, 0)}</span>
    <span class="sub-card-badge" style="background:${gainBg};color:${gainCol};">
      PV : ${formatSignedEur(totGain, 0)} (${formatPct(totPct, 1)})
    </span>
  `;

  tbody.innerHTML = filtered
    .map((tx) => {
      const pvCls = Number.isFinite(tx.gainEur) ? (tx.gainEur >= 0 ? 'val-up' : 'val-down') : '';
      const dayCls = Number.isFinite(tx.gainJour) ? (tx.gainJour >= 0 ? 'val-up' : 'val-down') : '';
      return `
      <tr>
        <td>${tx.dateObj.toLocaleDateString('fr-FR')}</td>
        <td><span class="ticker-badge">${tx.ticker}</span>${tx.nom}</td>
        <td>${tx.organisme}</td>
        <td class="num">${Number.isFinite(tx.nbParts) ? tx.nbParts.toFixed(4).replace('.', ',') : '—'}</td>
        <td class="num">${Number.isFinite(tx.pruUnit) ? formatEur(tx.pruUnit, 2) : '—'}</td>
        <td class="num">${Number.isFinite(tx.valPru) ? formatEur(tx.valPru, 2) : '—'}</td>
        <td class="num"><strong>${Number.isFinite(tx.valActuelle) ? formatEur(tx.valActuelle, 2) : '—'}</strong></td>
        <td class="num ${pvCls}">${Number.isFinite(tx.gainEur) ? formatSignedEur(tx.gainEur, 2) : '—'}</td>
        <td class="num ${pvCls}">${Number.isFinite(tx.gainPct) ? formatPct(tx.gainPct, 2) : '—'}</td>
        <td class="num ${dayCls}">${Number.isFinite(tx.gainJour) ? formatSignedEur(tx.gainJour, 2) : '—'}</td>
      </tr>
    `;
    })
    .join('');
}

/* ==================== MACRO & INDICES CHARTS (GOOGLE FINANCE STYLE) ==================== */

const MACRO_META = {
  stock_aapl: { name: 'Apple', tag: 'Action US', subtitle: 'Apple Inc. — Nasdaq (AAPL)', icon: 'smartphone', iconImg: 'https://www.google.com/s2/favicons?domain=apple.com&sz=128', yahooSymbol: 'AAPL', tvSymbol: 'NASDAQ:AAPL', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_nvda: { name: 'Nvidia', tag: 'Action US', subtitle: 'NVIDIA Corp. — Nasdaq (NVDA)', icon: 'cpu', iconImg: 'https://www.google.com/s2/favicons?domain=nvidia.com&sz=128', yahooSymbol: 'NVDA', tvSymbol: 'NASDAQ:NVDA', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_msft: { name: 'Microsoft', tag: 'Action US', subtitle: 'Microsoft Corp. — Nasdaq (MSFT)', icon: 'layout-grid', iconImg: 'https://www.google.com/s2/favicons?domain=microsoft.com&sz=128', yahooSymbol: 'MSFT', tvSymbol: 'NASDAQ:MSFT', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_amzn: { name: 'Amazon', tag: 'Action US', subtitle: 'Amazon.com Inc. — Nasdaq (AMZN)', icon: 'shopping-bag', iconImg: 'https://www.google.com/s2/favicons?domain=amazon.com&sz=128', yahooSymbol: 'AMZN', tvSymbol: 'NASDAQ:AMZN', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_googl: { name: 'Alphabet', tag: 'Action US', subtitle: 'Alphabet Inc. — Nasdaq (GOOGL)', icon: 'search', iconImg: 'https://www.google.com/s2/favicons?domain=google.com&sz=128', yahooSymbol: 'GOOGL', tvSymbol: 'NASDAQ:GOOGL', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_meta: { name: 'Meta', tag: 'Action US', subtitle: 'Meta Platforms Inc. — Nasdaq (META)', icon: 'share-2', iconImg: 'https://www.google.com/s2/favicons?domain=meta.com&sz=128', yahooSymbol: 'META', tvSymbol: 'NASDAQ:META', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_avgo: { name: 'Broadcom', tag: 'Action US', subtitle: 'Broadcom Inc. — Nasdaq (AVGO)', icon: 'zap', iconImg: 'https://www.google.com/s2/favicons?domain=broadcom.com&sz=128', yahooSymbol: 'AVGO', tvSymbol: 'NASDAQ:AVGO', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_tsla: { name: 'Tesla', tag: 'Action US', subtitle: 'Tesla Inc. — Nasdaq (TSLA)', icon: 'car', iconImg: 'https://www.google.com/s2/favicons?domain=tesla.com&sz=128', yahooSymbol: 'TSLA', tvSymbol: 'NASDAQ:TSLA', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_brkb: { name: 'Berkshire', tag: 'Action US', subtitle: 'Berkshire Hathaway B — NYSE (BRK-B)', icon: 'shield', iconImg: 'https://www.google.com/s2/favicons?domain=berkshirehathaway.com&sz=128', yahooSymbol: 'BRK-B', tvSymbol: 'NYSE:BRK.B', decimals: 2, unit: ' $', isTop10Stock: true },
  stock_lly: { name: 'Eli Lilly', tag: 'Action US', subtitle: 'Eli Lilly & Co. — NYSE (LLY)', icon: 'heart-pulse', iconImg: 'https://www.google.com/s2/favicons?domain=lilly.com&sz=128', yahooSymbol: 'LLY', tvSymbol: 'NYSE:LLY', decimals: 2, unit: ' $', isTop10Stock: true },
  sp500: {
    name: 'S&P 500',
    tag: 'Indice US',
    subtitle: '500 plus grandes entreprises américaines (^GSPC)',
    icon: 'trending-up',
    iconImg: 'icons/SP500.jpg',
    yahooSymbol: '^GSPC',
    decimals: 2,
    unit: ' pts',
  },
  msci: {
    name: 'MSCI World (CW8)',
    tag: 'Indice Monde',
    subtitle: 'Amundi MSCI World UCITS ETF — PEA (CW8.PA)',
    icon: 'globe',
    yahooSymbol: 'CW8.PA',
    decimals: 2,
    unit: ' €',
  },
  eurusd: {
    name: 'EUR / USD',
    tag: 'Forex',
    subtitle: 'Taux de change Euro / Dollar US',
    icon: 'euro',
    iconImg: 'icons/EURUS.jpg',
    yahooSymbol: 'EURUSD=X',
    decimals: 4,
    unit: '',
  },
  us10y: {
    name: 'Taux US 10 ans',
    tag: 'Obligataire',
    subtitle: 'Rendement des bons du Trésor américain à 10 ans (^TNX)',
    icon: 'landmark',
    yahooSymbol: '^TNX',
    decimals: 3,
    unit: ' %',
  },
  vix: {
    name: 'Indice VIX',
    tag: 'Volatilité',
    subtitle: 'CBOE Volatility Index — S&P 500 (^VIX)',
    icon: 'activity',
    yahooSymbol: '^VIX',
    decimals: 2,
    unit: '',
  },
  btc: {
    name: 'Bitcoin (BTC)',
    tag: 'Crypto',
    subtitle: 'Cours en direct & historique EUR (CoinGecko)',
    icon: 'bitcoin',
    iconImg: 'icons/Bitcoin.jpg',
    coinGeckoId: 'bitcoin',
    decimals: 0,
    unit: ' €',
  },
  brent: {
    name: 'Baril de Brent',
    tag: 'Énergie / Pétrole',
    subtitle: 'Brent Crude Oil Futures — USD / baril (BZ=F)',
    icon: 'droplet',
    iconImg: 'icons/brent-oil.svg',
    yahooSymbol: 'BZ=F',
    tvSymbol: 'TVC:UKOIL',
    decimals: 2,
    unit: ' $',
  },
  nikkei: {
    name: 'Nikkei 225',
    tag: 'Indice Japon',
    subtitle: 'Bourse de Tokyo — Japon (^N225)',
    icon: 'globe',
    iconImg: 'icons/nikkei.svg',
    yahooSymbol: '^N225',
    tvSymbol: 'TVC:NI225',
    decimals: 0,
    unit: ' pts',
  },
  eth: {
    name: 'Ethereum (ETH)',
    tag: 'Crypto',
    subtitle: 'Cours en direct & historique EUR (CoinGecko)',
    icon: 'coins',
    iconImg: 'icons/eth-diamond.svg',
    coinGeckoId: 'ethereum',
    decimals: 0,
    unit: ' €',
  },
  etf_sp5: {
    name: 'Amundi S&P 500 (SP5.PA)',
    tag: 'ETF EUR',
    subtitle: 'PEA / Assurance-Vie / PER — Cotation Euronext Paris (SP5.PA)',
    icon: 'trending-up',
    iconImg: 'icons/SP500.jpg',
    yahooSymbol: 'SP5.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_500: {
    name: 'Amundi S&P 500 Acc (500.PA)',
    tag: 'ETF EUR',
    subtitle: 'Linxea Spirit 2 (Véro & Alexis) — Cotation Paris (500.PA)',
    icon: 'trending-up',
    iconImg: 'icons/SP500.jpg',
    yahooSymbol: '500.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_cw8: {
    name: 'Amundi MSCI World (CW8.PA)',
    tag: 'ETF PEA',
    subtitle: 'MSCI World Capitalisant — Cotation Euronext Paris (CW8.PA)',
    icon: 'globe',
    iconImg: 'icons/msci-world.svg',
    yahooSymbol: 'CW8.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_ewld: {
    name: 'Amundi MSCI World (EWLD.PA)',
    tag: 'ETF PEA',
    subtitle: 'MSCI World Distribuant — Cotation Euronext Paris (EWLD.PA)',
    icon: 'globe',
    iconImg: 'icons/msci-world.svg',
    yahooSymbol: 'EWLD.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_dcam: {
    name: 'Amundi PEA Monde (DCAM.PA)',
    tag: 'ETF PEA',
    subtitle: 'MSCI World Capitalisant — Cotation Euronext Paris (DCAM.PA)',
    icon: 'globe',
    iconImg: 'icons/msci-world.svg',
    yahooSymbol: 'DCAM.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_aeem: {
    name: 'Amundi Émergents (AEEM.PA)',
    tag: 'ETF EM',
    subtitle: 'MSCI Emerging Markets — Cotation Euronext Paris (AEEM.PA)',
    icon: 'globe-2',
    iconImg: 'icons/emergingmarkets.jpg',
    yahooSymbol: 'AEEM.PA',
    decimals: 2,
    unit: ' €',
  },
  etf_gold: {
    name: 'Amundi Physical Gold (GOLD.MI)',
    tag: 'ETC Or',
    subtitle: 'Or Physique — Cotation Milan (GOLD.MI)',
    icon: 'coins',
    iconImg: 'icons/gold.jpg',
    yahooSymbol: 'GOLD.MI',
    decimals: 2,
    unit: ' €',
  },
};

function getPeriodDays(period) {
  if (period === '1J') return 1;
  if (period === '1S') return 7;
  if (period === '1M') return 30;
  if (period === '3M') return 90;
  if (period === '6M') return 180;
  if (period === 'YTD') {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    return Math.max(1, Math.ceil((now - start) / (1000 * 60 * 60 * 24)));
  }
  if (period === '1Y') return 365;
  if (period === '3Y') return 1095;
  return 'max';
}

function getYahooRangeInterval(period) {
  switch (period) {
    case '1J':
      return { range: '1d', interval: '5m' };
    case '1S':
      return { range: '5d', interval: '1h' };
    case '1M':
      return { range: '1mo', interval: '1d' };
    case '3M':
      return { range: '3mo', interval: '1d' };
    case '6M':
      return { range: '6mo', interval: '1d' };
    case 'YTD':
      return { range: 'ytd', interval: '1d' };
    case '1Y':
      return { range: '1y', interval: '1d' };
    case '3Y':
      return { range: '3y', interval: '1wk' };
    default:
      return { range: '5y', interval: '1wk' };
  }
}

function formatMacroValue(val, meta) {
  if (!Number.isFinite(val)) return '--';
  if (meta.unit === ' €') return formatEur(val, meta.decimals);
  return `${val.toFixed(meta.decimals).replace('.', ',')}${meta.unit}`;
}

async function fetchWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'no-store', redirect: 'follow', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRelayChart(ticker, range = '1d') {
  const cacheKey = `${ticker}_${range}`;
  if (state.relayCache[cacheKey]) {
    return state.relayCache[cacheKey];
  }
  const url = `${URL_RELAIS}?ticker=${encodeURIComponent(ticker)}&range=${encodeURIComponent(range)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) throw new Error(`Relais HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  const timestamps = result?.timestamp || [];
  const quote = result?.indicators?.quote?.[0] || {};
  const opens = quote.open || [];
  const highs = quote.high || [];
  const lows = quote.low || [];
  const closes = quote.close || [];
  const prevClose = Number(result?.meta?.chartPreviousClose ?? result?.meta?.previousClose);
  if (result?.meta) {
    if (!state.relayMeta) state.relayMeta = {};
    state.relayMeta[ticker] = result.meta;
  }
  if (range === '1d' && Number.isFinite(prevClose) && prevClose > 0) {
    if (!state.relayPrevClose) state.relayPrevClose = {};
    state.relayPrevClose[ticker] = prevClose;
  }
  const points = [];
  for (let i = 0; i < timestamps.length; i++) {
    if (Number.isFinite(closes[i])) {
      points.push({
        ts: timestamps[i],
        dateObj: new Date(timestamps[i] * 1000),
        open: Number.isFinite(opens[i]) ? opens[i] : closes[i],
        high: Number.isFinite(highs[i]) ? highs[i] : closes[i],
        low: Number.isFinite(lows[i]) ? lows[i] : closes[i],
        value: closes[i],
      });
    }
  }
  // Pour les marchés fermés le week-end (ex. Brent BZ=F), fallback automatique sur 5d si 1d vide
  if (range === '1d' && !points.length) {
    try {
      const fb = await fetchRelayChart(ticker, '5d');
      if (fb && fb.length) {
        state.relayCache[cacheKey] = fb;
        return fb;
      }
    } catch (_) {}
  }
  if (points.length) {
    state.relayCache[cacheKey] = points;
  }
  return points;
}

async function fetchMacroSeries(macroId, period) {
  const cacheKey = `${macroId}_${period}`;
  if (state.macroHistoryCache[cacheKey]) {
    return state.macroHistoryCache[cacheKey];
  }

  const meta = MACRO_META[macroId];
  let points = [];

  if (meta.coinGeckoId) {
    const days = getPeriodDays(period);
    const url = `https://api.coingecko.com/api/v3/coins/${meta.coinGeckoId}/market_chart?vs_currency=eur&days=${days}`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const json = await res.json();
    let rawPts = (json.prices || []).map(([ts, price]) => ({
      dateObj: new Date(ts),
      value: price,
    }));
    // Pour la vue 1J crypto : faire partir la courbe à minuit (00:00 heure locale)
    if (period === '1J' && rawPts.length > 2) {
      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);
      const fromMidnight = rawPts.filter((p) => p.dateObj >= midnight);
      if (fromMidnight.length >= 2) {
        points = fromMidnight;
      } else {
        points = rawPts;
      }
    } else {
      points = rawPts;
    }
  } else {
    const { range } = getYahooRangeInterval(period);
    points = await fetchRelayChart(meta.yahooSymbol, range);
  }

  if (points.length) {
    state.macroHistoryCache[cacheKey] = points;
    if (period === '1J' && (macroId === 'btc' || macroId === 'eth') && points.length >= 2) {
      const m = new Date();
      m.setHours(0, 0, 0, 0);
      if (points[0].dateObj >= m) {
        const midPrice = Number(points[0].value);
        const curPrice = Number(state.cryptoPrices[macroId]?.eur ?? points[points.length - 1].value);
        if (Number.isFinite(midPrice) && midPrice > 0 && Number.isFinite(curPrice)) {
          state.cryptoPrices[macroId].midnightEur = midPrice;
          state.cryptoPrices[macroId].changeToday = ((curPrice - midPrice) / midPrice) * 100;
        }
      }
    }
  }
  return points;
}

async function preloadMacroSparklines() {
  const targets = [
    'sp500',
    'msci',
    'eurusd',
    'us10y',
    'vix',
    'brent',
    'nikkei',
    'btc',
    'eth',
    'etf_sp5',
    'etf_500',
    'etf_cw8',
    'etf_ewld',
    'etf_dcam',
    'etf_aeem',
    'etf_gold',
  ];
  await Promise.allSettled(
    targets.map(async (id) => {
      try {
        await fetchMacroSeries(id, '1J');
      } catch (_) {
        // ignore individual sparkline error
      }
    })
  );
  if (state.rawData?.kv) {
    renderMacroWidgets(state.rawData.kv);
    if (window.lucide) window.lucide.createIcons();
  }
}

function getPortfolioHoldingsForIntraday(portfolioId) {
  const etf = state.etfSummary || [];
  const getParts = (prefix) => etf.find((e) => e.name.startsWith(prefix))?.parts || 0;

  if (portfolioId === 'david_bourse' || portfolioId === 'david_global' || portfolioId === 'total') {
    const holdings = [
      { ticker: 'SP5.PA', parts: getParts('SP500 TOT') },
      { ticker: 'EWLD.PA', parts: getParts('EWLD') },
      { ticker: 'CW8.PA', parts: getParts('CW8') },
      { ticker: 'DCAM.PA', parts: getParts('DCAM') },
      { ticker: 'AEEM.PA', parts: getParts('AEEM') },
      { ticker: 'GOLD.MI', parts: getParts('GOLD') },
    ].filter((h) => h.parts > 0);
    return holdings;
  }

  if (portfolioId === 'vero_bourse') {
    const veroTx = state.transactionsByOwner.vero || [];
    const parts500 = veroTx
      .filter((t) => t.inPortfolio && t.ticker === '500.PA' && Number.isFinite(t.nbParts))
      .reduce((s, t) => s + t.nbParts, 0);
    return parts500 > 0 ? [{ ticker: '500.PA', parts: parts500 }] : [];
  }

  if (portfolioId === 'alexis_bourse') {
    const alexisTx = state.transactionsByOwner.alexis || [];
    const parts500 = alexisTx
      .filter((t) => t.inPortfolio && t.ticker === '500.PA' && Number.isFinite(t.nbParts))
      .reduce((s, t) => s + t.nbParts, 0);
    return parts500 > 0 ? [{ ticker: '500.PA', parts: parts500 }] : [];
  }

  return [];
}

async function loadIntradayPortfolioChart(portfolio) {
  const range = state.period === '1S' ? '5d' : '1d';
  const cacheKey = `${portfolio.id}_${state.period}_${state.taxModeNet ? 'net' : 'brut'}`;
  if (state.intradayPortfolioCache[cacheKey]) return;

  // Cas spécial : David — Crypto (données en direct via CoinGecko × nombre de parts BTC/ETH)
  if (portfolio.id === 'david_crypto') {
    const cryptoTx = state.transactionsByOwner.crypto || [];
    const btcParts = cryptoTx
      .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes('BTC') && Number.isFinite(t.nbParts))
      .reduce((s, t) => s + t.nbParts, 0);
    const ethParts = cryptoTx
      .filter((t) => t.inPortfolio && t.ticker.toUpperCase().includes('ETH') && Number.isFinite(t.nbParts))
      .reduce((s, t) => s + t.nbParts, 0);

    try {
      const [btcPts, ethPts] = await Promise.all([
        fetchMacroSeries('btc', state.period),
        fetchMacroSeries('eth', state.period),
      ]);
      const validBtc = btcPts.map((p) => ({ ts: Math.floor(p.dateObj.getTime() / 1000), ...p }));
      const validEth = ethPts.map((p) => ({ ts: Math.floor(p.dateObj.getTime() / 1000), ...p }));
      const basePts = validBtc.length >= validEth.length ? validBtc : validEth;
      if (basePts.length < 2) return;

      let pB = 0;
      let pE = 0;
      const rawTotals = basePts.map((bp) => {
        while (pB + 1 < validBtc.length && validBtc[pB + 1].ts <= bp.ts) pB++;
        while (pE + 1 < validEth.length && validEth[pE + 1].ts <= bp.ts) pE++;
        const valB = validBtc.length ? validBtc[pB].value * btcParts : 0;
        const valE = validEth.length ? validEth[pE].value * ethParts : 0;
        return { dateObj: bp.dateObj, value: valB + valE };
      });

      const lastCalc = rawTotals[rawTotals.length - 1].value;
      const offset = lastCalc > 0 ? portfolio.displayVal - lastCalc : 0;
      const adjusted = rawTotals.map((pt) => ({
        dateObj: pt.dateObj,
        value: pt.value + offset,
      }));
      state.intradayPortfolioCache[cacheKey] = adjusted;

      // Mettre à jour le gain du jour depuis minuit (00:00) dans l'en-tête si vue 1J
      if (state.period === '1J' && adjusted.length >= 2 && state.selectedPortfolioId === 'david_crypto' && !state.selectedMacroId) {
        const ref00 = adjusted[0].value;
        const curVal = adjusted[adjusted.length - 1].value;
        const delta = curVal - ref00;
        const pct = ref00 > 0 ? (delta / ref00) * 100 : 0;
        const dayPill = document.getElementById('hero-day-pill');
        const dayValEl = document.getElementById('hero-day-value');
        if (dayPill && dayValEl) {
          dayPill.classList.remove('up', 'down', 'neutral');
          dayPill.classList.add(delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral');
          dayValEl.textContent = `${formatSignedEur(delta, 2)} (${formatPct(pct, 2)}) depuis 00:00`;
        }
      }

      if (state.selectedPortfolioId === 'david_crypto' && !state.selectedMacroId && (state.period === '1J' || state.period === '1S')) {
        renderMainChart(portfolio, state.rawData);
      }
    } catch (err) {
      console.warn('Intraday crypto chart failed:', err);
    }
    return;
  }

  const holdings = getPortfolioHoldingsForIntraday(portfolio.id);
  if (!holdings.length) return;

  try {
    const seriesList = await Promise.all(
      holdings.map(async (h) => {
        try {
          const pts = await fetchRelayChart(h.ticker, range);
          return { ...h, pts };
        } catch (_) {
          return { ...h, pts: [] };
        }
      })
    );

    const valid = seriesList.filter((s) => s.pts.length >= 2);
    if (!valid.length) return;

    // Utiliser l'UNION chronologique des timestamps de TOUS les ETF valides (bien plus de points !)
    const tsSet = new Map();
    valid.forEach((s) => {
      s.pts.forEach((p) => {
        if (Number.isFinite(p.ts) && !tsSet.has(p.ts)) {
          tsSet.set(p.ts, p.dateObj);
        }
      });
    });
    const basePts = Array.from(tsSet.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([ts, dateObj]) => ({ ts, dateObj }));
    const pointers = valid.map(() => 0);

    const rawTotals = basePts.map((bp) => {
      let sum = 0;
      valid.forEach((s, idx) => {
        while (pointers[idx] + 1 < s.pts.length && s.pts[pointers[idx] + 1].ts <= bp.ts) {
          pointers[idx]++;
        }
        sum += s.pts[pointers[idx]].value * s.parts;
      });
      return { dateObj: bp.dateObj, value: sum };
    });

    // Ajuster par le delta constant entre portfolio.displayVal et le dernier point calculé
    // (intègre les autres poches : monétaire, SCPI, crypto, ou fiscalité Net d'impôts)
    const lastCalc = rawTotals[rawTotals.length - 1].value;
    const offset = portfolio.displayVal - lastCalc;
    const adjusted = rawTotals.map((pt) => ({
      dateObj: pt.dateObj,
      value: pt.value + offset,
    }));

    state.intradayPortfolioCache[cacheKey] = adjusted;
    if (state.selectedPortfolioId === portfolio.id && !state.selectedMacroId && (state.period === '1J' || state.period === '1S')) {
      renderMainChart(portfolio, state.rawData);
    }
  } catch (err) {
    console.warn('Intraday portfolio chart failed:', err);
  }
}

function renderMacroHero(macroId, points) {
  const meta = MACRO_META[macroId];
  const kv = state.rawData?.kv || {};
  let currentVal = NaN;

  if (points && points.length) {
    currentVal = points[points.length - 1].value;
  } else if (macroId === 'sp500') currentVal = state.marketIndices?.sp500?.level;
  else if (macroId === 'msci') currentVal = state.marketIndices?.msci?.capMrd;
  else if (macroId === 'eurusd') currentVal = kv.MACRO_EURUSD;
  else if (macroId === 'us10y') currentVal = kv.MACRO_US10Y;
  else if (macroId === 'vix') currentVal = kv.MACRO_VIX;
  else if (macroId === 'btc') currentVal = state.cryptoPrices.btc.eur;
  else if (macroId === 'eth') currentVal = state.cryptoPrices.eth.eur;

  document.getElementById('breadcrumb-active').textContent = meta.name;
  document.getElementById('hero-title').textContent = meta.name;
  document.getElementById('hero-tag').textContent = meta.tag;
  document.getElementById('hero-subtitle').textContent = meta.subtitle;
  document.getElementById('hero-icon-badge').innerHTML = meta.iconImg
    ? `<img src="${meta.iconImg}" alt="${meta.name}" />`
    : `<i data-lucide="${meta.icon}"></i>`;
  if (window.lucide) window.lucide.createIcons();
  document.getElementById('hero-value').textContent = formatMacroValue(currentVal, meta);
  document.getElementById('hero-tax-note').classList.add('hidden');
  document.getElementById('ath-badge')?.classList.remove('hidden');
  {
    const periodOrder = ['MAX', '3ANS', '1AN', 'YTD', '6M', '3M', '1M', '1S', '1J'];
    let athVal = NaN;
    let athLabel = `ATH (${state.period})`;
    for (const pKey of periodOrder) {
      const cached = state.macroHistoryCache?.[`${macroId}_${pKey}`];
      if (Array.isArray(cached) && cached.length >= 2) {
        const mx = Math.max(...cached.map((pt) => Number(pt.high ?? pt.value)).filter((v) => Number.isFinite(v) && v > 0));
        if (Number.isFinite(mx) && mx > 0) {
          athVal = mx;
          athLabel = pKey === 'MAX' ? 'ATH' : `ATH (${pKey})`;
          break;
        }
      }
    }
    const yMeta = meta.yahooSymbol ? state.relayMeta?.[meta.yahooSymbol] : null;
    const wk52High = Number(yMeta?.fiftyTwoWeekHigh);
    if (Number.isFinite(wk52High) && wk52High > 0 && (!Number.isFinite(athVal) || wk52High > athVal)) {
      athVal = wk52High;
      athLabel = 'Plus haut 52S';
    }
    if (!Number.isFinite(athVal) && Array.isArray(points) && points.length) {
      athVal = Math.max(...points.map((pt) => Number(pt.high ?? pt.value)).filter((v) => Number.isFinite(v) && v > 0));
    }
    if (Number.isFinite(currentVal) && Number.isFinite(athVal) && currentVal > athVal) {
      athVal = currentVal;
    }
    if (Number.isFinite(athVal) && athVal > 0 && Number.isFinite(currentVal)) {
      const dec = meta.decimals ?? 2;
      const unit = meta.unit ? ` ${meta.unit.trim()}` : '';
      updateHeroAthBadge({
        ath: athVal,
        current: currentVal,
        labelPrefix: athLabel,
        fmtFn: (v) => formatMacroValue(v, meta),
        fmtDiffFn: (d) => `${d >= 0 ? '+' : ''}${d.toFixed(dec).replace('.', ',')}${unit}`,
      });
    } else {
      document.getElementById('ath-badge')?.classList.remove('at-ath');
      document.getElementById('ath-text').textContent = `Période : ${state.period}`;
    }
  }

  // Légende visuelle élégante & colorée dans le bandeau uniquement pour l'Indice VIX
  const vixChipsEl = document.getElementById('crypto-hero-chips');
  if (vixChipsEl) {
    if (macroId === 'vix') {
      const vixVal = Number(currentVal);
      const isCalm = Number.isFinite(vixVal) && vixVal < 18;
      const isTension = Number.isFinite(vixVal) && vixVal >= 18 && vixVal <= 25;
      const isPanic = Number.isFinite(vixVal) && vixVal > 25;
      const zonePill = (active, color, bg, label, sub) => `
        <span style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:11px;font-weight:${active ? '700' : '500'};border:1px solid ${active ? color : 'rgba(148,163,184,0.2)'};background:${active ? bg : 'rgba(15,20,28,0.65)'};color:${active ? color : '#94A3B8'};box-shadow:${active ? `0 0 12px ${bg}` : 'none'};">
          <span style="width:7px;height:7px;border-radius:50%;background:${color};opacity:${active ? '1' : '0.45'};"></span>
          <span>${label}</span>
          <span style="opacity:0.8;font-size:10px;">${sub}</span>
        </span>
      `;
      vixChipsEl.classList.remove('hidden');
      vixChipsEl.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
          <span style="font-size:10.5px;color:#94A3B8;">« Indice de la peur » — nervosité attendue sur le S&amp;P 500</span>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${zonePill(isCalm, '#10B981', 'rgba(16,185,129,0.16)', '< 18 Calme', 'Marché serein')}
            ${zonePill(isTension, '#F59E0B', 'rgba(245,158,11,0.16)', '18–25 Tension', 'Prudence')}
            ${zonePill(isPanic, '#EF4444', 'rgba(239,68,68,0.16)', '> 25 Panique', 'Forte volatilité')}
          </div>
        </div>
      `;
    } else {
      vixChipsEl.classList.add('hidden');
      vixChipsEl.innerHTML = '';
    }
  }

  // Masquer Plus-value latente, Capital investi (PRU) et Brut/Net sur toutes les pages Indices & Macro
  document.getElementById('hero-pv-pill')?.classList.add('hidden');
  document.getElementById('hero-pru-pill')?.classList.add('hidden');
  document.querySelector('.tax-toggle')?.classList.add('hidden');

  const dayPill = document.getElementById('hero-day-pill');
  const dayValEl = document.getElementById('hero-day-value');
  const pvPill = document.getElementById('hero-pv-pill');
  const pvValEl = document.getElementById('hero-pv-value');

  dayPill.classList.remove('up', 'down', 'neutral');
  pvPill.classList.remove('up', 'down', 'neutral');

  if (points && points.length >= 2) {
    const first = points[0].value;
    const last = points[points.length - 1].value;
    const delta = last - first;
    const pct = first !== 0 ? (delta / first) * 100 : 0;
    const cls = delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral';
    dayPill.classList.add(cls);
    dayValEl.textContent = `${delta > 0 ? '+' : ''}${formatMacroValue(delta, meta)} (${formatPct(pct, 2)})`;

    const minVal = Math.min(...points.map((p) => p.value));
    const maxVal = Math.max(...points.map((p) => p.value));
    pvPill.classList.add('neutral');
    pvValEl.textContent = `Min ${formatMacroValue(minVal, meta)} / Max ${formatMacroValue(maxVal, meta)}`;
  } else {
    dayPill.classList.add('neutral');
    dayValEl.textContent = 'Chargement...';
    pvPill.classList.add('neutral');
    pvValEl.textContent = '--';
  }

  document.getElementById('hero-pru-value').textContent = 'Indice / Marché';
}

function renderMacroChart(macroId, points) {
  if (typeof stopChartReplay === 'function') stopChartReplay(false);
  const meta = MACRO_META[macroId];
  const el = document.getElementById('main-chart');
  if (!state.charts.main) {
    state.charts.main = echarts.init(el);
  }

  if (!points || !points.length) {
    state.charts.main.clear();
    return;
  }

  const isIntraday = state.period === '1J' || state.period === '1S';
  const showBaseline = state.period === '1J' && points.length >= 2;
  const baseline = showBaseline ? points[0].value : null;
  const dates = points.map((p) =>
    state.period === '1J'
      ? p.dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : isIntraday
        ? p.dateObj.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : p.dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })
  );
  const values = points.map((p) => p.value);
  const isUp = values[values.length - 1] >= values[0];
  const lineCol = isUp ? COLORS.up : COLORS.down;
  const isCryptoMacro = macroId === 'btc' || macroId === 'eth';
  let splitRatioM = 0.5;
  let yMinM = undefined;
  let yMaxM = undefined;
  if (showBaseline) {
    const rawMin = Math.min(...values, baseline);
    const rawMax = Math.max(...values, baseline);
    const pad = (rawMax - rawMin || Math.abs(baseline) * 0.01 || 1) * 0.08;
    yMinM = rawMin - pad;
    yMaxM = rawMax + pad;
    splitRatioM = Math.min(1, Math.max(0, (yMaxM - baseline) / (yMaxM - yMinM)));
  }

  const macroOption = {
      animation: !showBaseline,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1E222A',
        borderColor: '#475569',
        textStyle: { color: '#F8FAFC', fontFamily: 'Inter, sans-serif', fontSize: 12 },
        formatter: showBaseline
          ? (params) => {
              const p = params[0];
              if (!p || p.value === null || p.value === undefined) return '';
              const delta = p.value - baseline;
              const pct = baseline !== 0 ? (delta / baseline) * 100 : 0;
              const col = delta >= 0 ? '#10B981' : '#EF4444';
              const refLabel = isCryptoMacro ? 'Minuit 00:00' : 'Clôture veille';
              return `
                <div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${p.axisValue}</div>
                <div><strong>${formatMacroValue(p.value, meta)}</strong></div>
                <div style="font-size:11.5px;color:#94A3B8;">${refLabel} : ${formatMacroValue(baseline, meta)}</div>
                <div style="font-weight:700;color:${col};margin-top:2px;">${delta >= 0 ? '+' : ''}${formatMacroValue(delta, meta)} (${formatPct(pct, 2)})</div>
              `;
            }
          : undefined,
        valueFormatter: (v) => formatMacroValue(v, meta),
      },
      legend: { show: false },
      grid: { left: 16, right: 20, top: 18, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: dates,
        axisLine: { lineStyle: { color: '#475569' } },
        axisLabel: { color: '#94A3B8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        scale: true,
        min: yMinM,
        max: yMaxM,
        splitLine: { lineStyle: { color: 'rgba(71, 85, 105, 0.35)', type: 'dashed' } },
        axisLabel: {
          color: '#94A3B8',
          fontSize: 11,
          formatter: (val) => formatMacroValue(val, meta),
        },
      },
      series: [
        {
          name: meta.name,
          type: 'line',
          smooth: showBaseline ? false : 0.2,
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: false,
          data: values,
          lineStyle: {
            width: 2.2,
            color: showBaseline
              ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: COLORS.up },
                  { offset: splitRatioM, color: COLORS.up },
                  { offset: Math.min(1, splitRatioM + 0.0001), color: COLORS.down },
                  { offset: 1, color: COLORS.down },
                ])
              : lineCol,
          },
          itemStyle: {
            color: showBaseline ? (params) => (params.value >= baseline ? COLORS.up : COLORS.down) : lineCol,
          },
          areaStyle: {
            color: showBaseline
              ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(16, 185, 129, 0.28)' },
                  { offset: splitRatioM, color: 'rgba(16, 185, 129, 0.04)' },
                  { offset: Math.min(1, splitRatioM + 0.0001), color: 'rgba(239, 68, 68, 0.04)' },
                  { offset: 1, color: 'rgba(239, 68, 68, 0.28)' },
                ])
              : new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: isUp ? 'rgba(16, 185, 129, 0.32)' : 'rgba(239, 68, 68, 0.32)' },
                  { offset: 1, color: 'rgba(30, 34, 42, 0.02)' },
                ]),
          },
        },
        ...(showBaseline
          ? [
              {
                name: isCryptoMacro ? 'Minuit 00:00' : 'Clôture veille',
                type: 'line',
                symbol: 'none',
                silent: true,
                data: dates.map(() => baseline),
                lineStyle: { type: 'dotted', color: '#94A3B8', width: 1.5 },
                endLabel: { show: false },
                markLine: {
                  silent: true,
                  symbol: 'none',
                  data: [
                    {
                      yAxis: baseline,
                      lineStyle: { type: 'dotted', color: '#94A3B8', width: 1.5 },
                      label: {
                        show: true,
                        position: 'insideEndTop',
                        formatter: () =>
                          `${isCryptoMacro ? 'Minuit 00:00' : 'Clôture veille'} · ${formatMacroValue(baseline, meta)}`,
                        color: '#F8FAFC',
                        backgroundColor: 'rgba(53, 59, 69, 0.92)',
                        borderColor: '#475569',
                        borderWidth: 1,
                        borderRadius: 4,
                        padding: [3, 7],
                        fontSize: 11,
                      },
                    },
                  ],
                },
              },
            ]
          : []),
      ],
    };
  window.__cleanMainChartOption = macroOption;
  window.__cleanMainChartKey = `${macroId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  state.charts.main.setOption(macroOption, true);

  renderMacroInsightsPanel(macroId, points);
}

function computeRsi(values, period = 14) {
  if (!values || values.length <= period) return NaN;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function injectTvWidget(containerId, scriptUrl, config) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = "";
  const wrapper = document.createElement("div");
  wrapper.className = "tradingview-widget-container";
  wrapper.style.width = "100%";
  wrapper.style.height = "100%";
  const inner = document.createElement("div");
  inner.className = "tradingview-widget-container__widget";
  inner.style.width = "100%";
  inner.style.height = "100%";
  wrapper.appendChild(inner);
  const script = document.createElement("script");
  script.type = "text/javascript";
  script.src = scriptUrl;
  script.async = true;
  script.textContent = JSON.stringify(config);
  wrapper.appendChild(script);
  el.appendChild(wrapper);
}

const TV_SYMBOL_MAP = {
  eurusd: "FX:EURUSD",
  sp500: "FOREXCOM:SPXUSD",
  msci: "EURONEXT:CW8",
  us10y: "TVC:US10Y",
  vix: "TVC:VIX",
  brent: "TVC:UKOIL",
  nikkei: "TVC:NI225",
  btc: "BINANCE:BTCEUR",
  eth: "BINANCE:ETHEUR",
  etf_sp5: "EURONEXT:SP5",
  etf_500: "EURONEXT:500",
  etf_cw8: "EURONEXT:CW8",
  etf_ewld: "EURONEXT:EWLD",
  etf_dcam: "EURONEXT:DCAM",
  etf_aeem: "EURONEXT:AEEM",
  etf_gold: "MIL:GOLD",
};

const RSS_QUERY_MAP = {
  eurusd: "EUR USD forex euro dollar",
  sp500: "S&P 500 bourse Wall Street",
  msci: "MSCI World ETF bourse",
  us10y: "taux US 10 ans Fed obligations",
  vix: "indice VIX volatilité bourse",
  brent: "cours pétrole Brent baril",
  nikkei: "Nikkei 225 bourse Tokyo Japon",
  btc: "Bitcoin BTC crypto",
  eth: "Ethereum ETH crypto",
  etf_sp5: "ETF S&P 500 bourse",
  etf_500: "ETF S&P 500 bourse",
  etf_cw8: "ETF MSCI World CW8",
  etf_ewld: "ETF MSCI World Amundi",
  etf_dcam: "ETF MSCI World Amundi DCAM",
  etf_aeem: "marchés émergents bourse ETF",
  etf_gold: "cours or lingot once",
};

function formatRelativeFr(dateObj) {
  if (!dateObj || isNaN(dateObj)) return "";
  const diffMin = Math.floor((Date.now() - dateObj.getTime()) / 60000);
  if (diffMin < 1) return "à l'instant";
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  return `il y a ${diffD} j`;
}

async function loadFrenchNewsFeed(macroId) {
  const el = document.getElementById("tv-news-widget");
  if (!el) return;
  const query = RSS_QUERY_MAP[macroId] || "bourse économie";
  state.rssCache = state.rssCache || {};
  const cached = state.rssCache[query];

  const renderItems = (items) => {
    if (!items.length) {
      el.innerHTML = `<div class="muted" style="padding:14px;font-size:12.5px;">Aucune actualité récente trouvée.</div>`;
      return;
    }
    el.innerHTML = `<div class="fr-news-list">${items
      .slice(0, 12)
      .map(
        (it) => `
      <a class="fr-news-item" href="${it.link}" target="_blank" rel="noopener noreferrer">
        <div class="fr-news-meta">
          <span class="fr-news-source">${it.source}</span>
          <span>${formatRelativeFr(it.pubDate)}</span>
        </div>
        <div class="fr-news-title">${it.title}</div>
      </a>`
      )
      .join("")}</div>`;
  };

  if (cached && cached.length) {
    renderItems(cached);
    return;
  }

  el.innerHTML = `<div class="muted" style="padding:14px;font-size:12.5px;">Chargement des actualités en français...</div>`;
  const parseRss = (xmlText) => {
    const doc = new DOMParser().parseFromString(xmlText, "text/xml");
    return Array.from(doc.querySelectorAll("item")).map((node) => {
      const rawTitle = node.querySelector("title")?.textContent || "";
      const source = node.querySelector("source")?.textContent || "Actualité";
      const cleanTitle = rawTitle.endsWith(` - ${source}`)
        ? rawTitle.slice(0, -(source.length + 3))
        : rawTitle;
      return {
        title: cleanTitle,
        link: node.querySelector("link")?.textContent || "#",
        source,
        pubDate: new Date(node.querySelector("pubDate")?.textContent || ""),
      };
    });
  };
  try {
    const metaName = MACRO_META[macroId]?.name || "";
    const candidates = [query];
    if (metaName && query !== metaName) candidates.push(`${metaName} bourse`, metaName);
    let items = [];
    for (const q of candidates) {
      const res = await fetchWithTimeout(`${URL_RELAIS}?rss=${encodeURIComponent(q)}`, 8000);
      if (!res.ok) continue;
      const found = parseRss(await res.text());
      if (found.length) {
        items = found;
        break;
      }
    }
    if (items.length) state.rssCache[query] = items;
    if (state.selectedMacroId === macroId) renderItems(items);
  } catch (err) {
    console.warn("FR RSS fetch failed:", err);
    el.innerHTML = `<div class="muted" style="padding:14px;font-size:12.5px;">Impossible de charger le flux d'actualités.</div>`;
  }
}

function renderTvAdvancedChart(macroId) {
  const tvSym = TV_SYMBOL_MAP[macroId] || MACRO_META[macroId]?.tvSymbol || "FOREXCOM:SPXUSD";
  const intervalMap = {
    "1J": "15",
    "1S": "60",
    "1M": "D",
    "3M": "D",
    "6M": "W",
    YTD: "W",
    "1Y": "W",
    "3Y": "M",
    MAX: "M",
  };
  const tvInt = intervalMap[state.period] || "D";
  const key = `${tvSym}_${tvInt}`;
  if (state.lastTvChartKey === key) return;
  state.lastTvChartKey = key;

  injectTvWidget(
    "tv-advanced-chart",
    "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
    {
      autosize: true,
      symbol: tvSym,
      interval: tvInt,
      timezone: "Europe/Paris",
      theme: "dark",
      style: "1",
      locale: "fr",
      backgroundColor: "rgba(30, 34, 42, 1)",
      gridColor: "rgba(71, 85, 105, 0.25)",
      allow_symbol_change: true,
      withdateranges: true,
      hide_side_toolbar: false,
      save_image: false,
      calendar: false,
      studies: ["STD;Bollinger_Bands"],
      support_host: "https://www.tradingview.com",
    }
  );
}

function syncChartModeVisibility() {
  const modeBtn = document.getElementById("chart-mode-btn");
  const modeLabel = document.getElementById("chart-mode-label");
  const mainChart = document.getElementById("main-chart");
  const tvChart = document.getElementById("tv-advanced-chart");
  if (!modeBtn || !mainChart || !tvChart) return;

  const isMacro = Boolean(state.selectedMacroId);
  modeBtn.classList.toggle("hidden", !isMacro);

  const showTv = isMacro && state.chartMode === "candle";
  modeBtn.classList.toggle("active", showTv);
  modeBtn.setAttribute("aria-pressed", showTv ? "true" : "false");
  if (modeLabel) {
    modeLabel.textContent = showTv ? "Revenir à la courbe" : "Chandeliers TV";
  }

  mainChart.classList.toggle("hidden", showTv);
  tvChart.classList.toggle("hidden", !showTv);

  if (showTv) {
    renderTvAdvancedChart(state.selectedMacroId);
  } else {
    setTimeout(() => state.charts.main?.resize(), 20);
  }
}

function renderMacroInsightsPanel(macroId, points) {
  const panel = document.getElementById("macro-insights-panel");
  const tabsSection = document.getElementById("portfolio-tabs-section");
  if (!panel || !tabsSection) return;

  panel.classList.remove("hidden");
  tabsSection.classList.add("hidden");

  const tvSym = TV_SYMBOL_MAP[macroId] || MACRO_META[macroId]?.tvSymbol || "FOREXCOM:SPXUSD";
  const taSymMap = {
    sp500: "AMEX:SPY",
    msci: "AMEX:URTH",
    us10y: "AMEX:TLT",
    vix: "AMEX:SPY",
    brent: "AMEX:BNO",
    nikkei: "AMEX:EWJ",
    etf_sp5: "AMEX:SPY",
    etf_cw8: "AMEX:URTH",
    etf_ewld: "AMEX:URTH",
    etf_dcam: "AMEX:URTH",
    etf_aeem: "AMEX:EEM",
    etf_gold: "AMEX:GLD",
  };
  const taProxyLabel = {
    us10y: "AMEX:TLT (miroir US10Y)",
    vix: "AMEX:SPY (miroir VIX)",
  };
  const taSym = taSymMap[macroId] || tvSym;
  const intervalMap = {
    "1J": "15m",
    "1S": "1h",
    "1M": "1D",
    "3M": "1D",
    "6M": "1W",
    YTD: "1W",
    "1Y": "1W",
    "3Y": "1M",
    MAX: "1M",
  };
  const tvInterval = intervalMap[state.period] || "1D";
  const widgetKey = `${taSym}_${tvInterval}`;

  const badge = document.getElementById("tech-signal-badge");
  if (badge) {
    badge.textContent = `${taProxyLabel[macroId] || taSym} · ${tvInterval}`;
  }

  if (state.lastTvWidgetKey !== widgetKey) {
    state.lastTvWidgetKey = widgetKey;
    injectTvWidget(
      "tv-ta-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js",
      {
        interval: tvInterval,
        width: "100%",
        isTransparent: true,
        height: "100%",
        symbol: taSym,
        showIntervalTabs: true,
        displayMode: "multiple",
        locale: "fr",
        colorTheme: "dark",
      }
    );
    loadFrenchNewsFeed(macroId);
  }

  if (!state.tvCalendarLoaded) {
    state.tvCalendarLoaded = true;
    injectTvWidget(
      "tv-calendar-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-events.js",
      {
        colorTheme: "dark",
        isTransparent: true,
        width: "100%",
        height: "100%",
        locale: "fr",
        importanceFilter: "0,1",
        countryFilter: "eu,fr,us",
      }
    );
  }

  const profCard = document.getElementById("tv-profile-card");
  const finCard = document.getElementById("tv-financials-card");
  const isStock = Boolean(MACRO_META[macroId]?.isTop10Stock);
  if (profCard) profCard.classList.toggle("hidden", !isStock);
  if (finCard) finCard.classList.toggle("hidden", !isStock);
  if (isStock && typeof window.renderNativeStockDossier === "function") {
    window.renderNativeStockDossier(macroId, tvSym, points);
  }

  const forexCard = document.getElementById("tv-forex-card");
  if (forexCard) {
    const showForex = macroId === "eurusd";
    forexCard.classList.toggle("hidden", !showForex);
    if (showForex && !state.tvForexLoaded) {
      state.tvForexLoaded = true;
      injectTvWidget(
        "tv-forex-cross-rates",
        "https://s3.tradingview.com/external-embedding/embed-widget-forex-cross-rates.js",
        {
          width: "100%",
          height: "100%",
          currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "CAD"],
          isTransparent: true,
          colorTheme: "dark",
          locale: "fr",
        }
      );
    }
  }

  if (!state.tvOverviewLoaded) {
    state.tvOverviewLoaded = true;
    injectTvWidget(
      "tv-market-overview",
      "https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js",
      {
        colorTheme: "dark",
        dateRange: "1M",
        showChart: true,
        locale: "fr",
        isTransparent: true,
        showSymbolLogo: true,
        width: "100%",
        height: "100%",
        tabs: [
          {
            title: "Indices",
            symbols: [
              { s: "FOREXCOM:SPXUSD", d: "S&P 500" },
              { s: "AMEX:URTH", d: "MSCI World" },
              { s: "NASDAQ:QQQ", d: "Nasdaq 100" },
              { s: "EURONEXT:CAC40", d: "CAC 40" },
            ],
          },
          {
            title: "Forex",
            symbols: [
              { s: "FX:EURUSD", d: "EUR/USD" },
              { s: "FX:EURGBP", d: "EUR/GBP" },
              { s: "FX:EURCHF", d: "EUR/CHF" },
              { s: "FX:EURJPY", d: "EUR/JPY" },
            ],
          },
          {
            title: "Crypto",
            symbols: [
              { s: "BINANCE:BTCEUR", d: "Bitcoin" },
              { s: "BINANCE:ETHEUR", d: "Ethereum" },
              { s: "BINANCE:SOLEUR", d: "Solana" },
              { s: "BINANCE:BNBEUR", d: "BNB" },
            ],
          },
        ],
      }
    );
  }

  const isCryptoScr = macroId === "btc" || macroId === "eth";
  const scrMarket = isCryptoScr ? "crypto" : macroId === "eurusd" ? "forex" : "america";
  if (state.lastScreenerMarket !== scrMarket) {
    state.lastScreenerMarket = scrMarket;
    const scrTitle = document.getElementById("tv-screener-title");
    if (scrTitle) {
      scrTitle.textContent = isCryptoScr
        ? "Screener Crypto en direct"
        : scrMarket === "forex"
          ? "Screener Forex en direct"
          : "Screener Actions US en direct";
    }
    injectTvWidget(
      "tv-screener-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-screener.js",
      {
        width: "100%",
        height: "100%",
        defaultColumn: "overview",
        defaultScreen: isCryptoScr ? "general" : scrMarket === "forex" ? "general" : "most_capitalized",
        market: scrMarket,
        showToolbar: true,
        colorTheme: "dark",
        locale: "fr",
        isTransparent: true,
      }
    );
  }
}

async function loadMacroChart(macroId) {
  // Si l'utilisateur clique sur S&P 500 ou MSCI World, ouvrir automatiquement l'onglet Marchés & Indices (Top 20)
  if (macroId === 'sp500' || macroId === 'msci') {
    state.marketIndices.activeIndex = macroId;
    state.activeTab = 'indices';
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const isActive = b.dataset.tab === 'indices';
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'tab-indices');
    });
    document.querySelectorAll('#indices-selector .period-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.index === macroId);
    });
    renderIndicesTab();
  }

  const cached = state.macroHistoryCache[`${macroId}_${state.period}`];
  renderMacroHero(macroId, cached || []);
  if (cached) {
    renderMacroChart(macroId, cached);
    return;
  }
  state.charts.main?.clear();
  try {
    const pts = await fetchMacroSeries(macroId, state.period);
    if (state.selectedMacroId === macroId) {
      renderMacroHero(macroId, pts);
      renderMacroChart(macroId, pts);
      if (window.lucide) window.lucide.createIcons();
    }
  } catch (err) {
    console.warn('Macro history fetch failed:', err);
    if (state.selectedMacroId === macroId) {
      state.charts.main?.clear();
      document.getElementById('hero-day-value').textContent = 'Historique indisponible';
      document.getElementById('hero-pv-value').textContent = 'Source bloquée par CORS (sans API)';
    }
  }
}

/* ==================== IMMOBILIER DAVID DETAIL PARSER & RENDER ==================== */

function parseImmoDavidRows(rows) {
  const summary = [];
  for (let r = 1; r <= Math.min(rows.length - 1, 7); r++) {
    const row = rows[r];
    if (!row) continue;
    const support = (row[2] || '').trim();
    if (!support) continue;
    const investi = parseFrenchNumber(row[3]);
    if (!Number.isFinite(investi)) continue;
    summary.push({
      support,
      isTotal: support.toUpperCase() === 'TOTAL',
      investi,
      fraisAchat: parseFrenchNumber(row[4]) || 0,
      fraisUc: parseFrenchNumber(row[5]) || 0,
      baissePart: parseFrenchNumber(row[6]) || 0,
      totBaisse: parseFrenchNumber(row[7]) || 0,
      loyers: parseFrenchNumber(row[8]) || 0,
      augPart: parseFrenchNumber(row[9]) || 0,
      totHausse: parseFrenchNumber(row[10]) || 0,
      balance: parseFrenchNumber(row[11]) || 0,
      netAvoir: parseFrenchNumber(row[12]) || 0,
    });
  }

  const moves = [];
  for (let r = 11; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    const dateLabel = (row[0] || '').trim();
    if (!dateLabel) continue;

    // SCI Capimmo (cols 4, 5), Epar Pierre (10, 11), Pierval (16, 17), Remake (22, 23)
    const netFor = (fraisIdx, loyerIdx) => {
      const f = parseFrenchNumber(row[fraisIdx]);
      const l = parseFrenchNumber(row[loyerIdx]);
      const hasVal = Number.isFinite(f) || Number.isFinite(l);
      return hasVal ? (Number.isFinite(f) ? f : 0) + (Number.isFinite(l) ? l : 0) : null;
    };

    const capimmo = netFor(4, 5);
    const epargnePierre = netFor(10, 11);
    const pierval = netFor(16, 17);
    const remake = netFor(22, 23);

    if (capimmo !== null || epargnePierre !== null || pierval !== null || remake !== null) {
      moves.push({
        dateLabel,
        capimmo,
        epargnePierre,
        pierval,
        remake,
        total: (capimmo || 0) + (epargnePierre || 0) + (pierval || 0) + (remake || 0),
      });
    }
  }

  return { summary, moves };
}

function renderImmoDavidDetail() {
  const sumTbody = document.getElementById('immo-david-summary-tbody');
  const movesTbody = document.getElementById('immo-david-moves-tbody');
  if (!sumTbody || !movesTbody) return;

  const { summary, moves } = state.immoDavidDetail;
  if (!summary.length) {
    sumTbody.innerHTML = '<tr><td colspan="11">Chargement du détail Immobilier David...</td></tr>';
  } else {
    sumTbody.innerHTML = summary
      .map((s) => {
        const balCls = s.balance >= 0 ? 'val-up' : 'val-down';
        return `
        <tr class="${s.isTotal ? 'total-row' : ''}">
          <td><strong>${s.support}</strong></td>
          <td class="num">${formatEur(s.investi, 2)}</td>
          <td class="num val-down">${formatSignedEur(s.fraisAchat, 2)}</td>
          <td class="num val-down">${formatSignedEur(s.fraisUc, 2)}</td>
          <td class="num ${s.baissePart < 0 ? 'val-down' : ''}">${formatSignedEur(s.baissePart, 2)}</td>
          <td class="num val-down">${formatSignedEur(s.totBaisse, 2)}</td>
          <td class="num val-up">${formatSignedEur(s.loyers, 2)}</td>
          <td class="num ${s.augPart > 0 ? 'val-up' : ''}">${formatSignedEur(s.augPart, 2)}</td>
          <td class="num val-up">${formatSignedEur(s.totHausse, 2)}</td>
          <td class="num ${balCls}">${formatSignedEur(s.balance, 2)}</td>
          <td class="num"><strong>${formatEur(s.netAvoir, 2)}</strong></td>
        </tr>
      `;
      })
      .join('');
  }

  if (!moves.length) {
    movesTbody.innerHTML = '<tr><td colspan="6">Aucun mouvement mensuel enregistré.</td></tr>';
  } else {
    const fmtCell = (val) => {
      if (val === null) return '<td class="num muted">—</td>';
      const cls = val > 0 ? 'val-up' : val < 0 ? 'val-down' : '';
      return `<td class="num ${cls}">${formatSignedEur(val, 2)}</td>`;
    };
    movesTbody.innerHTML = moves
      .map((m) => {
        const totCls = m.total > 0 ? 'val-up' : m.total < 0 ? 'val-down' : '';
        return `
        <tr>
          <td><strong>${m.dateLabel}</strong></td>
          ${fmtCell(m.capimmo)}
          ${fmtCell(m.epargnePierre)}
          ${fmtCell(m.pierval)}
          ${fmtCell(m.remake)}
          <td class="num ${totCls}"><strong>${formatSignedEur(m.total, 2)}</strong></td>
        </tr>
      `;
      })
      .join('');
  }
}

/* ==================== GLOBAL RENDER & DATA FETCH ==================== */

function syncInsightsCardsForPortfolio(portfolioId) {
  const scopeMap = [
    { id: 'pp-section-title', scopes: ['david_global'] },
    { id: 'annual-wrapped-card', scopes: ['david_global'] },
    { id: 'pp-heatmap-grid', scopes: ['david_global'] },
    { id: 'pro-rebalance-card', scopes: ['david_global'] },
    { id: 'pro-fees-card', scopes: ['david_global'] },
    { id: 'pro-projection-card', scopes: ['david_global'] },
    { id: 'pp-positions-donut', scopes: ['david_global'] },
    { id: 'allocation-bar-chart', scopes: ['david_global'] },

    { id: 'pro-xirr-dca-card', scopes: ['david_bourse'] },
    { id: 'pro-pv-evolution-card', scopes: ['david_bourse'] },
    { id: 'pro-benchmark-card', scopes: ['david_bourse'] },
    { id: 'pro-xray-stocks-card', scopes: ['david_bourse'] },
    { id: 'geo-donut-chart', scopes: ['david_bourse'] },

    { id: 'scpi-sim-card', scopes: ['immo_scpi'] },
    { id: 'scpi-compare-card', scopes: ['immo_scpi'] },
    { id: 'pp-rents-heatmap', scopes: ['immo_scpi'] },
    { id: 'scpi-table', scopes: ['immo_scpi'] },
    { id: 'immo-david-summary-table', scopes: ['immo_scpi'] },
  ];

  scopeMap.forEach(({ id, scopes }) => {
    const el = document.getElementById(id);
    const card = el?.classList.contains('card') ? el : el?.closest('.card');
    if (card) {
      card.classList.toggle('hidden', !scopes.includes(portfolioId));
    }
  });

  // Masquer les grilles .insights-charts-grid dont toutes les cartes enfants sont cachées
  document.querySelectorAll('#tab-insights .insights-charts-grid').forEach((grid) => {
    const cards = [...grid.children].filter((c) => c.classList.contains('card'));
    const visibleCount = cards.filter((c) => !c.classList.contains('hidden')).length;
    grid.classList.toggle('hidden', cards.length > 0 && visibleCount === 0);
    // Si 1 seule carte visible dans une grille 2 colonnes, la passer en pleine largeur
    if (visibleCount === 1) {
      grid.style.gridTemplateColumns = '1fr';
    } else {
      grid.style.gridTemplateColumns = '';
    }
  });

  // Tableau détaillé des ETF : uniquement dans David — Bourse & ETF
  const etfDetail = document.getElementById('etf-detail-card');
  if (etfDetail) {
    etfDetail.classList.toggle('hidden', portfolioId !== 'david_bourse');
  }

  // Redimensionner proprement les graphiques visibles
  setTimeout(() => {
    state.charts.geoDonut?.resize();
    state.charts.allocationBar?.resize();
    state.charts.ppDrawdown?.resize();
    state.charts.ppPositions?.resize();
    state.charts.proBenchmark?.resize();
    state.charts.proProjection?.resize();
    state.charts.pvEvo?.resize();
  }, 50);
}

function updateVisibleTabsForPortfolio(portfolioId) {
  const rules = {
    david_global: ['avoirs', 'insights', 'history'],
    david_bourse: ['avoirs', 'insights', 'transactions', 'indices'],
    david_crypto: ['avoirs', 'transactions', 'crypto-onchain'],
    immo_scpi: ['avoirs', 'insights'],
  };
  const allowed = rules[portfolioId] || rules.david_global;

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const tabId = btn.dataset.tab;
    const isAllowed = allowed.includes(tabId);
    btn.classList.toggle('hidden', !isAllowed);
    // Labels contextuels
    const labelSpan = btn.querySelector('span');
    if (labelSpan) {
      if (tabId === 'avoirs') {
        labelSpan.textContent =
          portfolioId === 'david_crypto'
            ? 'Avoirs Crypto (BTC & ETH)'
            : portfolioId === 'immo_scpi'
              ? 'SCPI Active'
              : 'Avoirs & Enveloppes';
      } else if (tabId === 'insights') {
        labelSpan.textContent =
          portfolioId === 'david_bourse'
            ? 'Analyses Bourse & ETF'
            : portfolioId === 'immo_scpi'
              ? 'Loyers & Détail SCPI'
              : 'Vision & Stratégie';
      } else if (tabId === 'transactions') {
        labelSpan.textContent = portfolioId === 'david_crypto' ? 'Achats BTC & ETH' : 'Achats par actif';
      }
    }
  });

  syncInsightsCardsForPortfolio(portfolioId);

  if (!allowed.includes(state.activeTab)) {
    state.activeTab = allowed[0];
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const isActive = b.dataset.tab === state.activeTab;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${state.activeTab}`);
    });
  }
}

function applyHeroBannerBg() {
  const heroEl = document.querySelector('.hero-header');
  if (!heroEl) return;
  let img = 'icons/themes/hero_markets.jpg?v=1';
  if (state.selectedMacroId) {
    if (state.selectedMacroId === 'btc' || state.selectedMacroId === 'eth') {
      img = 'icons/themes/hero_crypto.jpg?v=1';
    } else {
      img = 'icons/themes/hero_markets.jpg?v=1';
    }
  } else if (state.selectedPortfolioId === 'david_global') {
    img = 'icons/themes/hero_patrimoine.jpg?v=1';
  } else if (state.selectedPortfolioId === 'david_bourse') {
    img = 'icons/themes/hero_bourse.jpg?v=1';
  } else if (state.selectedPortfolioId === 'david_crypto') {
    img = 'icons/themes/hero_crypto.jpg?v=1';
  } else if (state.selectedPortfolioId === 'immo_scpi') {
    img = 'icons/themes/hero_scpi.jpg?v=1';
  }
  heroEl.classList.add('has-banner-bg');
  heroEl.style.backgroundImage = `url('${img}')`;
}

function renderAll() {
  if (!state.rawData) return;

  const portfolios = buildPortfolios(state.rawData);
  const selected = portfolios.find((p) => p.id === state.selectedPortfolioId) || portfolios[0];

  if (!state.selectedMacroId) {
    updateVisibleTabsForPortfolio(selected.id);
  }

  renderSidebarPortfolios(portfolios);
  renderMacroWidgets(state.rawData.kv);
  applyHeroBannerBg();
  if (typeof renderMorningBrief === 'function') renderMorningBrief(state.rawData, portfolios);

  syncChartModeVisibility();
  if (state.selectedMacroId) {
    document.getElementById('macro-insights-panel')?.classList.remove('hidden');
    document.getElementById('portfolio-tabs-section')?.classList.add('hidden');
    const cached = state.macroHistoryCache[`${state.selectedMacroId}_${state.period}`];
    renderMacroHero(state.selectedMacroId, cached || []);
    if (cached) renderMacroChart(state.selectedMacroId, cached);
  } else if (state.selectedSupportName && state.selectedPortfolioId === 'david_global') {
    document.getElementById('macro-insights-panel')?.classList.add('hidden');
    document.getElementById('portfolio-tabs-section')?.classList.remove('hidden');
    const expanded = expandDavidSupportsForExplorer(state.bilanPerso.david);
    const env = expanded.find((e) => e.name === state.selectedSupportName);
    if (env) {
      renderSupportHero(env);
      renderSupportChart(env);
    } else {
      renderHeroHeader(selected, state.rawData.kv);
      renderMainChart(selected, state.rawData);
    }
  } else {
    document.getElementById('macro-insights-panel')?.classList.add('hidden');
    document.getElementById('portfolio-tabs-section')?.classList.remove('hidden');
    renderHeroHeader(selected, state.rawData.kv);
    renderMainChart(selected, state.rawData);
  }

  renderEnvelopesTab(state.rawData);
  renderEtfDetailTable();
  renderInsightsTab(state.rawData);
  renderImmoDavidDetail();
  renderHistoryTab(state.rawData);
  renderTransactionsTab();
  renderIndicesTab();

  if (window.lucide) {
    window.lucide.createIcons();
  }

  scheduleAutoReplay();
}

async function fetchCryptoPrices() {
  try {
    const res = await fetch(COINGECKO_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.bitcoin) {
      state.cryptoPrices.btc = {
        ...state.cryptoPrices.btc,
        eur: json.bitcoin.eur ?? null,
        change24h: json.bitcoin.eur_24h_change ?? null,
      };
    }
    if (json.ethereum) {
      state.cryptoPrices.eth = {
        ...state.cryptoPrices.eth,
        eur: json.ethereum.eur ?? null,
        change24h: json.ethereum.eur_24h_change ?? null,
      };
    }
  } catch (err) {
    console.warn('CoinGecko fetch failed:', err);
  }
}

async function fetchCsvTextWithFallback(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (!text || !text.trim()) throw new Error('Réponse CSV vide.');
    return text;
  } catch (directErr) {
    console.warn('Fetch direct CSV échoué, tentative via proxy CORS:', directErr);
    const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
    const proxyRes = await fetch(proxyUrl, { redirect: 'follow', cache: 'no-store' });
    if (!proxyRes.ok) throw new Error(`Proxy HTTP ${proxyRes.status}`);
    const proxyText = await proxyRes.text();
    if (!proxyText || !proxyText.trim()) throw new Error('Réponse CSV proxy vide.');
    return proxyText;
  }
}

async function fetchCsvData() {
  const csvText = await fetchCsvTextWithFallback(CSV_URL);
  const results = Papa.parse(csvText, {
    header: false,
    skipEmptyLines: false,
  });
  if (!results || !results.data || !results.data.length) {
    throw new Error('Le fichier CSV retourné est vide.');
  }
  return parseCsvRows(results.data);
}

function parseMarketIndicesRows(rows) {
  const sp500 = { level: NaN, varPct: NaN, capMrd: NaN, items: [], monthlySeries: [] };
  const msci = { capMrd: NaN, items: [] };
  const em = { capMrd: NaN, items: [] };

  // Extraire la série mensuelle S&P 500 (EPA:SP5) des lignes 7..12 (cols 17..29 : Année, J..D)
  const rawMonthly = [];
  for (let r = 5; r < Math.min(rows.length, 15); r++) {
    const row = rows[r];
    if (!row) continue;
    const yr = parseInt((row[17] || '').trim(), 10);
    if (yr >= 2020 && yr <= 2030) {
      for (let m = 0; m < 12; m++) {
        const pct = parseFrenchNumber(row[18 + m]);
        if (Number.isFinite(pct)) {
          rawMonthly.push({ dateObj: new Date(yr, m, 1), pct });
        }
      }
    }
  }

  // Recherche dynamique de la ligne d'en-tête "ticker | société | nom"
  let headerIdx = -1;
  for (let r = 0; r < Math.min(rows.length, 40); r++) {
    if ((rows[r]?.[4] || '').trim() === 'ticker' && (rows[r]?.[5] || '').trim() === 'société') {
      headerIdx = r;
      break;
    }
  }
  if (headerIdx === -1) return { activeIndex: state.marketIndices.activeIndex, sp500, msci, em };

  const totRow = rows[headerIdx - 1];
  if (totRow) {
    sp500.level = parseFrenchNumber(totRow[7]);
    sp500.varPct = parseFrenchNumber(totRow[8]);
    sp500.capMrd = parseFrenchNumber(totRow[9]);
    msci.capMrd = parseFrenchNumber(totRow[18]);
    em.capMrd = parseFrenchNumber(totRow[27]);
  }

  // Reconstruire l'indice S&P 500 à partir des variations mensuelles et caler sur le niveau actuel
  if (rawMonthly.length > 0) {
    let idxVal = 100;
    const temp = rawMonthly.map((pt) => {
      idxVal = idxVal * (1 + pt.pct / 100);
      return { dateObj: pt.dateObj, value: idxVal };
    });
    const scale = Number.isFinite(sp500.level) && idxVal > 0 ? sp500.level / idxVal : 1;
    sp500.monthlySeries = temp.map((pt) => ({
      dateObj: pt.dateObj,
      value: Math.round(pt.value * scale * 100) / 100,
    }));
  }

  for (let r = headerIdx + 1; r < Math.min(rows.length, headerIdx + 110); r++) {
    const row = rows[r];
    if (!row) continue;

    // S&P 500: cols 4..11 (stop before transactions section where col[4] is TRUE/FALSE)
    const spTicker = (row[4] || '').trim();
    const spNom = (row[6] || '').trim();
    if (spTicker === 'TRUE' || spTicker === 'FALSE' || spTicker === 'VRAI' || spTicker === 'FAUX') break;
    if (spTicker && spNom && spTicker !== 'ticker' && !parseFrDate(spNom)) {
      sp500.items.push({
        ticker: spTicker,
        nom: spNom,
        valeur: parseFrenchNumber(row[7]),
        varPct: parseFrenchNumber(row[8]),
        capMrd: parseFrenchNumber(row[9]),
        poidsPct: parseFrenchNumber(row[10]),
        athPct: parseFrenchNumber(row[11]),
      });
    }

    // MSCI World: cols 12..20
    const mTicker = (row[12] || '').trim();
    const mNom = (row[14] || '').trim();
    if (mTicker && mNom && mTicker !== 'ticker') {
      msci.items.push({
        ticker: mTicker,
        nom: mNom,
        valeur: parseFrenchNumber(row[16]),
        varPct: parseFrenchNumber(row[17]),
        capMrd: parseFrenchNumber(row[18]),
        poidsPct: parseFrenchNumber(row[19]),
        athPct: parseFrenchNumber(row[20]),
      });
    }

    // Émergents: cols 21..29
    const eTicker = (row[21] || '').trim();
    const eNom = (row[23] || '').trim();
    if (eTicker && eNom && eTicker !== 'ticker') {
      em.items.push({
        ticker: eTicker,
        nom: eNom,
        valeur: parseFrenchNumber(row[25]),
        varPct: parseFrenchNumber(row[26]),
        capMrd: parseFrenchNumber(row[27]),
        poidsPct: parseFrenchNumber(row[28]),
        athPct: parseFrenchNumber(row[29]),
      });
    }
  }

  return { activeIndex: state.marketIndices.activeIndex, sp500, msci, em };
}

function renderIndicesTab() {
  renderTvHeatmap(state.lastHeatmapType || "stock");
  const summaryGrid = document.getElementById('indices-summary-grid');
  const tbody = document.getElementById('indices-tbody');
  const titleEl = document.getElementById('indices-table-title');
  if (!summaryGrid || !tbody) return;

  const { sp500, msci, em, activeIndex } = state.marketIndices;

  const cards = [
    {
      id: 'sp500',
      flag: '🇺🇸',
      name: 'S&P 500',
      sub: '500 plus grandes valeurs US',
      val: Number.isFinite(sp500.level) ? `${sp500.level.toFixed(2).replace('.', ',')} pts` : '--',
      varPct: sp500.varPct,
      cap: sp500.capMrd,
      count: sp500.items.length,
    },
    {
      id: 'msci',
      flag: '🌍',
      name: 'MSCI World',
      sub: 'Marchés développés mondiaux',
      val: Number.isFinite(msci.capMrd) ? `${Math.round(msci.capMrd).toLocaleString('fr-FR')} Mrd $` : '--',
      varPct: NaN,
      cap: msci.capMrd,
      count: msci.items.length,
    },
    {
      id: 'em',
      flag: '🌏',
      name: 'Marchés Émergents',
      sub: 'Asie, LatAm, Moyen-Orient',
      val: Number.isFinite(em.capMrd) ? `${Math.round(em.capMrd).toLocaleString('fr-FR')} Mrd $` : '--',
      varPct: NaN,
      cap: em.capMrd,
      count: em.items.length,
    },
  ];

  summaryGrid.innerHTML = cards
    .map((c) => {
      const varCls = Number.isFinite(c.varPct) ? (c.varPct >= 0 ? 'up' : 'down') : '';
      return `
      <article class="envelope-card" style="cursor:pointer;${c.id === activeIndex ? 'border-color:var(--color-accent);' : ''}" data-idx-card="${c.id}">
        <div class="envelope-header">
          <div class="envelope-id">
            <div class="envelope-logo"><span>${c.flag}</span></div>
            <div>
              <span class="envelope-name">${c.name}</span>
              <span class="envelope-provider">${c.sub}</span>
            </div>
          </div>
          <span class="envelope-badge">${c.count} valeurs</span>
        </div>
        <div class="envelope-metrics">
          <div>
            <span class="env-metric-label">Niveau / Cap.</span>
            <span class="env-metric-val tabular-nums">${c.val}</span>
          </div>
          <div>
            <span class="env-metric-label">${Number.isFinite(c.varPct) ? 'Var. Jour' : 'Capitalisation'}</span>
            <span class="env-metric-val ${varCls} tabular-nums">
              ${Number.isFinite(c.varPct) ? formatPct(c.varPct, 2) : Number.isFinite(c.cap) ? `${Math.round(c.cap).toLocaleString('fr-FR')} Mrd` : '--'}
            </span>
          </div>
        </div>
      </article>
    `;
    })
    .join('');

  summaryGrid.querySelectorAll('[data-idx-card]').forEach((card) => {
    card.addEventListener('click', () => {
      state.marketIndices.activeIndex = card.dataset.idxCard;
      document.querySelectorAll('#indices-selector .period-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.index === state.marketIndices.activeIndex);
      });
      renderIndicesTab();
    });
  });

  const labelMap = {
    sp500: 'Top 20 entreprises — S&P 500',
    msci: 'Top 20 entreprises — MSCI World',
    em: 'Top 20 entreprises — Marchés Émergents',
  };
  if (titleEl) titleEl.textContent = labelMap[activeIndex] || 'Principales valeurs';

  const list = [...(state.marketIndices[activeIndex]?.items || [])]
    .sort((a, b) => (Number.isFinite(b.capMrd) ? b.capMrd : -1) - (Number.isFinite(a.capMrd) ? a.capMrd : -1))
    .slice(0, 20);
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="8">Chargement des valeurs...</td></tr>';
    return;
  }

  tbody.innerHTML = list
    .map((item, i) => {
      const varCls = Number.isFinite(item.varPct) ? (item.varPct >= 0 ? 'val-up' : 'val-down') : '';
      const athCls = Number.isFinite(item.athPct) ? (item.athPct >= 0 ? 'val-up' : 'val-down') : '';
      return `
      <tr>
        <td class="muted">${i + 1}</td>
        <td><span class="ticker-badge">${item.ticker}</span></td>
        <td><strong>${item.nom}</strong></td>
        <td class="num">${Number.isFinite(item.valeur) ? item.valeur.toLocaleString('fr-FR') : '—'}</td>
        <td class="num ${varCls}">${Number.isFinite(item.varPct) ? formatPct(item.varPct, 2) : '—'}</td>
        <td class="num">${Number.isFinite(item.capMrd) ? `${Math.round(item.capMrd).toLocaleString('fr-FR')} Mrd` : '—'}</td>
        <td class="num">${Number.isFinite(item.poidsPct) ? `${item.poidsPct.toFixed(2).replace('.', ',')} %` : '—'}</td>
        <td class="num ${athCls}">${Number.isFinite(item.athPct) ? formatPct(item.athPct, 2) : '—'}</td>
      </tr>
    `;
    })
    .join('');
}

/* ==================== BILAN PERSO (gid=0) PARSER ==================== */

function getSupportVisuals(name) {
  const low = name.toLowerCase();
  if (low.includes('pea') && !low.includes('pme')) {
    return { favicon: 'icons/Fortuneo.jpg', emoji: '📈' };
  }
  if (low.includes('spirit') || low.includes('avenir') || low.includes('per')) {
    return { favicon: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64', emoji: '🏛️' };
  }
  if (low.includes('chèque') || low.includes('courant')) {
    return { favicon: 'icons/HelloBank.jpg', emoji: '💳' };
  }
  if (low.includes('livret') || low.includes('ldds')) return { emoji: '💶' };
  if (low.includes('visa') || low.includes('mastercard') || low.includes('liquide')) {
    return { emoji: '💳' };
  }
  if (low.includes('exchange') || low.includes('crypto')) return { favicon: 'icons/Bitvavo.jpg', emoji: '₿' };
  if (low.includes('cto')) return { favicon: 'icons/gold.jpg', emoji: '🪙' };
  if (low.includes('remake')) return { favicon: 'icons/remakelive.jpg', emoji: '🏢' };
  return { emoji: '🏦' };
}

function parseFrMonthHeader(str) {
  if (!str) return null;
  const cleaned = String(str).toLowerCase().replace(/\./g, '').trim();
  const months = {
    jan: 0, janv: 0, janvier: 0,
    fev: 1, fév: 1, fevr: 1, février: 1, fevrier: 1,
    mar: 2, mars: 2,
    avr: 3, avril: 3,
    mai: 4,
    jun: 5, juin: 5,
    jul: 6, juil: 6, juill: 6, juillet: 6,
    aou: 7, aout: 7, août: 7,
    sep: 8, sept: 8, septembre: 8,
    oct: 9, octobre: 9,
    nov: 10, novembre: 10,
    dec: 11, déc: 11, décembre: 11, decembre: 11,
  };
  const m = cleaned.match(/^([a-zàâéèêëîïôùûç]+)\s+(\d{2,4})$/);
  if (!m) return null;
  const monthIdx = months[m[1]];
  if (monthIdx === undefined) return null;
  let year = parseInt(m[2], 10);
  if (year < 100) year += 2000;
  return new Date(year, monthIdx, 1);
}

function parseBilanPersoRows(rows) {
  const headerRow = rows[0] || [];
  const monthCols = [];
  for (let c = 11; c < headerRow.length; c++) {
    const label = (headerRow[c] || '').trim();
    const dateObj = parseFrMonthHeader(label);
    if (dateObj) {
      monthCols.push({ idx: c, label, dateObj });
    }
  }
  const monthLabel = monthCols[0]?.label || (headerRow[11] || '').trim();
  const david = [];
  const alexis = [];
  let section = 'david';
  let current = null;

  const extractRowHistory = (row) =>
    monthCols
      .map((mc) => {
        const v = parseFrenchNumber(row[mc.idx]);
        return Number.isFinite(v) ? { label: mc.label, dateObj: mc.dateObj, value: v } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.dateObj - b.dateObj);

  const flushCurrent = () => {
    if (!current) return;
    if (current.net === null && current.brut > 0) {
      current.net = current.brut;
    }
    // Pour Livret A / monétaire sans imposition PV, la valeur brute = valeur nette (hors provision prev.)
    if (current.tax === 0 && current.net !== null && current.name.toLowerCase().includes('livret')) {
      current.brut = current.net;
    } else if (current.brut === 0 && current.net !== null && current.net > 0) {
      current.brut = current.net + current.tax;
    }
    if (current.net !== null && (current.net > 0 || current.brut > 0)) {
      const target = section === 'alexis' ? alexis : david;
      const toSortedHist = (map) =>
        monthCols
          .map((mc) => (map[mc.label] !== undefined ? { label: mc.label, dateObj: mc.dateObj, value: map[mc.label] } : null))
          .filter(Boolean)
          .sort((a, b) => a.dateObj - b.dateObj);
      target.push({
        ...current,
        benHistory: toSortedHist(current.benHistoryMap || {}),
        taxHistory: toSortedHist(current.taxHistoryMap || {}),
        history: current.netHistory.length ? current.netHistory : current.brutHistory,
        detail: current.details.slice(0, 2).join(' • '),
      });
    }
    current = null;
  };

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;

    const col0 = (row[0] || '').trim();
    const col1 = (row[1] || '').trim().replace(/\s+/g, ' ');
    const col3 = (row[3] || '').trim();
    const col4 = (row[4] || '').trim().replace(/\s+/g, ' ');
    const col9 = (row[9] || '').trim().toLowerCase();
    const val11 = parseFrenchNumber(row[11]);

    if (col0.toUpperCase() === 'BILAN') {
      flushCurrent();
      section = 'bilan';
      continue;
    }
    if (col0.toUpperCase() === 'ALEXIS') {
      flushCurrent();
      section = 'alexis';
      continue;
    }
    if (section === 'bilan') continue;

    if (col1) {
      flushCurrent();
      const vis = getSupportVisuals(col1);
      const rowHist = extractRowHistory(row);
      current = {
        name: col1,
        category: col3 || 'Épargne',
        details: col4 ? [col4.slice(0, 42)] : [],
        subLines: [],
        brut: col9 === 'brut' && Number.isFinite(val11) ? val11 : 0,
        net: col9.startsWith('net') && Number.isFinite(val11) ? val11 : null,
        netHistory: col9.startsWith('net') ? rowHist : [],
        brutHistory: rowHist,
        ben: 0,
        tax: 0,
        benHistoryMap: {},
        taxHistoryMap: {},
        ...vis,
      };
      if (col9 === 'brut' && Number.isFinite(val11) && val11 > 0) {
        current.subLines.push({
          catKey: normalizeCategoryKey(col3, `${col1} ${col4}`),
          label: col4 ? col4.slice(0, 32) : col1,
          value: val11,
          history: rowHist,
        });
      }
      if (!col9 && Number.isFinite(val11)) {
        current.brut = val11;
      }
      continue;
    }

    if (!current) continue;

    if (col4 && current.details.length < 3) {
      current.details.push(col4.slice(0, 42));
    }

    if (col9.startsWith('net') || (!col9 && current.name.toLowerCase().includes('cto') && Number.isFinite(val11))) {
      const h = extractRowHistory(row);
      if (h.length) current.netHistory = h;
    }

    if (Number.isFinite(val11)) {
      if (col9 === 'brut') {
        current.brut += val11;
        if (val11 > 0 && (col3 || col4)) {
          current.subLines.push({
            catKey: normalizeCategoryKey(col3, `${current.name} ${col4}`),
            label: col4 ? col4.slice(0, 32) : current.name,
            value: val11,
            history: extractRowHistory(row),
          });
        }
      } else if (col9.startsWith('net')) {
        current.net = val11;
      } else if (col9.startsWith('ben')) {
        current.ben += val11;
        monthCols.forEach((mc) => {
          const mv = parseFrenchNumber(row[mc.idx]);
          if (Number.isFinite(mv)) {
            current.benHistoryMap[mc.label] = (current.benHistoryMap[mc.label] || 0) + mv;
          }
        });
      } else if (col9.includes('%')) {
        current.tax += Math.abs(val11);
        monthCols.forEach((mc) => {
          const mv = parseFrenchNumber(row[mc.idx]);
          if (Number.isFinite(mv)) {
            current.taxHistoryMap[mc.label] = (current.taxHistoryMap[mc.label] || 0) + Math.abs(mv);
          }
        });
      }
    }
  }

  flushCurrent();
  return { david, alexis, monthLabel };
}

async function fetchBilanPerso() {
  try {
    const csvText = await fetchCsvTextWithFallback(BILAN_PERSO_CSV_URL);
    const results = Papa.parse(csvText, { header: false, skipEmptyLines: false });
    if (results && results.data && results.data.length) {
      state.bilanPerso = parseBilanPersoRows(results.data);
    }
  } catch (err) {
    console.warn('Bilan Perso (gid=0) fetch failed:', err);
  }
}

function parseEtfSummaryRows(rows) {
  // Trouver la ligne d'en-tête contenant "SP5 Av" et "EWLD"
  let headerIdx = -1;
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    if ((rows[r]?.[5] || '').trim() === 'SP5 Av' && (rows[r]?.[8] || '').trim() === 'EWLD') {
      headerIdx = r;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const cols = [
    { idx: 5, name: 'SP5 Av (S&P 500 AV)', tag: 'Linxea AV' },
    { idx: 6, name: 'SP5 PER (S&P 500 PER)', tag: 'Linxea PER' },
    { idx: 7, name: 'SP500 TOT', tag: 'Total S&P 500', isTotal: true },
    { idx: 8, name: 'EWLD (MSCI World)', tag: 'PEA' },
    { idx: 9, name: 'CW8 (MSCI World)', tag: 'PEA' },
    { idx: 10, name: 'DCAM (MSCI World)', tag: 'PEA' },
    { idx: 11, name: 'MSCI W TOT', tag: 'Total World', isTotal: true },
    { idx: 12, name: 'AEEM (Émergents)', tag: 'AV Spirit 2' },
    { idx: 13, name: 'GOLD (Or)', tag: 'CTO' },
  ];

  const rowByLabel = {};
  for (let r = headerIdx + 1; r < Math.min(rows.length, headerIdx + 20); r++) {
    const label = (rows[r]?.[4] || '').trim().toLowerCase();
    if (label) rowByLabel[label] = rows[r];
  }

  const getNum = (label, colIdx) => {
    const row = rowByLabel[label];
    return row ? parseFrenchNumber(row[colIdx]) : NaN;
  };

  return cols.map((c) => ({
    name: c.name,
    tag: c.tag,
    isTotal: !!c.isTotal,
    total: getNum('total', c.idx),
    pv: getNum('plus value', c.idx),
    pvPct: getNum('%', c.idx),
    gainJ: getNum('gain j', c.idx),
    pru: getNum('pru', c.idx),
    prm: getNum('prm', c.idx),
    parts: getNum('parts', c.idx),
    cours: getNum('valeur', c.idx),
    ath: getNum('ath', c.idx),
  }));
}

function renderEtfDetailTable() {
  const card = document.getElementById('etf-detail-card');
  const tbody = document.getElementById('etf-detail-tbody');
  if (!card || !tbody) return;

  const show =
    state.selectedPortfolioId === 'david_bourse' ||
    state.selectedPortfolioId === 'david_global' ||
    state.selectedPortfolioId === 'total';
  card.classList.toggle('hidden', !show);
  if (!show) return;

  if (!state.etfSummary.length) {
    tbody.innerHTML = '<tr><td colspan="10">Chargement des ETFs...</td></tr>';
    return;
  }

  tbody.innerHTML = state.etfSummary
    .map((e) => {
      const pvCls = Number.isFinite(e.pv) ? (e.pv >= 0 ? 'val-up' : 'val-down') : '';
      const dayCls = Number.isFinite(e.gainJ) ? (e.gainJ >= 0 ? 'val-up' : 'val-down') : '';
      const athCls = Number.isFinite(e.ath) ? (e.ath >= 0 ? 'val-up' : 'val-down') : '';
      return `
      <tr class="${e.isTotal ? 'total-row' : ''}">
        <td><strong>${e.name}</strong> <span class="envelope-badge" style="margin-left:6px;">${e.tag}</span></td>
        <td class="num">${Number.isFinite(e.parts) ? e.parts.toFixed(2).replace('.', ',') : '—'}</td>
        <td class="num">${Number.isFinite(e.cours) ? formatEur(e.cours, 2) : '—'}</td>
        <td class="num">${Number.isFinite(e.prm) ? formatEur(e.prm, 2) : '—'}</td>
        <td class="num">${Number.isFinite(e.pru) ? formatEur(e.pru, 0) : '—'}</td>
        <td class="num"><strong>${Number.isFinite(e.total) ? formatEur(e.total, 0) : '—'}</strong></td>
        <td class="num ${pvCls}">${Number.isFinite(e.pv) ? formatSignedEur(e.pv, 0) : '—'}</td>
        <td class="num ${pvCls}">${Number.isFinite(e.pvPct) ? formatPct(e.pvPct, 2) : '—'}</td>
        <td class="num ${dayCls}">${Number.isFinite(e.gainJ) ? formatSignedEur(e.gainJ, 0) : '—'}</td>
        <td class="num ${athCls}">${Number.isFinite(e.ath) ? formatPct(e.ath, 2) : '—'}</td>
      </tr>
    `;
    })
    .join('');
}

function parseCryptoSummaryRows(rows) {
  let headerIdx = -1;
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    if ((rows[r]?.[5] || '').trim().toUpperCase() === 'ETH' && (rows[r]?.[6] || '').trim().toUpperCase() === 'BTC') {
      headerIdx = r;
      break;
    }
  }
  if (headerIdx === -1) return { btc: null, eth: null };

  const byLabel = {};
  for (let r = headerIdx + 1; r < Math.min(rows.length, headerIdx + 10); r++) {
    const label = (rows[r]?.[4] || '').trim().toLowerCase();
    if (label) byLabel[label] = rows[r];
  }
  const get = (label, colIdx) => (byLabel[label] ? parseFrenchNumber(byLabel[label][colIdx]) : NaN);

  return {
    eth: {
      val: get('val', 5),
      gainJ: get('gain j', 5),
      gainT: get('gain t', 5),
      pru: get('pru', 5),
      prm: get('prm', 5),
      q: get('q', 5),
    },
    btc: {
      val: get('val', 6),
      gainJ: get('gain j', 6),
      gainT: get('gain t', 6),
      pru: get('pru', 6),
      prm: get('prm', 6),
      q: get('q', 6),
    },
  };
}

async function fetchAllTransactionsData() {
  await Promise.all(
    Object.entries(TRANSACTIONS_URLS).map(async ([owner, url]) => {
      try {
        const csvText = await fetchCsvTextWithFallback(url);
        const results = Papa.parse(csvText, { header: false, skipEmptyLines: false });
        if (results && results.data && results.data.length) {
          state.transactionsByOwner[owner] = parseTransactionsRows(results.data);
          if (owner === 'david') {
            state.marketIndices = parseMarketIndicesRows(results.data);
            state.etfSummary = parseEtfSummaryRows(results.data);
          } else if (owner === 'crypto') {
            state.cryptoSummary = parseCryptoSummaryRows(results.data);
          }
        }
      } catch (err) {
        console.warn(`Transactions CSV (${owner}) fetch failed:`, err);
      }
    })
  );
}

async function fetchImmoDavidDetail() {
  try {
    const csvText = await fetchCsvTextWithFallback(IMMO_DAVID_CSV_URL);
    const results = Papa.parse(csvText, { header: false, skipEmptyLines: false });
    if (results && results.data && results.data.length) {
      state.immoDavidDetail = parseImmoDavidRows(results.data);
    }
  } catch (err) {
    console.warn('Immo David CSV fetch failed:', err);
  }
}

async function refreshAllData() {
  const refreshBtn = document.getElementById('refresh-btn');
  const syncDot = document.getElementById('sync-dot');
  const lastUpdatedText = document.getElementById('last-updated-text');
  const errorBanner = document.getElementById('error-banner');

  refreshBtn.classList.add('spinning');
  syncDot.className = 'sync-dot loading';
  lastUpdatedText.textContent = 'Actualisation...';

  try {
    state.macroHistoryCache = {};
    state.relayCache = {};
    state.intradayPortfolioCache = {};
    const [csvData] = await Promise.all([
      fetchCsvData(),
      fetchBilanPerso(),
      fetchAllTransactionsData(),
      fetchImmoDavidDetail(),
      fetchCryptoPrices(),
    ]);
    state.rawData = csvData;
    state.lastUpdated = new Date();
    errorBanner.classList.add('hidden');
    syncDot.className = 'sync-dot';
    lastUpdatedText.textContent = `MàJ ${state.lastUpdated.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    renderAll();
    preloadMacroSparklines();
  } catch (err) {
    console.error('Data refresh error:', err);
    syncDot.className = 'sync-dot error';
    lastUpdatedText.textContent = 'Erreur de synchro';
    document.getElementById('error-message').textContent =
      'Impossible de charger le flux Google Sheets. Vérifiez votre connexion ou réessayez.';
    errorBanner.classList.remove('hidden');
  } finally {
    refreshBtn.classList.remove('spinning');
  }
}

/* ==================== UI EVENTS & INITIALIZATION ==================== */

function openMobileSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').classList.add('visible');
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('visible');
}

function bindEvents() {
  // Mobile sidebar
  document.getElementById('sidebar-open-btn').addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

  // Manual refresh
  document.getElementById('refresh-btn').addEventListener('click', refreshAllData);

  // Brut / Net toggle
  document.getElementById('tax-mode-switch').addEventListener('change', (e) => {
    state.taxModeNet = e.target.checked;
    renderAll();
  });

  // Period buttons
  document.querySelectorAll('.period-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.period-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.period = btn.dataset.period;
      if (state.selectedMacroId) {
        loadMacroChart(state.selectedMacroId);
      } else {
        renderAll();
      }
    });
  });

  // Chart mode toggle (Courbe / Chandeliers TradingView)
  document.getElementById("chart-mode-btn")?.addEventListener("click", () => {
    state.chartMode = state.chartMode === "candle" ? "line" : "candle";
    syncChartModeVisibility();
    if (state.chartMode === "line" && state.selectedMacroId) {
      const cached = state.macroHistoryCache[`${state.selectedMacroId}_${state.period}`];
      if (cached) renderMacroChart(state.selectedMacroId, cached);
    }
  });

  // Compare PRU button
  const compareBtn = document.getElementById('compare-pru-btn');
  compareBtn.addEventListener('click', () => {
    state.comparePru = !state.comparePru;
    compareBtn.classList.toggle('active', state.comparePru);
    compareBtn.setAttribute('aria-pressed', state.comparePru ? 'true' : 'false');
    renderAll();
  });

  // Portfolio Performance scope selector (Global / Classe / Enveloppe)
  document.getElementById("pp-scope-select")?.addEventListener("change", (e) => {
    state.ppScope = e.target.value;
    if (state.rawData) renderPortfolioPerformanceWidgets(state.rawData);
  });

  // Privacy mode toggle (persisted)
  initPrivacyMode();

  // App-wide fullscreen button
  initAppFullscreen();

  // Command palette (Cmd + K)
  initCommandPalette();

  // Collapsible left sidebar (desktop & iPad)
  initSidebarCollapse();

  // Guide Académie modal + SCPI simulator + Light/Dark theme + LIVE Wall
  initGuideAcademy();
  initScpiSimulator();
  initThemeToggle();
  initTop10Sidebar();
  initLiveWall();
  document.getElementById("pv-scope-select")?.addEventListener("change", () => {
    renderPvEvolutionChart();
  });

  // Chart Replay button
  document.getElementById("chart-replay-btn")?.addEventListener("click", () => {
    toggleChartReplay();
  });

  // Benchmark range buttons
  document.querySelectorAll("[data-bench-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-bench-range]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.benchRange = btn.getAttribute("data-bench-range") || "1y";
      if (state.rawData) renderProBenchmark(state.rawData);
    });
  });

  // Rebalancer controls
  document.getElementById("rebal-dca-input")?.addEventListener("input", () => {
    if (state.rawData) renderProRebalancer(state.rawData);
  });
  document.getElementById("rebal-reset-btn")?.addEventListener("click", () => {
    try { localStorage.removeItem("patrimoine_rebal_targets"); } catch (_) {}
    if (state.rawData) renderProRebalancer(state.rawData);
  });

  // Projection sliders
  ["proj-dca", "proj-rate", "proj-years"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      if (state.rawData) renderProProjection(state.rawData);
    });
  });

  // Asset class filter
  document.getElementById('asset-class-filter').addEventListener('change', (e) => {
    state.assetFilter = e.target.value;
    renderAll();
  });

  // Transactions filters
  document.getElementById('tx-owner-filter')?.addEventListener('change', (e) => {
    state.txFilters.owner = e.target.value;
    state.txFilters.asset = 'ALL';
    state.txFilters.org = 'ALL';
    renderTransactionsTab();
  });
  document.getElementById('tx-asset-filter')?.addEventListener('change', (e) => {
    state.txFilters.asset = e.target.value;
    renderTransactionsTab();
  });
  document.getElementById('tx-org-filter')?.addEventListener('change', (e) => {
    state.txFilters.org = e.target.value;
    renderTransactionsTab();
  });
  document.getElementById('tx-in-portfolio-only')?.addEventListener('change', (e) => {
    state.txFilters.inPortfolioOnly = e.target.checked;
    renderTransactionsTab();
  });

  // Heatmap switcher (S&P 500 / Crypto)
  document.querySelectorAll("#heatmap-selector .period-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#heatmap-selector .period-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTvHeatmap(btn.dataset.heatmap);
    });
  });

  // Market indices switcher
  document.querySelectorAll('#indices-selector .period-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#indices-selector .period-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.marketIndices.activeIndex = btn.dataset.index;
      renderIndicesTab();
    });
  });

  // Sub-tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      state.activeTab = target;
      if (target === "indices") renderTvHeatmap(state.lastHeatmapType || "stock");
      if (target === "crypto-onchain") loadAndRenderCryptoOnchain();

      document.querySelectorAll('.tab-btn').forEach((b) => {
        const isActive = b.dataset.tab === target;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });

      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${target}`);
      });

      // Resize charts when tab becomes visible
      setTimeout(() => {
        if (!state.selectedMacroId) syncInsightsCardsForPortfolio(state.selectedPortfolioId);
        state.charts.geoDonut?.resize();
        state.charts.allocationBar?.resize();
        state.charts.sunburst?.resize();
        state.charts.ppDrawdown?.resize();
        state.charts.ppPositions?.resize();
        state.charts.proBenchmark?.resize();
        state.charts.proProjection?.resize();
      }, 40);
    });
  });

  // Responsive chart resize
  window.addEventListener('resize', () => {
    state.charts.main?.resize();
    state.charts.geoDonut?.resize();
    state.charts.allocationBar?.resize();
    state.charts.sunburst?.resize();
    state.charts.techGauge?.resize();
    state.charts.ppDrawdown?.resize();
    state.charts.ppPositions?.resize();
    state.charts.proBenchmark?.resize();
    state.charts.proProjection?.resize();
    state.charts.pvEvo?.resize();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) {
    window.lucide.createIcons();
  }
  bindEvents();
  initTvTickerTape();
  attachFullscreenButtons();
  refreshAllData();
  state.refreshTimer = setInterval(refreshAllData, REFRESH_INTERVAL_MS);
});


function renderTvHeatmap(type = "stock") {
  if (state.lastHeatmapType === type && document.getElementById("tv-heatmap-widget")?.children.length) return;
  state.lastHeatmapType = type;
  if (type === "etf") {
    injectTvWidget(
      "tv-heatmap-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-etf-heatmap.js",
      {
        dataSource: "AllUSEtf",
        blockSize: "volume",
        blockColor: "change",
        grouping: "asset_class",
        locale: "fr",
        symbolUrl: "",
        colorTheme: "dark",
        hasTopBar: false,
        isDataSetEnabled: false,
        isZoomEnabled: true,
        hasSymbolTooltip: true,
        isMonoSize: false,
        width: "100%",
        height: "100%",
      }
    );
  } else if (type === "forex") {
    injectTvWidget(
      "tv-heatmap-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-forex-heat-map.js",
      {
        width: "100%",
        height: "100%",
        currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD", "NZD"],
        isTransparent: true,
        colorTheme: "dark",
        locale: "fr",
      }
    );
  } else if (type === "crypto") {
    injectTvWidget(
      "tv-heatmap-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-crypto-coins-heatmap.js",
      {
        dataSource: "Crypto",
        blockSize: "market_cap_calc",
        blockColor: "change",
        locale: "fr",
        symbolUrl: "",
        colorTheme: "dark",
        hasTopBar: false,
        isDataSetEnabled: false,
        isZoomEnabled: true,
        hasSymbolTooltip: true,
        isMonoSize: false,
        width: "100%",
        height: "100%",
      }
    );
  } else {
    injectTvWidget(
      "tv-heatmap-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-stock-heatmap.js",
      {
        exchanges: [],
        dataSource: "SPX500",
        grouping: "sector",
        blockSize: "market_cap_basic",
        blockColor: "change",
        locale: "fr",
        symbolUrl: "",
        colorTheme: "dark",
        hasTopBar: false,
        isDataSetEnabled: false,
        isZoomEnabled: true,
        hasSymbolTooltip: true,
        isMonoSize: false,
        width: "100%",
        height: "100%",
      }
    );
  }
}

function initTvTickerTape() {
  if (state.tvTickerLoaded) return;
  state.tvTickerLoaded = true;
  injectTvWidget(
    "tv-ticker-tape",
    "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js",
    {
      symbols: [
        { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
        { proName: "FX:EURUSD", title: "EUR/USD" },
        { proName: "NASDAQ:QQQ", title: "Nasdaq 100" },
        { proName: "FX:EURGBP", title: "EUR/GBP" },
        { proName: "BINANCE:BTCEUR", title: "Bitcoin" },
        { proName: "BINANCE:ETHEUR", title: "Ethereum" },
        { proName: "AMEX:GLD", title: "Or (GLD)" },
        { proName: "AMEX:URTH", title: "MSCI World" },
      ],
      showSymbolLogo: true,
      isTransparent: true,
      displayMode: "regular",
      colorTheme: "dark",
      locale: "fr",
    }
  );
}

function openCompanyModal(rawTicker, companyName) {
  const modal = document.getElementById("company-modal");
  const backdrop = document.getElementById("company-modal-backdrop");
  const titleEl = document.getElementById("company-modal-title");
  if (!modal || !backdrop) return;

  let tvSym = String(rawTicker || "").replace(/\s+/g, "");
  if (tvSym.startsWith("EPA:")) tvSym = "EURONEXT:" + tvSym.slice(4);
  else if (tvSym.startsWith("HKG:")) tvSym = "HKEX:" + tvSym.slice(4);
  else if (tvSym.startsWith("TYO:")) tvSym = "TSE:" + tvSym.slice(4);

  if (titleEl) titleEl.textContent = `${companyName} (${tvSym})`;
  modal.classList.remove("hidden");
  backdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  injectTvWidget(
    "tv-company-profile",
    "https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js",
    {
      width: "100%",
      height: "100%",
      isTransparent: true,
      colorTheme: "dark",
      symbol: tvSym,
      locale: "fr",
    }
  );
  injectTvWidget(
    "tv-company-financials",
    "https://s3.tradingview.com/external-embedding/embed-widget-financials.js",
    {
      isTransparent: true,
      largeChartUrl: "",
      displayMode: "regular",
      width: "100%",
      height: "100%",
      colorTheme: "dark",
      symbol: tvSym,
      locale: "fr",
    }
  );

  const closeModal = () => {
    modal.classList.add("hidden");
    backdrop.classList.add("hidden");
    document.body.style.overflow = "";
  };
  document.getElementById("company-modal-close").onclick = closeModal;
  backdrop.onclick = closeModal;
  if (window.lucide) window.lucide.createIcons();
}

function attachFullscreenButtons() {
  const widgetIds = [
    "tv-ta-widget",
    "tv-news-widget",
    "tv-calendar-widget",
    "tv-forex-cross-rates",
    "tv-market-overview",
    "tv-screener-widget",
    "tv-heatmap-widget",
  ];
  let backdrop = document.getElementById("card-fs-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "card-fs-backdrop";
    backdrop.className = "card-fullscreen-backdrop hidden";
    document.body.appendChild(backdrop);
  }

  const closeAllFullscreen = () => {
    document.querySelectorAll(".card.card-fullscreen").forEach((c) => {
      if (c.id === "company-modal") return;
      c.classList.remove("card-fullscreen");
      const b = c.querySelector(".fs-toggle-btn");
      if (b) {
        b.setAttribute("title", "Plein écran");
        b.innerHTML = `<i data-lucide="maximize-2"></i>`;
      }
    });
    backdrop.classList.add("hidden");
    document.body.style.overflow = "";
    const cBtn = document.getElementById("chart-fs-btn");
    if (cBtn) { cBtn.setAttribute("title", "Plein écran"); cBtn.innerHTML = `<i data-lucide="maximize-2"></i>`; }
    const eBtn = document.getElementById("explorer-fs-btn");
    if (eBtn) { eBtn.setAttribute("title", "Plein écran"); eBtn.innerHTML = `<i data-lucide="maximize-2"></i>`; }
    setTimeout(() => { state.charts.main?.resize(); state.charts.sunburst?.resize(); }, 40);
    if (window.lucide) window.lucide.createIcons();
  };

  backdrop.onclick = closeAllFullscreen;
  if (!window.__fsEscBound) {
    window.__fsEscBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllFullscreen();
    });
  }

  widgetIds.forEach((wid) => {
    const card = document.getElementById(wid)?.closest(".card");
    const header = card?.querySelector(".sub-card-header");
    if (!card || !header || header.querySelector(".fs-toggle-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fs-toggle-btn";
    btn.setAttribute("title", "Plein écran");
    btn.innerHTML = `<i data-lucide="maximize-2"></i>`;
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const isFs = card.classList.contains("card-fullscreen");
      closeAllFullscreen();
      if (!isFs) {
        card.classList.add("card-fullscreen");
        backdrop.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        btn.setAttribute("title", "Fermer plein écran");
        btn.innerHTML = `<i data-lucide="x"></i>`;
        if (window.lucide) window.lucide.createIcons();
      }
    });
    header.appendChild(btn);
  });

  const bindCustomFs = (btnId, cardEl, onResize) => {
    const btn = document.getElementById(btnId);
    if (!btn || !cardEl || btn.dataset.fsBound) return;
    btn.dataset.fsBound = "1";
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const isFs = cardEl.classList.contains("card-fullscreen");
      closeAllFullscreen();
      if (!isFs) {
        cardEl.classList.add("card-fullscreen");
        backdrop.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        btn.setAttribute("title", "Fermer plein écran");
        btn.innerHTML = `<i data-lucide="x"></i>`;
        setTimeout(onResize, 50);
        if (window.lucide) window.lucide.createIcons();
      }
    });
  };

  bindCustomFs("chart-fs-btn", document.getElementById("chart-fs-btn")?.closest(".chart-card"), () => state.charts.main?.resize());
  bindCustomFs("explorer-fs-btn", document.getElementById("explorer-panel"), () => state.charts.sunburst?.resize());
}

/* ==================== PRO ANALYTICS SUITE ==================== */

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initPrivacyMode() {
  const btn = document.getElementById("privacy-toggle-btn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";
  let active = false;
  try { active = localStorage.getItem("patrimoine_privacy") === "1"; } catch (_) {}
  const apply = (on) => {
    document.body.classList.toggle("privacy-mode", on);
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    const icon = document.getElementById("privacy-icon");
    const label = document.getElementById("privacy-label");
    if (icon) icon.setAttribute("data-lucide", on ? "eye-off" : "eye");
    if (label) label.textContent = on ? "Masqué" : "Confidentialité";
    if (window.lucide) window.lucide.createIcons();
  };
  apply(active);
  btn.addEventListener("click", () => {
    active = !active;
    try { localStorage.setItem("patrimoine_privacy", active ? "1" : "0"); } catch (_) {}
    apply(active);
  });
}

/**
 * Calcule le TRI (XIRR) annualisé en % à partir de flux [{date: Date, amount: number}]
 * Les achats sont négatifs, la valeur actuelle finale est positive.
 */
function computeXIRR(cashflows) {
  if (!cashflows || cashflows.length < 2) return NaN;
  const sorted = [...cashflows].sort((a, b) => a.date - b.date);
  const t0 = sorted[0].date.getTime();
  const hasNeg = sorted.some((c) => c.amount < 0);
  const hasPos = sorted.some((c) => c.amount > 0);
  if (!hasNeg || !hasPos) return NaN;

  const npv = (rate) =>
    sorted.reduce((sum, c) => {
      const years = (c.date.getTime() - t0) / (365.25 * 24 * 3600 * 1000);
      return sum + c.amount / Math.pow(1 + rate, years);
    }, 0);

  // Recherche par dichotomie robuste entre -95% et +500%
  let lo = -0.95;
  let hi = 5.0;
  let fLo = npv(lo);
  let fHi = npv(hi);
  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) return NaN;

  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-4) return mid * 100;
    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return ((lo + hi) / 2) * 100;
}

function buildTxCashflows(txList, finalValue) {
  const valid = (txList || []).filter(
    (t) => t.inPortfolio && t.dateObj instanceof Date && Number.isFinite(t.valPru) && t.valPru > 0
  );
  if (!valid.length || !Number.isFinite(finalValue) || finalValue <= 0) return { flows: [], valid: [] };
  const flows = valid.map((t) => ({ date: t.dateObj, amount: -Math.abs(t.valPru) }));
  flows.push({ date: new Date(), amount: finalValue });
  return { flows, valid };
}

function calcDcaStats(validTxs) {
  if (!validTxs.length) return { count: 0, totalPru: 0, avgOrder: 0, avgMonthly: 0, months: 0, firstDate: null };
  const totalPru = validTxs.reduce((s, t) => s + t.valPru, 0);
  const dates = validTxs.map((t) => t.dateObj.getTime());
  const minT = Math.min(...dates);
  const maxT = Date.now();
  const months = Math.max(1, (maxT - minT) / (30.44 * 24 * 3600 * 1000));
  return {
    count: validTxs.length,
    totalPru,
    avgOrder: totalPru / validTxs.length,
    avgMonthly: totalPru / months,
    months,
    firstDate: new Date(minT),
  };
}

function renderProXirrAndDca(data) {
  const kpiEl = document.getElementById("pro-xirr-kpis");
  const tableEl = document.getElementById("pro-dca-breakdown");
  if (!kpiEl || !tableEl) return;

  const kv = data.kv || {};
  const bourseVal = Number(kv.BOURSE_DAVID_BRUT) || 0;
  const cryptoVal = Number(kv.CRYPTO_DAVID_BRUT) || 0;

  const bourseTxs = state.transactionsByOwner?.david || [];
  const cryptoTxs = state.transactionsByOwner?.crypto || [];

  const bourseCf = buildTxCashflows(bourseTxs, bourseVal);
  const cryptoCf = buildTxCashflows(cryptoTxs, cryptoVal);
  const combinedFlows = [
    ...bourseCf.flows.filter((f) => f.amount < 0),
    ...cryptoCf.flows.filter((f) => f.amount < 0),
    { date: new Date(), amount: bourseVal + cryptoVal },
  ];

  const bourseXirr = computeXIRR(bourseCf.flows);
  const cryptoXirr = computeXIRR(cryptoCf.flows);
  const totalXirr = computeXIRR(combinedFlows);

  const bStats = calcDcaStats(bourseCf.valid);
  const cStats = calcDcaStats(cryptoCf.valid);
  const totalMonthlyDca = bStats.avgMonthly + cStats.avgMonthly;

  const fmtXirr = (v) => (Number.isFinite(v) ? `${v >= 0 ? "+" : ""}${v.toFixed(2).replace(".", ",")} %` : "—");
  const xirrCls = (v) => (Number.isFinite(v) ? (v >= 0 ? "up" : "down") : "");

  kpiEl.innerHTML = `
    <div class="pro-kpi-card">
      <span class="k-label">TRI réel Bourse &amp; ETF (XIRR)</span>
      <span class="k-val ${xirrCls(bourseXirr)} tabular-nums">${fmtXirr(bourseXirr)}</span>
      <span class="k-sub">Rendement annualisé net de vos apports</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">TRI réel Crypto (XIRR)</span>
      <span class="k-val ${xirrCls(cryptoXirr)} tabular-nums">${fmtXirr(cryptoXirr)}</span>
      <span class="k-sub">Sur vos ordres BTC &amp; ETH en portefeuille</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">TRI combiné (Bourse + Crypto)</span>
      <span class="k-val ${xirrCls(totalXirr)} tabular-nums">${fmtXirr(totalXirr)}</span>
      <span class="k-sub">Vraie performance annualisée de votre capital</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Rythme DCA moyen / mois</span>
      <span class="k-val money-mask tabular-nums">${formatEur(totalMonthlyDca, 0)}</span>
      <span class="k-sub">${bStats.count + cStats.count} ordres enregistrés</span>
    </div>
  `;

  // Regroupement par actif pour le suivi DCA / PRU moyen
  const groups = new Map();
  [...bourseCf.valid, ...cryptoCf.valid].forEach((t) => {
    const key = t.ticker || t.nom;
    if (!groups.has(key)) {
      groups.set(key, { ticker: key, nom: t.nom, count: 0, pru: 0, val: 0, parts: 0 });
    }
    const g = groups.get(key);
    g.count += 1;
    g.pru += Number.isFinite(t.valPru) ? t.valPru : 0;
    g.val += Number.isFinite(t.valActuelle) ? t.valActuelle : 0;
    g.parts += Number.isFinite(t.nbParts) ? t.nbParts : 0;
  });

  const rows = [...groups.values()]
    .sort((a, b) => b.val - a.val)
    .map((g) => {
      const pruUnit = g.parts > 0 ? g.pru / g.parts : NaN;
      const gain = g.val - g.pru;
      const pct = g.pru > 0 ? (gain / g.pru) * 100 : 0;
      return `
        <tr>
          <td><strong>${escapeHtml(g.ticker)}</strong> <span style="color:var(--text-secondary);font-size:11px;">${escapeHtml(cleanShortLabel(g.nom))}</span></td>
          <td class="num">${g.count}</td>
          <td class="num money-mask">${Number.isFinite(pruUnit) ? formatEur(pruUnit, 2) : "—"}</td>
          <td class="num money-mask">${formatEur(g.pru, 0)}</td>
          <td class="num money-mask"><strong>${formatEur(g.val, 0)}</strong></td>
          <td class="num money-mask ${gain >= 0 ? "val-up" : "val-down"}">${formatSignedEur(gain, 0)}</td>
          <td class="num ${pct >= 0 ? "val-up" : "val-down"}">${formatPct(pct, 1)}</td>
        </tr>
      `;
    })
    .join("");

  tableEl.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Actif / Support</th>
          <th class="num">Ordres</th>
          <th class="num">PRU moyen</th>
          <th class="num">Total investi</th>
          <th class="num">Valeur act.</th>
          <th class="num">Plus-value</th>
          <th class="num">Perf. %</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);">Aucun ordre en portefeuille détecté.</td></tr>`}</tbody>
    </table>
  `;
}

async function renderProBenchmark(data) {
  const chartEl = document.getElementById("pro-benchmark-chart");
  const sumEl = document.getElementById("pro-benchmark-summary");
  if (!chartEl || !sumEl) return;

  const range = state.benchRange || "1y";
  if (!state.charts.proBenchmark) state.charts.proBenchmark = echarts.init(chartEl);

  const hist = (data.history || []).filter((h) => h.alloc && Number.isFinite(h.alloc.actions) && h.alloc.actions > 0);
  const monthsBack = range === "6mo" ? 6 : range === "3y" ? 36 : 12;
  const sliced = hist.slice(-Math.max(2, monthsBack + 1));
  if (sliced.length < 2) {
    sumEl.innerHTML = `<div class="pro-kpi-card"><span class="k-label">Historique insuffisant pour comparer.</span></div>`;
    return;
  }

  let spPts = [];
  let cw8Pts = [];
  try {
    const [spRes, cw8Res] = await Promise.all([
      fetchRelayChart("SP5.PA", range),
      fetchRelayChart("CW8.PA", range),
    ]);
    spPts = Array.isArray(spRes) ? spRes : (spRes?.points || []);
    cw8Pts = Array.isArray(cw8Res) ? cw8Res : (cw8Res?.points || []);
  } catch (_) {}

  const toMonthMap = (pts) => {
    const m = new Map();
    pts.forEach((p) => {
      const k = `${p.dateObj.getFullYear()}-${String(p.dateObj.getMonth() + 1).padStart(2, "0")}`;
      m.set(k, p.value);
    });
    return m;
  };

  const spMap = toMonthMap(spPts);
  const cw8Map = toMonthMap(cw8Pts);

  // Aligner les 3 courbes sur le premier mois commun où les deux ETF EUR ont une cote
  const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  let startIdx = 0;
  for (let i = 0; i < sliced.length; i++) {
    const k = monthKey(sliced[i].dateObj);
    if (spMap.has(k) && cw8Map.has(k)) {
      startIdx = i;
      break;
    }
  }
  const aligned = sliced.slice(startIdx);
  if (aligned.length < 2) {
    sumEl.innerHTML = `<div class="pro-kpi-card"><span class="k-label">Historique commun insuffisant sur cette période.</span></div>`;
    return;
  }

  const labels = aligned.map((h) => formatShortDate(h.dateObj));
  const keys = aligned.map((h) => monthKey(h.dateObj));

  // Calcul TWR mensuel (Modified Dietz) SANS LES APPORTS à partir des vrais ordres d'achat
  // Neutralise automatiquement les gros transferts/arbitrages internes (>= 5 000 €) absents de la variation mensuelle
  const bourseTxs = (state.transactionsByOwner?.david || []).filter(
    (t) => t.dateObj instanceof Date && Number.isFinite(t.valPru) && t.valPru > 0
  );
  const davidB100 = [100];
  const neutralizedTransfers = [];
  let twr = 100;
  for (let i = 1; i < aligned.length; i++) {
    const prevDate = aligned[i - 1].dateObj;
    const curDate = aligned[i].dateObj;
    const vPrev = aligned[i - 1].alloc.actions;
    const vCur = aligned[i].alloc.actions;
    const monthTxs = bourseTxs.filter((t) => t.dateObj > prevDate && t.dateObj <= curDate);
    const rawFlux = monthTxs.reduce((s, t) => s + t.valPru, 0);
    const deltaActions = vCur - vPrev;

    let flux = rawFlux;
    if (rawFlux >= 5000 && deltaActions < rawFlux * 0.35) {
      const kept = [];
      monthTxs.forEach((t) => {
        if (t.valPru >= 5000) {
          neutralizedTransfers.push({ date: t.dateObj, amount: t.valPru, ticker: t.ticker });
        } else {
          kept.push(t);
        }
      });
      flux = kept.reduce((s, t) => s + t.valPru, 0);
    }

    const denom = vPrev + 0.5 * flux;
    const r = denom > 0 ? (deltaActions - flux) / denom : 0;
    twr = twr * (1 + r);
    davidB100.push(Math.round(twr * 100) / 100);
  }

  const base100 = (arr) => {
    const firstValid = arr.find((v) => Number.isFinite(v) && v > 0);
    if (!firstValid) return arr.map(() => null);
    return arr.map((v) => (Number.isFinite(v) && v > 0 ? Math.round((v / firstValid) * 10000) / 100 : null));
  };

  const spRaw = keys.map((k) => spMap.get(k) ?? null);
  const cw8Raw = keys.map((k) => cw8Map.get(k) ?? null);

  const spB100 = base100(spRaw);
  const cw8B100 = base100(cw8Raw);

  const lastValid = (arr) => {
    for (let i = arr.length - 1; i >= 0; i--) if (Number.isFinite(arr[i])) return arr[i];
    return null;
  };

  const dEnd = lastValid(davidB100);
  const spEnd = lastValid(spB100);
  const cw8End = lastValid(cw8B100);

  state.charts.proBenchmark.setOption({
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      backgroundColor: "#1E222A",
      borderColor: "#475569",
      textStyle: { color: "#F8FAFC", fontSize: 12 },
      valueFormatter: (v) => (Number.isFinite(v) ? `${v.toFixed(1).replace(".", ",")} (${v - 100 >= 0 ? "+" : ""}${(v - 100).toFixed(1).replace(".", ",")} %)` : "—"),
    },
    legend: {
      top: 0,
      textStyle: { color: "#CBD5E1", fontSize: 11.5 },
    },
    grid: { left: 10, right: 16, top: 34, bottom: 20, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: "#475569" } },
      axisLabel: { color: "#94A3B8", fontSize: 10.5 },
    },
    yAxis: {
      type: "value",
      scale: true,
      splitLine: { lineStyle: { color: "rgba(71,85,105,0.3)", type: "dashed" } },
      axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${v}` },
    },
    series: [
      {
        name: "David Actions/ETF (TWR sans apports)",
        type: "line",
        smooth: true,
        symbol: "circle",
        symbolSize: 4,
        data: davidB100,
        lineStyle: { width: 2.4, color: "#38BDF8" },
        itemStyle: { color: "#38BDF8" },
      },
      {
        name: "S&P 500 EUR (SP5.PA)",
        type: "line",
        smooth: true,
        connectNulls: true,
        symbol: "none",
        data: spB100,
        lineStyle: { width: 2, color: "#10B981", type: "dashed" },
        itemStyle: { color: "#10B981" },
      },
      {
        name: "MSCI World (CW8.PA)",
        type: "line",
        smooth: true,
        connectNulls: true,
        symbol: "none",
        data: cw8B100,
        lineStyle: { width: 2, color: "#F59E0B", type: "dotted" },
        itemStyle: { color: "#F59E0B" },
      },
    ],
  }, true);

  const deltaCard = (label, endVal, sub) => {
    const pct = Number.isFinite(endVal) ? endVal - 100 : NaN;
    return `
      <div class="pro-kpi-card">
        <span class="k-label">${label}</span>
        <span class="k-val ${Number.isFinite(pct) ? (pct >= 0 ? "up" : "down") : ""} tabular-nums">${Number.isFinite(pct) ? formatPct(pct, 1) : "—"}</span>
        <span class="k-sub">${sub}</span>
      </div>
    `;
  };

  const transferNote = neutralizedTransfers.length
    ? `<div style="grid-column:1 / -1;font-size:11px;color:var(--text-secondary);padding:6px 10px;border-radius:6px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.2);">ℹ️ ${neutralizedTransfers.length} transfert${neutralizedTransfers.length > 1 ? "s" : ""} interne${neutralizedTransfers.length > 1 ? "s" : ""} détecté${neutralizedTransfers.length > 1 ? "s" : ""} et neutralisé${neutralizedTransfers.length > 1 ? "s" : ""} : ${neutralizedTransfers.map((tr) => `${escapeHtml(tr.ticker)} <span class="money-mask">${formatEur(tr.amount, 0)}</span> (${tr.date.toLocaleDateString("fr-FR")})`).join(", ")}.</div>`
    : "";

  sumEl.innerHTML = [
    deltaCard("David Actions/ETF (TWR)", dEnd, "Sans apports (Modified Dietz)"),
    deltaCard("S&P 500 EUR (SP5.PA)", spEnd, "ETF capitalisant en EUR"),
    deltaCard("MSCI World EUR (CW8.PA)", cw8End, "ETF capitalisant en EUR"),
    transferNote,
  ].join("");
  requestAnimationFrame(() => state.charts.proBenchmark?.resize());
}

function getRebalDefaults() {
  return {
    actions: 55,
    obligations: 18,
    immo: 10,
    monetaire: 14,
    crypto: 2,
    or: 1,
  };
}

function loadRebalTargets() {
  const def = getRebalDefaults();
  try {
    const raw = localStorage.getItem("patrimoine_rebal_targets");
    if (!raw) return def;
    return { ...def, ...JSON.parse(raw) };
  } catch (_) {
    return def;
  }
}

function renderProRebalancer(data) {
  const tableEl = document.getElementById("pro-rebalance-table");
  const pillEl = document.getElementById("rebal-total-pill");
  const dcaInput = document.getElementById("rebal-dca-input");
  if (!tableEl || !pillEl) return;

  const latest = (data.history || []).slice().reverse().find((h) => h.alloc && h.alloc.actions > 0);
  if (!latest) return;

  const meta = [
    { key: "actions", label: "Actions / ETF" },
    { key: "obligations", label: "Obligations / Fonds €" },
    { key: "immo", label: "Immobilier SCPI" },
    { key: "monetaire", label: "Liquidités / Monétaire" },
    { key: "crypto", label: "Cryptomonnaies" },
    { key: "or", label: "Or" },
  ];

  const actuals = {};
  let totalActual = 0;
  meta.forEach((m) => {
    const v = Math.max(0, Number(latest.alloc[m.key]) || 0);
    actuals[m.key] = v;
    totalActual += v;
  });

  const targets = loadRebalTargets();
  const targetSum = meta.reduce((s, m) => s + (Number(targets[m.key]) || 0), 0);
  pillEl.textContent = `Total : ${targetSum} %`;
  pillEl.classList.toggle("warn", Math.abs(targetSum - 100) > 0.1);

  const dca = Math.max(0, Number(dcaInput?.value) || 0);
  const newTotal = totalActual + dca;

  // Calcul des manques positifs (catégories sous-pondérées)
  const needs = meta.map((m) => {
    const targetVal = newTotal * ((Number(targets[m.key]) || 0) / 100);
    return Math.max(0, targetVal - actuals[m.key]);
  });
  const totalNeed = needs.reduce((s, n) => s + n, 0);

  const rowsHtml = meta
    .map((m, idx) => {
      const actVal = actuals[m.key];
      const actPct = totalActual > 0 ? (actVal / totalActual) * 100 : 0;
      const tgtPct = Number(targets[m.key]) || 0;
      const diffPct = actPct - tgtPct;
      const recDca = totalNeed > 0 ? (needs[idx] / totalNeed) * dca : 0;
      const barPct = Math.min(100, actPct);
      const tgtMark = Math.min(100, tgtPct);
      return `
        <tr>
          <td>
            <div style="font-weight:600;">${m.label}</div>
            <div class="rebal-bar-wrap" style="margin-top:4px;">
              <div class="rebal-bar-actual" style="width:${barPct.toFixed(1)}%;"></div>
              <div class="rebal-bar-target-mark" style="left:${tgtMark.toFixed(1)}%;"></div>
            </div>
          </td>
          <td class="num money-mask">${formatEur(actVal, 0)}</td>
          <td class="num">${actPct.toFixed(1).replace(".", ",")} %</td>
          <td class="num"><input class="pro-input-sm rebal-tgt-input" data-rebal-key="${m.key}" type="number" min="0" max="100" step="1" value="${tgtPct}" /></td>
          <td class="num ${Math.abs(diffPct) < 1 ? "" : diffPct < 0 ? "val-up" : "val-down"}">${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(1).replace(".", ",")} %</td>
          <td class="num money-mask"><strong>${recDca > 0 ? formatEur(recDca, 0) : "—"}</strong></td>
        </tr>
      `;
    })
    .join("");

  tableEl.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Classe d'actifs</th>
          <th class="num">Actuel (€)</th>
          <th class="num">Réel %</th>
          <th class="num">Cible %</th>
          <th class="num">Écart</th>
          <th class="num">DCA suggéré</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;

  tableEl.querySelectorAll(".rebal-tgt-input").forEach((inp) => {
    inp.addEventListener("change", () => {
      const k = inp.getAttribute("data-rebal-key");
      const next = loadRebalTargets();
      next[k] = Math.max(0, Math.min(100, Number(inp.value) || 0));
      try { localStorage.setItem("patrimoine_rebal_targets", JSON.stringify(next)); } catch (_) {}
      renderProRebalancer(data);
    });
  });
}

function renderProFees(data) {
  const sumEl = document.getElementById("pro-fees-summary");
  const tableEl = document.getElementById("pro-fees-table");
  if (!sumEl || !tableEl) return;

  const latest = (data.history || []).slice().reverse().find((h) => h.alloc && h.alloc.actions > 0);
  if (!latest) return;

  // Taux moyens réalistes (enveloppes FR : Linxea Spirit 2/Avenir 2 = 0,5-0,6% + TER ETF ~0,15-0,20%)
  const lines = [
    { label: "Actions / ETF (PEA + AV + PER)", amount: Number(latest.alloc.actions) || 0, ratePct: 0.45 },
    { label: "Fonds Euros / Obligations (AV)", amount: Number(latest.alloc.obligations) || 0, ratePct: 0.0 },
    { label: "Immobilier SCPI (gestion interne est.)", amount: Number(latest.alloc.immo) || 0, ratePct: 0.50 },
    { label: "Liquidités / Livrets", amount: Number(latest.alloc.monetaire) || 0, ratePct: 0.0 },
    { label: "Cryptomonnaies (hors frais d'ordre)", amount: Number(latest.alloc.crypto) || 0, ratePct: 0.0 },
    { label: "Or / Matières premières (ETC)", amount: Number(latest.alloc.or) || 0, ratePct: 0.12 },
  ];

  const totalAssets = lines.reduce((s, l) => s + l.amount, 0);
  const annualFees = lines.reduce((s, l) => s + (l.amount * l.ratePct) / 100, 0);
  const weightedRate = totalAssets > 0 ? (annualFees / totalAssets) * 100 : 0;
  // Coût cumulé approximatif sur 10 ans avec composition à 6%/an
  const drag10y = annualFees * ((Math.pow(1.06, 10) - 1) / 0.06);

  sumEl.innerHTML = `
    <div class="fee-summary-banner">
      <div>
        <div style="font-size:11px;color:var(--text-secondary);">Frais récurrents estimés / an</div>
        <div class="money-mask" style="font-family:'JetBrains Mono',monospace;font-size:18px;font-weight:700;color:#F59E0B;">${formatEur(annualFees, 0)} / an</div>
      </div>
      <div>
        <div style="font-size:11px;color:var(--text-secondary);">Taux moyen pondéré</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;">${weightedRate.toFixed(2).replace(".", ",")} %</div>
      </div>
      <div>
        <div style="font-size:11px;color:var(--text-secondary);">Impact composé sur 10 ans</div>
        <div class="money-mask" style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;color:var(--color-down);">~${formatEur(drag10y, 0)}</div>
      </div>
    </div>
  `;

  tableEl.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Poche</th>
          <th class="num">Encours</th>
          <th class="num">Taux est.</th>
          <th class="num">Coût / an</th>
        </tr>
      </thead>
      <tbody>
        ${lines
          .map((l) => {
            const c = (l.amount * l.ratePct) / 100;
            return `
              <tr>
                <td>${l.label}</td>
                <td class="num money-mask">${formatEur(l.amount, 0)}</td>
                <td class="num">${l.ratePct.toFixed(2).replace(".", ",")} %</td>
                <td class="num money-mask">${c > 0 ? formatEur(c, 0) : "0 €"}</td>
              </tr>
            `;
          })
          .join("")}
      </tbody>
    </table>
    <p style="margin:6px 0 0;font-size:10.5px;color:var(--text-secondary);">Fonds euros nets de frais de gestion. Actions/ETF estimés à 0,45 % moyen pondéré (PEA ~0,15 % / AV ~0,65 %).</p>
  `;
}

function renderProProjection(data) {
  const chartEl = document.getElementById("pro-projection-chart");
  const milesEl = document.getElementById("pro-projection-milestones");
  if (!chartEl || !milesEl) return;

  if (!state.charts.proProjection) state.charts.proProjection = echarts.init(chartEl);

  const hist = (data.history || []).filter((h) => Number.isFinite(h.david) && h.david > 0);
  const startCap = hist.length ? hist[hist.length - 1].david : 0; // Patrimoine net d'impôts (feuille Google Sheets)

  const dca = Number(document.getElementById("proj-dca")?.value) || 1500;
  const medRate = Number(document.getElementById("proj-rate")?.value) || 6.5;
  const years = Number(document.getElementById("proj-years")?.value) || 15;

  const dcaLbl = document.getElementById("proj-dca-val");
  const rateLbl = document.getElementById("proj-rate-val");
  const yrsLbl = document.getElementById("proj-years-val");
  if (dcaLbl) dcaLbl.textContent = formatEur(dca, 0);
  if (rateLbl) rateLbl.textContent = `${medRate.toFixed(1).replace(".", ",")} %`;
  if (yrsLbl) yrsLbl.textContent = `${years} ans`;

  const sim = (annRate) => {
    const rM = Math.pow(1 + annRate / 100, 1 / 12) - 1;
    const pts = [Math.round(startCap)];
    let cur = startCap;
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) cur = cur * (1 + rM) + dca;
      pts.push(Math.round(cur));
    }
    return pts;
  };

  const curYear = new Date().getFullYear();
  const labels = Array.from({ length: years + 1 }, (_, i) => `${curYear + i}`);
  const cons = sim(Math.max(1, medRate - 2));
  const med = sim(medRate);
  const opt = sim(medRate + 2);
  const contrib = Array.from({ length: years + 1 }, (_, i) => Math.round(startCap + dca * 12 * i));

  state.charts.proProjection.setOption({
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      backgroundColor: "#1E222A",
      borderColor: "#475569",
      textStyle: { color: "#F8FAFC", fontSize: 12 },
      valueFormatter: (v) => formatEur(v, 0),
    },
    legend: { top: 0, textStyle: { color: "#CBD5E1", fontSize: 11.5 } },
    grid: { left: 10, right: 16, top: 34, bottom: 20, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: "#475569" } },
      axisLabel: { color: "#94A3B8", fontSize: 10.5 },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(71,85,105,0.3)", type: "dashed" } },
      axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${Math.round(v / 1000)} k€` },
    },
    series: [
      {
        name: `Optimiste (${(medRate + 2).toFixed(1).replace(".", ",")} %)`,
        type: "line",
        smooth: true,
        symbol: "none",
        data: opt,
        lineStyle: { width: 1.6, color: "#10B981", type: "dashed" },
      },
      {
        name: `Médian (${medRate.toFixed(1).replace(".", ",")} %)`,
        type: "line",
        smooth: true,
        symbol: "none",
        data: med,
        lineStyle: { width: 2.5, color: "#38BDF8" },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "rgba(56,189,248,0.28)" },
            { offset: 1, color: "rgba(56,189,248,0.02)" },
          ]),
        },
      },
      {
        name: `Conservateur (${Math.max(1, medRate - 2).toFixed(1).replace(".", ",")} %)`,
        type: "line",
        smooth: true,
        symbol: "none",
        data: cons,
        lineStyle: { width: 1.6, color: "#F59E0B", type: "dashed" },
      },
      {
        name: "Capital versé",
        type: "line",
        symbol: "none",
        data: contrib,
        lineStyle: { width: 1.4, color: "#94A3B8", type: "dotted" },
      },
      {
        name: "Objectif 1 M€",
        type: "line",
        symbol: "none",
        data: Array(years + 1).fill(1000000),
        lineStyle: { width: 1.4, color: "#A78BFA", type: "dashed" },
      },
    ],
  }, true);

  // Progression vers le cap du 1 000 000 € (patrimoine net d'impôts actuel) + estimation retraite à 15 ans
  const goalEl = document.getElementById("pro-projection-goal");
  if (goalEl) {
    const goalTarget = 1000000;
    const pctGoal = Math.min(100, Math.max(0, (startCap / goalTarget) * 100));
    const remaining = Math.max(0, goalTarget - startCap);

    // Calcul dédié à l'horizon retraite fixe de 15 ans (avec les curseurs DCA et rendement médian)
    const retireYears = 15;
    const rM15 = Math.pow(1 + medRate / 100, 1 / 12) - 1;
    let cap15 = startCap;
    for (let m = 0; m < retireYears * 12; m++) cap15 = cap15 * (1 + rM15) + dca;
    const contrib15 = startCap + dca * 12 * retireYears;
    const gainShare15 = cap15 > 0 ? Math.max(0, (cap15 - contrib15) / cap15) : 0;
    const effTax15 = gainShare15 * 0.172; // Prélèvements sociaux (17,2 %) sur la part de plus-value estimée
    const cap15Real = cap15 / Math.pow(1.02, retireYears); // En € d'aujourd'hui (inflation 2 %/an)
    const rente35Net = (cap15Real * 0.035 * (1 - effTax15)) / 12;
    const rente40Net = (cap15Real * 0.04 * (1 - effTax15)) / 12;

    let pensionEst = 2400;
    try {
      const saved = Number(localStorage.getItem("patrimoine_pension_est"));
      if (Number.isFinite(saved) && saved >= 0) pensionEst = saved;
    } catch (_) {}
    const totalRetireLow = pensionEst + rente35Net;
    const totalRetireHigh = pensionEst + rente40Net;

    goalEl.innerHTML = `
      <div class="goal-header-row">
        <span class="goal-title">🎯 Objectif 1 000 000 € — <span class="money-mask">${formatEur(startCap, 0)}</span> nets d'impôts</span>
        <span class="goal-pct-badge">${pctGoal.toFixed(1).replace(".", ",")} %</span>
      </div>
      <div class="goal-bar-track" role="progressbar" aria-valuenow="${pctGoal.toFixed(1)}" aria-valuemin="0" aria-valuemax="100">
        <div class="goal-bar-fill" style="width:${pctGoal.toFixed(2)}%;"></div>
      </div>
      <div class="goal-ticks">
        <span>0 €</span>
        <span>250 k€</span>
        <span>500 k€</span>
        <span>750 k€</span>
        <span>1 M€ (reste <span class="money-mask">${formatEur(remaining, 0)}</span>)</span>
      </div>
      <div class="goal-retire-grid">
        <div class="goal-retire-item">
          <span class="r-label">Retraite dans 15 ans (${curYear + retireYears})</span>
          <span class="r-val money-mask tabular-nums">${formatEur(cap15, 0)}</span>
          <span class="r-sub">Capital projeté (rendement ${medRate.toFixed(1).replace(".", ",")} %/an)</span>
        </div>
        <div class="goal-retire-item">
          <span class="r-label">Pouvoir d'achat réel (inflation 2 %)</span>
          <span class="r-val money-mask tabular-nums">${formatEur(cap15Real, 0)}</span>
          <span class="r-sub">Équivalent en euros d'aujourd'hui</span>
        </div>
        <div class="goal-retire-item">
          <span class="r-label">Rente patrimoine seule (nette)</span>
          <span class="r-val up money-mask tabular-nums">${formatEur(rente35Net, 0)} – ${formatEur(rente40Net, 0)} / mois</span>
          <span class="r-sub">Règle 3,5 % – 4 % (en € d'aujourd'hui, après PS)</span>
        </div>
        <div class="goal-retire-item">
          <span class="r-label" style="display:flex;align-items:center;gap:6px;">
            Total retraite (pension
            <input id="proj-pension-input" class="pro-input-sm" type="number" min="0" step="100" value="${pensionEst}" style="width:66px;padding:2px 5px;font-size:11px;" aria-label="Pension Éducation nationale estimée" /> €)
          </span>
          <span class="r-val up money-mask tabular-nums">${formatEur(totalRetireLow, 0)} – ${formatEur(totalRetireHigh, 0)} / mois</span>
          <span class="r-sub">Pension Éduc. nat. + rente patrimoine (€ d'aujourd'hui)</span>
        </div>
      </div>
    `;
    const pensionInp = document.getElementById("proj-pension-input");
    if (pensionInp) {
      pensionInp.addEventListener("change", () => {
        const val = Math.max(0, Number(pensionInp.value) || 0);
        try { localStorage.setItem("patrimoine_pension_est", String(val)); } catch (_) {}
        renderProProjection(data);
      });
    }
  }

  const findYear = (target) => {
    const idx = med.findIndex((v) => v >= target);
    return idx >= 0 ? `${curYear + idx} (${idx} an${idx > 1 ? "s" : ""})` : `> ${years} ans`;
  };
  const finalMed = med[med.length - 1];
  const swr35 = (finalMed * 0.035) / 12;
  const swr40 = (finalMed * 0.04) / 12;

  milesEl.innerHTML = `
    <div class="pro-kpi-card">
      <span class="k-label">Capital estimé (${curYear + years})</span>
      <span class="k-val money-mask tabular-nums">${formatEur(finalMed, 0)}</span>
      <span class="k-sub">Scénario médian</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Cap des 500 000 €</span>
      <span class="k-val tabular-nums">${findYear(500000)}</span>
      <span class="k-sub">Projection médiane</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Cap du 1 000 000 €</span>
      <span class="k-val tabular-nums">${findYear(1000000)}</span>
      <span class="k-sub">Projection médiane</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Rente estimée à terme</span>
      <span class="k-val up money-mask tabular-nums">${formatEur(swr35, 0)} – ${formatEur(swr40, 0)}</span>
      <span class="k-sub">Par mois (règle des 3,5 % – 4 %)</span>
    </div>
  `;
  requestAnimationFrame(() => state.charts.proProjection?.resize());
}

const WIDGET_HELP_TEXTS = [
  { match: "pp-section-title", title: "Performance & Indicateurs de risque", text: "Mesure l'évolution du solde mensuel de l'enveloppe choisie : rendement annualisé (CAGR), pire baisse depuis un sommet (Drawdown), volatilité et ratio de Sharpe. Inclut vos versements (différent d'un TRI/TWR)." },
  { match: "pp-heatmap-grid", title: "Carte de chaleur mensuelle", text: "Variation en % d'un mois sur l'autre (vert = hausse, rouge = baisse) et total cumulé de chaque année." },
  { match: "pro-xirr-dca-card", title: "Vrai rendement TRI (XIRR) & Suivi DCA", text: "Calcule votre vrai rendement annualisé net de vos dépôts à partir de chaque date d'achat réelle. C'est le chiffre le plus fiable pour comparer votre performance à un indice." },
  { match: "pro-pv-evolution-card", title: "Évolution des Plus-Values (Brut & Net)", text: "Courbe mensuelle exacte des plus-values et impôts à déduire extraits de votre Google Sheets, soit consolidée sur toutes vos enveloppes Bourse, soit isolée par enveloppe/ETF." },
  { match: "pro-benchmark-card", title: "Comparaison vs Benchmark (Base 100)", text: "Les 3 courbes démarrent exactement à 100 le même mois. Ta poche Actions/ETF est calculée en TWR (Modified Dietz) SANS tes apports mensuels. Comparaison 100 % en EUR dividendes réinvestis face à SP5.PA et CW8.PA." },
  { match: "pro-rebalance-card", title: "Allocation cible & Rééquilibrage", text: "Compare vos poids réels à vos objectifs (%) et répartit automatiquement votre prochain versement DCA vers les classes d'actifs en retard sur leur cible (sans vendre)." },
  { match: "pro-fees-card", title: "Bilan des frais annuels (Fee Drag)", text: "Estime vos frais récurrents annuels (TER des ETF, gestion AV/PER/SCPI) et ce que leur perte d'intérêts composés représente sur 10 ans." },
  { match: "pro-projection-card", title: "Simulateur de projection", text: "Projette votre patrimoine selon 3 scénarios de rendement (Conservateur, Médian, Optimiste) face au capital versé. La rente mensuelle est basée sur un taux de retrait prudent de 3,5 % à 4 %/an." },
  { match: "pp-positions-donut", title: "État des actifs — Positions (%)", text: "Répartition détaillée en pourcentage de vos lignes individuelles. Les micro-positions sous 2 % restent visibles dans la bulle au survol." },
  { match: "pp-rents-heatmap", title: "Revenus passifs SCPI / SCI", text: "Montant mensuel des loyers nets de frais UC perçus sur vos supports immobiliers." },
  { match: "pro-xray-stocks-card", title: "X-Ray Top 10 Entreprises", text: "Estime votre exposition réelle en euros dans les 10 plus grandes capitalisations du S&P 500 en croisant votre exposition USA (S&P 500 + 71 % MSCI World) avec leur poids dans le Top 20." },
  { match: "geo-donut-chart", title: "Exposition géographique réelle", text: "Transparence complète (Rayons X) de vos ETF actions : part réelle exposée aux États-Unis, au reste du monde, aux émergents et à l'or." },
  { match: "allocation-bar-chart", title: "Allocation patrimoniale complète", text: "Évolution dans le temps du poids de chaque grande classe d'actifs (Actions, Obligations/Fonds €, Immobilier, Liquidités, Crypto, Or)." },
  { match: "scpi-table", title: "Analyse SCPI / SCI", text: "Compare le capital investi, les frais/baisses de parts, les loyers encaissés et la valeur nette récupérable." },
  { match: "immo-david-summary-table", title: "Détail Immobilier David", text: "Bilan complet ligne par ligne des entrées, frais d'achat, frais UC, variations de part et loyers perçus." },
];

function closeAllHelpPopovers() {
  document.querySelectorAll(".info-help-popover").forEach((el) => el.remove());
  document.querySelectorAll(".info-help-wrap.open").forEach((el) => el.classList.remove("open"));
}

function attachWidgetHelpTooltips() {
  if (!window.__helpGlobalBound) {
    window.__helpGlobalBound = true;
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".info-help-wrap") && !e.target.closest(".info-help-popover")) {
        closeAllHelpPopovers();
      }
    });
    document.addEventListener("scroll", closeAllHelpPopovers, true);
  }

  WIDGET_HELP_TEXTS.forEach((item) => {
    const anchor = document.getElementById(item.match);
    const card = anchor?.closest(".card");
    const h3 = card?.querySelector(".sub-card-header h3");
    if (!h3 || h3.querySelector(".info-help-wrap")) return;

    const wrap = document.createElement("span");
    wrap.className = "info-help-wrap";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "info-help-btn";
    btn.textContent = "?";
    btn.setAttribute("aria-label", `Explication : ${item.title}`);

    const showPopover = () => {
      closeAllHelpPopovers();
      wrap.classList.add("open");
      const pop = document.createElement("div");
      pop.className = "info-help-popover";
      pop.innerHTML = `<strong>${escapeHtml(item.title)}</strong>${escapeHtml(item.text)}`;
      document.body.appendChild(pop);
      const rect = btn.getBoundingClientRect();
      const popW = Math.min(310, window.innerWidth - 24);
      let left = rect.left + rect.width / 2 - popW / 2;
      left = Math.max(12, Math.min(window.innerWidth - popW - 12, left));
      let top = rect.bottom + 8;
      if (top + pop.offsetHeight > window.innerHeight - 12) {
        top = Math.max(12, rect.top - pop.offsetHeight - 8);
      }
      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
    };

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (wrap.classList.contains("open")) {
        closeAllHelpPopovers();
      } else {
        showPopover();
      }
    });
    btn.addEventListener("mouseenter", showPopover);
    wrap.addEventListener("mouseleave", closeAllHelpPopovers);

    wrap.appendChild(btn);
    h3.appendChild(wrap);
  });
}

function renderProAnalyticsSuite(data) {
  try { renderAnnualWrapped(data); } catch (e) { console.warn("Wrapped:", e); }
  try { renderPvEvolutionChart(); } catch (e) { console.warn("PV Evo:", e); }
  try { renderProXirrAndDca(data); } catch (e) { console.warn("Pro XIRR/DCA:", e); }
  try { renderProBenchmark(data); } catch (e) { console.warn("Pro Benchmark:", e); }
  try { renderProRebalancer(data); } catch (e) { console.warn("Pro Rebalancer:", e); }
  try { renderProFees(data); } catch (e) { console.warn("Pro Fees:", e); }
  try { renderProProjection(data); } catch (e) { console.warn("Pro Projection:", e); }
  try { renderXrayTopStocks(data); } catch (e) { console.warn("Pro X-Ray:", e); }
  try { attachWidgetHelpTooltips(); } catch (_) {}
}

/* ==================== ODOMETER, MORNING BRIEF, X-RAY & CMD+K ==================== */

let __odometerRaf = null;
let __lastHeroNumeric = null;

function animateHeroOdometer(targetVal, decimals = 2) {
  const el = document.getElementById("hero-value");
  if (!el || !Number.isFinite(targetVal)) return;
  if (__odometerRaf) {
    cancelAnimationFrame(__odometerRaf);
    __odometerRaf = null;
  }
  const from = Number.isFinite(__lastHeroNumeric) ? __lastHeroNumeric : targetVal * 0.96;
  __lastHeroNumeric = targetVal;
  if (Math.abs(targetVal - from) < 0.01) {
    el.textContent = formatEur(targetVal, decimals);
    return;
  }
  const duration = 480;
  const start = performance.now();
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const cur = from + (targetVal - from) * easeOut(t);
    el.textContent = formatEur(cur, decimals);
    if (t < 1) {
      __odometerRaf = requestAnimationFrame(step);
    } else {
      el.textContent = formatEur(targetVal, decimals);
      __odometerRaf = null;
    }
  };
  __odometerRaf = requestAnimationFrame(step);
}

function renderMorningBrief(data, portfolios) {
  const bar = document.getElementById("morning-brief-bar");
  if (!bar) return;
  const david = (portfolios || []).find((p) => p.id === "david_global");
  const dayVal = david && Number.isFinite(david.jour) ? david.jour : NaN;
  const btcChg = state.cryptoPrices?.btc?.change24h;
  const vix = data?.kv?.MACRO_VIX;
  const vixLabel = Number.isFinite(vix) ? (vix < 18 ? "Calme" : vix < 25 ? "Tension" : "Panique") : "";
  const vixCls = Number.isFinite(vix) ? (vix < 18 ? "up" : vix < 25 ? "warn" : "down") : "";
  const hist = (data?.history || []).filter((h) => Number.isFinite(h.david) && h.david > 0);
  const netNow = hist.length ? hist[hist.length - 1].david : 0;
  const pct1M = netNow > 0 ? (netNow / 1000000) * 100 : 0;

  const pills = [];
  if (Number.isFinite(dayVal)) {
    pills.push(`<span class="brief-pill">Journée <strong class="money-mask ${dayVal >= 0 ? "up" : "down"}">${formatSignedEur(dayVal, 0)}</strong></span>`);
  }
  if (Number.isFinite(btcChg)) {
    pills.push(`<span class="brief-pill">BTC 24h <strong class="${btcChg >= 0 ? "up" : "down"}">${formatPct(btcChg, 2)}</strong></span>`);
  }
  if (Number.isFinite(vix)) {
    pills.push(`<span class="brief-pill">VIX <strong class="${vixCls}">${vix.toFixed(1).replace(".", ",")} (${vixLabel})</strong></span>`);
  }
  if (pct1M > 0) {
    pills.push(`<span class="brief-pill">🎯 Cap 1 M€ <strong class="accent">${pct1M.toFixed(1).replace(".", ",")} %</strong></span>`);
  }
  const sp = data?.kv?.BOURSE_DAVID_PV;
  if (Number.isFinite(sp)) {
    pills.push(`<span class="brief-pill">PV Bourse <strong class="money-mask ${sp >= 0 ? "up" : "down"}">${formatSignedEur(sp, 0)}</strong></span>`);
  }
  bar.innerHTML = pills.join("");
}

function renderXrayTopStocks(data) {
  const el = document.getElementById("pro-xray-stocks-list");
  if (!el) return;
  const geo = data?.geoAndEtf || [];
  const usaEntry = geo.find((g) => String(g.label || "").toLowerCase().includes("usa"));
  const usaAmount = usaEntry ? usaEntry.amount : 0;
  const spItems = (state.marketIndices?.sp500?.items || []).slice(0, 10);
  const totCapMrd = Number(state.marketIndices?.sp500?.capMrd) || 0;

  if (!usaAmount || !spItems.length) {
    el.innerHTML = `<div style="font-size:12px;color:var(--text-secondary);">Données S&amp;P 500 en cours de chargement…</div>`;
    return;
  }

  // Estimation de la part de chaque géant dans l'indice (~50 000 Mrd$ si capMrd absent)
  const idxCap = totCapMrd > 10000 ? totCapMrd : 52000;
  const items = spItems
    .map((it) => {
      const cap = Number(it.capMrd) || 0;
      const weight = idxCap > 0 ? cap / idxCap : 0;
      const estEur = usaAmount * weight;
      return { name: it.nom || it.ticker, ticker: it.ticker, weightPct: weight * 100, estEur };
    })
    .filter((i) => i.estEur > 0)
    .sort((a, b) => b.estEur - a.estEur);

  const maxEur = items.length ? items[0].estEur : 1;
  el.innerHTML = items
    .map((it) => {
      const barW = Math.max(6, (it.estEur / maxEur) * 100);
      return `
        <div class="xray-stock-card">
          <div class="xray-stock-top">
            <span class="xray-stock-name" title="${escapeHtml(it.name)}">${escapeHtml(it.ticker || it.name)}</span>
            <span class="xray-stock-pct">${it.weightPct.toFixed(1).replace(".", ",")} %</span>
          </div>
          <div class="xray-stock-val money-mask tabular-nums">${formatEur(it.estEur, 0)}</div>
          <div class="xray-bar-track"><div class="xray-bar-fill" style="width:${barW.toFixed(1)}%;"></div></div>
          <div style="font-size:10.5px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.name)}</div>
        </div>
      `;
    })
    .join("");
}

function initCommandPalette() {
  const modal = document.getElementById("cmdk-modal");
  const input = document.getElementById("cmdk-input");
  const resultsEl = document.getElementById("cmdk-results");
  const openBtn = document.getElementById("cmdk-open-btn");
  const closeBtn = document.getElementById("cmdk-close-btn");
  const backdrop = document.getElementById("cmdk-backdrop");
  if (!modal || !input || !resultsEl || modal.dataset.bound) return;
  modal.dataset.bound = "1";

  const buildItems = () => {
    const items = [
      { group: "Portefeuilles", label: "David — Patrimoine Global", sub: "Vue complète", run: () => { state.selectedPortfolioId = "david_global"; state.selectedMacroId = null; setDefaultPeriod("1J"); renderAll(); } },
      { group: "Portefeuilles", label: "David — Bourse & ETF", sub: "PEA / AV / PER", run: () => { state.selectedPortfolioId = "david_bourse"; state.selectedMacroId = null; setDefaultPeriod("1J"); renderAll(); } },
      { group: "Portefeuilles", label: "David — Crypto", sub: "BTC & ETH", run: () => { state.selectedPortfolioId = "david_crypto"; state.selectedMacroId = null; setDefaultPeriod("1J"); renderAll(); } },
      { group: "Portefeuilles", label: "Immobilier SCPI", sub: "Remake Live", run: () => { state.selectedPortfolioId = "immo_scpi"; state.selectedMacroId = null; setDefaultPeriod("MAX"); renderAll(); } },
      { group: "Navigation", label: "Avoirs & Enveloppes", sub: "Onglet", run: () => document.getElementById("tab-btn-avoirs")?.click() },
      { group: "Navigation", label: "Vision & Stratégie (TRI, Retraite, 1 M€)", sub: "Global", run: () => { state.selectedPortfolioId = "david_global"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-insights")?.click(); } },
      { group: "Navigation", label: "Analyses Bourse (Benchmark, X-Ray Top 10)", sub: "Bourse & ETF", run: () => { state.selectedPortfolioId = "david_bourse"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-insights")?.click(); } },
      { group: "Navigation", label: "Achats par actif", sub: "Bourse & ETF", run: () => { state.selectedPortfolioId = "david_bourse"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-transactions")?.click(); } },
      { group: "Navigation", label: "Achats BTC & ETH", sub: "Crypto", run: () => { state.selectedPortfolioId = "david_crypto"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-transactions")?.click(); } },
      { group: "Navigation", label: "Fondamentaux & On-Chain (BTC/ETH, Halving, Fear & Greed)", sub: "Crypto", run: () => { state.selectedPortfolioId = "david_crypto"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-crypto-onchain")?.click(); } },
      { group: "Navigation", label: "Marchés & Indices (Top 20 & Heatmaps)", sub: "Bourse & ETF", run: () => { state.selectedPortfolioId = "david_bourse"; state.selectedMacroId = null; renderAll(); document.getElementById("tab-btn-indices")?.click(); } },
      { group: "Actions rapides", label: "Ouvrir le LIVE Wall (plein écran temps réel)", sub: "ETF & Crypto", run: () => openLiveWall() },
      { group: "Actions rapides", label: "Basculer Thème Clair / Sombre", sub: "Affichage", run: () => document.getElementById("theme-toggle-btn")?.click() },
      { group: "Actions rapides", label: "Guide Patrimoine & Économie (PEA, ETF, SCPI…)", sub: "Académie", run: () => openGuideModal("enveloppes") },
      { group: "Actions rapides", label: "Rejouer la courbe (Replay)", sub: "Animation", run: () => toggleChartReplay() },
      { group: "Actions rapides", label: "Mode Confidentialité", sub: "Masquer les €", run: () => document.getElementById("privacy-toggle-btn")?.click() },
      { group: "Actions rapides", label: "Plein écran application", sub: "Affichage", run: () => document.getElementById("app-fullscreen-btn")?.click() },
      { group: "Actions rapides", label: "Actualiser les données", sub: "Synchronisation", run: () => document.getElementById("refresh-btn")?.click() },
    ];
    if (typeof MACRO_META !== "undefined") {
      Object.keys(MACRO_META).forEach((id) => {
        const m = MACRO_META[id];
        items.push({
          group: "Indices & ETF",
          label: m.name,
          sub: m.tag || "Marché",
          run: () => {
            state.selectedMacroId = id;
            setDefaultPeriod("1J");
            renderAll();
            loadMacroChart(id);
          },
        });
      });
    }
    return items;
  };

  const renderList = (query = "") => {
    const q = query.trim().toLowerCase();
    const all = buildItems().filter(
      (it) => !q || it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q) || it.group.toLowerCase().includes(q)
    );
    if (!all.length) {
      resultsEl.innerHTML = `<div style="padding:18px;text-align:center;color:#64748B;font-size:13px;">Aucun résultat pour « ${escapeHtml(query)} »</div>`;
      return;
    }
    const groups = {};
    all.forEach((it) => {
      if (!groups[it.group]) groups[it.group] = [];
      groups[it.group].push(it);
    });
    resultsEl.innerHTML = Object.keys(groups)
      .map(
        (g) =>
          `<div class="cmdk-group-label">${escapeHtml(g)}</div>` +
          groups[g]
            .map(
              (it) =>
                `<button type="button" class="cmdk-item" data-cmdk-idx="${all.indexOf(it)}"><span>${escapeHtml(it.label)}</span><span class="cmdk-item-sub">${escapeHtml(it.sub)}</span></button>`
            )
            .join("")
      )
      .join("");
    resultsEl.querySelectorAll(".cmdk-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.cmdkIdx);
        close();
        all[idx]?.run();
      });
    });
  };

  const open = () => {
    modal.classList.remove("hidden");
    input.value = "";
    renderList("");
    setTimeout(() => input.focus(), 20);
  };
  const close = () => modal.classList.add("hidden");

  openBtn?.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", close);
  input.addEventListener("input", () => renderList(input.value));
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (modal.classList.contains("hidden")) open();
      else close();
    } else if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      close();
    }
  });
}

/* ==================== CRYPTO FUNDAMENTALS & ON-CHAIN ==================== */

let __cryptoOnchainCache = null;

function formatCompactNum(n, suffix = "") {
  if (!Number.isFinite(n)) return "—";
  if (n >= 1e12) return `${(n / 1e12).toFixed(2).replace(".", ",")} T${suffix}`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace(".", ",")} Md${suffix}`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2).replace(".", ",")} M${suffix}`;
  return `${Math.round(n).toLocaleString("fr-FR")}${suffix}`;
}

async function loadAndRenderCryptoOnchain() {
  const macroEl = document.getElementById("crypto-macro-panel");
  const gridEl = document.getElementById("crypto-fundamentals-grid");
  if (!macroEl || !gridEl) return;

  if (!__cryptoOnchainCache) {
    // Restaurer depuis le cache local (30 min) pour éviter les blocages 429 CoinGecko
    try {
      const raw = localStorage.getItem("patrimoine_onchain_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - parsed.ts < 30 * 60 * 1000 && (parsed.btc || parsed.eth)) {
          __cryptoOnchainCache = parsed;
        }
      }
    } catch (_) {}
  }

  if (!__cryptoOnchainCache) {
    macroEl.innerHTML = `<div style="font-size:12.5px;color:#94A3B8;">Chargement des données on-chain en direct (CoinGecko &amp; Alternative.me)…</div>`;
    try {
      const fetchJsonSafe = async (url) => {
        const r = await fetch(url);
        if (!r.ok) return null;
        return r.json();
      };
      const fngJson = await fetchJsonSafe("https://api.alternative.me/fng/?limit=1").catch(() => null);
      const btcJson = await fetchJsonSafe("https://api.coingecko.com/api/v3/coins/bitcoin?localization=false&tickers=false&community_data=false&developer_data=false").catch(() => null);
      await new Promise((res) => setTimeout(res, 250));
      const ethJson = await fetchJsonSafe("https://api.coingecko.com/api/v3/coins/ethereum?localization=false&tickers=false&community_data=false&developer_data=false").catch(() => null);
      await new Promise((res) => setTimeout(res, 250));
      let globalJson = await fetchJsonSafe("https://api.coingecko.com/api/v3/global").catch(() => null);
      if (!globalJson?.data) {
        // Fallback gratuit sans limite CoinGecko : CoinPaprika global
        const cp = await fetchJsonSafe("https://api.coinpaprika.com/v1/global").catch(() => null);
        if (cp && Number.isFinite(cp.bitcoin_dominance_percentage)) {
          const eurusd = Number(state.rawData?.kv?.MACRO_EURUSD) || 1.07;
          const mcapEur = Number.isFinite(cp.market_cap_usd) ? cp.market_cap_usd / eurusd : null;
          globalJson = {
            data: {
              market_cap_percentage: {
                btc: cp.bitcoin_dominance_percentage,
                eth: null,
              },
              total_market_cap: {
                eur: mcapEur,
              },
            },
          };
        }
      }
      __cryptoOnchainCache = {
        ts: Date.now(),
        fng: fngJson?.data?.[0] || null,
        global: globalJson?.data || null,
        btc: btcJson || null,
        eth: ethJson || null,
      };
      if (btcJson || ethJson || globalJson?.data) {
        try { localStorage.setItem("patrimoine_onchain_v1", JSON.stringify(__cryptoOnchainCache)); } catch (_) {}
      }
    } catch (_) {
      __cryptoOnchainCache = { fng: null, global: null, btc: null, eth: null };
    }
  }

  const { fng, global: gData, btc, eth } = __cryptoOnchainCache;

  // 1. Sentiment Fear & Greed + Dominance BTC + Market Cap globale
  const fngVal = Number(fng?.value);
  const fngLabelMap = {
    "Extreme Fear": "Peur extrême",
    Fear: "Peur",
    Neutral: "Neutre",
    Greed: "Cupidité",
    "Extreme Greed": "Cupidité extrême",
  };
  const fngFr = fngLabelMap[fng?.value_classification] || fng?.value_classification || "—";
  const fngColor = !Number.isFinite(fngVal) ? "#94A3B8" : fngVal < 25 ? "#EF4444" : fngVal < 45 ? "#F59E0B" : fngVal < 55 ? "#EAB308" : fngVal < 75 ? "#84CC16" : "#10B981";
  const btcDom = gData?.market_cap_percentage?.btc;
  const ethDom = gData?.market_cap_percentage?.eth;
  const totMcap = gData?.total_market_cap?.eur;

  // Prochain halving BTC (~avril 2028)
  const nextHalvingDate = new Date("2028-04-17T00:00:00Z");
  const daysToHalving = Math.max(0, Math.round((nextHalvingDate - Date.now()) / (24 * 3600 * 1000)));

  macroEl.innerHTML = `
    <div class="fng-card">
      <div class="fng-head">
        <div>
          <span style="font-size:11.5px;color:#94A3B8;display:block;">Indice Fear &amp; Greed Crypto</span>
          <strong style="color:${fngColor};font-size:14px;">${escapeHtml(fngFr)}</strong>
        </div>
        <span class="fng-score" style="color:${fngColor};">${Number.isFinite(fngVal) ? `${fngVal} / 100` : "—"}</span>
      </div>
      <div class="fng-bar-track">
        ${Number.isFinite(fngVal) ? `<div class="fng-marker" style="left:${Math.max(2, Math.min(98, fngVal))}%;"></div>` : ""}
      </div>
      <div class="fng-labels"><span>Peur extrême (0)</span><span>Neutre (50)</span><span>Cupidité extrême (100)</span></div>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Dominance Bitcoin (BTC)</span>
      <span class="k-val accent tabular-nums" style="color:#F59E0B;">${Number.isFinite(btcDom) ? `${btcDom.toFixed(1).replace(".", ",")} %` : "—"}</span>
      <span class="k-sub">ETH : ${Number.isFinite(ethDom) ? `${ethDom.toFixed(1).replace(".", ",")} %` : "—"}</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Capitalisation totale crypto</span>
      <span class="k-val tabular-nums">${formatCompactNum(totMcap, " €")}</span>
      <span class="k-sub">Prochain Halving BTC : ~${daysToHalving} j</span>
    </div>
  `;

  // 2. Cartes détaillées Bitcoin & Ethereum
  const buildCoinCard = (coin, coinId, accent, fallbackName, fallbackSym, isBtc) => {
    const md = coin?.market_data || {};
    const price = md.current_price?.eur ?? state.cryptoPrices?.[coinId]?.eur;
    const ath = md.ath?.eur;
    const athPct = md.ath_change_percentage?.eur;
    const mcap = md.market_cap?.eur;
    const vol24 = md.total_volume?.eur;
    const rank = coin?.market_cap_rank;
    const circ = md.circulating_supply;
    const maxSup = isBtc ? 21000000 : md.max_supply;
    const pctMined = maxSup && circ ? (circ / maxSup) * 100 : null;
    const remain = maxSup && circ ? Math.max(0, maxSup - circ) : null;

    // Stats perso de David (fallback fiable sur les ordres si PRU/PRM résumé = 0)
    const mine = getCryptoCoinStats(coinId);
    const cryptoTxs = state.transactionsByOwner?.crypto || [];
    const coinRows = cryptoTxs.filter(
      (t) => t.inPortfolio && String(t.ticker || "").toUpperCase().includes(fallbackSym)
    );
    const earnRows = cryptoTxs.filter(
      (t) => String(t.organisme || "").toLowerCase().includes("earn") && String(t.ticker || "").toUpperCase().includes(fallbackSym)
    );
    const earnQty = earnRows.reduce((s, t) => s + (Number.isFinite(t.nbParts) ? t.nbParts : 0), 0);
    const earnEur =
      Number.isFinite(price) && earnQty > 0
        ? earnQty * price
        : earnRows.reduce((s, t) => s + (Number.isFinite(t.valActuelle) ? t.valActuelle : 0), 0);
    const txPruSum = coinRows.reduce((s, t) => s + (Number.isFinite(t.valPru) ? t.valPru : 0), 0);
    const txPartsSum = coinRows.reduce((s, t) => s + (Number.isFinite(t.nbParts) ? t.nbParts : 0), 0);
    const effParts = mine.parts > 0 ? mine.parts : txPartsSum;
    const pruUnit =
      Number.isFinite(mine.prm) && mine.prm > 0
        ? mine.prm
        : mine.pru > 0 && effParts > 0
          ? mine.pru / effParts
          : txPruSum > 0 && txPartsSum > 0
            ? txPruSum / txPartsSum
            : NaN;
    const needToBreakeven =
      Number.isFinite(pruUnit) && pruUnit > 0 && Number.isFinite(price) && price > 0
        ? ((pruUnit - price) / price) * 100
        : NaN;
    const valAtAth = Number.isFinite(ath) && effParts > 0 ? effParts * ath : NaN;

    const supplyHtml = isBtc
      ? `
        <div class="coin-supply-box">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span style="color:#CBD5E1;font-weight:600;">⛏️ Rareté Bitcoin (offre max : 21 000 000)</span>
            <strong style="color:${accent};font-family:'JetBrains Mono',monospace;">${pctMined ? `${pctMined.toFixed(2).replace(".", ",")} % minés` : "—"}</strong>
          </div>
          <div class="coin-supply-track"><div class="coin-supply-fill" style="width:${pctMined ? pctMined.toFixed(2) : 0}%;"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#94A3B8;font-family:'JetBrains Mono',monospace;">
            <span>En circulation : ${circ ? Math.round(circ).toLocaleString("fr-FR") : "—"} BTC</span>
            <span>Restants : ${remain ? Math.round(remain).toLocaleString("fr-FR") : "—"} BTC</span>
          </div>
        </div>
      `
      : `
        <div class="coin-supply-box">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span style="color:#CBD5E1;font-weight:600;">🔥 Offre Ethereum en circulation</span>
            <strong style="color:${accent};font-family:'JetBrains Mono',monospace;">${circ ? `${(circ / 1e6).toFixed(2).replace(".", ",")} M ETH` : "—"}</strong>
          </div>
          <div style="font-size:11px;color:#94A3B8;margin-top:6px;">Pas de plafond fixe — le mécanisme <strong>EIP-1559</strong> détruit (« burn ») une partie des frais à chaque transaction pour limiter l'inflation.</div>
        </div>
      `;

    const halvingExtra = isBtc
      ? `<div class="coin-metric-tile"><span class="m-lbl">Récompense / bloc (Halving)</span><span class="m-val">3,125 → 1,5625 BTC</span></div>`
      : `<div class="coin-metric-tile"><span class="m-lbl">Consensus réseau</span><span class="m-val">Proof of Stake (PoS)</span></div>`;

    const beLine = Number.isFinite(needToBreakeven)
      ? needToBreakeven > 0
        ? `Il manque <strong style="color:#F59E0B;">+${needToBreakeven.toFixed(1).replace(".", ",")} %</strong> pour retrouver ton PRU moyen (${formatEur(pruUnit, 0)}).`
        : `✅ Tu es <strong>au-dessus</strong> de ton PRU moyen (${formatEur(pruUnit, 0)}).`
      : `PRU moyen non disponible.`;

    return `
      <div class="coin-fund-card" style="--coin-accent:${accent};">
        <div class="coin-fund-head">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="crypto-chip-icon ${coinId}" style="width:40px;height:40px;font-size:18px;overflow:hidden;padding:0;">${isBtc ? '<img src="icons/Bitcoin.jpg" alt="BTC" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />' : '<img src="icons/eth-diamond.svg" alt="ETH" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />'}</span>
            <div>
              <h3 style="margin:0;font-size:16px;color:#F8FAFC;">${fallbackName} (${fallbackSym})</h3>
              <span style="font-size:11.5px;color:#94A3B8;">Rang mondial #${rank || (isBtc ? 1 : 2)} · Cours : ${Number.isFinite(price) ? formatEur(price, 0) : "—"}</span>
            </div>
          </div>
          <span class="pro-tag" style="border-color:${accent}66;color:${accent};background:${accent}1A;">${isBtc ? "Or numérique" : "Smart Contracts"}</span>
        </div>

        ${supplyHtml}

        <div class="coin-metrics-grid">
          <div class="coin-metric-tile"><span class="m-lbl">ATH historique (EUR)</span><span class="m-val">${Number.isFinite(ath) ? formatEur(ath, 0) : "—"}</span></div>
          <div class="coin-metric-tile"><span class="m-lbl">Distance à l'ATH</span><span class="m-val" style="color:${Number.isFinite(athPct) && athPct < 0 ? "#EF4444" : "#10B981"};">${Number.isFinite(athPct) ? `${athPct.toFixed(1).replace(".", ",")} %` : "—"}</span></div>
          <div class="coin-metric-tile"><span class="m-lbl">Capitalisation</span><span class="m-val">${formatCompactNum(mcap, " €")}</span></div>
          <div class="coin-metric-tile"><span class="m-lbl">Volume 24h</span><span class="m-val">${formatCompactNum(vol24, " €")}</span></div>
          ${halvingExtra}
          <div class="coin-metric-tile"><span class="m-lbl">Revenus Bitvavo Earn</span><span class="m-val money-mask" style="color:#10B981;">+${formatEur(earnEur, 2)}</span></div>
        </div>

        <div class="coin-diag-box">
          <strong>📊 Ton diagnostic ${fallbackSym}</strong><br/>
          ${beLine}<br/>
          ${Number.isFinite(valAtAth) ? `Si ${fallbackSym} retrouve son ATH, ta position vaudrait <strong class="money-mask" style="color:#10B981;">${formatEur(valAtAth, 0)}</strong>.` : ""}
        </div>
      </div>
    `;
  };

  gridEl.innerHTML =
    buildCoinCard(btc, "btc", "#F59E0B", "Bitcoin", "BTC", true) +
    buildCoinCard(eth, "eth", "#818CF8", "Ethereum", "ETH", false);
}

function initSidebarCollapse() {
  const btn = document.getElementById("sidebar-collapse-btn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";

  let collapsed = false;
  try {
    collapsed = localStorage.getItem("patrimoine_sidebar_collapsed") === "1";
  } catch (_) {}

  const apply = (on) => {
    document.body.classList.toggle("sidebar-collapsed", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("title", on ? "Afficher la colonne gauche" : "Réduire la colonne gauche");
    const icon = document.getElementById("sidebar-collapse-icon");
    if (icon) icon.setAttribute("data-lucide", on ? "panel-left-open" : "panel-left-close");
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => {
      state.charts.main?.resize();
      state.charts.geoDonut?.resize();
      state.charts.allocationBar?.resize();
      state.charts.sunburst?.resize();
      state.charts.ppDrawdown?.resize();
      state.charts.ppPositions?.resize();
      state.charts.proBenchmark?.resize();
      state.charts.proProjection?.resize();
      state.charts.inlineSupport?.resize();
    }, 260);
  };

  apply(collapsed);

  btn.addEventListener("click", () => {
    collapsed = !collapsed;
    try {
      localStorage.setItem("patrimoine_sidebar_collapsed", collapsed ? "1" : "0");
    } catch (_) {}
    apply(collapsed);
  });
}

/* ==================== SCPI SIMULATOR & GUIDE ACADÉMIE ==================== */

function initScpiSimulator() {
  const capInp = document.getElementById("scpi-sim-cap");
  const rateInp = document.getElementById("scpi-sim-rate");
  const yrsInp = document.getElementById("scpi-sim-years");
  const kpiEl = document.getElementById("scpi-sim-kpis");
  if (!capInp || !rateInp || !yrsInp || !kpiEl) return;

  const update = () => {
    const cap = Number(capInp.value) || 27000;
    const rate = Number(rateInp.value) || 7;
    const yrs = Number(yrsInp.value) || 10;
    document.getElementById("scpi-sim-cap-val").textContent = formatEur(cap, 0);
    document.getElementById("scpi-sim-rate-val").textContent = `${rate.toFixed(1).replace(".", ",")} %`;
    document.getElementById("scpi-sim-years-val").textContent = `${yrs} ans`;

    const annRent = (cap * rate) / 100;
    const monRent = annRent / 12;
    const compounded = cap * Math.pow(1 + rate / 100, yrs);
    const interestGain = compounded - cap;

    kpiEl.innerHTML = `
      <div class="pro-kpi-card">
        <span class="k-label">Loyer mensuel brut estimé</span>
        <span class="k-val up tabular-nums">${formatEur(monRent, 0)} / mois</span>
        <span class="k-sub">Sans gérer aucun locataire</span>
      </div>
      <div class="pro-kpi-card">
        <span class="k-label">Loyer annuel brut estimé</span>
        <span class="k-val tabular-nums">${formatEur(annRent, 0)} / an</span>
        <span class="k-sub">Taux de distribution : ${rate.toFixed(1).replace(".", ",")} %</span>
      </div>
      <div class="pro-kpi-card">
        <span class="k-label">Capital si loyers réinvestis (${yrs} ans)</span>
        <span class="k-val tabular-nums">${formatEur(compounded, 0)}</span>
        <span class="k-sub">Effet boule de neige (hors fiscalité)</span>
      </div>
      <div class="pro-kpi-card">
        <span class="k-label">Gains générés par les loyers</span>
        <span class="k-val up tabular-nums">+${formatEur(interestGain, 0)}</span>
        <span class="k-sub">Soit +${((interestGain / cap) * 100).toFixed(0)} % cumulés</span>
      </div>
    `;
  };

  [capInp, rateInp, yrsInp].forEach((inp) => inp.addEventListener("input", update));
  document.getElementById("scpi-guide-shortcut")?.addEventListener("click", () => openGuideModal("scpi"));
  update();
}

const GUIDE_SECTIONS = {
  enveloppes: () => `
    <div class="table-responsive">
      <table class="data-table">
        <thead>
          <tr><th>Enveloppe</th><th>Plafond versements</th><th>Fiscalité sur les gains</th><th>Disponibilité</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>Livret A</strong></td><td>22 950 €</td><td class="val-up">0 % (exonéré IR &amp; PS)</td><td>Immédiate</td></tr>
          <tr><td><strong>LDDS</strong></td><td>12 000 €</td><td class="val-up">0 % (exonéré IR &amp; PS)</td><td>Immédiate</td></tr>
          <tr><td><strong>PEA</strong></td><td>150 000 €</td><td>Après 5 ans : <strong>0 % IR + 18,6 % PS</strong></td><td>Retrait libre après 5 ans</td></tr>
          <tr><td><strong>PEA-PME</strong></td><td>225 000 €</td><td>Après 5 ans : <strong>0 % IR + 18,6 % PS</strong></td><td>Retrait libre après 5 ans</td></tr>
          <tr><td><strong>Assurance-Vie</strong></td><td>Illimité<br/><span style="font-size:10.5px;color:#F59E0B;">Seuil fiscal : 150 000 €</span></td><td><strong>17,2 % PS</strong> + après 8 ans : abattement 4 600 €/an (9 200 € couple).<br/><span style="font-size:10.5px;color:#CBD5E1;">7,5 % IR &lt; 150 k€ versés · <strong>12,8 % IR &gt; 150 k€</strong></span></td><td>Disponible à tout moment</td></tr>
          <tr><td><strong>PER</strong></td><td>Selon revenus</td><td>Versements déductibles de l'impôt sur le revenu</td><td>Bloqué jusqu'à la retraite (sauf RP)</td></tr>
          <tr><td><strong>CTO / Crypto</strong></td><td>Illimité</td><td>Flat tax (PFU 31,4 %)</td><td>Immédiate</td></tr>
        </tbody>
      </table>
    </div>
    <div class="guide-cards-grid">
      <div class="guide-card clickable" data-detail-key="env_livrets"><h4>Livret A &amp; LDDS <span class="guide-pill green">Précaution</span></h4><p>La base indispensable avant d'investir : épargne de sécurité (3 à 6 mois de dépenses), capital garanti par l'État, disponible en 1 clic et 100 % exonérée d'impôt.</p><span class="guide-card-hint">▼ Cliquer pour les détails</span></div>
      <div class="guide-card clickable" data-detail-key="env_pea"><h4>PEA (Plan d'Épargne en Actions) <span class="guide-pill">Chronologie</span></h4><p>L'enveloppe reine en France pour investir en Bourse (ETFs S&amp;P 500, MSCI World, Émergents éligibles). Les gains composés s'accumulent sans impôt tant qu'ils restent dans le PEA.</p><span class="guide-card-hint">▼ Cliquer pour voir le schéma 5 ans</span></div>
      <div class="guide-card clickable" data-detail-key="env_peapme"><h4>PEA-PME <span class="guide-pill">PME / ETI</span></h4><p>Petit frère du PEA dédié aux petites et moyennes entreprises européennes. Même avantage fiscal après 5 ans, plafond de versements distinct (cumul max PEA + PEA-PME : 225 000 €).</p><span class="guide-card-hint">▼ Cliquer pour les détails</span></div>
      <div class="guide-card clickable" data-detail-key="env_av"><h4>Assurance-Vie <span class="guide-pill">Seuil 150 k€</span></h4><p>Couteau suisse patrimonial : Fonds Euros garantis, ETF, SCPI et avantage énorme en succession (152 500 € par bénéficiaire avant 70 ans). <strong>Prélèvements sociaux : 17,2 %.</strong> Attention au <strong>seuil des 150 000 € de versements</strong> (tous contrats confondus) : au-delà, la fiscalité sur les gains passe de <strong>7,5 % à 12,8 % d'IR</strong> (après 8 ans).</p><span class="guide-card-hint">▼ Cliquer pour voir le schéma fiscal</span></div>
      <div class="guide-card clickable" data-detail-key="env_per"><h4>PER (Plan Épargne Retraite) <span class="guide-pill warn">Long terme</span></h4><p>Permet de déduire vos versements de vos impôts dès aujourd'hui (très intéressant si votre TMI ≥ 30 %). En contrepartie, l'argent est bloqué jusqu'à la retraite.</p><span class="guide-card-hint">▼ Cliquer pour voir l'effet impôt</span></div>
      <div class="guide-card clickable" data-detail-key="env_cto"><h4>CTO &amp; Crypto <span class="guide-pill">Liberté totale</span></h4><p>Aucune limite de montant ni d'actifs (actions US en direct, ETC Or, Bitcoin, Ethereum). Fiscalité simple : la flat tax s'applique uniquement sur les plus-values réalisées.</p><span class="guide-card-hint">▼ Cliquer pour les détails</span></div>
    </div>
    <div id="guide-detail-slot"></div>
  `,
  bourse: () => `
    <div class="guide-cards-grid">
      <div class="guide-card clickable" data-detail-key="bourse_act_obl">
        <h4>Action vs Obligation <span class="guide-pill">Schéma</span></h4>
        <p>Une <strong>action</strong> = une micro-part d'entreprise (Apple, LVMH) : fort potentiel à long terme, mais ça monte et descend. Une <strong>obligation</strong> = un prêt à un État ou une entreprise contre des intérêts réguliers : plus calme et prévisible.</p>
        <span class="guide-card-hint">▼ Cliquer pour voir le schéma</span>
      </div>
      <div class="guide-card clickable" data-detail-key="bourse_indices">
        <h4>Indice (S&amp;P 500, MSCI World) <span class="guide-pill">Carte</span></h4>
        <p>Un panier automatique des plus grandes entreprises : le <strong>S&amp;P 500</strong> suit les 500 géants américains ; le <strong>MSCI World</strong> suit ~1 400 grandes entreprises de 23 pays développés (~70 % USA).</p>
        <span class="guide-card-hint">▼ Cliquer pour voir la répartition</span>
      </div>
      <div class="guide-card clickable" data-detail-key="bourse_etf">
        <h4>C'est quoi un ETF ? <span class="guide-pill green">Clé</span></h4>
        <p>Un fonds coté en Bourse qui réplique un indice automatiquement pour des frais minuscules (~0,15 % à 0,40 %/an contre ~2 % pour un fonds bancaire classique). 1 seul achat = des centaines d'entreprises diversifiées !</p>
        <span class="guide-card-hint">▼ Cliquer pour voir le schéma &amp; frais</span>
      </div>
      <div class="guide-card clickable" data-detail-key="bourse_acc_dist">
        <h4>Capitalisant (Acc) vs Distribuant (Dist) <span class="guide-pill">Schéma</span></h4>
        <p>Un ETF <strong>capitalisant</strong> (ex. CW8, DCAM) réinvestit automatiquement les dividendes dans le fonds (effet boule de neige maximal). Un ETF <strong>distribuant</strong> (ex. EWLD) les verse en espèces.</p>
        <span class="guide-card-hint">▼ Cliquer pour comparer les 2 boucles</span>
      </div>
      <div class="guide-card clickable" data-detail-key="bourse_dca">
        <h4>DCA (Investissement programmé) <span class="guide-pill">Courbe</span></h4>
        <p>Investir la même somme chaque mois, qu'il pleuve ou qu'il fasse soleil. On évite de stresser sur le « bon moment » et on achète automatiquement plus de parts quand les prix baissent.</p>
        <span class="guide-card-hint">▼ Cliquer pour voir l'effet lissage</span>
      </div>
      <div class="guide-card clickable" data-detail-key="bourse_fe">
        <h4>Fonds Euros <span class="guide-pill">Effet cliquet</span></h4>
        <p>La poche sécurisée de l'Assurance-Vie (principalement des obligations d'État et d'entreprises) : le capital est garanti et les intérêts acquis chaque année sont définitivement sécurisés.</p>
        <span class="guide-card-hint">▼ Cliquer pour voir l'effet cliquet</span>
      </div>
    </div>
    <div id="guide-detail-slot"></div>
  `,
  scpi: () => `
    <div class="guide-cards-grid">
      <div class="guide-card clickable" data-detail-key="scpi_flow"><h4>Principe de la « Pierre-Papier » <span class="guide-pill">Schéma</span></h4><p>Une <strong>SCPI</strong> collecte l'argent de milliers d'épargnants pour acheter et gérer des immeubles (bureaux, santé, logistique, commerces). En échange, vous touchez votre part des <strong>loyers</strong> chaque mois ou trimestre.</p><span class="guide-card-hint">▼ Cliquer pour voir le circuit d'un loyer</span></div>
      <div class="guide-card clickable" data-detail-key="scpi_pros"><h4>Les 3 grands avantages</h4><p>① Zéro gestion locative (pas de travaux ni d'impayés à gérer).<br/>② Accessible dès quelques centaines d'euros.<br/>③ Diversification immédiate sur des dizaines d'immeubles en Europe.</p><span class="guide-card-hint">▼ Cliquer pour les détails</span></div>
      <div class="guide-card clickable" data-detail-key="scpi_risks"><h4>Les 3 risques à connaître <span class="guide-pill warn">Important</span></h4><p>① Le <strong>capital n'est pas garanti</strong> (le prix des parts peut baisser si les taux montent).<br/>② La <strong>liquidité</strong> n'est pas instantanée.<br/>③ Les loyers en direct sont imposés comme des revenus fonciers.</p><span class="guide-card-hint">▼ Cliquer pour les détails</span></div>
      <div class="guide-card clickable" data-detail-key="scpi_nofee"><h4>SCPI « sans frais d'entrée »</h4><p>Des SCPI récentes comme <strong>Remake Live</strong> suppriment les 8 à 12 % de frais de souscription initiaux (en contrepartie de frais de gestion légèrement plus élevés et d'une pénalité si retrait anticipé avant 5 ans).</p><span class="guide-card-hint">▼ Cliquer pour comparer</span></div>
    </div>
    <div id="guide-detail-slot"></div>
  `,
  macro: () => `
    <div class="guide-cards-grid">
      <div class="guide-card clickable" data-detail-key="macro_inflation"><h4>Inflation <span class="guide-pill">Schéma</span></h4><p>La hausse générale des prix qui réduit votre pouvoir d'achat chaque année. À 2 %/an, 100 000 € laissés sur un compte courant perdent environ 18 % de pouvoir d'achat en 10 ans.</p><span class="guide-card-hint">▼ Cliquer pour voir l'érosion</span></div>
      <div class="guide-card clickable" data-detail-key="macro_us10y"><h4>Taux US à 10 ans (^TNX) <span class="guide-pill">Boussole mondiale</span></h4><p>Le taux auquel les États-Unis empruntent sur 10 ans. Quand ce taux grimpe vite, emprunter coûte plus cher aux entreprises et l'immobilier/la tech peuvent être chahutés.</p><span class="guide-card-hint">▼ Cliquer pour voir l'effet domino</span></div>
      <div class="guide-card clickable" data-detail-key="macro_vix"><h4>Indice VIX (« indice de la peur »)</h4><p>Mesure la nervosité attendue sur la Bourse américaine.<br/><span class="guide-pill green">&lt; 18 Calme</span> <span class="guide-pill warn">18–25 Tension</span> <span class="guide-pill" style="border-color:#EF4444;color:#FCA5A5;">&gt; 25 Panique</span></p><span class="guide-card-hint">▼ Cliquer pour savoir comment l'interpréter</span></div>
      <div class="guide-card clickable" data-detail-key="macro_fx"><h4>EUR / USD</h4><p>Le prix d'1 euro en dollars. Si le <strong>dollar monte</strong> (EUR/USD baisse), vos ETF américains en euros (S&amp;P 500, World) gagnent mécaniquement de la valeur grâce à l'effet de change — et inversement.</p><span class="guide-card-hint">▼ Cliquer pour un exemple chiffré</span></div>
    </div>
    <div id="guide-detail-slot"></div>
  `,
  crypto: () => `
    <div class="guide-cards-grid">
      <div class="guide-card clickable" data-detail-key="btc_blockchain">
        <h4>Blockchain &amp; Bitcoin (BTC) <span class="guide-pill">Schémas</span></h4>
        <p>Un registre numérique public et infalsifiable partagé par des milliers d'ordinateurs. Bitcoin est souvent comparé à de l'<strong>« or numérique »</strong> car son offre est mathématiquement limitée à <strong>21 000 000</strong> d'unités.</p>
        <span class="guide-card-hint">▼ Cliquer pour voir les schémas simples</span>
      </div>
      <div class="guide-card clickable" data-detail-key="btc_halving">
        <h4>Halving Bitcoin (~tous les 4 ans) <span class="guide-pill warn">Graphique</span></h4>
        <p>Tous les 210 000 blocs, la récompense versée aux mineurs est <strong>divisée par 2</strong> (actuellement 3,125 → 1,5625 BTC en ~2028), ce qui ralentit la création de nouveaux bitcoins.</p>
        <span class="guide-card-hint">▼ Cliquer pour voir la courbe du Halving</span>
      </div>
      <div class="guide-card clickable" data-detail-key="eth_pos">
        <h4>Ethereum (ETH) &amp; Proof of Stake <span class="guide-pill green">Comparatif</span></h4>
        <p>Une plateforme programmable (« smart contracts »). En <strong>Proof of Stake</strong>, vous pouvez mettre vos ETH en <strong>staking</strong> (comme Bitvavo Earn) pour sécuriser le réseau et recevoir un petit rendement.</p>
        <span class="guide-card-hint">▼ Cliquer pour comparer PoW vs PoS</span>
      </div>
      <div class="guide-card clickable" data-detail-key="crypto_risk">
        <h4>Volatilité &amp; règle d'or <span class="guide-pill warn">Prudence</span></h4>
        <p>Des hausses de +100 % comme des chutes de −60 % sont normales en crypto. Règle classique : ne consacrer qu'une <strong>petite poche</strong> (ex. 2 à 5 % du patrimoine) à un horizon long terme.</p>
        <span class="guide-card-hint">▼ Cliquer pour les règles pratiques</span>
      </div>
    </div>
    <div id="guide-detail-slot"></div>
  `,
  simulateurs: () => `
    <div class="guide-card">
      <h4>✨ La magie des intérêts composés</h4>
      <p>Chaque année, les intérêts génèrent eux-mêmes de nouveaux intérêts. Testez l'impact de la durée :</p>
      <div class="proj-controls-grid" style="margin:10px 0;">
        <div class="proj-field"><label>Versement / mois <strong id="g-ci-dca-val">200 €</strong></label><input id="g-ci-dca" type="range" min="50" max="2000" step="50" value="200" /></div>
        <div class="proj-field"><label>Rendement / an <strong id="g-ci-rate-val">7,0 %</strong></label><input id="g-ci-rate" type="range" min="2" max="10" step="0.5" value="7" /></div>
        <div class="proj-field"><label>Durée <strong id="g-ci-yrs-val">25 ans</strong></label><input id="g-ci-yrs" type="range" min="5" max="35" step="1" value="25" /></div>
      </div>
      <div id="g-ci-out" class="pro-kpi-grid"></div>
    </div>
    <div class="guide-card">
      <h4>⚠️ Le piège mathématique des pertes</h4>
      <p>Une perte fait plus mal qu'un gain identique ne répare :</p>
      <div class="table-responsive" style="margin-top:6px;">
        <table class="data-table">
          <thead><tr><th>Baisse subie</th><th class="num">Hausse nécessaire pour revenir à 0</th></tr></thead>
          <tbody>
            <tr><td>−10 %</td><td class="num val-up">+11,1 %</td></tr>
            <tr><td>−25 %</td><td class="num val-up">+33,3 %</td></tr>
            <tr><td>−50 %</td><td class="num val-warn" style="color:#F59E0B;"><strong>+100,0 %</strong></td></tr>
            <tr><td>−70 %</td><td class="num val-down"><strong>+233,3 %</strong></td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
};

function openGuideModal(tabKey = "enveloppes") {
  const modal = document.getElementById("guide-modal");
  if (!modal) return;
  modal.classList.remove("hidden");
  renderGuideTab(tabKey);
  if (window.lucide) window.lucide.createIcons();
}

const GUIDE_DETAILS = {
  env_livrets: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🏦 Livret A &amp; LDDS : le matelas de sécurité</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><div class="guide-steps-row"><div class="guide-step-tile"><strong>Plafond cumulé</strong><span style="font-size:12px;color:#94A3B8;">22 950 € (Livret A) + 12 000 € (LDDS) = <strong>34 950 €</strong> d'épargne totalement défiscalisée (les intérêts peuvent dépasser le plafond).</span></div><div class="guide-step-tile"><strong>Rôle</strong><span style="font-size:12px;color:#94A3B8;">Couvrir 3 à 6 mois de dépenses imprévues pour ne <strong>jamais</strong> être forcé de vendre ses ETF pendant une baisse boursière.</span></div></div></div>`,
  env_pea: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">📅 Chronologie fiscale du PEA (150 000 € max)</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><div class="guide-svg-box"><svg viewBox="0 0 860 150" xmlns="http://www.w3.org/2000/svg"><line x1="60" y1="80" x2="800" y2="80" stroke="#475569" stroke-width="4"/><circle cx="100" cy="80" r="10" fill="#38BDF8"/><text x="100" y="55" text-anchor="middle" fill="#38BDF8" font-size="12" font-weight="700">Ouverture (J0)</text><text x="100" y="114" text-anchor="middle" fill="#CBD5E1" font-size="11">Prendre date dès que possible</text><circle cx="430" cy="80" r="10" fill="#F59E0B"/><text x="430" y="55" text-anchor="middle" fill="#FDE68A" font-size="12" font-weight="700">Avant 5 ans</text><text x="430" y="114" text-anchor="middle" fill="#FCA5A5" font-size="11">Retrait = clôture + PFU 31,4 %</text><circle cx="720" cy="80" r="12" fill="#10B981"/><text x="720" y="55" text-anchor="middle" fill="#6EE7B7" font-size="12" font-weight="700">Après 5 ans ✅</text><text x="720" y="114" text-anchor="middle" fill="#6EE7B7" font-size="11">0 % IR + 18,6 % PS · Retraits libres</text></svg></div></div>`,
  env_peapme: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🏢 PEA-PME : compléter le PEA</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Dédié aux PME et ETI européennes. Même règle fiscale magique après 5 ans (<strong>0 % IR + 18,6 % PS</strong>). Le cumul total des versements PEA + PEA-PME est plafonné à <strong>225 000 €</strong>.</p></div>`,
  env_av: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🛡️ Assurance-Vie : 8 ans &amp; seuil des 150 000 €</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><div class="guide-svg-box"><svg viewBox="0 0 860 165" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="25" width="390" height="115" rx="12" fill="rgba(16,185,129,0.12)" stroke="#10B981" stroke-width="1.6"/><text x="40" y="55" fill="#6EE7B7" font-size="13" font-weight="700">JUSQU'À 150 000 € VERSÉS (après 8 ans)</text><text x="40" y="84" fill="#F8FAFC" font-size="12">• Abattement 4 600 €/an (9 200 € couple)</text><text x="40" y="108" fill="#6EE7B7" font-size="12" font-weight="700">• Au-delà : 7,5 % IR + 17,2 % PS = 24,7 %</text><rect x="450" y="25" width="390" height="115" rx="12" fill="rgba(245,158,11,0.12)" stroke="#F59E0B" stroke-width="1.6"/><text x="470" y="55" fill="#FDE68A" font-size="13" font-weight="700">AU-DELÀ DE 150 000 € VERSÉS</text><text x="470" y="84" fill="#F8FAFC" font-size="12">• Uniquement sur la part dépassant 150 k€</text><text x="470" y="108" fill="#FDE68A" font-size="12" font-weight="700">• 12,8 % IR + 17,2 % PS = 30 %</text></svg></div></div>`,
  env_per: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🎯 PER : l'effet levier fiscal</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Exemple concret : avec une tranche marginale d'imposition (TMI) à <strong>30 %</strong>, verser <strong>3 000 €</strong> sur votre PER vous fait économiser <strong>900 € d'impôt immédiat</strong> — effort réel = <strong>2 100 €</strong>. L'argent reste bloqué jusqu'à la retraite (déblocage possible pour achat de résidence principale).</p></div>`,
  env_cto: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🌐 CTO &amp; Crypto : liberté totale</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Aucun plafond, aucun frais de tenue de compte sur les courtiers en ligne. Permet d'acheter ce qui n'est pas éligible au PEA (Or physique via ETC, actions US en direct, obligations). Les gains retirés sont soumis à la <strong>flat tax (PFU 31,4 %)</strong>.</p></div>`,
  scpi_flow: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🏢 Le circuit d'un loyer SCPI</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><div class="guide-svg-box"><svg viewBox="0 0 860 140" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="25" width="180" height="90" rx="12" fill="rgba(16,185,129,0.14)" stroke="#10B981"/><text x="106" y="64" text-anchor="middle" fill="#6EE7B7" font-size="13" font-weight="700">Locataires pros</text><text x="106" y="86" text-anchor="middle" fill="#CBD5E1" font-size="11">Santé, bureaux, logistique</text><text x="218" y="76" text-anchor="middle" fill="#10B981" font-size="20">→</text><rect x="240" y="25" width="180" height="90" rx="12" fill="rgba(56,189,248,0.14)" stroke="#38BDF8"/><text x="330" y="64" text-anchor="middle" fill="#7DD3FC" font-size="13" font-weight="700">Société de gestion</text><text x="330" y="86" text-anchor="middle" fill="#CBD5E1" font-size="11">Entretien &amp; frais déduits</text><text x="442" y="76" text-anchor="middle" fill="#38BDF8" font-size="20">→</text><rect x="464" y="25" width="180" height="90" rx="12" fill="rgba(129,140,248,0.14)" stroke="#818CF8"/><text x="554" y="64" text-anchor="middle" fill="#A5B4FC" font-size="13" font-weight="700">Distribution nette</text><text x="554" y="86" text-anchor="middle" fill="#CBD5E1" font-size="11">Au prorata de vos parts</text><text x="666" y="76" text-anchor="middle" fill="#F59E0B" font-size="20">→</text><rect x="688" y="25" width="156" height="90" rx="12" fill="rgba(245,158,11,0.14)" stroke="#F59E0B"/><text x="766" y="64" text-anchor="middle" fill="#FDE68A" font-size="13" font-weight="700">Votre compte</text><text x="766" y="86" text-anchor="middle" fill="#CBD5E1" font-size="11">Chaque mois / trim.</text></svg></div></div>`,
  scpi_pros: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">✅ Pourquoi beaucoup d'épargnants complètent avec des SCPI</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Idéal pour diversifier hors de la Bourse et percevoir des revenus réguliers sans jamais chercher de locataire, signer un bail ou payer une toiture imprévue.</p></div>`,
  scpi_risks: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">⚠️ Ce qui peut faire baisser une SCPI</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">La hausse rapide des taux d'intérêt (2022–2024) a fait baisser la valeur de nombreux immeubles de bureaux anciens. Privilégiez un horizon <strong>8 à 10 ans minimum</strong> et des SCPI diversifiées.</p></div>`,
  scpi_nofee: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">💡 Frais d'entrée classiques vs SCPI à 0 %</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Avec <strong>10 % de frais d'entrée</strong>, 10 000 € investis démarrent à 9 000 € (il faut ~2 ans de loyers juste pour revenir à 0). Avec <strong>0 % de frais d'entrée</strong> (ex. Remake Live), <strong>100 % travaille dès le premier jour</strong>.</p></div>`,
  macro_inflation: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🔥 Pouvoir d'achat de 100 000 € laissés à 0 %</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><div class="guide-svg-box"><svg viewBox="0 0 860 140" xmlns="http://www.w3.org/2000/svg"><text x="20" y="34" fill="#CBD5E1" font-size="12">Aujourd'hui</text><rect x="160" y="20" width="600" height="22" rx="5" fill="#10B981"/><text x="772" y="35" fill="#6EE7B7" font-size="12" font-weight="700">100 k€</text><text x="20" y="76" fill="#CBD5E1" font-size="12">Dans 10 ans (2 %)</text><rect x="160" y="62" width="492" height="22" rx="5" fill="#F59E0B"/><text x="664" y="77" fill="#FDE68A" font-size="12" font-weight="700">82 k€</text><text x="20" y="118" fill="#CBD5E1" font-size="12">Dans 20 ans (2 %)</text><rect x="160" y="104" width="403" height="22" rx="5" fill="#EF4444"/><text x="575" y="119" fill="#FCA5A5" font-size="12" font-weight="700">67 k€ (−33 %)</text></svg></div></div>`,
  macro_us10y: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🧭 L'effet domino du taux US à 10 ans</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Quand le taux US 10 ans <strong>monte</strong> : les placements sans risque deviennent plus attirants et les crédits coûtent plus cher → pression sur les actions tech et l'immobilier. Quand il <strong>baisse</strong> : bouffée d'air frais pour les marchés !</p></div>`,
  macro_vix: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">🌡️ Comment lire le VIX en un coup d'œil</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Un VIX bas (<strong>&lt; 18</strong>) signale un marché serein. Un pic soudain (<strong>&gt; 25–30</strong>) correspond souvent à une panique boursière temporaire — historiquement, les investisseurs patients qui maintiennent leur DCA à ce moment-là achètent au rabais.</p></div>`,
  macro_fx: () => `<div class="guide-detail-drawer"><div class="guide-detail-head"><h3 style="margin:0;color:#F8FAFC;">💱 Exemple concret de l'effet de change EUR / USD</h3><button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button></div><p style="margin:0;color:#CBD5E1;font-size:12.5px;">Si le S&amp;P 500 fait <strong>+10 % en dollars</strong> mais que le dollar baisse de <strong>−5 % face à l'euro</strong> (EUR/USD monte), votre ETF S&amp;P 500 en euros n'affiche que <strong>~+4,5 %</strong>. À l'inverse, quand le dollar se renforce, il amplifie vos gains en euros.</p></div>`,
  bourse_act_obl: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">⚖️ Action vs Obligation : le duo de base de tout portefeuille</h3>
          <span style="font-size:12px;color:#94A3B8;">Les actions font grandir le capital ; les obligations amortissent les chocs.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Comparatif Action vs Obligation">
          <rect x="16" y="20" width="390" height="150" rx="14" fill="rgba(56,189,248,0.1)" stroke="#38BDF8" stroke-width="1.6"/>
          <text x="36" y="50" fill="#38BDF8" font-size="14" font-weight="700" font-family="Inter, sans-serif">📈 ACTION = Être copropriétaire</text>
          <text x="36" y="76" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Vous possédez une part d'entreprise (Apple, LVMH…)</text>
          <path d="M36 142 L90 120 L135 135 L195 100 L250 112 L315 78 L370 86" fill="none" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
          <text x="36" y="160" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">Secousses à court terme · Rendement historique ~7–10 %/an</text>

          <rect x="454" y="20" width="390" height="150" rx="14" fill="rgba(129,140,248,0.1)" stroke="#818CF8" stroke-width="1.6"/>
          <text x="474" y="50" fill="#A5B4FC" font-size="14" font-weight="700" font-family="Inter, sans-serif">🛡️ OBLIGATION = Être prêteur</text>
          <text x="474" y="76" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Vous prêtez à un État ou une entreprise contre intérêt</text>
          <path d="M474 134 L540 128 L610 122 L680 116 L750 110 L810 104" fill="none" stroke="#A5B4FC" stroke-width="3" stroke-linecap="round"/>
          <text x="474" y="160" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">Très stable · Rendement modéré ~2–4 %/an</text>
        </svg>
        <div class="guide-svg-caption">Un portefeuille équilibré (ex. 60 % Actions / 40 % Obligations ou Fonds €) profite de la croissance boursière tout en gardant un coussin de sécurité.</div>
      </div>
    </div>
  `,
  bourse_indices: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🌍 Que contiennent vraiment S&amp;P 500, MSCI World &amp; Émergents ?</h3>
          <span style="font-size:12px;color:#94A3B8;">Les indices se mettent à jour tout seuls : les entreprises qui déclinent sortent, les gagnantes entrent.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Répartition géographique des indices">
          <text x="16" y="34" fill="#F8FAFC" font-size="13" font-weight="700">🇺🇸 S&amp;P 500 (500 géants US)</text>
          <rect x="260" y="18" width="560" height="26" rx="6" fill="#38BDF8"/>
          <text x="540" y="36" text-anchor="middle" fill="#0B0F17" font-size="12" font-weight="700">100 % États-Unis</text>

          <text x="16" y="92" fill="#F8FAFC" font-size="13" font-weight="700">🌍 MSCI World (~1 400 titres)</text>
          <rect x="260" y="76" width="398" height="26" rx="6" fill="#38BDF8"/>
          <rect x="662" y="76" width="158" height="26" rx="6" fill="#10B981"/>
          <text x="459" y="94" text-anchor="middle" fill="#0B0F17" font-size="12" font-weight="700">~71 % USA</text>
          <text x="741" y="94" text-anchor="middle" fill="#0B0F17" font-size="11.5" font-weight="700">~29 % Autres</text>

          <text x="16" y="150" fill="#F8FAFC" font-size="13" font-weight="700">🌏 Émergents (AEEM)</text>
          <rect x="260" y="134" width="170" height="26" rx="6" fill="#A78BFA"/>
          <rect x="434" y="134" width="130" height="26" rx="6" fill="#F59E0B"/>
          <rect x="568" y="134" width="120" height="26" rx="6" fill="#EC4899"/>
          <rect x="692" y="134" width="128" height="26" rx="6" fill="#64748B"/>
          <text x="345" y="152" text-anchor="middle" fill="#0B0F17" font-size="11" font-weight="700">Chine</text>
          <text x="499" y="152" text-anchor="middle" fill="#0B0F17" font-size="11" font-weight="700">Inde</text>
          <text x="628" y="152" text-anchor="middle" fill="#0B0F17" font-size="11" font-weight="700">Taïwan</text>
          <text x="756" y="152" text-anchor="middle" fill="#F8FAFC" font-size="11" font-weight="700">Autres</text>
        </svg>
        <div class="guide-svg-caption">💡 Comme le MSCI World contient déjà ~71 % d'entreprises américaines, combiner <strong>S&amp;P 500 + MSCI World</strong> renforce fortement le poids des États-Unis (visible dans ton onglet <em>Exposition géographique réelle</em>).</div>
      </div>
    </div>
  `,
  bourse_etf: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🧺 Pourquoi l'ETF a révolutionné l'épargne</h3>
          <span style="font-size:12px;color:#94A3B8;">Un seul clic pour acheter le marché entier, pour presque zéro frais.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fonctionnement d'un ETF et impact des frais">
          <rect x="14" y="25" width="160" height="115" rx="14" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-width="1.6"/>
          <text x="94" y="65" text-anchor="middle" fill="#38BDF8" font-size="13" font-weight="700">1 SEUL ACHAT</text>
          <text x="94" y="92" text-anchor="middle" fill="#F8FAFC" font-size="18" font-weight="700">ETF (ex. CW8)</text>
          <text x="94" y="116" text-anchor="middle" fill="#94A3B8" font-size="11">Frais ~0,20 % / an</text>
          <text x="200" y="90" text-anchor="middle" fill="#10B981" font-size="22">→</text>
          <rect x="226" y="25" width="240" height="115" rx="14" fill="rgba(16,185,129,0.12)" stroke="#10B981" stroke-width="1.6"/>
          <text x="346" y="55" text-anchor="middle" fill="#6EE7B7" font-size="13" font-weight="700">PANIER DIVERSIFIÉ</text>
          <text x="346" y="84" text-anchor="middle" fill="#E2E8F0" font-size="12">Apple · Microsoft · Nvidia</text>
          <text x="346" y="104" text-anchor="middle" fill="#E2E8F0" font-size="12">LVMH · ASML · Nestlé…</text>
          <text x="346" y="124" text-anchor="middle" fill="#94A3B8" font-size="11">+ 1 394 autres sociétés</text>

          <rect x="500" y="25" width="346" height="115" rx="14" fill="rgba(15,20,28,0.8)" stroke="#475569" stroke-width="1.4"/>
          <text x="520" y="52" fill="#F8FAFC" font-size="12.5" font-weight="700">💸 Impact des frais (100 k€ sur 20 ans à 7 %)</text>
          <text x="520" y="80" fill="#6EE7B7" font-size="11.5">ETF (0,20 %/an)</text>
          <rect x="645" y="68" width="180" height="16" rx="4" fill="#10B981"/>
          <text x="645" y="98" fill="#6EE7B7" font-size="10.5" font-family="JetBrains Mono, monospace">~372 000 €</text>
          <text x="520" y="118" fill="#FCA5A5" font-size="11.5">Fonds banque (2 %)</text>
          <rect x="645" y="106" width="128" height="16" rx="4" fill="#EF4444"/>
          <text x="645" y="135" fill="#FCA5A5" font-size="10.5" font-family="JetBrains Mono, monospace">~265 000 € (−107 k€ !)</text>
        </svg>
      </div>
    </div>
  `,
  bourse_acc_dist: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🔄 Capitalisant (Acc) vs Distribuant (Dist)</h3>
          <span style="font-size:12px;color:#94A3B8;">La différence se joue sur ce que devient chaque dividende versé par les entreprises.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-steps-row">
        <div class="guide-step-tile" style="border-color:rgba(16,185,129,0.45);">
          <strong style="color:#10B981;">♾️ Capitalisant (Acc) — ex. CW8, DCAM</strong>
          <p style="margin:4px 0 0;font-size:12.5px;color:#CBD5E1;">Les dividendes sont <strong>automatiquement réinvestis</strong> dans l'ETF → votre part grossit toute seule sans aucun clic ni frottement. <strong>Idéal en phase de construction de patrimoine.</strong></p>
        </div>
        <div class="guide-step-tile" style="border-color:rgba(56,189,248,0.45);">
          <strong style="color:#38BDF8;">💵 Distribuant (Dist) — ex. EWLD</strong>
          <p style="margin:4px 0 0;font-size:12.5px;color:#CBD5E1;">Les dividendes sont <strong>versés en euros</strong> sur votre compte espèces → pratique si vous cherchez un <strong>complément de revenu</strong> régulier (ex. à la retraite).</p>
        </div>
      </div>
    </div>
  `,
  bourse_dca: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">📅 Comment le DCA transforme une baisse en opportunité</h3>
          <span style="font-size:12px;color:#94A3B8;">En investissant la même somme chaque mois (ex. 200 €), vous achetez automatiquement plus de parts quand c'est moins cher.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 185" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma du DCA">
          <path d="M40 70 Q180 55 260 110 T500 135 T700 65 L820 45" fill="none" stroke="#38BDF8" stroke-width="3"/>
          <circle cx="80" cy="67" r="6" fill="#38BDF8"/><text x="80" y="52" text-anchor="middle" fill="#CBD5E1" font-size="11">100 € → 2,0 parts</text>
          <circle cx="260" cy="110" r="8" fill="#10B981"/><text x="260" y="136" text-anchor="middle" fill="#6EE7B7" font-size="11.5" font-weight="700">66 € → 3,0 parts 🔥</text>
          <circle cx="480" cy="136" r="9" fill="#10B981"/><text x="480" y="162" text-anchor="middle" fill="#6EE7B7" font-size="11.5" font-weight="700">50 € → 4,0 parts 🔥</text>
          <circle cx="700" cy="65" r="6" fill="#38BDF8"/><text x="700" y="48" text-anchor="middle" fill="#CBD5E1" font-size="11">100 € → 2,0 parts</text>
        </svg>
        <div class="guide-svg-caption">Même si le cours finit exactement au même prix qu'au départ (100 €), votre prix moyen d'achat est tombé à <strong>~73 €</strong> → vous êtes déjà en gain !</div>
      </div>
    </div>
  `,
  bourse_fe: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🪜 L'effet cliquet du Fonds Euros</h3>
          <span style="font-size:12px;color:#94A3B8;">Chaque euro d'intérêt gagné en fin d'année est verrouillé pour toujours.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma effet cliquet fonds euros">
          <path d="M50 140 H200 V120 H350 V98 H500 V74 H650 V50 H800" fill="none" stroke="#10B981" stroke-width="4" stroke-linejoin="round"/>
          <text x="125" y="158" text-anchor="middle" fill="#94A3B8" font-size="11.5">Année 1</text>
          <text x="275" y="158" text-anchor="middle" fill="#94A3B8" font-size="11.5">Année 2 (+3 %)</text>
          <text x="425" y="158" text-anchor="middle" fill="#94A3B8" font-size="11.5">Année 3 (+3 %)</text>
          <text x="575" y="158" text-anchor="middle" fill="#94A3B8" font-size="11.5">Année 4 (+3 %)</text>
          <text x="725" y="158" text-anchor="middle" fill="#94A3B8" font-size="11.5">Année 5 (+3 %)</text>
          <text x="425" y="34" text-anchor="middle" fill="#6EE7B7" font-size="13" font-weight="700">🔒 Ne redescend jamais — les gains s'empilent marche après marche</text>
        </svg>
      </div>
    </div>
  `,
  btc_blockchain: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🔗 Comprendre la Blockchain en 30 secondes</h3>
          <span style="font-size:12px;color:#94A3B8;">Imagine un grand cahier comptable photocopié à l'identique sur des milliers d'ordinateurs dans le monde.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>

      <div class="guide-svg-box">
        <svg viewBox="0 0 860 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma des 4 étapes de la blockchain">
          <defs>
            <linearGradient id="gBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.95"/></linearGradient>
            <linearGradient id="gGreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10B981" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.95"/></linearGradient>
            <linearGradient id="gAmber" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.95"/></linearGradient>
            <linearGradient id="gViolet" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#818CF8" stop-opacity="0.28"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.95"/></linearGradient>
          </defs>
          <!-- Step 1 -->
          <rect x="10" y="25" width="180" height="130" rx="14" fill="url(#gBlue)" stroke="#38BDF8" stroke-width="1.6"/>
          <text x="100" y="55" text-anchor="middle" fill="#38BDF8" font-size="13" font-weight="700" font-family="Inter, sans-serif">1. TRANSACTION</text>
          <text x="100" y="88" text-anchor="middle" fill="#F8FAFC" font-size="22">👤 → 👤</text>
          <text x="100" y="114" text-anchor="middle" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Alice envoie 0,01 BTC</text>
          <text x="100" y="133" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">à Bob (sans banque)</text>
          <!-- Arrow -->
          <path d="M196 90 L224 90" stroke="#475569" stroke-width="2.5" marker-end="url(#arr)"/>
          <text x="210" y="82" text-anchor="middle" fill="#38BDF8" font-size="16">→</text>
          <!-- Step 2 -->
          <rect x="230" y="25" width="180" height="130" rx="14" fill="url(#gAmber)" stroke="#F59E0B" stroke-width="1.6"/>
          <text x="320" y="55" text-anchor="middle" fill="#F59E0B" font-size="13" font-weight="700" font-family="Inter, sans-serif">2. VÉRIFICATION</text>
          <text x="320" y="88" text-anchor="middle" fill="#F8FAFC" font-size="22">🖥 🖥 🖥</text>
          <text x="320" y="114" text-anchor="middle" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Le réseau contrôle</text>
          <text x="320" y="133" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">qu'Alice possède les fonds</text>
          <text x="420" y="82" text-anchor="middle" fill="#F59E0B" font-size="16">→</text>
          <!-- Step 3 -->
          <rect x="440" y="25" width="180" height="130" rx="14" fill="url(#gViolet)" stroke="#818CF8" stroke-width="1.6"/>
          <text x="530" y="55" text-anchor="middle" fill="#A5B4FC" font-size="13" font-weight="700" font-family="Inter, sans-serif">3. MISE EN BLOC</text>
          <text x="530" y="88" text-anchor="middle" fill="#F8FAFC" font-size="22">📦 #842 105</text>
          <text x="530" y="114" text-anchor="middle" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Scellée avec une</text>
          <text x="530" y="133" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="JetBrains Mono, monospace">empreinte : #A7F39C</text>
          <text x="630" y="82" text-anchor="middle" fill="#10B981" font-size="16">→</text>
          <!-- Step 4 -->
          <rect x="650" y="25" width="200" height="130" rx="14" fill="url(#gGreen)" stroke="#10B981" stroke-width="1.6"/>
          <text x="750" y="55" text-anchor="middle" fill="#10B981" font-size="13" font-weight="700" font-family="Inter, sans-serif">4. CHAÎNÉ À VIE</text>
          <text x="750" y="88" text-anchor="middle" fill="#F8FAFC" font-size="22">🔒 ⇄ 🔒 ⇄ 🔒</text>
          <text x="750" y="114" text-anchor="middle" fill="#E2E8F0" font-size="12" font-family="Inter, sans-serif">Ajouté à la chaîne</text>
          <text x="750" y="133" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">visible par tous, immuable</text>
        </svg>
        <div class="guide-svg-caption">💡 <strong>En une phrase :</strong> une blockchain est une suite de <em>blocs</em> de transactions reliés entre eux par une empreinte mathématique unique. Personne ne peut la réécrire en secret.</div>
      </div>

      <div class="guide-svg-box">
        <svg viewBox="0 0 860 155" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pourquoi une blockchain est infalsifiable">
          <text x="14" y="24" fill="#F8FAFC" font-size="13" font-weight="700" font-family="Inter, sans-serif">🛡️ Pourquoi personne ne peut tricher ? (L'effet domino)</text>
          <!-- Block 1 tampered -->
          <rect x="14" y="42" width="240" height="96" rx="12" fill="rgba(239,68,68,0.14)" stroke="#EF4444" stroke-width="1.8"/>
          <text x="30" y="68" fill="#FCA5A5" font-size="12" font-weight="700" font-family="Inter, sans-serif">BLOC #101 (MODIFIÉ ❌)</text>
          <text x="30" y="92" fill="#E2E8F0" font-size="11.5" font-family="Inter, sans-serif">Fraude : 0,01 → 100 BTC</text>
          <text x="30" y="114" fill="#FCA5A5" font-size="11" font-family="JetBrains Mono, monospace">Empreinte : #A7F3 → #Z9Q1 !</text>
          <text x="275" y="95" text-anchor="middle" fill="#EF4444" font-size="20">≠</text>
          <!-- Block 2 broken -->
          <rect x="298" y="42" width="250" height="96" rx="12" fill="rgba(239,68,68,0.08)" stroke="#EF4444" stroke-dasharray="5 4" stroke-width="1.5"/>
          <text x="314" y="68" fill="#FCA5A5" font-size="12" font-weight="700" font-family="Inter, sans-serif">BLOC #102 (CASSÉ ❌)</text>
          <text x="314" y="92" fill="#CBD5E1" font-size="11.5" font-family="Inter, sans-serif">Attendait l'empreinte #A7F3</text>
          <text x="314" y="114" fill="#94A3B8" font-size="11" font-family="JetBrains Mono, monospace">Lien rompu → Rejeté</text>
          <text x="570" y="95" text-anchor="middle" fill="#EF4444" font-size="20">≠</text>
          <!-- Block 3 rejected -->
          <rect x="594" y="42" width="252" height="96" rx="12" fill="rgba(16,185,129,0.08)" stroke="#10B981" stroke-width="1.5"/>
          <text x="610" y="68" fill="#6EE7B7" font-size="12" font-weight="700" font-family="Inter, sans-serif">LE RÉSEAU COMPARE ✅</text>
          <text x="610" y="92" fill="#E2E8F0" font-size="11.5" font-family="Inter, sans-serif">15 000+ ordinateurs ont la</text>
          <text x="610" y="114" fill="#6EE7B7" font-size="11.5" font-weight="700" font-family="Inter, sans-serif">vraie copie → Fraude annulée</text>
        </svg>
        <div class="guide-svg-caption">Modifier une seule ligne d'un ancien bloc change son empreinte numérique et <strong>casse tous les blocs suivants</strong>. La majorité des ordinateurs rejette instantanément la copie truquée.</div>
      </div>

      <div class="guide-steps-row">
        <div class="guide-step-tile"><strong>🏦 Sans banque centrale</strong><span style="font-size:12px;color:#94A3B8;">Aucun pays ni entreprise ne peut bloquer un virement ou « imprimer » des bitcoins supplémentaires.</span></div>
        <div class="guide-step-tile"><strong>💎 21 000 000 max</strong><span style="font-size:12px;color:#94A3B8;">Contrairement à l'euro ou au dollar, la quantité totale de BTC est gravée dans le code pour toujours.</span></div>
        <div class="guide-step-tile"><strong>🔑 Clé publique vs privée</strong><span style="font-size:12px;color:#94A3B8;">Clé publique = votre <em>IBAN</em> (on peut la partager). Clé privée = votre <em>code secret</em> (ne jamais la donner !).</span></div>
      </div>
    </div>
  `,
  btc_halving: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">⛏️ L'escalier du Halving Bitcoin (2009 → 2028)</h3>
          <span style="font-size:12px;color:#94A3B8;">Tous les 4 ans, l'arrivée de nouveaux bitcoins sur le marché est divisée par deux.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-svg-box">
        <svg viewBox="0 0 860 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Graphique du halving Bitcoin">
          <text x="16" y="24" fill="#94A3B8" font-size="11.5" font-family="Inter, sans-serif">Nouveaux BTC créés par bloc (toutes les ~10 min)</text>
          <!-- Baseline -->
          <line x1="40" y1="180" x2="830" y2="180" stroke="#475569" stroke-width="1.5"/>
          <!-- Step bars -->
          <rect x="60" y="42" width="110" height="138" rx="6" fill="rgba(245,158,11,0.35)" stroke="#F59E0B" stroke-width="1.5"/>
          <text x="115" y="36" text-anchor="middle" fill="#FDE68A" font-size="12" font-weight="700">50 BTC</text>
          <text x="115" y="200" text-anchor="middle" fill="#94A3B8" font-size="11.5">2009</text>

          <rect x="190" y="111" width="110" height="69" rx="6" fill="rgba(245,158,11,0.35)" stroke="#F59E0B" stroke-width="1.5"/>
          <text x="245" y="104" text-anchor="middle" fill="#FDE68A" font-size="12" font-weight="700">25 BTC</text>
          <text x="245" y="200" text-anchor="middle" fill="#94A3B8" font-size="11.5">2012</text>

          <rect x="320" y="145" width="110" height="35" rx="6" fill="rgba(245,158,11,0.4)" stroke="#F59E0B" stroke-width="1.5"/>
          <text x="375" y="138" text-anchor="middle" fill="#FDE68A" font-size="12" font-weight="700">12,5 BTC</text>
          <text x="375" y="200" text-anchor="middle" fill="#94A3B8" font-size="11.5">2016</text>

          <rect x="450" y="162" width="110" height="18" rx="5" fill="rgba(245,158,11,0.45)" stroke="#F59E0B" stroke-width="1.5"/>
          <text x="505" y="154" text-anchor="middle" fill="#FDE68A" font-size="12" font-weight="700">6,25 BTC</text>
          <text x="505" y="200" text-anchor="middle" fill="#94A3B8" font-size="11.5">2020</text>

          <rect x="580" y="170" width="110" height="10" rx="4" fill="#38BDF8" stroke="#7DD3FC" stroke-width="1.5"/>
          <text x="635" y="158" text-anchor="middle" fill="#38BDF8" font-size="12" font-weight="700">3,125 BTC</text>
          <text x="635" y="200" text-anchor="middle" fill="#38BDF8" font-size="11.5" font-weight="700">2024 (actuel)</text>

          <rect x="710" y="175" width="110" height="5" rx="2" fill="rgba(16,185,129,0.65)" stroke="#10B981" stroke-width="1.2"/>
          <text x="765" y="164" text-anchor="middle" fill="#6EE7B7" font-size="12" font-weight="700">1,5625 BTC</text>
          <text x="765" y="200" text-anchor="middle" fill="#6EE7B7" font-size="11.5">~2028</text>
        </svg>
        <div class="guide-svg-caption">À chaque Halving, si la <strong>demande</strong> reste identique mais que la <strong>nouvelle offre</strong> est divisée par 2, la rareté augmente mécaniquement (même logique économique que l'or).</div>
      </div>
    </div>
  `,
  eth_pos: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">⚡ Proof of Work (Bitcoin) vs Proof of Stake (Ethereum)</h3>
          <span style="font-size:12px;color:#94A3B8;">Les deux grandes méthodes pour sécuriser une blockchain.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-steps-row">
        <div class="guide-step-tile" style="border-color:rgba(245,158,11,0.4);">
          <strong style="color:#F59E0B;">₿ Proof of Work (Bitcoin)</strong>
          <p style="margin:4px 0 0;font-size:12.5px;color:#CBD5E1;">Des ordinateurs spécialisés (« mineurs ») dépensent de l'électricité pour résoudre des énigmes mathématiques et sceller chaque bloc. Ultra-robuste et éprouvé depuis 2009.</p>
        </div>
        <div class="guide-step-tile" style="border-color:rgba(129,140,248,0.4);">
          <strong style="color:#A5B4FC;">Ξ Proof of Stake (Ethereum)</strong>
          <p style="margin:4px 0 0;font-size:12.5px;color:#CBD5E1;">Plus besoin de fermes de serveurs : les détenteurs déposent leurs ETH en garantie (« <strong>staking</strong> ») pour valider les transactions. <strong>99,9 % d'énergie en moins</strong> et un petit rendement versé (ex. Bitvavo Earn).</p>
        </div>
      </div>
    </div>
  `,
  crypto_risk: () => `
    <div class="guide-detail-drawer">
      <div class="guide-detail-head">
        <div>
          <h3 style="margin:0;font-size:17px;color:#F8FAFC;">🛡️ Les 4 règles d'or pour investir sereinement en crypto</h3>
          <span style="font-size:12px;color:#94A3B8;">Comment profiter du potentiel sans mettre en danger son patrimoine.</span>
        </div>
        <button type="button" class="theme-back-btn" data-close-guide-detail>✕ Fermer</button>
      </div>
      <div class="guide-steps-row">
        <div class="guide-step-tile"><strong>1. Petite poche</strong><span style="font-size:12px;color:#94A3B8;">2 % à 5 % du patrimoine global suffit largement pour s'exposer sans empêcher de dormir.</span></div>
        <div class="guide-step-tile"><strong>2. DCA patient</strong><span style="font-size:12px;color:#94A3B8;">Acheter régulièrement de petites sommes lisse les prix face aux montagnes russes.</span></div>
        <div class="guide-step-tile"><strong>3. Rester sur les piliers</strong><span style="font-size:12px;color:#94A3B8;">Bitcoin &amp; Ethereum concentrent l'essentiel du marché et survivent aux cycles baissiers.</span></div>
        <div class="guide-step-tile"><strong>4. Fiscalité simple</strong><span style="font-size:12px;color:#94A3B8;">En France, les échanges <em>crypto ↔ crypto</em> ne sont pas imposés : seule la reconversion en euros déclenche la flat tax (31,4 %).</span></div>
      </div>
    </div>
  `,
};

function renderGuideTab(tabKey) {
  const content = document.getElementById("guide-content");
  if (!content) return;
  document.querySelectorAll(".guide-tab").forEach((t) => t.classList.toggle("active", t.dataset.guideTab === tabKey));
  content.innerHTML = (GUIDE_SECTIONS[tabKey] || GUIDE_SECTIONS.enveloppes)();

  // Brancher les cartes cliquables avec tiroir de détail & schémas en dessous
  content.querySelectorAll("[data-detail-key]").forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.dataset.detailKey;
      const slot = document.getElementById("guide-detail-slot");
      if (!slot || !GUIDE_DETAILS[key]) return;
      const alreadyOpen = card.classList.contains("active-guide-card");
      content.querySelectorAll("[data-detail-key]").forEach((c) => c.classList.remove("active-guide-card"));
      if (alreadyOpen) {
        slot.innerHTML = "";
        return;
      }
      card.classList.add("active-guide-card");
      slot.innerHTML = GUIDE_DETAILS[key]();
      slot.querySelector("[data-close-guide-detail]")?.addEventListener("click", () => {
        card.classList.remove("active-guide-card");
        slot.innerHTML = "";
      });
      setTimeout(() => slot.scrollIntoView({ behavior: "smooth", block: "nearest" }), 40);
    });
  });

  if (tabKey === "simulateurs") {
    const updateCi = () => {
      const dca = Number(document.getElementById("g-ci-dca")?.value) || 200;
      const rate = Number(document.getElementById("g-ci-rate")?.value) || 7;
      const yrs = Number(document.getElementById("g-ci-yrs")?.value) || 25;
      document.getElementById("g-ci-dca-val").textContent = formatEur(dca, 0);
      document.getElementById("g-ci-rate-val").textContent = `${rate.toFixed(1).replace(".", ",")} %`;
      document.getElementById("g-ci-yrs-val").textContent = `${yrs} ans`;
      const rM = Math.pow(1 + rate / 100, 1 / 12) - 1;
      let total = 0;
      for (let m = 0; m < yrs * 12; m++) total = total * (1 + rM) + dca;
      const vers = dca * 12 * yrs;
      const gains = total - vers;
      document.getElementById("g-ci-out").innerHTML = `
        <div class="pro-kpi-card"><span class="k-label">Argent versé</span><span class="k-val">${formatEur(vers, 0)}</span></div>
        <div class="pro-kpi-card"><span class="k-label">Intérêts gagnés</span><span class="k-val up">+${formatEur(gains, 0)}</span></div>
        <div class="pro-kpi-card"><span class="k-label">Capital final</span><span class="k-val">${formatEur(total, 0)}</span></div>
      `;
    };
    ["g-ci-dca", "g-ci-rate", "g-ci-yrs"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateCi));
    updateCi();
  }
}

function initGuideAcademy() {
  const modal = document.getElementById("guide-modal");
  if (!modal || modal.dataset.bound) return;
  modal.dataset.bound = "1";
  const close = () => modal.classList.add("hidden");
  document.getElementById("guide-open-btn")?.addEventListener("click", () => openGuideModal("enveloppes"));
  document.getElementById("guide-close-btn")?.addEventListener("click", close);
  document.getElementById("guide-backdrop")?.addEventListener("click", close);
  document.querySelectorAll(".guide-tab").forEach((btn) => {
    btn.addEventListener("click", () => renderGuideTab(btn.dataset.guideTab));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) close();
  });
}

/* ==================== ANNUAL WRAPPED & LIGHT/DARK THEME ==================== */

function renderAnnualWrapped(data) {
  const pillsEl = document.getElementById("wrapped-year-pills");
  const kpiEl = document.getElementById("wrapped-kpis-grid");
  const titleEl = document.getElementById("wrapped-title");
  if (!pillsEl || !kpiEl) return;

  const hist = (data?.history || []).filter((h) => h.dateObj instanceof Date && Number.isFinite(h.david) && h.david > 0);
  if (hist.length < 2) return;

  const years = [...new Set(hist.map((h) => h.dateObj.getFullYear()))].sort((a, b) => b - a);
  if (!state.wrappedYear || !years.includes(state.wrappedYear)) {
    state.wrappedYear = years[0];
  }
  const yr = state.wrappedYear;
  if (titleEl) titleEl.textContent = `Bilan annuel — Mon année ${yr}`;

  pillsEl.innerHTML = years
    .map((y) => `<button type="button" class="bench-btn wrapped-year-pill${y === yr ? " active" : ""}" data-wrap-year="${y}">${y}</button>`)
    .join("");
  pillsEl.querySelectorAll("[data-wrap-year]").forEach((b) => {
    b.addEventListener("click", () => {
      state.wrappedYear = Number(b.dataset.wrapYear);
      renderAnnualWrapped(data);
    });
  });

  // Relevés de l'année + dernier relevé de l'année précédente comme base de départ
  const prevYearLast = hist.filter((h) => h.dateObj.getFullYear() === yr - 1).slice(-1)[0];
  const yrPts = hist.filter((h) => h.dateObj.getFullYear() === yr);
  const startPt = prevYearLast || yrPts[0];
  const endPt = yrPts[yrPts.length - 1];
  const deltaEur = endPt.david - startPt.david;
  const deltaPct = startPt.david > 0 ? (deltaEur / startPt.david) * 100 : 0;

  // Meilleur / pire mois + ratio de mois positifs
  let best = null;
  let worst = null;
  let posMonths = 0;
  let totMonths = 0;
  const seq = prevYearLast ? [prevYearLast, ...yrPts] : yrPts;
  for (let i = 1; i < seq.length; i++) {
    const d = seq[i].david - seq[i - 1].david;
    const p = seq[i - 1].david > 0 ? (d / seq[i - 1].david) * 100 : 0;
    const lbl = seq[i].dateObj.toLocaleDateString("fr-FR", { month: "short" });
    totMonths++;
    if (d >= 0) posMonths++;
    if (!best || d > best.d) best = { lbl, d, p };
    if (!worst || d < worst.d) worst = { lbl, d, p };
  }

  // Total investi dans l'année (Bourse + Crypto)
  const bourseInv = (state.transactionsByOwner?.david || [])
    .filter((t) => t.dateObj instanceof Date && t.dateObj.getFullYear() === yr && Number.isFinite(t.valPru) && t.valPru > 0 && t.valPru < 15000)
    .reduce((s, t) => s + t.valPru, 0);
  const cryptoInv = (state.transactionsByOwner?.crypto || [])
    .filter((t) => t.dateObj instanceof Date && t.dateObj.getFullYear() === yr && Number.isFinite(t.valPru) && t.valPru > 0)
    .reduce((s, t) => s + t.valPru, 0);
  const totalInv = bourseInv + cryptoInv;

  kpiEl.innerHTML = `
    <div class="pro-kpi-card">
      <span class="k-label">Variation nette ${yr}</span>
      <span class="k-val ${deltaEur >= 0 ? "up" : "down"} money-mask tabular-nums">${formatSignedEur(deltaEur, 0)}</span>
      <span class="k-sub">${formatPct(deltaPct, 1)} (<span class="money-mask">${formatEur(startPt.david, 0)}</span> → <span class="money-mask">${formatEur(endPt.david, 0)}</span>)</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Meilleur mois (${yr})</span>
      <span class="k-val up money-mask tabular-nums">${best ? formatSignedEur(best.d, 0) : "—"}</span>
      <span class="k-sub">${best ? `${best.lbl} (${formatPct(best.p, 1)})` : "—"}</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Pire mois (${yr})</span>
      <span class="k-val ${worst && worst.d < 0 ? "down" : "up"} money-mask tabular-nums">${worst ? formatSignedEur(worst.d, 0) : "—"}</span>
      <span class="k-sub">${worst ? `${worst.lbl} (${formatPct(worst.p, 1)})` : "—"}</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Achats Bourse &amp; Crypto (${yr})</span>
      <span class="k-val money-mask tabular-nums">${formatEur(totalInv, 0)}</span>
      <span class="k-sub">${posMonths} / ${totMonths} mois en hausse</span>
    </div>
  `;
}

function initThemeToggle() {
  const btn = document.getElementById("theme-toggle-btn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";
  let isLight = false;
  try { isLight = localStorage.getItem("patrimoine_theme") === "light"; } catch (_) {}

  const apply = (light) => {
    document.body.classList.toggle("light-theme", light);
    btn.setAttribute("aria-pressed", light ? "true" : "false");
    const icon = document.getElementById("theme-toggle-icon");
    const lbl = document.getElementById("theme-toggle-label");
    if (icon) icon.setAttribute("data-lucide", light ? "moon" : "sun");
    if (lbl) lbl.textContent = light ? "Sombre" : "Clair";
    if (window.lucide) window.lucide.createIcons();
  };
  apply(isLight);

  btn.addEventListener("click", () => {
    isLight = !isLight;
    try { localStorage.setItem("patrimoine_theme", isLight ? "light" : "dark"); } catch (_) {}
    apply(isLight);
  });
}

/* ==================== PV EVOLUTION (BRUT & NET) & TOP 10 US SIDEBAR ==================== */

function renderPvEvolutionChart() {
  const selectEl = document.getElementById("pv-scope-select");
  const chartEl = document.getElementById("pv-evo-chart");
  const kpiEl = document.getElementById("pv-evo-kpis");
  if (!selectEl || !chartEl || !kpiEl) return;

  const rawSupports = state.bilanPerso?.david || [];
  const withBen = rawSupports.filter((s) => (s.benHistory && s.benHistory.length >= 2));

  // Remplir le sélecteur une fois ou à chaque changement de nombre d'enveloppes
  const prevVal = selectEl.value || "ALL_BOURSE";
  const optsHtml = [
    `<option value="ALL_BOURSE">Total Bourse &amp; ETF (toutes enveloppes)</option>`,
    ...withBen.map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(cleanShortLabel(s.name))}</option>`),
  ].join("");
  if (selectEl.dataset.sig !== String(withBen.length)) {
    selectEl.innerHTML = optsHtml;
    selectEl.dataset.sig = String(withBen.length);
    if ([...selectEl.options].some((o) => o.value === prevVal)) selectEl.value = prevVal;
  }

  if (!withBen.length) {
    kpiEl.innerHTML = `<div class="pro-kpi-card"><span class="k-label">Historique mensuel des plus-values non détecté dans gid=0.</span></div>`;
    return;
  }

  const scope = selectEl.value || "ALL_BOURSE";
  const dateMap = new Map();

  const targetSupports =
    scope === "ALL_BOURSE"
      ? withBen.filter((s) => {
          const cat = normalizeCategoryKey(s.category, s.name);
          const nm = String(s.name || "").toLowerCase();
          if (nm.includes("fonds euro") || nm.includes("scpi") || nm.includes("livret") || nm.includes("or ") || nm.includes("gold") || nm.includes("btc") || nm.includes("eth")) return false;
          return cat === "actions" || nm.includes("pea") || nm.includes("sp5") || nm.includes("world") || nm.includes("émerg") || nm.includes("emerg");
        })
      : withBen.filter((s) => s.name === scope);

  targetSupports.forEach((s) => {
    (s.benHistory || []).forEach((pt) => {
      const k = `${pt.dateObj.getFullYear()}-${String(pt.dateObj.getMonth() + 1).padStart(2, "0")}`;
      if (!dateMap.has(k)) dateMap.set(k, { dateObj: pt.dateObj, brut: 0, tax: 0 });
      dateMap.get(k).brut += pt.value;
    });
    (s.taxHistory || []).forEach((pt) => {
      const k = `${pt.dateObj.getFullYear()}-${String(pt.dateObj.getMonth() + 1).padStart(2, "0")}`;
      if (!dateMap.has(k)) dateMap.set(k, { dateObj: pt.dateObj, brut: 0, tax: 0 });
      dateMap.get(k).tax += pt.value;
    });
  });

  const series = [...dateMap.values()].sort((a, b) => a.dateObj - b.dateObj);
  if (series.length < 2) return;

  const labels = series.map((p) => formatShortDate(p.dateObj));
  const brutVals = series.map((p) => Math.round(p.brut));
  const taxVals = series.map((p) => Math.round(p.tax));
  const netVals = series.map((p) => Math.round(p.brut - p.tax));

  // Ajoute le point en direct "Aujourd'hui" pour ALL_BOURSE afin d'aligner le graphique avec le bandeau du haut
  let usedLivePoint = false;
  if (scope === "ALL_BOURSE" && state.rawData) {
    const pBourse = buildPortfolios(state.rawData).find((p) => p.id === "david_bourse");
    if (pBourse && Number.isFinite(pBourse.pv)) {
      const liveBrut = Math.round(pBourse.pv);
      const lastHBrut = brutVals[brutVals.length - 1] || 1;
      const lastHTax = taxVals[taxVals.length - 1] || 0;
      const effRate = lastHBrut > 0 ? Math.min(0.32, Math.max(0.15, lastHTax / lastHBrut)) : PS_AV_RATE;
      const liveTax = Number.isFinite(pBourse.tax)
        ? Math.round(pBourse.tax)
        : Math.round(Math.max(0, liveBrut * effRate));
      labels.push("Aujourd'hui");
      brutVals.push(liveBrut);
      taxVals.push(liveTax);
      netVals.push(liveBrut - liveTax);
      usedLivePoint = true;
    }
  }

  const lastBrut = brutVals[brutVals.length - 1];
  const lastTax = taxVals[taxVals.length - 1];
  const lastNet = netVals[netVals.length - 1];

  kpiEl.innerHTML = `
    <div class="pro-kpi-card">
      <span class="k-label">Plus-value brute actuelle</span>
      <span class="k-val ${lastBrut >= 0 ? "up" : "down"} money-mask tabular-nums">${formatSignedEur(lastBrut, 0)}</span>
      <span class="k-sub">${scope === "ALL_BOURSE" ? `${targetSupports.length} enveloppes consolidées` : escapeHtml(cleanShortLabel(scope))}</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Impôts latents à déduire</span>
      <span class="k-val down money-mask tabular-nums">-${formatEur(Math.abs(lastTax), 0)}</span>
      <span class="k-sub">${usedLivePoint ? "Aligné en direct sur le bandeau (17,2 % PS)" : "Données exactes de votre Sheets"}</span>
    </div>
    <div class="pro-kpi-card">
      <span class="k-label">Plus-value nette estimée</span>
      <span class="k-val ${lastNet >= 0 ? "up" : "down"} money-mask tabular-nums">${formatSignedEur(lastNet, 0)}</span>
      <span class="k-sub">Ce qui vous reste réellement en poche</span>
    </div>
  `;

  if (!state.charts.pvEvo) state.charts.pvEvo = echarts.init(chartEl);
  state.charts.pvEvo.setOption(
    {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#121823",
        borderColor: "#475569",
        textStyle: { color: "#F8FAFC", fontSize: 12 },
        valueFormatter: (v) => formatSignedEur(v, 0),
      },
      legend: {
        top: 0,
        textStyle: { color: "#CBD5E1", fontSize: 11.5 },
      },
      grid: { left: 10, right: 16, top: 34, bottom: 20, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: "rgba(148,163,184,0.28)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.14)", type: "dashed" } },
        axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${Math.round(v / 1000)} k€` },
      },
      series: [
        {
          name: "Plus-value Brute",
          type: "line",
          smooth: true,
          symbol: "none",
          data: brutVals,
          lineStyle: { width: 2.2, color: "#38BDF8", type: "dashed" },
          itemStyle: { color: "#38BDF8" },
        },
        {
          name: "Plus-value Nette (après impôts)",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 4,
          data: netVals,
          lineStyle: { width: 2.6, color: "#10B981" },
          itemStyle: { color: "#10B981" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(16,185,129,0.28)" },
              { offset: 1, color: "rgba(16,185,129,0.02)" },
            ]),
          },
        },
      ],
    },
    true
  );
  requestAnimationFrame(() => state.charts.pvEvo?.resize());
}

const TOP10_STOCK_IDS = [
  "stock_aapl",
  "stock_nvda",
  "stock_msft",
  "stock_amzn",
  "stock_googl",
  "stock_meta",
  "stock_avgo",
  "stock_tsla",
  "stock_brkb",
  "stock_lly",
];

function bindSimpleSidebarCollapse(btnId, listId, storageKey, onExpand) {
  const btn = document.getElementById(btnId);
  const list = document.getElementById(listId);
  if (!btn || !list || btn.dataset.bound) return;
  btn.dataset.bound = "1";
  let expanded = false;
  try { expanded = localStorage.getItem(storageKey) === "1"; } catch (_) {}
  const apply = (open) => {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    list.classList.toggle("hidden", !open);
    if (open && onExpand) onExpand();
  };
  apply(expanded);
  btn.addEventListener("click", () => {
    expanded = !expanded;
    try { localStorage.setItem(storageKey, expanded ? "1" : "0"); } catch (_) {}
    apply(expanded);
  });
}

function initTop10Sidebar() {
  bindSimpleSidebarCollapse("macro-toggle-btn", "macro-list", "patrimoine_macro_open");
  bindSimpleSidebarCollapse("etfs-toggle-btn", "etf-sidebar-list", "patrimoine_etfs_open");
  bindSimpleSidebarCollapse("top10-toggle-btn", "top10-sidebar-list", "patrimoine_top10_open", renderTop10SidebarWidgets);
}

function renderTop10SidebarWidgets() {
  const list = document.getElementById("top10-sidebar-list");
  if (!list || list.classList.contains("hidden")) return;

  list.innerHTML = TOP10_STOCK_IDS.map((id) => {
    const meta = MACRO_META[id];
    const cached = state.relayCache[`${meta.yahooSymbol}_1d`] || state.macroHistoryCache[`${id}_1J`];
    const lastPrice = cached && cached.length ? cached[cached.length - 1].value : NaN;
    const chgPct = cached && cached.length >= 2 ? ((lastPrice - cached[0].value) / cached[0].value) * 100 : NaN;
    const isUp = !Number.isFinite(chgPct) || chgPct >= 0;
    const spark = cached && cached.length >= 2 ? buildMiniSparklineSvg(cached, isUp) : "";
    const chgHtml = Number.isFinite(chgPct)
      ? `<span class="macro-badge ${isUp ? "up" : "down"} tabular-nums" style="color:${isUp ? "#10B981" : "#EF4444"};font-size:11px;font-weight:600;white-space:nowrap;">${isUp ? "+" : ""}${chgPct.toFixed(2).replace(".", ",")} %</span>`
      : "";
    const iconHtml = meta.iconImg
      ? `<img src="${meta.iconImg}" alt="${meta.name}" style="width:24px;height:24px;object-fit:contain;border-radius:6px;background:rgba(255,255,255,0.92);padding:2px;" loading="lazy" />`
      : `<i data-lucide="${meta.icon}"></i>`;
    return `
      <button type="button" class="macro-card${state.selectedMacroId === id ? " active" : ""}" data-macro-id="${id}">
        <div class="macro-left">
          <div class="macro-icon">${iconHtml}</div>
          <div>
            <span class="macro-label">${meta.name}</span>
            <span class="macro-sub">${meta.yahooSymbol}</span>
          </div>
        </div>
        ${spark}
        <div class="macro-right">
          <span class="macro-val tabular-nums">${Number.isFinite(lastPrice) ? `${lastPrice.toFixed(2).replace(".", ",")} $` : "—"}</span>
          ${chgHtml}
        </div>
      </button>
    `;
  }).join("");

  if (window.lucide) window.lucide.createIcons();

  list.querySelectorAll(".macro-card").forEach((b) => {
    b.addEventListener("click", () => {
      state.selectedMacroId = b.dataset.macroId;
      setDefaultPeriod("1J");
      closeMobileSidebar();
      renderAll();
      loadMacroChart(state.selectedMacroId);
    });
  });

  // Charger les cours live à 15 min en arrière-plan pour les actions non encore en cache
  TOP10_STOCK_IDS.forEach((id) => {
    const meta = MACRO_META[id];
    if (!state.relayCache[`${meta.yahooSymbol}_1d`]) {
      fetchRelayChart(meta.yahooSymbol, "1d")
        .then((pts) => {
          if (pts && pts.length) {
            state.macroHistoryCache[`${id}_1J`] = pts;
            if (!list.classList.contains("hidden")) renderTop10SidebarWidgets();
          }
        })
        .catch(() => {});
    }
  });
}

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

  const pCw8 = (rowCw8 && Number.isFinite(rowCw8.parts) ? rowCw8.parts : 0) || sumTxParts("CW8");
  const pEwld = (rowEwld && Number.isFinite(rowEwld.parts) ? rowEwld.parts : 0) || sumTxParts("EWLD");
  const pDcam = (rowDcam && Number.isFinite(rowDcam.parts) ? rowDcam.parts : 0) || sumTxParts("DCAM");
  const pSp5Av = rowSp5Av && Number.isFinite(rowSp5Av.parts) ? rowSp5Av.parts : 0;
  const pSp5Per = rowSp5Per && Number.isFinite(rowSp5Per.parts) ? rowSp5Per.parts : 0;
  const pAeem = (rowAeem && Number.isFinite(rowAeem.parts) ? rowAeem.parts : 0) || sumTxParts("AEEM");
  const pGold = (rowGold && Number.isFinite(rowGold.parts) ? rowGold.parts : 0) || sumTxParts("GOLD");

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

  // Crypto live (aligné sur minuit 00:00 heure locale pour être 100 % synchro avec le graphique 1J)
  const btcInfo = getCryptoCoinStats("btc");
  const ethInfo = getCryptoCoinStats("eth");
  const btcPct = Number.isFinite(btcInfo.changeToday) ? btcInfo.changeToday : (Number.isFinite(btcInfo.change24h) ? btcInfo.change24h : NaN);
  const ethPct = Number.isFinite(ethInfo.changeToday) ? ethInfo.changeToday : (Number.isFinite(ethInfo.change24h) ? ethInfo.change24h : NaN);
  const btcEur = Number.isFinite(btcInfo.midnightEur) && btcInfo.parts > 0
    ? btcInfo.parts * (btcInfo.price - btcInfo.midnightEur)
    : (Number.isFinite(btcPct) && btcInfo.val > 0 ? btcInfo.val - btcInfo.val / (1 + btcPct / 100) : 0);
  const ethEur = Number.isFinite(ethInfo.midnightEur) && ethInfo.parts > 0
    ? ethInfo.parts * (ethInfo.price - ethInfo.midnightEur)
    : (Number.isFinite(ethPct) && ethInfo.val > 0 ? ethInfo.val - ethInfo.val / (1 + ethPct / 100) : 0);
  const btcPts = state.macroHistoryCache["btc_1J"] || [];
  const ethPts = state.macroHistoryCache["eth_1J"] || [];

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

/* ==================== APP FULLSCREEN & CHART REPLAY ==================== */

function initAppFullscreen() {
  const btn = document.getElementById("app-fullscreen-btn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";

  const syncUi = () => {
    const isFs = Boolean(document.fullscreenElement);
    btn.classList.toggle("active", isFs);
    btn.setAttribute("aria-pressed", isFs ? "true" : "false");
    const icon = document.getElementById("app-fs-icon");
    const lbl = document.getElementById("app-fs-label");
    if (icon) icon.setAttribute("data-lucide", isFs ? "minimize" : "maximize");
    if (lbl) lbl.textContent = isFs ? "Quitter" : "Plein écran";
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => {
      state.charts.main?.resize();
      state.charts.sunburst?.resize();
      state.charts.proBenchmark?.resize();
      state.charts.proProjection?.resize();
    }, 120);
  };

  btn.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (_) {}
  });

  document.addEventListener("fullscreenchange", syncUi);
}

let __replayTimer = null;
let __replayOriginalOption = null;
let __replayOptionKey = null;

function stopChartReplay(restore = true) {
  if (__replayTimer) {
    clearTimeout(__replayTimer);
    __replayTimer = null;
  }
  const btn = document.getElementById("chart-replay-btn");
  const icon = document.getElementById("chart-replay-icon");
  const lbl = document.getElementById("chart-replay-label");
  const hud = document.getElementById("replay-hud");
  if (btn) btn.classList.remove("active");
  if (icon) icon.setAttribute("data-lucide", "play");
  if (lbl) lbl.textContent = "Replay";
  if (hud) hud.classList.add("hidden");
  if (window.lucide) window.lucide.createIcons();

  const curKey = `${state.selectedMacroId || state.selectedPortfolioId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  if (restore && __replayOptionKey === curKey && window.__cleanMainChartKey === curKey && state.charts.main) {
    const cleanOpt = window.__cleanMainChartOption;
    if (cleanOpt) {
      try { state.charts.main.setOption(cleanOpt, true); } catch (_e) {}
    }
  }
  __replayOriginalOption = null;
  __replayOptionKey = null;
}

function setDefaultPeriod(period) {
  state.period = period;
  document.querySelectorAll('.period-btn[data-period]').forEach((b) => {
    b.classList.toggle('active', b.dataset.period === period);
  });
}

function scheduleAutoReplay() {
  if (state.chartMode === "candle") return;
  if (!state.selectedMacroId && state.selectedPortfolioId === "immo_scpi") return;
  const key = `${state.selectedMacroId || state.selectedPortfolioId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  if (window.__lastReplayAutoKey === key) return;
  const chart = state.charts.main;
  if (!chart) return;
  const opt = chart.getOption();
  const rawLen = opt?.series?.[0]?.data?.length || 0;
  if (rawLen < 3) return;
  window.__lastReplayAutoKey = key;
  __replayOptionKey = key;
  if (__replayTimer) stopChartReplay(false);
  setTimeout(() => {
    const curKey = `${state.selectedMacroId || state.selectedPortfolioId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
    if (curKey === key && state.chartMode !== "candle" && !__replayTimer) {
      toggleChartReplay(1900, 600);
    }
  }, 120);
}

function toggleChartReplay(targetDurationMs = 3200, holdEndMs = 1600) {
  if (__replayTimer) {
    stopChartReplay(true);
    return;
  }
  const chart = state.charts.main;
  if (!chart) return;
  const opt = chart.getOption();
  const s0 = opt?.series?.[0];
  const xLabels = opt?.xAxis?.[0]?.data || [];
  const rawData = s0?.data || [];
  if (!rawData.length || rawData.length < 3) return;

  // Extraire valeurs numériques propres
  const vals = rawData.map((d) => (typeof d === "object" && d !== null ? Number(d.value) : Number(d)));
  const validVals = vals.filter((v) => Number.isFinite(v));
  if (validVals.length < 3) return;

  const yMin = Math.min(...validVals);
  const yMax = Math.max(...validVals);
  const pad = (yMax - yMin) * 0.12 || 1;

  const startVal = validVals[0];
  // Stocker la clé pour ne jamais restaurer une vue obsolète
  const curKey = `${state.selectedMacroId || state.selectedPortfolioId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  __replayOptionKey = curKey;
  __replayOriginalOption = window.__cleanMainChartKey === curKey ? window.__cleanMainChartOption : null;

  const btn = document.getElementById("chart-replay-btn");
  const icon = document.getElementById("chart-replay-icon");
  const lbl = document.getElementById("chart-replay-label");
  const hud = document.getElementById("replay-hud");
  if (btn) btn.classList.add("active");
  if (icon) icon.setAttribute("data-lucide", "square");
  if (lbl) lbl.textContent = "Stop";
  if (hud) hud.classList.remove("hidden");
  if (window.lucide) window.lucide.createIcons();

  // Déterminer le formatage selon l'actif courant
  const formatVal = (v) => {
    if (!Number.isFinite(v)) return "—";
    if (state.selectedMacroId && typeof MACRO_META !== "undefined" && MACRO_META[state.selectedMacroId]) {
      return formatMacroValue(v, MACRO_META[state.selectedMacroId]);
    }
    return formatEur(v, 0);
  };

  // Rythme fluide : durée configurable (1,9 s en auto, 3,2 s au clic Replay)
  const total = vals.length;
  const stepMs = Math.max(18, Math.min(95, Math.round(targetDurationMs / total)));
  let idx = 1;

  const tick = () => {
    const slice = vals.slice(0, idx);
    const curVal = slice[slice.length - 1];
    const label = xLabels[idx - 1] ?? "";
    const pct = startVal !== 0 && Number.isFinite(curVal) ? ((curVal - startVal) / Math.abs(startVal)) * 100 : 0;
    const isUp = Number.isFinite(curVal) ? curVal >= startVal : true;
    const lineColor = isUp ? "#10B981" : "#EF4444";

    if (hud) {
      hud.innerHTML = `
        <span class="replay-hud-dot" style="background:${lineColor};"></span>
        <span style="color:#94A3B8;">${escapeHtml(label)}</span>
        <strong class="money-mask">${escapeHtml(formatVal(curVal))}</strong>
        <span style="color:${lineColor};font-weight:700;">${pct >= 0 ? "+" : ""}${pct.toFixed(2).replace(".", ",")} %</span>
        <span style="color:#64748B;font-size:10.5px;">${Math.round((idx / total) * 100)} %</span>
      `;
    }

    const paddedData = [...slice, ...new Array(total - idx).fill(null)];
    const tipData = Number.isFinite(curVal) ? [[idx - 1, curVal]] : [];

    chart.setOption(
      {
        animation: false,
        backgroundColor: "transparent",
        grid: { left: 12, right: 18, top: 20, bottom: 24, containLabel: true },
        xAxis: {
          type: "category",
          boundaryGap: false,
          data: xLabels,
          axisLine: { lineStyle: { color: "rgba(148,163,184,0.28)" } },
          axisLabel: { color: "#94A3B8", fontSize: 11 },
        },
        yAxis: {
          type: "value",
          min: yMin - pad,
          max: yMax + pad,
          splitLine: { lineStyle: { color: "rgba(148,163,184,0.14)", type: "dashed" } },
          axisLabel: { color: "#94A3B8", fontSize: 11 },
        },
        series: [
          {
            name: "Replay",
            type: "line",
            smooth: false,
            symbol: "none",
            data: paddedData,
            lineStyle: { width: 2.6, color: lineColor },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: isUp ? "rgba(16,185,129,0.34)" : "rgba(239,68,68,0.34)" },
                { offset: 1, color: isUp ? "rgba(16,185,129,0.01)" : "rgba(239,68,68,0.01)" },
              ]),
            },
          },
          {
            name: "Référence départ",
            type: "line",
            symbol: "none",
            silent: true,
            data: new Array(total).fill(startVal),
            lineStyle: { width: 1.1, color: "rgba(148,163,184,0.5)", type: "dotted" },
          },
          {
            name: "Point actif",
            type: "effectScatter",
            coordinateSystem: "cartesian2d",
            data: tipData,
            symbolSize: 10,
            rippleEffect: { brushType: "stroke", scale: 3.8, period: 1.4 },
            itemStyle: { color: lineColor, shadowBlur: 14, shadowColor: lineColor },
            z: 10,
          },
        ],
      },
      true
    );

    if (idx < total) {
      idx += 1;
      __replayTimer = setTimeout(tick, stepMs);
    } else {
      // Garde l'image finale avec le point pulsant puis restaure le graphique interactif complet
      __replayTimer = setTimeout(() => stopChartReplay(true), holdEndMs);
    }
  };

  tick();
}


// ==================== ZONE MÉDIAS DIRECT (RADIO & TV) ====================
(function initMediaPlayer() {
  const RADIO_STREAMS = {
    bfm: {
      name: "BFM Business",
      urls: [
        "https://audio.bfmtv.com/bfmbusiness_128.mp3",
        "https://chai5she.cdn.dvmr.fr/bfmbusiness",
      ],
    },
  };

  const YT_STORAGE_KEY = "patrimoine_custom_yt_v1";
  const DEFAULT_YT_ITEMS = [
    {
      id: "bloomberg",
      label: "📈 Bloomberg TV",
      type: "channel",
      value: "UCIALMKvObZNtJ6AmdCLP7Lg",
      fixed: true,
    },
  ];

  const loadYtItems = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(YT_STORAGE_KEY) || "[]");
      if (Array.isArray(raw)) {
        return [...DEFAULT_YT_ITEMS, ...raw.filter((x) => x && x.id && x.value && x.label)];
      }
    } catch (_e) {}
    return [...DEFAULT_YT_ITEMS];
  };

  const saveCustomYtItems = (items) => {
    try {
      localStorage.setItem(
        YT_STORAGE_KEY,
        JSON.stringify(items.filter((x) => !x.fixed))
      );
    } catch (_e) {}
  };

  const parseYouTubeUrl = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return null;
    // Direct UC... channel ID
    if (/^UC[a-zA-Z0-9_-]{20,}$/.test(s)) {
      return { type: "channel", value: s, label: "Chaîne Live" };
    }
    try {
      const u = new URL(s.startsWith("http") ? s : `https://${s}`);
      const host = u.hostname.replace(/^www\./, "");
      if (!host.includes("youtube.com") && host !== "youtu.be") return null;
      if (host === "youtu.be") {
        const vid = u.pathname.replace("/", "").split("/")[0];
        if (vid) return { type: "video", value: vid, label: `Vidéo ${vid.slice(0, 6)}` };
      }
      const v = u.searchParams.get("v");
      if (v) return { type: "video", value: v, label: `Vidéo ${v.slice(0, 6)}` };
      const liveMatch = u.pathname.match(/\/live\/([a-zA-Z0-9_-]{6,})/);
      if (liveMatch) return { type: "video", value: liveMatch[1], label: `Live ${liveMatch[1].slice(0, 6)}` };
      const chMatch = u.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
      if (chMatch) return { type: "channel", value: chMatch[1], label: "Chaîne Live" };
      const list = u.searchParams.get("list");
      if (list) return { type: "playlist", value: list, label: "Playlist" };
    } catch (_e) {}
    return null;
  };

  const buildYtEmbedUrl = (item) => {
    if (item.type === "channel") {
      return `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(item.value)}&autoplay=1&rel=0`;
    }
    if (item.type === "playlist") {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(item.value)}&autoplay=1&rel=0`;
    }
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.value)}?autoplay=1&rel=0`;
  };

  let activeRadioId = "bfm";
  let radioUrlIdx = 0;
  let isRadioPlaying = false;
  let isTvPlaying = false;
  let ytItems = loadYtItems();
  let activeYtItem = ytItems[0];
  let activeYtName = activeYtItem?.label || "Bloomberg TV";

  const setup = () => {
    const widget = document.getElementById("media-player-widget");
    const miniPill = document.getElementById("media-mini-pill");
    const miniLabel = document.getElementById("media-mini-label");
    const liveDot = document.getElementById("media-live-dot");
    const openBtn = document.getElementById("media-open-btn");
    const liveWallMediaBtn = document.getElementById("live-wall-media-btn");
    const minBtn = document.getElementById("media-min-btn");
    const closeBtn = document.getElementById("media-close-btn");

    const audioEl = document.getElementById("media-audio-el");
    const playBtn = document.getElementById("media-audio-play-btn");
    const volSlider = document.getElementById("media-volume-slider");
    const radioStatus = document.getElementById("media-radio-status");

    const tvIframe = document.getElementById("media-tv-iframe");
    const tvOverlay = document.getElementById("media-tv-overlay");
    const tvLoadBtn = document.getElementById("media-tv-load-btn");
    const tvStatus = document.getElementById("media-tv-status");

    if (!widget || !audioEl) return;

    audioEl.volume = Number(volSlider?.value || 0.8);

    const setStatus = (el, msg, cls = "") => {
      if (!el) return;
      el.textContent = msg;
      el.className = "media-status" + (cls ? " " + cls : "");
    };

    const syncPlayingUI = () => {
      if (playBtn) {
        playBtn.textContent = isRadioPlaying ? "⏸ Pause" : "▶ Écouter";
        playBtn.classList.toggle("is-playing", isRadioPlaying);
      }
      if (liveDot) liveDot.classList.toggle("is-live", isRadioPlaying || isTvPlaying);
      if (miniPill) miniPill.classList.toggle("is-playing", isRadioPlaying || isTvPlaying);
      if (miniLabel) {
        miniLabel.textContent = isTvPlaying
          ? activeYtName
          : RADIO_STREAMS[activeRadioId]?.name || "Médias";
      }
    };

    const openWidget = () => {
      widget.classList.remove("hidden");
      miniPill?.classList.add("hidden");
    };

    const minimizeWidget = () => {
      widget.classList.add("hidden");
      miniPill?.classList.remove("hidden");
    };

    const stopTv = () => {
      isTvPlaying = false;
      if (tvIframe) {
        tvIframe.src = "about:blank";
        tvIframe.classList.add("hidden");
      }
      tvOverlay?.classList.remove("hidden");
    };

    const stopAllAndClose = () => {
      audioEl.pause();
      isRadioPlaying = false;
      stopTv();
      syncPlayingUI();
      widget.classList.add("hidden");
      miniPill?.classList.add("hidden");
    };

    const playRadio = (stationId = activeRadioId, tryNext = false) => {
      const station = RADIO_STREAMS[stationId];
      if (!station) return;
      if (!tryNext) radioUrlIdx = 0;
      activeRadioId = stationId;
      const url = station.urls[radioUrlIdx];
      if (!url) {
        isRadioPlaying = false;
        syncPlayingUI();
        setStatus(
          radioStatus,
          "Flux bloqué ou indisponible. Utilisez le lien BFM Live ↗ ci-dessous.",
          "err"
        );
        return;
      }
      setStatus(radioStatus, `Connexion à ${station.name}…`);
      audioEl.src = url;
      audioEl
        .play()
        .then(() => {
          isRadioPlaying = true;
          syncPlayingUI();
          setStatus(radioStatus, `EN DIRECT — ${station.name}`, "ok");
        })
        .catch(() => {
          radioUrlIdx += 1;
          if (radioUrlIdx < station.urls.length) {
            playRadio(stationId, true);
          } else {
            isRadioPlaying = false;
            syncPlayingUI();
            setStatus(
              radioStatus,
              "Lecture directe bloquée par le navigateur/réseau. Essayez BFM Live ↗.",
              "err"
            );
          }
        });
    };

    audioEl.addEventListener("error", () => {
      if (!isRadioPlaying) return;
      radioUrlIdx += 1;
      if (radioUrlIdx < (RADIO_STREAMS[activeRadioId]?.urls.length || 0)) {
        playRadio(activeRadioId, true);
      } else {
        isRadioPlaying = false;
        syncPlayingUI();
        setStatus(radioStatus, "Flux audio interrompu — utilisez BFM Live ↗.", "err");
      }
    });

    const startTv = (item = activeYtItem) => {
      if (!tvIframe || !item) return;
      activeYtItem = item;
      activeYtName = item.label || "YouTube";
      // Coupe la radio pour éviter le double son
      if (isRadioPlaying) {
        audioEl.pause();
        isRadioPlaying = false;
      }
      isTvPlaying = true;
      tvOverlay?.classList.add("hidden");
      tvIframe.classList.remove("hidden");
      tvIframe.src = buildYtEmbedUrl(item);
      setStatus(tvStatus, `EN DIRECT — ${activeYtName}`, "ok");
      renderYtSwitcher();
      syncPlayingUI();
    };

    const ytSwitcherEl = document.getElementById("media-yt-switcher");
    const ytInputEl = document.getElementById("media-yt-input");
    const ytAddBtn = document.getElementById("media-yt-add-btn");

    const renderYtSwitcher = () => {
      if (!ytSwitcherEl) return;
      ytSwitcherEl.innerHTML = ytItems
        .map(
          (item) => `
          <span class="media-yt-chip">
            <button type="button" class="media-yt-btn${activeYtItem?.id === item.id ? " active" : ""}" data-yt-id="${item.id}">${escapeHtml(item.label)}</button>
            ${item.fixed ? "" : `<button type="button" class="media-yt-del" data-yt-del="${item.id}" title="Supprimer">×</button>`}
          </span>`
        )
        .join("");

      ytSwitcherEl.querySelectorAll("[data-yt-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = ytItems.find((x) => x.id === btn.dataset.ytId);
          if (found) startTv(found);
        });
      });

      ytSwitcherEl.querySelectorAll("[data-yt-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const delId = btn.dataset.ytDel;
          ytItems = ytItems.filter((x) => x.id !== delId);
          saveCustomYtItems(ytItems);
          if (activeYtItem?.id === delId) {
            activeYtItem = ytItems[0];
            stopTv();
          }
          renderYtSwitcher();
        });
      });
    };

    const addCustomYt = () => {
      const parsed = parseYouTubeUrl(ytInputEl?.value);
      if (!parsed) {
        setStatus(
          tvStatus,
          "Lien invalide : collez une URL youtube.com/watch?v=…, youtu.be/… ou /live/…",
          "err"
        );
        return;
      }
      const label = parsed.label;
      const customItem = {
        id: "yt_" + Date.now(),
        label: `▶ ${label}`,
        type: parsed.type,
        value: parsed.value,
        fixed: false,
      };
      ytItems.push(customItem);
      saveCustomYtItems(ytItems);
      if (ytInputEl) ytInputEl.value = "";
      startTv(customItem);
    };

    renderYtSwitcher();
    ytAddBtn?.addEventListener("click", addCustomYt);
    ytInputEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") addCustomYt();
    });

    // Événements
    openBtn?.addEventListener("click", () => {
      if (widget.classList.contains("hidden")) openWidget();
      else minimizeWidget();
    });
    liveWallMediaBtn?.addEventListener("click", openWidget);
    miniPill?.addEventListener("click", openWidget);
    minBtn?.addEventListener("click", minimizeWidget);
    closeBtn?.addEventListener("click", stopAllAndClose);

    playBtn?.addEventListener("click", () => {
      if (isRadioPlaying) {
        audioEl.pause();
        isRadioPlaying = false;
        syncPlayingUI();
        setStatus(radioStatus, "En pause.");
      } else {
        playRadio(activeRadioId);
      }
    });

    volSlider?.addEventListener("input", () => {
      audioEl.volume = Number(volSlider.value);
    });

    widget.querySelectorAll("[data-radio-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        widget.querySelectorAll("[data-radio-id]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const id = btn.dataset.radioId;
        activeRadioId = id;
        playRadio(id);
      });
    });

    // Taille du widget : compact -> grand (580px) -> plein écran
    const expandBtn = document.getElementById("media-expand-btn");
    let mediaSize = "sm";
    expandBtn?.addEventListener("click", () => {
      widget.classList.remove("size-lg", "size-fs");
      if (mediaSize === "sm") {
        mediaSize = "lg";
        widget.classList.add("size-lg");
        expandBtn.textContent = "⛶";
        expandBtn.title = "Passer en plein écran";
      } else if (mediaSize === "lg") {
        mediaSize = "fs";
        widget.classList.add("size-fs");
        expandBtn.textContent = "⤡";
        expandBtn.title = "Revenir en taille compacte";
      } else {
        mediaSize = "sm";
        expandBtn.textContent = "⤢";
        expandBtn.title = "Agrandir";
      }
    });

    // Fil Actus FR (TradingView Timeline en français, chargé à la demande)
    let mediaNewsLoaded = false;
    const loadMediaFrenchNews = () => {
      if (mediaNewsLoaded) return;
      const box = document.getElementById("media-tv-news-timeline");
      if (!box) return;
      mediaNewsLoaded = true;
      box.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "tradingview-widget-container";
      wrap.style.cssText = "width:100%;height:100%;";
      const inner = document.createElement("div");
      inner.className = "tradingview-widget-container__widget";
      inner.style.cssText = "width:100%;height:100%;";
      wrap.appendChild(inner);
      const s = document.createElement("script");
      s.src = "https://s3.tradingview.com/external-embedding/embed-widget-timeline.js";
      s.async = true;
      s.textContent = JSON.stringify({
        feedMode: "all_symbols",
        isTransparent: true,
        displayMode: "regular",
        width: "100%",
        height: "100%",
        colorTheme: "dark",
        locale: "fr",
      });
      wrap.appendChild(s);
      box.appendChild(wrap);
    };

    widget.querySelectorAll("[data-media-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.mediaTab;
        widget.querySelectorAll("[data-media-tab]").forEach((t) => {
          t.classList.toggle("active", t === tab);
          t.setAttribute("aria-selected", t === tab ? "true" : "false");
        });
        document.getElementById("media-panel-radio")?.classList.toggle("hidden", target !== "radio");
        document.getElementById("media-panel-news")?.classList.toggle("hidden", target !== "news");
        document.getElementById("media-panel-tv")?.classList.toggle("hidden", target !== "tv");
        if (target === "news") loadMediaFrenchNews();
      });
    });

    tvLoadBtn?.addEventListener("click", () => startTv(activeYtItem));
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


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


// ==================== EARNINGS CALENDAR (BLOOMBERG-STYLE / FINNHUB) ====================
(function initEarningsCalendar() {
  const KEY_STORAGE = "patrimoine_finnhub_key_v1";
  const AV_KEY_STORAGE = "patrimoine_av_key_v1";
  const TOP10_SET = new Set(["AAPL", "NVDA", "MSFT", "AMZN", "GOOGL", "META", "AVGO", "TSLA", "BRK.B", "BRK-B", "LLY"]);

  let currentRange = "week";
  let allEvents = [];
  let avCachedRows = null;
  let densityChart = null;
  let historyChart = null;

  const getKey = () => (localStorage.getItem(KEY_STORAGE) || "").trim();
  const getAvKey = () => (localStorage.getItem(AV_KEY_STORAGE) || "").trim();

  const parseCsvLine = (line) => {
    const out = [];
    let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const fmtIso = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };
  const fmtRev = (v) => {
    if (!Number.isFinite(v)) return "—";
    if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2).replace(".", ",")} Md$`;
    if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1).replace(".", ",")} M$`;
    return `${v.toFixed(0)} $`;
  };
  const fmtEps = (v) => (Number.isFinite(v) ? `${v.toFixed(2).replace(".", ",")} $` : "—");

  const getDateBounds = (rangeKey) => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start);
    if (rangeKey === "today") {
      // same day
    } else if (rangeKey === "tomorrow") {
      start.setDate(start.getDate() + 1);
      end.setDate(start.getDate());
    } else if (rangeKey === "week") {
      const dow = start.getDay();
      const diffToMon = dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow;
      start.setDate(start.getDate() + diffToMon);
      end.setTime(start.getTime());
      end.setDate(start.getDate() + 4);
    } else if (rangeKey === "month") {
      // Fenêtre glissante 15j passés + 15j futurs (évite les périodes creuses type fêtes de fin d'année)
      start.setDate(start.getDate() - 15);
      end.setDate(end.getDate() + 15);
    } else if (rangeKey === "top10") {
      // 90j passés pour capter le dernier trimestre publié de chaque géant US
      start.setDate(start.getDate() - 90);
      end.setDate(end.getDate() + 30);
    }
    return { from: fmtIso(start), to: fmtIso(end) };
  };

  const setup = () => {
    const keyInput = document.getElementById("finnhub-key-input");
    const saveBtn = document.getElementById("finnhub-key-save-btn");
    const avKeyInput = document.getElementById("av-key-input");
    const avSaveBtn = document.getElementById("av-key-save-btn");
    const statusEl = document.getElementById("earn-status-msg");
    const tbody = document.getElementById("earn-tbody");
    const searchEl = document.getElementById("earn-search-input");
    const stockSel = document.getElementById("earn-stock-select");
    const detailTitle = document.getElementById("earn-detail-title");
    if (!tbody) return;

    const setStatus = (msg, cls = "") => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = "earn-status-msg" + (cls ? " " + cls : "");
    };

    if (keyInput && getKey()) keyInput.value = getKey();
    if (avKeyInput && getAvKey()) avKeyInput.value = getAvKey();

    const renderDensity = (rows) => {
      const el = document.getElementById("earn-density-chart");
      if (!el || typeof echarts === "undefined" || !el.offsetWidth) return;
      const days = ["Lun", "Mar", "Mer", "Jeu", "Ven"];
      const counts = [0, 0, 0, 0, 0];
      rows.forEach((ev) => {
        if (!ev.date) return;
        const d = new Date(ev.date + "T12:00:00").getDay(); // 1..5
        if (d >= 1 && d <= 5) counts[d - 1] += 1;
      });
      if (!densityChart) densityChart = echarts.init(el);
      densityChart.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis", backgroundColor: "rgba(11,15,24,0.95)", borderColor: "rgba(148,163,184,0.28)", textStyle: { color: "#F8FAFC", fontSize: 11.5 } },
        grid: { left: 28, right: 8, top: 24, bottom: 24 },
        xAxis: { type: "category", data: days, axisLabel: { color: "#94A3B8", fontSize: 11 } },
        yAxis: { type: "value", minInterval: 1, axisLabel: { color: "#94A3B8", fontSize: 10 }, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } } },
        series: [{
          type: "bar",
          barWidth: "56%",
          data: counts,
          label: { show: true, position: "top", color: "#CBD5E1", fontSize: 11, fontWeight: 700 },
          itemStyle: { color: "#0284C7", borderRadius: [5, 5, 0, 0] },
        }],
      }, true);
      densityChart.resize();
    };

    const renderTable = () => {
      const q = (searchEl?.value || "").trim().toUpperCase();
      let rows = [...allEvents];
      if (currentRange === "top10") {
        rows = rows.filter((ev) => TOP10_SET.has(String(ev.symbol || "").toUpperCase()));
      }
      if (q) {
        rows = rows.filter((ev) => String(ev.symbol || "").toUpperCase().includes(q));
      }
      rows.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      renderDensity(rows);

      if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#94A3B8;padding:20px;">Aucune publication trouvée pour ce filtre.</td></tr>`;
        return;
      }

      const display = rows.slice(0, 120);
      tbody.innerHTML = display
        .map((ev) => {
          const est = Number(ev.epsEstimate);
          const act = Number(ev.epsActual);
          let surpHtml = "—";
          if (Number.isFinite(est) && Number.isFinite(act) && Math.abs(est) > 0.0001) {
            const sp = ((act - est) / Math.abs(est)) * 100;
            const cls = sp >= 0 ? "earn-beat" : "earn-miss";
            surpHtml = `<span class="${cls}">${sp >= 0 ? "+" : ""}${sp.toFixed(1).replace(".", ",")} %</span>`;
          }
          const hr = ev.hour === "bmo" ? "☀ Pré" : ev.hour === "amc" ? "🌙 Après" : "—";
          const dStr = ev.date ? new Date(ev.date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—";
          return `
            <tr class="earn-row" data-earn-sym="${escapeHtml(ev.symbol || "")}">
              <td><strong>${escapeHtml(ev.symbol || "")}</strong></td>
              <td>${dStr}</td>
              <td style="font-size:11px;color:#94A3B8;">${hr}</td>
              <td class="num">${fmtEps(est)}</td>
              <td class="num"><strong>${fmtEps(act)}</strong></td>
              <td class="num">${surpHtml}</td>
              <td class="num">${fmtRev(Number(ev.revenueEstimate))}</td>
              <td class="num">${fmtRev(Number(ev.revenueActual))}</td>
            </tr>`;
        })
        .join("");

      tbody.querySelectorAll("[data-earn-sym]").forEach((tr) => {
        tr.addEventListener("click", () => {
          const sym = tr.dataset.earnSym;
          if (sym) loadStockEarningsHistory(sym);
        });
      });
    };

    const loadStockEarningsHistory = async (sym) => {
      const key = getKey();
      const el = document.getElementById("earn-history-chart");
      if (!key || !el || typeof echarts === "undefined") return;
      if (detailTitle) detailTitle.textContent = `📈 EPS Attendu vs Réalisé — ${sym} (4 derniers trimestres)`;
      try {
        const res = await fetch(`https://finnhub.io/api/v1/stock/earnings?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(key)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const items = (Array.isArray(json) ? json : []).slice(0, 4).reverse();
        if (!items.length) return;
        const labels = items.map((x) => `${x.period || ""}`);
        const ests = items.map((x) => Number(x.estimate ?? 0));
        const acts = items.map((x) => Number(x.actual ?? 0));
        if (!historyChart) historyChart = echarts.init(el);
        historyChart.setOption({
          backgroundColor: "transparent",
          tooltip: { trigger: "axis", backgroundColor: "rgba(11,15,24,0.95)", borderColor: "rgba(148,163,184,0.28)", textStyle: { color: "#F8FAFC", fontSize: 11.5 } },
          legend: { top: 0, textStyle: { color: "#CBD5E1", fontSize: 11 } },
          grid: { left: 46, right: 16, top: 34, bottom: 26 },
          xAxis: { type: "category", data: labels, axisLabel: { color: "#94A3B8", fontSize: 10.5 } },
          yAxis: { type: "value", axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${v} $` }, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } } },
          series: [
            {
              name: "Attendu (Estimate)",
              type: "bar",
              barMaxWidth: 34,
              data: ests,
              itemStyle: { color: "#64748B", borderRadius: [5, 5, 0, 0] },
            },
            {
              name: "Réalisé (Actual)",
              type: "bar",
              barMaxWidth: 34,
              itemStyle: { color: "#10B981", borderRadius: [5, 5, 0, 0] },
              data: acts.map((a, i) => ({
                value: a,
                itemStyle: { color: a >= ests[i] ? "#10B981" : "#EF4444", borderRadius: [5, 5, 0, 0] },
              })),
            },
          ],
        }, true);
        historyChart.resize();
      } catch (_err) {
        setStatus(`Impossible de charger l'historique EPS pour ${sym}.`, "err");
      }
    };

    const loadAlphaVantageCalendar = async () => {
      const avKey = getAvKey();
      if (!avKey) return null;
      if (avCachedRows) return avCachedRows;
      const res = await fetch(
        `https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&horizon=3month&apikey=${encodeURIComponent(avKey)}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.trim().startsWith("{")) {
        throw new Error("Limite API Alpha Vantage atteinte ou clé invalide.");
      }
      const lines = text.trim().split(/\r?\n/);
      const rows = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.length < 5) continue;
        rows.push({
          symbol: cols[0],
          name: cols[1],
          date: cols[2],
          fiscalEnd: cols[3],
          epsEstimate: cols[4] !== "" ? Number(cols[4]) : NaN,
          epsActual: NaN,
          revenueEstimate: NaN,
          revenueActual: NaN,
          hour: "",
        });
      }
      avCachedRows = rows;
      return rows;
    };

    const loadCalendar = async () => {
      const { from, to } = getDateBounds(currentRange);
      const key = getKey();
      const avKey = getAvKey();

      // Mes 10 US -> toujours Finnhub (données Attendu vs Réalisé réelles !)
      if (currentRange === "top10") {
        if (!key) {
          setStatus("Ajoutez votre clé Finnhub pour afficher vos 10 géants US.");
          return;
        }
        setStatus("Chargement du dernier trimestre publié pour vos 10 US…");
        const topList = ["AAPL", "NVDA", "MSFT", "AMZN", "GOOGL", "META", "AVGO", "TSLA", "BRK.B", "LLY"];
        const perStock = await Promise.all(
          topList.map(async (sym) => {
            try {
              const r = await fetch(`https://finnhub.io/api/v1/stock/earnings?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(key)}`);
              const d = await r.json();
              const latest = Array.isArray(d) ? d[0] : null;
              if (!latest) return null;
              return {
                symbol: sym,
                date: latest.period || "",
                hour: "",
                epsEstimate: latest.estimate,
                epsActual: latest.actual,
                revenueEstimate: NaN,
                revenueActual: NaN,
              };
            } catch (_e) {
              return null;
            }
          })
        );
        allEvents = perStock.filter(Boolean);
        setStatus(`${allEvents.length} géants US chargés (Finnhub — dernier trimestre).`, allEvents.length ? "ok" : "");
        renderTable();
        return;
      }

      // Calendrier global -> Alpha Vantage en priorité (3 mois complets, centaines de sociétés !)
      if (avKey) {
        setStatus(`Chargement du calendrier Alpha Vantage (${from} → ${to})…`);
        try {
          const avRows = await loadAlphaVantageCalendar();
          allEvents = (avRows || []).filter((ev) => ev.date && ev.date >= from && ev.date <= to);
          setStatus(`${allEvents.length} sociétés trouvées via Alpha Vantage (${from} → ${to}).`, allEvents.length ? "ok" : "");
          renderTable();
          return;
        } catch (err) {
          setStatus(err?.message || "Erreur Alpha Vantage.", "err");
        }
      }

      if (!key) {
        setStatus("Ajoutez votre clé Alpha Vantage (calendrier complet 3 mois) ou Finnhub (Mes 10 US) ci-dessus.");
        return;
      }
      setStatus(`Chargement via Finnhub (${from} → ${to})…`);
      try {
        const res = await fetch(`https://finnhub.io/api/v1/calendar/earnings?from=${from}&to=${to}&token=${encodeURIComponent(key)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        allEvents = Array.isArray(json?.earningsCalendar) ? json.earningsCalendar : [];
        setStatus(`${allEvents.length} publications récupérées (${from} → ${to}).`, allEvents.length ? "ok" : "");
        renderTable();
      } catch (_err) {
        setStatus("Erreur réseau lors de l'appel à Finnhub.", "err");
      }
    };

    avSaveBtn?.addEventListener("click", () => {
      const val = (avKeyInput?.value || "").trim();
      avCachedRows = null;
      if (!val) {
        localStorage.removeItem(AV_KEY_STORAGE);
        setStatus("Clé Alpha Vantage supprimée.");
        return;
      }
      localStorage.setItem(AV_KEY_STORAGE, val);
      setStatus("Clé Alpha Vantage enregistrée ! Chargement sur 3 mois…", "ok");
      loadCalendar();
    });

    saveBtn?.addEventListener("click", () => {
      const val = (keyInput?.value || "").trim();
      if (!val) {
        localStorage.removeItem(KEY_STORAGE);
        setStatus("Clé Finnhub supprimée.");
        return;
      }
      localStorage.setItem(KEY_STORAGE, val);
      setStatus("Clé enregistrée localement ! Chargement…", "ok");
      loadCalendar();
      loadStockEarningsHistory(stockSel?.value || "AAPL");
    });

    document.querySelectorAll("[data-earn-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentRange = btn.dataset.earnRange;
        document.querySelectorAll("[data-earn-range]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        loadCalendar();
      });
    });

    searchEl?.addEventListener("input", renderTable);
    stockSel?.addEventListener("change", () => loadStockEarningsHistory(stockSel.value));

    document.getElementById("tab-btn-indices")?.addEventListener("click", () => {
      setTimeout(() => {
        if (getKey() || getAvKey()) {
          if (!allEvents.length) loadCalendar();
          if (getKey()) loadStockEarningsHistory(stockSel?.value || "AAPL");
        }
        densityChart?.resize();
        historyChart?.resize();
        if (state.charts?.main) state.charts.main.resize();
      }, 260);
    });

    // Garantit que la courbe principale ne disparaisse jamais en changeant d'onglet
    document.querySelectorAll(".tab-btn").forEach((tb) => {
      tb.addEventListener("click", () => {
        setTimeout(() => {
          if (state.charts?.main) state.charts.main.resize();
        }, 80);
      });
    });

    window.addEventListener("resize", () => {
      densityChart?.resize();
      historyChart?.resize();
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();


// ==================== FICHE ENTREPRISE & FONDAMENTAUX NATIFS (FINNHUB) ====================
(function initNativeStockDossier() {
  let epsChart = null;
  const cache = {};

  const COMPANY_BRANDS = {
    AAPL: [["iPhone", "apple.com"], ["Mac", "apple.com"], ["iCloud", "icloud.com"], ["Apple TV+", "tv.apple.com"], ["Beats", "beatsbydre.com"], ["Shazam", "shazam.com"]],
    MSFT: [["Windows", "microsoft.com"], ["Office 365", "office.com"], ["LinkedIn", "linkedin.com"], ["Xbox", "xbox.com"], ["GitHub", "github.com"], ["Activision", "activision.com"], ["Bethesda", "bethesda.net"], ["Minecraft", "minecraft.net"], ["Skype", "skype.com"]],
    AMZN: [["AWS", "aws.amazon.com"], ["Prime Video", "primevideo.com"], ["Twitch", "twitch.tv"], ["Audible", "audible.com"], ["Whole Foods", "wholefoodsmarket.com"], ["Alexa", "amazon.com"], ["AbeBooks", "abebooks.com"]],
    GOOGL: [["Google", "google.com"], ["YouTube", "youtube.com"], ["Android", "android.com"], ["Waze", "waze.com"], ["Waymo", "waymo.com"], ["Fitbit", "fitbit.com"], ["DeepMind", "deepmind.google"]],
    META: [["Facebook", "facebook.com"], ["Instagram", "instagram.com"], ["WhatsApp", "whatsapp.com"], ["Messenger", "messenger.com"], ["Threads", "threads.net"], ["Quest / Oculus", "meta.com"]],
    NVDA: [["GeForce", "nvidia.com"], ["CUDA", "nvidia.com"], ["DGX Cloud", "nvidia.com"], ["Mellanox", "nvidia.com"]],
    "BRK.B": [["GEICO", "geico.com"], ["Duracell", "duracell.com"], ["Kraft Heinz", "kraftheinzcompany.com"], ["BNSF", "bnsf.com"], ["Dairy Queen", "dairyqueen.com"], ["See's Candies", "sees.com"]],
    JNJ: [["Acuvue", "acuvue.com"], ["Listerine", "listerine.com"], ["Neutrogena", "neutrogena.com"], ["Tylenol", "tylenol.com"], ["Band-Aid", "band-aid.com"]],
    KO: [["Coca-Cola", "coca-cola.com"], ["Fanta", "fanta.com"], ["Sprite", "sprite.com"], ["Schweppes", "schweppes.com"], ["Minute Maid", "minutemaid.com"], ["Fuze Tea", "coca-cola.com"], ["Innocent", "innocentdrinks.com"], ["Powerade", "powerade.com"], ["Costa Coffee", "costa.co.uk"]],
    PG: [["Ariel", "ariel.fr"], ["Gillette", "gillette.fr"], ["Oral-B", "oralb.fr"], ["Pampers", "pampers.fr"], ["Febreze", "febreze.fr"], ["Swiffer", "swiffer.com"], ["Head & Shoulders", "headandshoulders.fr"], ["Pantene", "pantene.fr"], ["Always", "always.fr"], ["Tampax", "tampax.fr"], ["Vicks", "vicks.fr"]],
    PEP: [["Pepsi", "pepsi.com"], ["Lay's", "lays.com"], ["Doritos", "doritos.com"], ["Gatorade", "gatorade.com"], ["7UP", "7up.com"], ["Tropicana", "tropicana.com"], ["Lipton", "lipton.com"], ["Quaker", "quakeroats.com"]],
    ADBE: [["Photoshop", "adobe.com"], ["Illustrator", "adobe.com"], ["Lightroom", "adobe.com"], ["Acrobat PDF", "adobe.com"], ["Premiere Pro", "adobe.com"], ["Figma / XD", "adobe.com"]],
    ORCL: [["Oracle Cloud", "oracle.com"], ["MySQL", "mysql.com"], ["Java", "java.com"], ["NetSuite", "netsuite.com"], ["Cerner", "oracle.com"]],
    XOM: [["Exxon", "exxon.com"], ["Mobil", "mobil.com"], ["Esso", "esso.fr"]],
    CVX: [["Chevron", "chevron.com"], ["Texaco", "texaco.com"], ["Caltex", "caltex.com"]],
    AVGO: [["VMware", "vmware.com"], ["Symantec", "broadcom.com"], ["Brocade", "broadcom.com"]],
    "MC.PA": [["Louis Vuitton", "louisvuitton.com"], ["Dior", "dior.com"], ["Tiffany", "tiffany.com"], ["Sephora", "sephora.fr"], ["Moët & Chandon", "moet.com"], ["Hennessy", "hennessy.com"], ["Bulgari", "bulgari.com"], ["TAG Heuer", "tagheuer.com"]],
    NSRGY: [["Nespresso", "nespresso.com"], ["Nescafé", "nescafe.com"], ["KitKat", "kitkat.com"], ["Purina", "purina.fr"], ["San Pellegrino", "sanpellegrino.com"], ["Maggi", "maggi.fr"], ["Perrier", "perrier.com"]],
    UL: [["Dove", "dove.com"], ["Axe", "axe.com"], ["Magnum", "magnumicecream.com"], ["Ben & Jerry's", "benjerry.com"], ["Knorr", "knorr.com"], ["Lipton", "lipton.com"], ["Domestos", "unilever.com"]],
    SONY: [["PlayStation", "playstation.com"], ["Sony Music", "sonymusic.com"], ["Columbia Pictures", "sonypictures.com"], ["Crunchyroll", "crunchyroll.com"], ["Bravia", "sony.com"]],
  };

  const updateHeroBrandsDrawer = (tickerRaw) => {
    const drawer = document.getElementById("hero-brands-drawer");
    const grid = document.getElementById("hero-brands-grid");
    const btn = document.getElementById("hero-brands-chev-btn");
    if (!drawer || !grid || !btn) return;
    const key = String(tickerRaw || "").toUpperCase();
    const list = COMPANY_BRANDS[key] || COMPANY_BRANDS[key.replace("-", ".")];
    if (!list || !list.length) {
      drawer.classList.add("hidden");
      grid.classList.add("hidden");
      grid.innerHTML = "";
      btn.setAttribute("aria-expanded", "false");
      return;
    }
    grid.innerHTML = list
      .map(
        ([label, dom]) => `
        <span class="nsd-brand-chip">
          <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(dom)}&sz=64" alt="${escapeHtml(label)}" loading="lazy" />
          <span>${escapeHtml(label)}</span>
        </span>`
      )
      .join("");
    grid.classList.add("hidden");
    btn.setAttribute("aria-expanded", "false");
    btn.title = `Afficher les ${list.length} marques & filiales`;
    drawer.classList.remove("hidden");
  };
  window.updateHeroBrandsDrawer = updateHeroBrandsDrawer;

  document.addEventListener("click", (e) => {
    const chev = e.target.closest?.("#hero-brands-chev-btn");
    if (!chev) return;
    const grid = document.getElementById("hero-brands-grid");
    if (!grid) return;
    const hidden = grid.classList.toggle("hidden");
    chev.setAttribute("aria-expanded", hidden ? "false" : "true");
  });

  const buildBrandsHtml = () => "";

  const fmtMcap = (mMillions) => {
    const v = Number(mMillions);
    if (!Number.isFinite(v) || v <= 0) return "—";
    if (v >= 1e6) return `${(v / 1e6).toFixed(2).replace(".", ",")} T$`;
    if (v >= 1e3) return `${Math.round(v / 1e3).toLocaleString("fr-FR")} Md$`;
    return `${Math.round(v)} M$`;
  };
  const fmtNum = (v, dec = 2, suffix = "") =>
    Number.isFinite(Number(v)) ? `${Number(v).toFixed(dec).replace(".", ",")}${suffix}` : "—";

  window.renderNativeStockDossier = async (macroId, tvSym, points = []) => {
    const dossierEl = document.getElementById("native-stock-dossier");
    const profBadge = document.getElementById("profile-symbol-badge");
    const finBadge = document.getElementById("financials-symbol-badge");
    const epsEl = document.getElementById("native-stock-eps-chart");
    if (!dossierEl) return;

    const rawSym = String(MACRO_META[macroId]?.yahooSymbol || tvSym.split(":").pop() || "")
      .replace("-", ".")
      .toUpperCase();
    if (profBadge) profBadge.textContent = rawSym;
    if (finBadge) finBadge.textContent = `${rawSym} · Finnhub`;

    const key = (localStorage.getItem("patrimoine_finnhub_key_v1") || "").trim();
    if (!key) {
      dossierEl.innerHTML = `<div class="nsd-empty">Ajoutez votre clé gratuite <strong>Finnhub</strong> dans <em>Marchés &amp; Indices → Earnings</em> pour afficher la fiche entreprise et les fondamentaux natifs.</div>`;
      return;
    }

    if (cache[rawSym]) {
      renderData(cache[rawSym], points, dossierEl, epsEl);
      return;
    }

    dossierEl.innerHTML = `<div class="nsd-empty">Chargement de la fiche ${escapeHtml(rawSym)}…</div>`;
    try {
      const [profRes, metRes, earnRes] = await Promise.all([
        fetch(`https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(rawSym)}&token=${encodeURIComponent(key)}`),
        fetch(`https://finnhub.io/api/v1/stock/metric?symbol=${encodeURIComponent(rawSym)}&metric=all&token=${encodeURIComponent(key)}`),
        fetch(`https://finnhub.io/api/v1/stock/earnings?symbol=${encodeURIComponent(rawSym)}&token=${encodeURIComponent(key)}`),
      ]);
      const profile = profRes.ok ? await profRes.json() : {};
      const metricJson = metRes.ok ? await metRes.json() : {};
      const earnings = earnRes.ok ? await earnRes.json() : [];
      const payload = { profile, metric: metricJson?.metric || {}, earnings: Array.isArray(earnings) ? earnings : [] };
      cache[rawSym] = payload;
      renderData(payload, points, dossierEl, epsEl);
    } catch (_err) {
      dossierEl.innerHTML = `<div class="nsd-empty">Impossible de charger les fondamentaux de ${escapeHtml(rawSym)}.</div>`;
    }
  };

  const renderData = ({ profile, metric, earnings }, points, dossierEl, epsEl) => {
    const name = profile?.name || "—";
    const ticker = profile?.ticker || "";
    const logo = profile?.logo || "";
    const ind = profile?.finnhubIndustry || "";
    const exch = profile?.exchange || "";
    const ipo = profile?.ipo ? `IPO ${profile.ipo.slice(0, 4)}` : "";
    const web = profile?.weburl || "";
    const mcap = fmtMcap(profile?.marketCapitalization || metric?.marketCapitalization);

    const pe = metric?.peTTM ?? metric?.peNormalizedAnnual;
    const ps = metric?.psTTM;
    const pb = metric?.pbQuarterly ?? metric?.pbAnnual;
    const roe = metric?.roeTTM;
    const netM = metric?.netProfitMarginTTM;
    const grossM = metric?.grossMarginTTM;
    const div = metric?.dividendYieldIndicatedAnnual;
    const beta = metric?.beta;

    const hi52 = Number(metric?.["52WeekHigh"]);
    const lo52 = Number(metric?.["52WeekLow"]);
    const lastPrice = points?.length ? Number(points[points.length - 1]?.value) : Number(metric?.["10DayAverageTradingVolume"]);
    const hasRange = Number.isFinite(hi52) && Number.isFinite(lo52) && hi52 > lo52 && Number.isFinite(lastPrice);
    const pinPct = hasRange ? Math.max(2, Math.min(98, ((lastPrice - lo52) / (hi52 - lo52)) * 100)) : 50;

    dossierEl.innerHTML = `
      <div class="nsd-hero">
        <div class="nsd-identity">
          ${logo ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(name)}" class="nsd-logo" loading="lazy" />` : ""}
          <div>
            <div class="nsd-name-row">
              <h4>${escapeHtml(name)}</h4>
              ${ind ? `<span class="nsd-pill">${escapeHtml(ind)}</span>` : ""}
            </div>
            <div class="nsd-meta">
              <span>${escapeHtml(ticker)}${exch ? ` · ${escapeHtml(exch)}` : ""}</span>
              ${ipo ? `<span>${escapeHtml(ipo)}</span>` : ""}
              ${web ? `<a href="${escapeHtml(web)}" target="_blank" rel="noopener noreferrer">Site officiel ↗</a>` : ""}
            </div>
          </div>
        </div>
        <div class="nsd-mcap">
          <div class="nsd-mcap-lbl">Capitalisation</div>
          <div class="nsd-mcap-val">${mcap}</div>
        </div>
      </div>

      <div class="nsd-kpi-grid">
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">PER (P/E TTM) <button type="button" class="pro-info-btn nsd-q" data-nsd-info="pe" aria-label="Explication PER">?</button></span><span class="nsd-kpi-val">${fmtNum(pe, 1, "x")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">P/S (CA) <button type="button" class="pro-info-btn nsd-q" data-nsd-info="ps" aria-label="Explication P/S">?</button></span><span class="nsd-kpi-val">${fmtNum(ps, 1, "x")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">P/B (Actifs) <button type="button" class="pro-info-btn nsd-q" data-nsd-info="pb" aria-label="Explication P/B">?</button></span><span class="nsd-kpi-val">${fmtNum(pb, 1, "x")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">ROE (Rentab. FP) <button type="button" class="pro-info-btn nsd-q" data-nsd-info="roe" aria-label="Explication ROE">?</button></span><span class="nsd-kpi-val ${Number(roe) >= 15 ? "pos" : ""}">${fmtNum(roe, 1, " %")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">Marge nette <button type="button" class="pro-info-btn nsd-q" data-nsd-info="netm" aria-label="Explication Marge nette">?</button></span><span class="nsd-kpi-val ${Number(netM) >= 15 ? "pos" : ""}">${fmtNum(netM, 1, " %")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">Marge brute <button type="button" class="pro-info-btn nsd-q" data-nsd-info="grossm" aria-label="Explication Marge brute">?</button></span><span class="nsd-kpi-val">${fmtNum(grossM, 1, " %")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">Dividende <button type="button" class="pro-info-btn nsd-q" data-nsd-info="div" aria-label="Explication Dividende">?</button></span><span class="nsd-kpi-val">${fmtNum(div, 2, " %")}</span></div>
        <div class="nsd-kpi-card"><span class="nsd-kpi-lbl">Bêta (volatilité) <button type="button" class="pro-info-btn nsd-q" data-nsd-info="beta" aria-label="Explication Bêta">?</button></span><span class="nsd-kpi-val">${fmtNum(beta, 2, "")}</span></div>
      </div>

      ${hasRange ? `
      <div class="nsd-range-box">
        <div class="nsd-range-head">
          <span>Plus bas 52 sem. : <strong>${fmtNum(lo52, 2, " $")}</strong></span>
          <span>Cours : <strong>${fmtNum(lastPrice, 2, " $")}</strong></span>
          <span>Plus haut 52 sem. : <strong>${fmtNum(hi52, 2, " $")}</strong></span>
        </div>
        <div class="nsd-range-track">
          <div class="nsd-range-pin" style="left:${pinPct.toFixed(1)}%;"></div>
        </div>
      </div>` : ""}
    `;

    // Alimente le petit triangle centré sous le bandeau principal avec les marques & filiales
    updateHeroBrandsDrawer(ticker);

    if (epsEl && typeof echarts !== "undefined" && earnings.length) {
      const items = earnings.slice(0, 4).reverse();
      const labels = items.map((x) => `${x.period || ""}`);
      const ests = items.map((x) => Number(x.estimate ?? 0));
      const acts = items.map((x) => Number(x.actual ?? 0));
      if (!epsChart) epsChart = echarts.init(epsEl);
      epsChart.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis", backgroundColor: "rgba(11,15,24,0.95)", borderColor: "rgba(148,163,184,0.28)", textStyle: { color: "#F8FAFC", fontSize: 11.5 } },
        legend: { top: 0, textStyle: { color: "#CBD5E1", fontSize: 11 } },
        grid: { left: 46, right: 16, top: 34, bottom: 26 },
        xAxis: { type: "category", data: labels, axisLabel: { color: "#94A3B8", fontSize: 10.5 } },
        yAxis: { type: "value", axisLabel: { color: "#94A3B8", fontSize: 10.5, formatter: (v) => `${v} $` }, splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } } },
        series: [
          { name: "Attendu (Estimate)", type: "bar", barMaxWidth: 36, data: ests, itemStyle: { color: "#64748B", borderRadius: [6, 6, 0, 0] } },
          {
            name: "Réalisé (Actual)",
            type: "bar",
            barMaxWidth: 36,
            itemStyle: { color: "#10B981", borderRadius: [6, 6, 0, 0] },
            data: acts.map((a, i) => ({
              value: a,
              itemStyle: { color: a >= ests[i] ? "#10B981" : "#EF4444", borderRadius: [6, 6, 0, 0] },
            })),
          },
        ],
      }, true);
      epsChart.resize();
    }
  };

  const NSD_INFOS = {
    pe: {
      title: "PER — Price to Earnings (TTM)",
      body: "Nombre d'années de bénéfices actuels que vous payez pour acheter l'action (cours ÷ bénéfice par action sur les 12 derniers mois).",
      tip: "Repère : < 15x = bon marché · 15–25x = standard marché · > 30x = forte croissance déjà attendue (ex. tech / IA).",
    },
    ps: {
      title: "P/S — Price to Sales (Chiffre d'affaires)",
      body: "Capitalisation boursière divisée par le chiffre d'affaires annuel. Utile pour comparer des sociétés à forte croissance ou à marges encore faibles.",
      tip: "Repère : plus il est bas, moins vous payez cher chaque dollar de ventes généré.",
    },
    pb: {
      title: "P/B — Price to Book (Valeur comptable)",
      body: "Compare le prix de l'action à la valeur comptable nette des actifs de l'entreprise (actifs − dettes).",
      tip: "Repère : très suivi pour les banques et l'industrie (< 1x = décote). Naturellement élevé sur la tech (actifs immatériels).",
    },
    roe: {
      title: "ROE — Rentabilité des capitaux propres",
      body: "Mesure combien d'euros de bénéfice net l'entreprise génère pour 100 € de fonds propres investis par les actionnaires.",
      tip: "Repère : au-dessus de 15 % (affiché en vert), c'est généralement le signe d'un avantage concurrentiel solide.",
    },
    netm: {
      title: "Marge nette (Net Profit Margin)",
      body: "Pour 100 € de chiffre d'affaires, combien il reste réellement en bénéfice net après toutes les charges, salaires, R&D et impôts.",
      tip: "Repère : ≥ 15 % (en vert) = machine à cash très rentable (les géants tech dépassent souvent 25–30 %).",
    },
    grossm: {
      title: "Marge brute (Gross Margin)",
      body: "Part du chiffre d'affaires conservée après déduction des seuls coûts directs de production (avant R&D, marketing et impôts).",
      tip: "Repère : une marge brute élevée (> 50 %) traduit un fort pouvoir de fixation des prix (« pricing power »).",
    },
    div: {
      title: "Rendement du dividende",
      body: "Pourcentage annuel versé directement en cash aux actionnaires par rapport au cours actuel de l'action.",
      tip: "Astuce : beaucoup de géants tech US préfèrent un faible dividende et réinvestissent leurs profits ou rachètent leurs actions.",
    },
    beta: {
      title: "Bêta (volatilité relative)",
      body: "Mesure la nervosité de l'action par rapport au marché (S&P 500 = 1,00).",
      tip: "Repère : < 1,0 = plus calme (défensive) · ≈ 1,0 = suit le marché · > 1,3 = amplifie fortement les hausses et les baisses.",
    },
  };

  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.("[data-nsd-info]");
    if (!btn) return;
    e.stopPropagation();
    const info = NSD_INFOS[btn.dataset.nsdInfo];
    const pop = document.getElementById("pro-info-popover");
    if (!info || !pop) return;
    document.getElementById("pro-info-pop-title").textContent = info.title;
    document.getElementById("pro-info-pop-body").textContent = info.body;
    document.getElementById("pro-info-pop-tip").textContent = info.tip;
    pop.classList.remove("hidden");
  });

  window.addEventListener("resize", () => {
    if (epsChart) epsChart.resize();
  });
})();


// ==================== PRÉSENTATION TYPEWRITER DES 10 VALEURS US ====================
(function initHeroTypewriter() {
  const STOCK_BLURBS = {
    stock_aapl:
      "Conçue autour de l'écosystème iPhone, Mac, iPad et Watch, Apple tire une rentabilité record de ses services (App Store, iCloud, Apple Pay, streaming). Sa force repose sur une fidélité client exceptionnelle, un fort pouvoir de fixation des prix et des rachats d'actions massifs financés par un cash-flow colossal. Fondée en 1976 en Californie, elle reste l'un des piliers mondiaux du S&P 500.",
    stock_nvda:
      "Leader incontesté des puces graphiques (GPU) et de l'infrastructure logicielle CUDA, Nvidia est le cœur matériel de la révolution de l'intelligence artificielle mondiale. Ses data centers fournissent la quasi-totalité des géants du cloud pour entraîner et déployer les grands modèles d'IA, générant des marges brutes hors normes et une croissance explosive de ses bénéfices.",
    stock_msft:
      "Empire logiciel diversifié combinant Windows, Microsoft 365, Azure (numéro 2 mondial du cloud), LinkedIn et Xbox. Microsoft monétise massivement l'IA en entreprise via Copilot et sa participation stratégique dans OpenAI. Son modèle d'abonnement récurrent lui assure une visibilité, une stabilité et une qualité de bilan rares parmi les méga-capitalisations.",
    stock_amzn:
      "Géant hybride mêlant le e-commerce mondial (logistique ultrarapide et abonnements Prime), la publicité numérique à forte marge et surtout AWS, leader mondial du cloud computing qui génère l'essentiel de son profit opérationnel. Amazon réinvestit en permanence ses flux de trésorerie dans l'automatisation, l'IA et ses infrastructures cloud.",
    stock_googl:
      "Maison mère de Google Search, YouTube, Android, Chrome et Google Cloud, Alphabet domine la recherche en ligne et la vidéo mondiale. La publicité ciblée finance massivement ses avancées en intelligence artificielle (Gemini), ses puces TPU propriétaires et ses paris futuristes (Waymo, robotaxis), le tout avec une trésorerie nette considérable.",
    stock_meta:
      "Propriétaire de Facebook, Instagram, WhatsApp et Messenger, Meta touche plus de 3 milliards de personnes chaque jour. Ses revenus proviennent presque exclusivement de la publicité numérique, optimisée par l'IA pour maximiser les conversions. L'entreprise investit aussi lourdement dans les modèles IA open source (Llama) et la réalité augmentée.",
    stock_avgo:
      "Pilier discret mais essentiel des semi-conducteurs et des logiciels d'infrastructure (VMware), Broadcom conçoit des puces réseau haute vitesse et des accélérateurs IA sur mesure pour les hyperscalers. Réputée pour sa discipline financière, ses marges exceptionnelles et sa croissance régulière du dividende, elle joue un rôle clé dans les centres de données modernes.",
    stock_tsla:
      "Pionnier du véhicule électrique, Tesla se positionne désormais comme une société d'IA appliquée, de robotique et de stockage d'énergie (Megapack). Son modèle verticalement intégré (usines Gigafactory, réseau Supercharger, conduite autonome FSD) lui confère une avance technologique majeure, au prix d'une volatilité boursière nettement plus élevée que le marché.",
    stock_brk:
      "Conglomérat légendaire dirigé historiquement par Warren Buffett, Berkshire Hathaway détient des assurances (GEICO), des chemins de fer (BNSF), de l'énergie et un gigantesque portefeuille d'actions cotées (Apple, Bank of America, Coca-Cola). C'est une forteresse financière prisée pour sa prudence, sa diversification et sa montagne de liquidités.",
    stock_lly:
      "Géant pharmaceutique américain de premier plan, Eli Lilly s'est imposé au sommet mondial grâce à ses traitements révolutionnaires contre le diabète et l'obésité (Mounjaro, Zepbound). Son pipeline solide en oncologie, immunologie et maladies neurodégénératives (Alzheimer) soutient une valorisation élevée et des marges de premier ordre.",
  };

  let twTimer = null;
  let lastTwKey = null;

  const stopTypewriter = () => {
    if (twTimer) {
      clearTimeout(twTimer);
      twTimer = null;
    }
  };

  window.updateHeroStockTypewriter = (macroId) => {
    const box = document.getElementById("hero-stock-typewriter");
    const txtEl = document.getElementById("hero-stock-tw-text");
    if (!box || !txtEl) return;

    // Cache systématiquement le tiroir des marques dès qu'on quitte une action (ex. Bitcoin, ETF, portefeuille)
    if (!macroId || !MACRO_META[macroId]?.isTop10Stock) {
      if (typeof window.updateHeroBrandsDrawer === "function") {
        window.updateHeroBrandsDrawer("");
      }
    }

    const sym = macroId && MACRO_META[macroId]?.yahooSymbol
      ? String(MACRO_META[macroId].yahooSymbol).toUpperCase()
      : "";
    const profiles = window.COMPANY_PROFILES || {};
    const text =
      (sym && (profiles[sym] || profiles[sym.replace(".", "-")])) ||
      STOCK_BLURBS[macroId] ||
      "";
    if (!text) {
      stopTypewriter();
      lastTwKey = null;
      box.classList.add("hidden");
      txtEl.textContent = "";
      return;
    }

    box.classList.remove("hidden");
    if (lastTwKey === (sym || macroId)) return;
    lastTwKey = sym || macroId;
    stopTypewriter();
    txtEl.textContent = text;
  };

  // Met à jour automatiquement dès que renderMacroHero est appelé ou qu'un clic survient
  if (typeof renderMacroHero === "function") {
    const orig = renderMacroHero;
    window.renderMacroHero = function (macroId, pts) {
      const r = orig.apply(this, arguments);
      window.updateHeroStockTypewriter(macroId);
      return r;
    };
  }
  document.addEventListener("click", () => {
    setTimeout(() => {
      window.updateHeroStockTypewriter(state?.selectedMacroId || null);
    }, 60);
  });
})();

// ==================== WATCHLISTS REPLIABLES (TOP 50 S&P 500, 20 WORLD EX-US, 20 ÉMERGENTS) ====================
(function initCollapsibleWatchlists() {
  const WATCH_DATA = {
    sp50: [
      ["AAPL", "Apple", "NASDAQ:AAPL"], ["NVDA", "Nvidia", "NASDAQ:NVDA"], ["MSFT", "Microsoft", "NASDAQ:MSFT"],
      ["AMZN", "Amazon", "NASDAQ:AMZN"], ["GOOGL", "Alphabet", "NASDAQ:GOOGL"], ["META", "Meta", "NASDAQ:META"],
      ["AVGO", "Broadcom", "NASDAQ:AVGO"], ["TSLA", "Tesla", "NASDAQ:TSLA"], ["BRK-B", "Berkshire", "NYSE:BRK.B"],
      ["LLY", "Eli Lilly", "NYSE:LLY"], ["WMT", "Walmart", "NYSE:WMT"], ["JPM", "JPMorgan Chase", "NYSE:JPM"],
      ["V", "Visa", "NYSE:V"], ["MA", "Mastercard", "NYSE:MA"], ["XOM", "ExxonMobil", "NYSE:XOM"],
      ["ORCL", "Oracle", "NYSE:ORCL"], ["COST", "Costco", "NASDAQ:COST"], ["NFLX", "Netflix", "NASDAQ:NFLX"],
      ["JNJ", "Johnson & Johnson", "NYSE:JNJ"], ["HD", "Home Depot", "NYSE:HD"], ["PG", "Procter & Gamble", "NYSE:PG"],
      ["ABBV", "AbbVie", "NYSE:ABBV"], ["BAC", "Bank of America", "NYSE:BAC"], ["CRM", "Salesforce", "NYSE:CRM"],
      ["CVX", "Chevron", "NYSE:CVX"], ["KO", "Coca-Cola", "NYSE:KO"], ["AMD", "AMD", "NASDAQ:AMD"],
      ["MRK", "Merck", "NYSE:MRK"], ["PEP", "PepsiCo", "NASDAQ:PEP"], ["TMO", "Thermo Fisher", "NYSE:TMO"],
      ["ADBE", "Adobe", "NASDAQ:ADBE"], ["ACN", "Accenture", "NYSE:ACN"], ["LIN", "Linde", "NASDAQ:LIN"],
      ["CSCO", "Cisco", "NASDAQ:CSCO"], ["MCD", "McDonald's", "NYSE:MCD"], ["ABT", "Abbott", "NYSE:ABT"],
      ["QCOM", "Qualcomm", "NASDAQ:QCOM"], ["INTU", "Intuit", "NASDAQ:INTU"], ["WFC", "Wells Fargo", "NYSE:WFC"],
      ["GE", "GE Aerospace", "NYSE:GE"], ["IBM", "IBM", "NYSE:IBM"], ["TXN", "Texas Instruments", "NASDAQ:TXN"],
      ["AMGN", "Amgen", "NASDAQ:AMGN"], ["CAT", "Caterpillar", "NYSE:CAT"], ["NOW", "ServiceNow", "NYSE:NOW"],
      ["PM", "Philip Morris", "NYSE:PM"], ["SPGI", "S&P Global", "NYSE:SPGI"], ["BKNG", "Booking", "NASDAQ:BKNG"],
      ["ISRG", "Intuitive Surgical", "NASDAQ:ISRG"], ["RTX", "RTX Corp.", "NYSE:RTX"],
    ],
    world_exus: [
      ["ASML", "ASML Holding", "NASDAQ:ASML"], ["NVO", "Novo Nordisk", "NYSE:NVO"], ["MC.PA", "LVMH", "EURONEXT:MC"],
      ["SAP", "SAP SE", "NYSE:SAP"], ["NSRGY", "Nestlé", "OTC:NSRGY"], ["TM", "Toyota", "NYSE:TM"],
      ["AZN", "AstraZeneca", "NASDAQ:AZN"], ["NVS", "Novartis", "NYSE:NVS"], ["RHHBY", "Roche", "OTC:RHHBY"],
      ["SHEL", "Shell", "NYSE:SHEL"], ["HSBC", "HSBC", "NYSE:HSBC"], ["SIE.DE", "Siemens", "XETR:SIE"],
      ["TTE", "TotalEnergies", "NYSE:TTE"], ["SONY", "Sony", "NYSE:SONY"], ["UL", "Unilever", "NYSE:UL"],
      ["SNY", "Sanofi", "NASDAQ:SNY"], ["SU.PA", "Schneider Elec.", "EURONEXT:SU"], ["OR.PA", "L'Oréal", "EURONEXT:OR"],
      ["AIR.PA", "Airbus", "EURONEXT:AIR"], ["ALV.DE", "Allianz", "XETR:ALV"],
    ],
    em20: [
      ["TSM", "TSMC", "NYSE:TSM"], ["TCEHY", "Tencent", "OTC:TCEHY"], ["005930.KS", "Samsung Elec.", "KRX:005930"],
      ["BABA", "Alibaba", "NYSE:BABA"], ["HDB", "HDFC Bank", "NYSE:HDB"], ["MPNGY", "Meituan", "OTC:MPNGY"],
      ["PDD", "PDD Holdings", "NASDAQ:PDD"], ["IBN", "ICICI Bank", "NYSE:IBN"], ["INFY", "Infosys", "NYSE:INFY"],
      ["JD", "JD.com", "NASDAQ:JD"], ["BYDDY", "BYD", "OTC:BYDDY"], ["XIACY", "Xiaomi", "OTC:XIACY"],
      ["VALE", "Vale", "NYSE:VALE"], ["PBR", "Petrobras", "NYSE:PBR"], ["NU", "Nu Holdings", "NYSE:NU"],
      ["ITUB", "Itaú Unibanco", "NYSE:ITUB"], ["BIDU", "Baidu", "NASDAQ:BIDU"], ["NIO", "NIO", "NYSE:NIO"],
      ["CPNG", "Coupang", "NYSE:CPNG"], ["MELI", "MercadoLibre", "NASDAQ:MELI"],
    ],
  };

  const TAG_MAP = {
    sp50: "S&P 500",
    world_exus: "World ex-US",
    em20: "Émergents",
  };

  const STOCK_DOMAINS = {
    AAPL:"apple.com", NVDA:"nvidia.com", MSFT:"microsoft.com", AMZN:"amazon.com", GOOGL:"google.com",
    META:"meta.com", AVGO:"broadcom.com", TSLA:"tesla.com", "BRK-B":"berkshirehathaway.com", LLY:"lilly.com",
    WMT:"walmart.com", JPM:"jpmorganchase.com", V:"visa.com", MA:"mastercard.com", XOM:"exxonmobil.com",
    ORCL:"oracle.com", COST:"costco.com", NFLX:"netflix.com", JNJ:"jnj.com", HD:"homedepot.com",
    PG:"pg.com", ABBV:"abbvie.com", BAC:"bankofamerica.com", CRM:"salesforce.com", CVX:"chevron.com",
    KO:"coca-colacompany.com", AMD:"amd.com", MRK:"merck.com", PEP:"pepsico.com", TMO:"thermofisher.com",
    ADBE:"adobe.com", ACN:"accenture.com", LIN:"linde.com", CSCO:"cisco.com", MCD:"mcdonalds.com",
    ABT:"abbott.com", QCOM:"qualcomm.com", INTU:"intuit.com", WFC:"wellsfargo.com", GE:"geaerospace.com",
    IBM:"ibm.com", TXN:"ti.com", AMGN:"amgen.com", CAT:"caterpillar.com", NOW:"servicenow.com",
    PM:"pmi.com", SPGI:"spglobal.com", BKNG:"booking.com", ISRG:"intuitive.com", RTX:"rtx.com",
    ASML:"asml.com", NVO:"novonordisk.com", "MC.PA":"lvmh.com", SAP:"sap.com", NSRGY:"nestle.com",
    TM:"toyota.com", AZN:"astrazeneca.com", NVS:"novartis.com", RHHBY:"roche.com", SHEL:"shell.com",
    HSBC:"hsbc.com", "SIE.DE":"siemens.com", TTE:"totalenergies.com", SONY:"sony.com", UL:"unilever.com",
    SNY:"sanofi.com", "SU.PA":"se.com", "OR.PA":"loreal.com", "AIR.PA":"airbus.com", "ALV.DE":"allianz.com",
    TSM:"tsmc.com", TCEHY:"tencent.com", "005930.KS":"samsung.com", BABA:"alibaba.com", HDB:"hdfcbank.com",
    MPNGY:"meituan.com", PDD:"pddholdings.com", IBN:"icicibank.com", INFY:"infosys.com", JD:"jd.com",
    BYDDY:"byd.com", XIACY:"mi.com", VALE:"vale.com", PBR:"petrobras.com.br", NU:"nubank.com.br",
    ITUB:"itau.com.br", BIDU:"baidu.com", NIO:"nio.com", CPNG:"coupang.com", MELI:"mercadolibre.com",
  };
  const getLogoUrl = (ticker) => {
    if (ticker === "KO") return "icons/coca-cola.svg";
    const dom = STOCK_DOMAINS[ticker];
    return dom ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(dom)}&sz=128` : "";
  };

  const openStock = (groupKey, ticker, name, tvSym) => {
    const id = "w_" + ticker.toLowerCase().replace(/[^a-z0-9]/g, "_");
    const isUs = tvSym.startsWith("NASDAQ:") || tvSym.startsWith("NYSE:");
    const logoUrl = getLogoUrl(ticker);
    if (!MACRO_META[id]) {
      MACRO_META[id] = {
        name,
        tag: TAG_MAP[groupKey] || "Action",
        subtitle: `${name} — ${tvSym}`,
        icon: "trending-up",
        iconImg: logoUrl || undefined,
        yahooSymbol: ticker,
        tvSymbol: tvSym,
        decimals: 2,
        unit: ticker.endsWith(".PA") || ticker.endsWith(".DE") ? " €" : ticker.endsWith(".KS") ? " ₩" : " $",
        isTop10Stock: isUs,
      };
    }
    if (typeof TV_SYMBOL_MAP !== "undefined") TV_SYMBOL_MAP[id] = tvSym;
    if (typeof RSS_QUERY_MAP !== "undefined") RSS_QUERY_MAP[id] = `${name} ${ticker} bourse action`;
    state.selectedMacroId = id;
    if (typeof setDefaultPeriod === "function") setDefaultPeriod("1J");
    if (typeof closeMobileSidebar === "function") closeMobileSidebar();
    if (typeof renderAll === "function") renderAll();
    if (typeof loadMacroChart === "function") loadMacroChart(id);
    if (typeof window.updateHeroBrandsDrawer === "function") window.updateHeroBrandsDrawer(ticker);
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelector(".main-content")?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderGroup = (groupKey, filter = "") => {
    const listEl = document.getElementById(`watch-list-${groupKey}`);
    if (!listEl) return;
    const q = filter.trim().toLowerCase();
    const items = (WATCH_DATA[groupKey] || []).filter(
      ([t, n]) => !q || t.toLowerCase().includes(q) || n.toLowerCase().includes(q)
    );
    listEl.innerHTML = items
      .map(([t, n, tv]) => {
        const logo = getLogoUrl(t);
        return `
        <button type="button" class="watch-row-btn" data-w-group="${groupKey}" data-w-t="${escapeHtml(t)}" data-w-n="${escapeHtml(n)}" data-w-tv="${escapeHtml(tv)}">
          <span class="watch-row-left">
            ${logo ? `<img src="${logo}" alt="${escapeHtml(n)}" class="watch-row-logo" loading="lazy" />` : ""}
            <span class="watch-row-name">${escapeHtml(n)}</span>
          </span>
          <span class="watch-row-ticker">${escapeHtml(t)}</span>
        </button>`;
      })
      .join("");

    listEl.querySelectorAll(".watch-row-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        openStock(btn.dataset.wGroup, btn.dataset.wT, btn.dataset.wN, btn.dataset.wTv);
      });
    });
  };

  const setup = () => {
    const rendered = {};
    document.querySelectorAll(".watch-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.watchGroup;
        const panel = document.getElementById(`watch-panel-${key}`);
        if (!panel) return;
        const nowHidden = panel.classList.toggle("hidden");
        btn.setAttribute("aria-expanded", nowHidden ? "false" : "true");
        if (!nowHidden && !rendered[key]) {
          rendered[key] = true;
          renderGroup(key, "");
        }
      });
    });

    document.querySelectorAll(".watch-filter-input").forEach((inp) => {
      inp.addEventListener("input", () => {
        renderGroup(inp.dataset.watchFilter, inp.value);
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();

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

  function refreshAllNew() {
    initHeatmapFullscreen();
    renderRealRateCard();
    renderAnnualPerfTable();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refreshAllNew);
  } else {
    refreshAllNew();
  }
  document.addEventListener("click", () => setTimeout(refreshAllNew, 140));
  setInterval(renderRealRateCard, 15000);
})();


/* ==================== HERO STOCK 5-PILLS & PULL-TO-REFRESH ==================== */
(() => {
  // 1) 5 mini-pastilles fondamentaux dans le bandeau du haut (actions uniquement)
  const kpiCache = {};

  function fmtMcap(mlnUsd) {
    const n = Number(mlnUsd);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(".", ",")} T$`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(0)} Mrd$`;
    return `${n.toFixed(0)} M$`;
  }

  function renderPills(el, d) {
    const pills = [];
    if (d.nextEarn) pills.push(`<span class="hsk-pill">📅 Résultats <strong>${escapeHtml(d.nextEarn)}</strong></span>`);
    if (Number.isFinite(d.eps)) pills.push(`<span class="hsk-pill">EPS <strong>${d.eps.toFixed(2).replace(".", ",")} $</strong></span>`);
    if (d.mcap) pills.push(`<span class="hsk-pill">Cap. <strong>${escapeHtml(d.mcap)}</strong></span>`);
    if (Number.isFinite(d.div) && d.div > 0) pills.push(`<span class="hsk-pill">Div. <strong>${d.div.toFixed(2).replace(".", ",")} %</strong></span>`);
    if (Number.isFinite(d.pe) && d.pe > 0) pills.push(`<span class="hsk-pill">P/E <strong>${d.pe.toFixed(1).replace(".", ",")}</strong></span>`);
    if (!pills.length) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    el.classList.remove("hidden");
    el.innerHTML = pills.join("");
  }

  window.updateHeroStockKpis = async (macroId) => {
    const el = document.getElementById("hero-stock-kpis");
    if (!el) return;
    if (!macroId || typeof MACRO_META === "undefined" || !MACRO_META[macroId]) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    const meta = MACRO_META[macroId];
    const sym = String(meta.yahooSymbol || "");
    const isStock = Boolean(meta.isTop10Stock) || (sym && !sym.startsWith("^") && !sym.includes("=") && !sym.endsWith(".PA") && !sym.endsWith(".MI") && !sym.endsWith("-EUR") && !sym.includes("BTC") && !sym.includes("ETH"));
    if (!isStock) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const fKey = (localStorage.getItem("patrimoine_finnhub_key_v1") || "").trim();
    if (!fKey) {
      el.classList.add("hidden");
      return;
    }

    const cleanSym = sym.replace("-", ".");
    if (kpiCache[cleanSym] && Date.now() - kpiCache[cleanSym].ts < 15 * 60 * 1000) {
      renderPills(el, kpiCache[cleanSym].data);
      return;
    }

    try {
      const [profR, metR, earnR] = await Promise.all([
        fetch(`https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(cleanSym)}&token=${encodeURIComponent(fKey)}`),
        fetch(`https://finnhub.io/api/v1/stock/metric?symbol=${encodeURIComponent(cleanSym)}&metric=all&token=${encodeURIComponent(fKey)}`),
        fetch(`https://finnhub.io/api/v1/calendar/earnings?symbol=${encodeURIComponent(cleanSym)}&from=${new Date().toISOString().slice(0, 10)}&to=${new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10)}&token=${encodeURIComponent(fKey)}`),
      ]);
      const prof = profR.ok ? await profR.json() : {};
      const met = metR.ok ? (await metR.json())?.metric || {} : {};
      const earnJson = earnR.ok ? await earnR.json() : {};
      const upcoming = (earnJson?.earningsCalendar || []).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
      let nextEarn = "";
      if (upcoming?.date) {
        try {
          const dt = new Date(upcoming.date + "T12:00:00");
          nextEarn = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(dt);
        } catch (_e) {
          nextEarn = upcoming.date;
        }
      }
      const data = {
        nextEarn,
        eps: Number(met.epsTTM ?? met.epsBasicExclExtraItemsTTM),
        mcap: fmtMcap(prof.marketCapitalization),
        div: Number(met.dividendYieldIndicatedAnnual),
        pe: Number(met.peBasicExclExtraTTM ?? met.peTTM),
      };
      kpiCache[cleanSym] = { ts: Date.now(), data };
      if (state?.selectedMacroId === macroId) renderPills(el, data);
    } catch (_e) {
      el.classList.add("hidden");
    }
  };

  let lastKpiId = "__init__";
  setInterval(() => {
    const cur = state?.selectedMacroId || null;
    if (cur !== lastKpiId) {
      lastKpiId = cur;
      window.updateHeroStockKpis(cur);
    }
  }, 300);

  // 2) Pull-to-refresh tactile (smartphone / iPad)
  function initPullToRefresh() {
    const ind = document.getElementById("ptr-indicator");
    const icon = document.getElementById("ptr-icon");
    const txt = document.getElementById("ptr-text");
    if (!ind) return;

    let startY = 0;
    let pulling = false;
    let refreshing = false;
    const THRESHOLD = 78;

    const isAtTop = () => {
      const mc = document.querySelector(".main-content");
      const winTop = (window.scrollY || document.documentElement.scrollTop || 0) <= 2;
      const mcTop = !mc || mc.scrollTop <= 2;
      return winTop && mcTop;
    };

    const setIndicator = (y, label, sym, isRef = false) => {
      ind.classList.toggle("visible", y > 8 || isRef);
      ind.classList.toggle("refreshing", isRef);
      ind.style.transform = `translate(-50%, ${Math.min(26, y - 54)}px)`;
      if (icon) icon.textContent = sym;
      if (txt) txt.textContent = label;
    };

    document.addEventListener("touchstart", (e) => {
      if (refreshing || e.touches.length !== 1) return;
      if (e.target.closest?.(".card-fullscreen, #live-wall-modal, .ta-modal, .media-hub")) return;
      if (!isAtTop()) return;
      startY = e.touches[0].clientY;
      pulling = true;
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        setIndicator(0, "Tirer pour actualiser", "↓", false);
        return;
      }
      if (dy > 12) {
        if (dy >= THRESHOLD) {
          setIndicator(dy * 0.65, "Relâcher pour actualiser", "↻", false);
        } else {
          setIndicator(dy * 0.65, "Tirer pour actualiser", "↓", false);
        }
      }
    }, { passive: true });

    document.addEventListener("touchend", async (e) => {
      if (!pulling || refreshing) return;
      pulling = false;
      const endY = e.changedTouches[0]?.clientY || startY;
      const dy = endY - startY;
      if (dy < THRESHOLD) {
        ind.classList.remove("visible");
        ind.style.transform = "translate(-50%, -80px)";
        return;
      }
      refreshing = true;
      setIndicator(82, "Actualisation en cours…", "↻", true);
      try {
        const tasks = [];
        if (typeof refreshAllData === "function") tasks.push(refreshAllData());
        if (typeof fetchCryptoPrices === "function") tasks.push(fetchCryptoPrices());
        if (state?.selectedMacroId && typeof loadMacroChart === "function") {
          tasks.push(loadMacroChart(state.selectedMacroId));
        }
        await Promise.allSettled(tasks);
      } catch (_e) {}
      setTimeout(() => {
        refreshing = false;
        ind.classList.remove("visible", "refreshing");
        ind.style.transform = "translate(-50%, -80px)";
      }, 380);
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPullToRefresh);
  } else {
    initPullToRefresh();
  }
})();
