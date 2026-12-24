/* ==========================================================================
   Patrimoine & Bourse — Application Logic
   100% Static (GitHub Pages ready) — CSV Google Sheets + CoinGecko + ECharts
   ========================================================================== */

const URL_RELAIS =
  'https://patrimoine-relais.renoultdavid.workers.dev';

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

const VERO_PERSO_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_MBx3T7aXYHJP-MHAxD-z4TGTDU-_BUZ_qoKnShxSdanTvSeauIZnZqC0Ins72lgMX-DAk95yEGVl/pub?gid=1094575991&single=true&output=csv';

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
  veroPerso: {
    envelopes: [],
    dates: [],
    monthLabel: '',
    bilanNetHistory: [],
    bourseHistory: [],
    immoHistory: [],
    scpiLines: [],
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
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  const raw = String(val).trim();
  if (!raw || /^#(DIV\/0!|VALUE!|N\/A|REF!|ERROR!|NAME\?|NUM!)/i.test(raw)) return NaN;
  const cleaned = raw
    .replace(/[\u00A0\u202F\s]/g, '')
    .replace(/€/g, '')
    .replace(/%/g, '')
    .replace(/,/g, '.')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—' || cleaned === '--') return NaN;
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

  const etfSumBrut = (state.etfSummary || [])
    .filter((e) => !e.isTotal && Number.isFinite(e.total) && e.total > 0)
    .reduce((s, e) => s + e.total, 0);
  const bourseDavidBrutRaw = (Number.isFinite(kv.BOURSE_DAVID_BRUT) && kv.BOURSE_DAVID_BRUT > 0)
    ? kv.BOURSE_DAVID_BRUT
    : (etfSumBrut > 0 ? etfSumBrut : 0);
  let bourseDavidBrut = bourseDavidBrutRaw;
  try {
    if (bourseDavidBrutRaw > 1000) {
      localStorage.setItem('lastGoodBourseDavidBrut', String(bourseDavidBrutRaw));
    } else {
      const saved = Number(localStorage.getItem('lastGoodBourseDavidBrut'));
      if (Number.isFinite(saved) && saved > 1000) bourseDavidBrut = saved;
    }
  } catch (_) {}
  const bourseDavidPru = Number.isFinite(kv.BOURSE_DAVID_PRU) ? kv.BOURSE_DAVID_PRU : 0;
  const bourseDavidPv = Number.isFinite(kv.BOURSE_DAVID_PV)
    ? kv.BOURSE_DAVID_PV
    : bourseDavidBrut - bourseDavidPru;
  let bourseDavidJour = Number.isFinite(kv.BOURSE_DAVID_JOUR) ? kv.BOURSE_DAVID_JOUR : NaN;
  try {
    if (Number.isFinite(bourseDavidJour) && Math.abs(bourseDavidJour) > 0.01) {
      localStorage.setItem('lastGoodBourseDavidJour', String(bourseDavidJour));
    } else {
      const saved = Number(localStorage.getItem('lastGoodBourseDavidJour'));
      bourseDavidJour = Number.isFinite(saved) ? saved : 0;
    }
  } catch (_) {
    if (!Number.isFinite(bourseDavidJour)) bourseDavidJour = 0;
  }

  const cryptoDavidBrutRaw = kv.CRYPTO_DAVID_BRUT || 0;
  let cryptoDavidBrut = cryptoDavidBrutRaw;
  try {
    if (cryptoDavidBrutRaw > 100) {
      localStorage.setItem('lastGoodCryptoDavidBrut', String(cryptoDavidBrutRaw));
    } else {
      const saved = Number(localStorage.getItem('lastGoodCryptoDavidBrut'));
      if (Number.isFinite(saved) && saved > 100) cryptoDavidBrut = saved;
    }
  } catch (_) {}

  const cryptoDavidPruRaw = kv.CRYPTO_DAVID_PRU || 0;
  let cryptoDavidPru = cryptoDavidPruRaw;
  try {
    if (cryptoDavidPruRaw > 100) {
      localStorage.setItem('lastGoodCryptoDavidPru', String(cryptoDavidPruRaw));
    } else {
      const saved = Number(localStorage.getItem('lastGoodCryptoDavidPru'));
      if (Number.isFinite(saved) && saved > 100) {
        cryptoDavidPru = saved;
      } else {
        cryptoDavidPru = 11758.73; // PRU connu si Google Sheets renvoie 0 / Chargement
      }
    }
  } catch (_) {
    if (!(cryptoDavidPru > 100)) cryptoDavidPru = 11758.73;
  }

  const cryptoDavidPv =
    Number.isFinite(kv.CRYPTO_DAVID_PV) && cryptoDavidPruRaw > 100
      ? kv.CRYPTO_DAVID_PV
      : cryptoDavidBrut - cryptoDavidPru;

  const bourseVeroBrutRaw =
    state.veroEtfSummary && Number.isFinite(state.veroEtfSummary.totalBrut) && state.veroEtfSummary.totalBrut > 1000
      ? state.veroEtfSummary.totalBrut
      : Number.isFinite(state.veroLiveTotal) && state.veroLiveTotal > 1000
        ? state.veroLiveTotal
        : kv.BOURSE_VERO_BRUT || 0;
  let bourseVeroBrut = bourseVeroBrutRaw;
  try {
    if (bourseVeroBrutRaw > 1000) {
      localStorage.setItem('lastGoodBourseVeroBrut', String(bourseVeroBrutRaw));
    } else {
      const saved = Number(localStorage.getItem('lastGoodBourseVeroBrut'));
      if (Number.isFinite(saved) && saved > 1000) bourseVeroBrut = saved;
    }
  } catch (_) {}
  const bourseVeroPru =
    state.veroEtfSummary && Number.isFinite(state.veroEtfSummary.totalPru) && state.veroEtfSummary.totalPru > 1000
      ? state.veroEtfSummary.totalPru
      : kv.BOURSE_VERO_PRU || 0;
  const bourseVeroPv = bourseVeroBrut - bourseVeroPru;
  let bourseVeroJour =
    state.veroEtfSummary && Number.isFinite(state.veroEtfSummary.gainJour)
      ? state.veroEtfSummary.gainJour
      : Number.isFinite(kv.BOURSE_VERO_JOUR)
        ? kv.BOURSE_VERO_JOUR
        : Number.isFinite(state.veroLiveJourPrevClose)
          ? state.veroLiveJourPrevClose
          : NaN;
  // Si Google Sheets est figé sur "Chargement en cours..." (NaN ou 0 pendant que David bouge), utiliser la dernière bonne valeur en cache ou le live
  if ((!Number.isFinite(bourseVeroJour) || Math.abs(bourseVeroJour) < 0.01) && Number.isFinite(state.veroLiveJourPrevClose)) {
    bourseVeroJour = state.veroLiveJourPrevClose;
  }
  try {
    if (Number.isFinite(bourseVeroJour) && Math.abs(bourseVeroJour) > 0.01) {
      localStorage.setItem('lastGoodBourseVeroJour', String(bourseVeroJour));
    } else {
      const saved = Number(localStorage.getItem('lastGoodBourseVeroJour'));
      if (Number.isFinite(saved) && Math.abs(saved) > 0.01) {
        bourseVeroJour = saved;
      } else if (bourseDavidBrut > 0 && bourseVeroBrut > 0 && Math.abs(bourseDavidJour) > 1) {
        // Fallback ultra-cohérent si vraiment aucune source Véro n'a répondu
        bourseVeroJour = bourseDavidJour * (bourseVeroBrut / bourseDavidBrut);
      } else {
        bourseVeroJour = 0;
      }
    }
  } catch (_) {
    if (!Number.isFinite(bourseVeroJour)) bourseVeroJour = 0;
  }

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
  const btcChg = Number.isFinite(state.cryptoPrices.btc.change24h)
    ? state.cryptoPrices.btc.change24h
    : state.cryptoPrices.btc.changeToday;
  const ethChg = Number.isFinite(state.cryptoPrices.eth.change24h)
    ? state.cryptoPrices.eth.change24h
    : state.cryptoPrices.eth.changeToday;
  let cryptoDavidJour = NaN;
  if (Number.isFinite(btcPrice) && Number.isFinite(ethPrice) && Number.isFinite(btcChg) && Number.isFinite(ethChg)) {
    const bVal = btcParts * btcPrice;
    const eVal = ethParts * ethPrice;
    cryptoDavidJour = (bVal - bVal / (1 + btcChg / 100)) + (eVal - eVal / (1 + ethChg / 100));
  }
  state.cryptoDavidJourSync = {
    btcEur:
      Number.isFinite(btcPrice) && Number.isFinite(btcChg)
        ? (btcParts * btcPrice) - (btcParts * btcPrice) / (1 + btcChg / 100)
        : NaN,
    ethEur:
      Number.isFinite(ethPrice) && Number.isFinite(ethChg)
        ? (ethParts * ethPrice) - (ethParts * ethPrice) / (1 + ethChg / 100)
        : NaN,
    btcPct: Number.isFinite(btcChg) ? btcChg : NaN,
    ethPct: Number.isFinite(ethChg) ? ethChg : NaN,
  };

  const rawList = [
    {
      id: 'david_global',
      owner: 'david',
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
      owner: 'david',
      name: 'David — Bourse & ETF',
      shortName: 'David — Bourse',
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
      owner: 'david',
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
    (() => {
      const immoSum = state.immoDavidDetail?.summary || [];
      const totalImmoRow = immoSum.find((r) => r.isTotal);
      const remakeRow = immoSum.find((r) => /remake/i.test(r.support || ''));
      const activeImmoVal = latestHist?.alloc?.immo > 0 ? latestHist.alloc.immo : immoNet;
      const immoTotalInvesti =
        totalImmoRow && Number.isFinite(totalImmoRow.investi) && totalImmoRow.investi > 0
          ? totalImmoRow.investi
          : remakeRow && Number.isFinite(remakeRow.investi)
            ? remakeRow.investi
            : 26801.5;
      const immoTotalPv =
        totalImmoRow && Number.isFinite(totalImmoRow.balance)
          ? totalImmoRow.balance
          : remakeRow && Number.isFinite(remakeRow.balance)
            ? remakeRow.balance
            : activeImmoVal - 26801.5;
      const remakeBalText =
        remakeRow && Number.isFinite(remakeRow.balance)
          ? `Remake Live : ${formatSignedEur(remakeRow.balance, 2)}`
          : 'Remake Live active';
      return {
        id: 'immo_scpi',
        owner: 'david',
        name: 'Immobilier SCPI / SCI',
        shortName: 'Immobilier SCPI',
        tag: 'Remake Live',
        subtitle: `SCPI active de David (Linxea Spirit 2) · ${remakeBalText} + 3 SCPI cédées`,
        favicon: 'icons/immo-building.svg',
        brut: activeImmoVal,
        pru: immoTotalInvesti,
        pv: immoTotalPv,
        jour: NaN,
        tax: 0,
        taxNote: 'PV totale (loyers + revalorisation − frais + 3 SCPI/SCI cédées)',
        historyKey: 'immo',
      };
    })(),
    // ==================== PORTEFEUILLES VÉRO (SANS CRYPTO, 100 % SÉPARÉS DE DAVID) ====================
    ...(() => {
      const veroImmoRows = scpi.filter((s) => {
        const t = String(s.titulaire || '').toLowerCase();
        return t.includes('vero') || t.includes('véro');
      });
      const veroLiveScpiLines = (state.veroPerso?.scpiLines || []).filter((l) => l.latestVal > 0);
      const veroActiveScpiTotal = veroLiveScpiLines.reduce((s, l) => s + l.latestVal, 0);
      const veroImmoInvestiOld = veroImmoRows.reduce((acc, s) => acc + (Number(s.investi) || 0), 0);
      const veroImmoNetOld = veroImmoRows.reduce((acc, s) => acc + (Number(s.netAvoir) || 0), 0);
      // Priorité aux SCPI réellement actives de l'onglet Vero (9 570 €) plutôt qu'à l'ancien total _DATA_API (39 422 € incl. SCPI cédées)
      const veroImmoNet = veroActiveScpiTotal > 0 ? veroActiveScpiTotal : veroImmoNetOld;
      const veroImmoInvesti = veroActiveScpiTotal > 0 ? veroActiveScpiTotal : veroImmoInvestiOld;
      const veroImmoPv = veroActiveScpiTotal > 0 ? 0 : veroImmoNetOld - veroImmoInvestiOld;
      const veroImmoTax = getTaxDeduction(veroImmoPv, PS_AV_RATE);
      const latestVeroHist = [...history].reverse().find((h) => h.vero !== null && h.vero > 0);
      const veroGlobalNet = latestVeroHist ? latestVeroHist.vero : (bourseVeroBrut - bourseVeroTax) + veroImmoNet;
      const veroGlobalTax = bourseVeroTax + veroImmoTax;
      const veroGlobalBrut = veroGlobalNet + veroGlobalTax;
      const veroGlobalPru = bourseVeroPru + veroImmoInvesti;
      const veroGlobalPv = bourseVeroPv + veroImmoPv;

      return [
        {
          id: 'vero_global',
          owner: 'vero',
          name: 'Véro — Patrimoine Global',
          shortName: 'Véro — Global',
          tag: 'Global',
          subtitle: 'Actions/ETF, Fonds €, Épargne & Immobilier SCPI',
          icon: 'user',
          favicon: 'icons/euro-global.svg',
          brut: veroGlobalBrut,
          pru: veroGlobalPru,
          pv: veroGlobalPv,
          jour: bourseVeroJour,
          tax: veroGlobalTax,
          taxNote: '17,2 % PS (AV / PEA / SCPI) — hors crypto',
          historyKey: 'vero',
        },
        {
          id: 'vero_bourse',
          owner: 'vero',
          name: 'Véro — Bourse & ETF',
          shortName: 'Véro — Bourse',
          tag: 'AV / PEA',
          subtitle: 'Portefeuille Bourse & ETF de Véro (isolé)',
          favicon: 'icons/bourse-candles.svg',
          brut: bourseVeroBrut,
          pru: bourseVeroPru,
          pv: bourseVeroPv,
          jour: bourseVeroJour,
          tax: bourseVeroTax,
          taxNote: '17,2 % PS (Assurance-Vie & PEA)',
          historyKey: null,
        },
        {
          id: 'vero_immo',
          owner: 'vero',
          name: 'Véro — Immobilier SCPI',
          shortName: 'Véro — Immo SCPI',
          tag: 'SCPI',
          subtitle: veroImmoRows.length ? veroImmoRows.map((r) => r.nom || r.scpi || 'SCPI').join(' · ') : 'Aucune SCPI Véro renseignée dans le Sheets',
          favicon: 'icons/immo-building.svg',
          brut: veroImmoNet,
          pru: veroImmoInvesti,
          pv: veroImmoPv,
          jour: NaN,
          tax: veroImmoTax,
          taxNote: 'SCPI Véro (nette de frais)',
          historyKey: null,
        },
      ];
    })(),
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
  if (!container) return;
  container.innerHTML = '';

  const badge = document.getElementById('portfolio-count-badge');
  if (badge) badge.textContent = String(portfolios.length);

  // Met à jour la somme totale Foyer (David + Véro) tout en haut à gauche
  const hhEl = document.getElementById('brand-household-total');
  if (hhEl) {
    const pD = portfolios.find((p) => p.id === 'david_global');
    const pV = portfolios.find((p) => p.id === 'vero_global');
    const hhTot = (Number(pD?.displayVal) || 0) + (Number(pV?.displayVal) || 0);
    hhEl.textContent = hhTot > 0 ? `Foyer : ${formatEur(hhTot, 0)}` : 'David + Véro';
    hhEl.classList.add('money-mask', 'tabular-nums');
  }

  // État d'ouverture des groupes David / Véro (mémorisé en localStorage)
  const getOpen = (key, def) => {
    try {
      const v = localStorage.getItem(`pf_group_open_${key}`);
      return v === null ? def : v === '1';
    } catch (_e) {
      return def;
    }
  };
  const setOpen = (key, val) => {
    try { localStorage.setItem(`pf_group_open_${key}`, val ? '1' : '0'); } catch (_e) {}
  };

  const groups = [
    { key: 'david', label: 'David', defaultOpen: true, items: portfolios.filter((p) => (p.owner || 'david') === 'david') },
    { key: 'vero', label: 'Véro', defaultOpen: false, items: portfolios.filter((p) => p.owner === 'vero') },
  ].filter((g) => g.items.length);

  groups.forEach((grp) => {
    const containsActive = grp.items.some((p) => !state.selectedMacroId && p.id === state.selectedPortfolioId);
    const isOpen = containsActive || getOpen(grp.key, grp.defaultOpen);
    const headVal = grp.items[0]?.displayVal ?? 0;

    const wrap = document.createElement('div');
    wrap.className = 'pf-group';

    const hdr = document.createElement('button');
    hdr.type = 'button';
    hdr.className = `pf-group-header${isOpen ? ' open' : ''}`;
    hdr.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    hdr.innerHTML = `
      <span class="pf-group-left">
        <span class="pf-group-chev">${isOpen ? '▾' : '▸'}</span>
        <span class="pf-group-name">${grp.label}</span>
        <span class="pf-group-cnt">${grp.items.length}</span>
      </span>
      <span class="pf-group-total money-mask tabular-nums">${headVal > 0 ? formatEur(headVal, 0) : '—'}</span>
    `;

    const listEl = document.createElement('div');
    listEl.className = `pf-group-list${isOpen ? '' : ' hidden'}`;

    hdr.addEventListener('click', () => {
      const nowHidden = listEl.classList.toggle('hidden');
      const nowOpen = !nowHidden;
      hdr.classList.toggle('open', nowOpen);
      hdr.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      const chev = hdr.querySelector('.pf-group-chev');
      if (chev) chev.textContent = nowOpen ? '▾' : '▸';
      setOpen(grp.key, nowOpen);
    });

    grp.items.forEach((p) => {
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
        setDefaultPeriod(p.id === 'immo_scpi' || p.id === 'vero_immo' ? 'MAX' : '1J');
        if (p.id !== 'david_global') {
          state.explorerCategory = null;
        }
        // Isole strictement les transactions de David vs Véro
        let nextOwner = state.txFilters.owner;
        if (p.id === 'david_crypto') nextOwner = 'crypto';
        else if (p.id === 'david_bourse' || p.id === 'david_global') nextOwner = 'david';
        else if (p.owner === 'vero') nextOwner = 'vero';
        if (nextOwner !== state.txFilters.owner) {
          state.txFilters.owner = nextOwner;
          state.txFilters.asset = 'ALL';
          state.txFilters.org = 'ALL';
        }
        closeMobileSidebar();
        renderAll();
      });

      listEl.appendChild(btn);
    });

    wrap.appendChild(hdr);
    wrap.appendChild(listEl);
    container.appendChild(wrap);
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
      extra: (() => {
        const pts = state.relayCache['EURUSD=X_1d'] || state.relayCache['EURUSD=X_5d'] || state.macroHistoryCache['eurusd_1J'] || [];
        const prev = state.relayPrevClose?.['EURUSD=X'] ?? (pts.length >= 2 ? pts[0].value : NaN);
        const last = pts.length ? pts[pts.length - 1].value : (Number.isFinite(kv.MACRO_EURUSD) ? kv.MACRO_EURUSD : NaN);
        const pct = Number.isFinite(prev) && prev > 0 && Number.isFinite(last) ? ((last - prev) / prev) * 100 : NaN;
        if (!Number.isFinite(pct)) return '';
        return `<span class="crypto-change ${pct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(pct, 2)}</span>`;
      })(),
    },
    {
      id: 'us10y',
      icon: '<i data-lucide="landmark"></i>',
      label: 'Taux US 10 ans',
      sub: 'US10Y Treasury (^TNX)',
      val: Number.isFinite(kv.MACRO_US10Y) ? `${kv.MACRO_US10Y.toFixed(3).replace('.', ',')} %` : '--',
      extra: (() => {
        const pts = state.relayCache['^TNX_1d'] || state.relayCache['^TNX_5d'] || state.macroHistoryCache['us10y_1J'] || [];
        const prev = state.relayPrevClose?.['^TNX'] ?? (pts.length >= 2 ? pts[0].value : NaN);
        const last = pts.length ? pts[pts.length - 1].value : (Number.isFinite(kv.MACRO_US10Y) ? kv.MACRO_US10Y : NaN);
        const pct = Number.isFinite(prev) && prev > 0 && Number.isFinite(last) ? ((last - prev) / prev) * 100 : NaN;
        if (!Number.isFinite(pct)) return '';
        return `<span class="crypto-change ${pct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(pct, 2)}</span>`;
      })(),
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
    {
      id: 'cac40',
      icon: '<span style="font-size:15px;line-height:1;">🇫🇷</span>',
      label: 'CAC 40',
      sub: 'Euronext Paris (^FCHI)',
      val: (() => {
        const pts = state.relayCache['^FCHI_1d'] || state.relayCache['^FCHI_5d'] || state.macroHistoryCache['cac40_1J'];
        const last = pts && pts.length ? pts[pts.length - 1].value : NaN;
        return Number.isFinite(last) ? `${Math.round(last).toLocaleString('fr-FR')} pts` : '—';
      })(),
      extra: (() => {
        const pts = state.relayCache['^FCHI_1d'] || state.relayCache['^FCHI_5d'] || state.macroHistoryCache['cac40_1J'] || [];
        const prev = state.relayPrevClose?.['^FCHI'] ?? (pts.length >= 2 ? pts[0].value : NaN);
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
    { id: 'etf_ewld', ticker: 'EWLD.PA', label: 'MSCI World (EWLD)', sub: 'Amundi EWLD.PA', ref: findEtf('EWLD'), iconImg: 'icons/msci-world.svg' },
    { id: 'etf_dcam', ticker: 'DCAM.PA', label: 'MSCI World (DCAM)', sub: 'Amundi DCAM.PA', ref: findEtf('DCAM'), iconImg: 'icons/msci-world.svg' },
    { id: 'etf_aeem', ticker: 'AEEM.PA', label: 'Émergents (AEEM)', sub: 'Amundi AEEM.PA', ref: findEtf('AEEM'), iconImg: 'icons/emergingmarkets.jpg' },
    { id: 'etf_gold', ticker: 'GOLD.MI', label: 'Or Physique (GOLD)', sub: 'Amundi GOLD.MI', ref: findEtf('GOLD'), iconImg: 'icons/gold.jpg' },
    { id: 'btc', ticker: 'BTC', label: 'Bitcoin (BTC)', sub: 'CoinGecko Live', isCrypto: true, cryptoObj: state.cryptoPrices?.btc, iconImg: 'icons/Bitcoin.jpg' },
    { id: 'eth', ticker: 'ETH', label: 'Ethereum (ETH)', sub: 'CoinGecko Live', isCrypto: true, cryptoObj: state.cryptoPrices?.eth, iconImg: 'icons/eth-diamond.svg' },
  ];

  const etfCountEl = document.getElementById('etf-count-badge');
  if (etfCountEl) etfCountEl.textContent = String(etfItems.length);

  container.innerHTML = etfItems
    .map((item) => {
      const sparkPts = state.macroHistoryCache[`${item.id}_1J`] || state.relayCache[`${item.ticker}_1d`];
      const lastVal = item.isCrypto
        ? (item.cryptoObj?.eur ?? NaN)
        : sparkPts && sparkPts.length
          ? sparkPts[sparkPts.length - 1].value
          : item.ref && Number.isFinite(item.ref.cours)
            ? item.ref.cours
            : NaN;
      let dayPct = NaN;
      if (item.isCrypto) {
        if (Number.isFinite(item.cryptoObj?.change24h)) {
          dayPct = item.cryptoObj.change24h;
        } else if (Number.isFinite(item.cryptoObj?.changeToday)) {
          dayPct = item.cryptoObj.changeToday;
        }
      } else if (sparkPts && sparkPts.length >= 2) {
        const lastP = Number(sparkPts[sparkPts.length - 1].value);
        const realPrev = Number(state.relayPrevClose?.[item.ticker]);
        const refPrev = Number.isFinite(realPrev) && realPrev > 0 ? realPrev : Number(sparkPts[0].value);
        if (Number.isFinite(refPrev) && refPrev > 0 && Number.isFinite(lastP)) {
          dayPct = ((lastP - refPrev) / refPrev) * 100;
        }
      } else if (item.ref && Number.isFinite(item.ref.varPct)) {
        dayPct = item.ref.varPct;
      }
      const sparkUp = Number.isFinite(dayPct)
        ? dayPct >= 0
        : (sparkPts && sparkPts.length >= 2 ? sparkPts[sparkPts.length - 1].value >= sparkPts[0].value : true);
      const sparkSvg = sparkPts ? buildMiniSparklineSvg(sparkPts, sparkUp) : '';
      const chgHtml = Number.isFinite(dayPct)
        ? `<span class="crypto-change ${dayPct >= 0 ? 'up' : 'down'} tabular-nums">${formatPct(dayPct, 2)}${item.isCrypto ? ' (24h)' : ''}</span>`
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
  document.getElementById("chart-buypoints-btn")?.classList.add("hidden");
  document.getElementById('us10y-explainer-strip')?.classList.add('hidden');

  // ATH Badge universel (tous les portefeuilles)
  const athBadge = document.getElementById('ath-badge');
  const athText = document.getElementById('ath-text');
  if (athBadge && athText) {
    if (portfolio.id === 'immo_scpi' || portfolio.id === 'vero_immo') {
      athBadge.classList.add('hidden');
    } else {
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

  // Sécurité d'isolation stricte : ne JAMAIS replier sur p.david quand un portefeuille Véro n'a pas d'historique dédié
  if (portfolio.owner === 'vero' && !portfolio.historyKey && state.assetFilter === 'ALL' && state.period !== '1J') {
    const vp = state.veroPerso || {};
    const veroDates = Array.isArray(vp.dates) ? vp.dates : [];
    const veroSeries =
      portfolio.id === 'vero_immo'
        ? vp.immoHistory
        : portfolio.id === 'vero_bourse'
          ? vp.bourseHistory
          : vp.bilanNetHistory;

    if (veroDates.length >= 2 && Array.isArray(veroSeries) && veroSeries.length === veroDates.length) {
      const pairs = veroDates
        .map((d, i) => ({ dateLabel: d.label, val: Number(veroSeries[i] || 0) }))
        .filter((p) => p.val > 0);
      if (pairs.length >= 2) {
        state.charts.main.setOption(
          {
            backgroundColor: 'transparent',
            animationDuration: 350,
            grid: { top: 44, left: 64, right: 24, bottom: 42 },
            title: {
              text: `${portfolio.name} — Historique réel Véro (${pairs[0].dateLabel} → ${pairs[pairs.length - 1].dateLabel})`,
              subtext: 'Source exclusive : onglet Google Sheets "Vero" (gid=1094575991)',
              left: 'center',
              top: 4,
              textStyle: { color: '#E2E8F0', fontSize: 13, fontWeight: 600 },
              subtextStyle: { color: '#94A3B8', fontSize: 11 },
            },
            tooltip: {
              trigger: 'axis',
              valueFormatter: (v) => formatEur(v, 0),
            },
            xAxis: {
              type: 'category',
              data: pairs.map((p) => p.dateLabel),
              axisLabel: { color: '#94A3B8', fontSize: 11 },
              axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } },
            },
            yAxis: {
              type: 'value',
              scale: true,
              axisLabel: { color: '#94A3B8', fontSize: 11, formatter: (v) => `${Math.round(v / 1000)} k€` },
              splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
            },
            series: [
              {
                name: portfolio.shortName,
                type: 'line',
                smooth: 0.25,
                symbol: 'circle',
                symbolSize: 6,
                lineStyle: { color: portfolio.id === 'vero_immo' ? '#10B981' : '#38BDF8', width: 2.5 },
                itemStyle: { color: portfolio.id === 'vero_immo' ? '#10B981' : '#38BDF8' },
                areaStyle: {
                  color:
                    portfolio.id === 'vero_immo'
                      ? 'rgba(16,185,129,0.16)'
                      : 'rgba(56,189,248,0.16)',
                },
                data: pairs.map((p) => Math.round(p.val)),
              },
            ],
          },
          true
        );
        return;
      }
    }

    const veroScpiRows = (data.scpi || []).filter((s) => /v[eé]ro/i.test(s.titulaire || ''));
    if (portfolio.id === 'vero_immo' && veroScpiRows.length > 0) {
      const invested = veroScpiRows.reduce((s, r) => s + (Number(r.investi) || 0), 0);
      const netVal = veroScpiRows.reduce((s, r) => s + (Number(r.netAvoir) || 0), 0);
      const loyers = veroScpiRows.reduce((s, r) => s + (Number(r.loyersHausse) || 0), 0);
      state.charts.main.setOption(
        {
          backgroundColor: 'transparent',
          animationDuration: 350,
          grid: { top: 44, left: 64, right: 24, bottom: 48 },
          title: {
            text: 'Véro — Immobilier SCPI (synthèse actuelle)',
            subtext: 'Historique mensuel dédié non encore connecté (ajoutez l\'onglet CSV "Immo Vero")',
            left: 'center',
            top: 4,
            textStyle: { color: '#E2E8F0', fontSize: 13, fontWeight: 600 },
            subtextStyle: { color: '#94A3B8', fontSize: 11 },
          },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            valueFormatter: (v) => formatEur(v, 0),
          },
          xAxis: {
            type: 'category',
            data: ['Capital investi', 'Valeur nette actuelle', 'Loyers / hausse cumulés'],
            axisLabel: { color: '#94A3B8', fontSize: 11 },
            axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } },
          },
          yAxis: {
            type: 'value',
            axisLabel: { color: '#94A3B8', fontSize: 11, formatter: (v) => `${Math.round(v / 1000)} k€` },
            splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
          },
          series: [
            {
              type: 'bar',
              barMaxWidth: 64,
              data: [
                { value: Math.round(invested), itemStyle: { color: '#64748B', borderRadius: [6, 6, 0, 0] } },
                { value: Math.round(netVal), itemStyle: { color: '#10B981', borderRadius: [6, 6, 0, 0] } },
                { value: Math.round(loyers), itemStyle: { color: '#38BDF8', borderRadius: [6, 6, 0, 0] } },
              ],
              label: {
                show: true,
                position: 'top',
                color: '#E2E8F0',
                fontSize: 11,
                formatter: (p) => formatEur(p.value, 0),
              },
            },
          ],
        },
        true
      );
      return;
    }

    state.charts.main.setOption(
      {
        backgroundColor: 'transparent',
        title: {
          text: `${portfolio.name} — Historique mensuel dédié non connecté`,
          subtext: 'Aucune donnée de David n\'est affichée ici (isolation 100 %). Connectez le CSV publié de cet onglet Véro pour tracer sa courbe.',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#CBD5E1', fontSize: 14, fontWeight: 600 },
          subtextStyle: { color: '#64748B', fontSize: 12 },
        },
        xAxis: { show: false },
        yAxis: { show: false },
        series: [],
      },
      true
    );
    return;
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
              : portfolio.historyKey
                ? (p.alloc[portfolio.historyKey] ?? null)
                : null
      );
      if (state.assetFilter === 'ALL' && portfolio.id !== 'immo_scpi' && portfolio.id !== 'vero_immo') {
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
    } else if (portfolio.historyKey) {
      values = slicePts.map((p) => p.alloc[portfolio.historyKey] ?? null);
    } else {
      values = [];
    }

    if ((state.period === '1M' || state.period === '1S') && state.assetFilter === 'ALL' && portfolio.id !== 'immo_scpi' && portfolio.id !== 'vero_immo') {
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

  // ==================== VÉRO — IMMOBILIER SCPI (100 % ISOLÉ) ====================
  if (state.selectedPortfolioId === 'vero_immo') {
    window.__veroEnvsOverride = null;
    const veroScpi = (scpi || []).filter((r) => /v[eé]ro/i.test(r.titulaire || ''));
    const vpScpiLines = (state.veroPerso?.scpiLines || []).filter((l) => l.latestVal > 0);
    const totalVpScpi = vpScpiLines.reduce((s, l) => s + l.latestVal, 0) || 1;
    const cardsHtml = [];

    if (vpScpiLines.length > 0) {
      vpScpiLines
        .slice()
        .sort((a, b) => b.latestVal - a.latestVal)
        .forEach((line) => {
          const share = (line.latestVal / totalVpScpi) * 100;
          const prev = line.prevVal;
          const diff = Number.isFinite(prev) ? line.latestVal - prev : null;
          cardsHtml.push(`
          <article class="envelope-card">
            <div class="envelope-header">
              <div class="envelope-id">
                <div class="envelope-logo"><span>🏢</span></div>
                <div>
                  <span class="envelope-name">${line.title}</span>
                  <span class="envelope-provider">${line.envelope} · onglet Vero</span>
                </div>
              </div>
              <span class="envelope-badge">SCPI Véro</span>
            </div>
            <div class="envelope-metrics">
              <div>
                <span class="env-metric-label">Valorisation (${state.veroPerso.monthLabel || 'dernier relevé'})</span>
                <span class="env-metric-val tabular-nums">${formatEur(line.latestVal, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">Poids dans l'AV</span>
                <span class="env-metric-val tabular-nums">${share.toFixed(1).replace('.', ',')} %</span>
              </div>
              ${
                diff !== null
                  ? `<div>
                      <span class="env-metric-label">Var. vs relevé préc.</span>
                      <span class="env-metric-val ${diff >= 0 ? 'up' : 'down'} tabular-nums">${formatSignedEur(diff, 0)}</span>
                    </div>`
                  : ''
              }
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%"></div>
            </div>
          </article>`);
        });
    }

    if (vpScpiLines.length === 0) {
      const totalNetVero = veroScpi.reduce((s, r) => s + (Number(r.netAvoir) || 0), 0) || 1;
      veroScpi.forEach((r) => {
      const investi = Number(r.investi) || 0;
      const netAvoir = Number(r.netAvoir) || 0;
      const baisse = Number(r.fraisBaisse) || 0;
      const hausse = Number(r.loyersHausse) || 0;
      const pv = netAvoir - investi;
      const pvPct = investi > 0 ? (pv / investi) * 100 : 0;
      const pvClass = pv >= 0 ? 'up' : 'down';
      const share = (netAvoir / totalNetVero) * 100;
      cardsHtml.push(`
        <article class="envelope-card">
          <div class="envelope-header">
            <div class="envelope-id">
              <div class="envelope-logo"><span>🏠</span></div>
              <div>
                <span class="envelope-name">Synthèse SCPI — Véro (_DATA_API)</span>
                <span class="envelope-provider">Titulaire : ${r.titulaire || 'Véro'}</span>
              </div>
            </div>
            <span class="envelope-badge">SCPI Véro</span>
          </div>
          <div class="envelope-metrics">
            <div>
              <span class="env-metric-label">Valeur nette</span>
              <span class="env-metric-val tabular-nums">${formatEur(netAvoir, 2)}</span>
            </div>
            <div>
              <span class="env-metric-label">Écart net / investi</span>
              <span class="env-metric-val ${pvClass} tabular-nums">${formatSignedEur(pv, 2)} (${formatPct(pvPct, 2)})</span>
            </div>
            <div>
              <span class="env-metric-label">Capital investi</span>
              <span class="env-metric-val tabular-nums">${formatEur(investi, 2)}</span>
            </div>
            <div>
              <span class="env-metric-label">Loyers / hausse</span>
              <span class="env-metric-val up tabular-nums">${formatSignedEur(hausse, 2)}</span>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%"></div>
          </div>
          <div class="envelope-footer">
            <span>Frais / baisse : ${formatSignedEur(baisse, 0)}</span>
            <span>${share.toFixed(1).replace('.', ',')} %</span>
          </div>
        </article>`);
      });
    }

    container.innerHTML =
      cardsHtml.join('') ||
      `<article class="envelope-card" style="grid-column: 1 / -1;">
        <p class="sub-card-subtitle">Aucune ligne SCPI Véro trouvée pour le moment.</p>
      </article>`;
    return;
  }

  // ==================== VÉRO — PATRIMOINE GLOBAL (100 % ISOLÉ) ====================
  if (state.selectedPortfolioId === 'vero_global') {
    window.__veroEnvsOverride = null;
    const vpEnvs = (state.veroPerso?.envelopes || []).filter((e) => e.latestNet > 0 || e.latestBrut > 0);
    if (vpEnvs.length > 0) {
      const getVeroInstitution = (name) => {
        const n = String(name || '').toLowerCase();
        if (n.includes('quintessa') || n.includes('livret') || n.includes('chèque') || n.includes('cheque') || n.includes('parts soci') || (n.includes('per') && !n.includes('suravenir'))) {
          return {
            key: 'bp',
            order: 1,
            label: 'Banque Populaire',
            logo: 'icons/banquepopulaire.jpg',
            border: 'rgba(0, 119, 200, 0.72)',
            badgeBg: 'rgba(0, 119, 200, 0.16)',
            badgeColor: '#60A5FA',
          };
        }
        if (n.includes('spirit') || n.includes('suravenir')) {
          return {
            key: 'linxea',
            order: 2,
            label: 'Linxea',
            logo: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
            border: 'rgba(249, 115, 22, 0.72)',
            badgeBg: 'rgba(249, 115, 22, 0.16)',
            badgeColor: '#FB923C',
          };
        }
        if (n.includes('pea') || n.includes('mastercard') || n.includes('gold')) {
          return {
            key: 'fortuneo',
            order: 3,
            label: 'Fortuneo',
            logo: 'icons/Fortuneo.jpg',
            border: 'rgba(16, 185, 129, 0.72)',
            badgeBg: 'rgba(16, 185, 129, 0.16)',
            badgeColor: '#34D399',
          };
        }
        return {
          key: 'autre',
          order: 4,
          label: 'Véro',
          logo: null,
          border: 'rgba(148, 163, 184, 0.25)',
          badgeBg: 'rgba(148, 163, 184, 0.14)',
          badgeColor: '#CBD5E1',
        };
      };

      const totalVero = vpEnvs.reduce((s, e) => s + (state.taxModeNet ? e.latestNet : e.latestBrut), 0) || 1;
      container.innerHTML = vpEnvs
        .slice()
        .sort((a, b) => {
          const ia = getVeroInstitution(a.name).order;
          const ib = getVeroInstitution(b.name).order;
          if (ia !== ib) return ia - ib;
          return state.taxModeNet ? b.latestNet - a.latestNet : b.latestBrut - a.latestBrut;
        })
        .map((env) => {
          const inst = getVeroInstitution(env.name);
          const rawBen = Number(env.latestBen || 0);
          const tax = Number(env.latestTax || 0);
          const hasTax = Math.abs(tax) > 0.01;
          const isQuintessa = String(env.name || '').toLowerCase().includes('quintessa');
          const quintessaInvested = 100000;
          const missingFromNetSum =
            Math.abs(rawBen) < 0.01 &&
            Math.abs(tax) < 0.01 &&
            env.latestBrut > env.latestNet + 10;
          const val = missingFromNetSum
            ? env.latestBrut
            : state.taxModeNet
              ? env.latestNet
              : env.latestBrut;
          const useQuintessaRef = isQuintessa && Math.abs(rawBen) < 0.01 && !hasTax && val > 0;
          const ben = useQuintessaRef ? val - quintessaInvested : rawBen;
          const pvBrut = ben;
          const pvNet = ben + tax;
          const pvDisplay = state.taxModeNet && hasTax ? pvNet : pvBrut;
          const hasPv = Math.abs(ben) > 0.01 || hasTax || useQuintessaRef;
          const pvClass = pvDisplay >= 0 ? 'up' : 'down';
          const share = (val / totalVero) * 100;
          const activeSubLines = (env.subLines || [])
            .filter((s) => s.latestVal > 0)
            .slice()
            .sort((a, b) => b.latestVal - a.latestVal);
          const subTotal = activeSubLines.reduce((s, x) => s + x.latestVal, 0) || 1;
          const segPalette = ['#38BDF8', '#10B981', '#F59E0B', '#A78BFA', '#F472B6', '#14B8A6'];
          const subLinesHtml =
            activeSubLines.length >= 2 || (activeSubLines.length === 1 && !String(activeSubLines[0].label || '').toLowerCase().includes(String(env.name || '').toLowerCase()))
              ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.14);">
                  <div style="display:flex;height:6px;border-radius:999px;overflow:hidden;gap:2px;margin-bottom:8px;background:rgba(15,23,42,0.5);">
                    ${activeSubLines
                      .map((sl, i) => {
                        const pct = (sl.latestVal / subTotal) * 100;
                        return `<div style="width:${Math.max(2, pct).toFixed(1)}%;background:${segPalette[i % segPalette.length]};" title="${sl.label} : ${formatEur(sl.latestVal, 0)} (${pct.toFixed(1).replace('.', ',')} %)"></div>`;
                      })
                      .join('')}
                  </div>
                  <div style="display:flex;flex-direction:column;gap:5px;">
                    ${activeSubLines
                      .map((sl, i) => {
                        const pct = (sl.latestVal / subTotal) * 100;
                        const col = segPalette[i % segPalette.length];
                        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                          <span style="display:flex;align-items:center;gap:6px;min-width:0;color:#CBD5E1;">
                            <span style="width:8px;height:8px;border-radius:999px;background:${col};flex-shrink:0;"></span>
                            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sl.label}</span>
                          </span>
                          <span class="tabular-nums" style="white-space:nowrap;color:#F8FAFC;font-weight:600;">${formatEur(sl.latestVal, 0)} <span style="color:#94A3B8;font-weight:400;font-size:11px;">(${pct.toFixed(1).replace('.', ',')} %)</span></span>
                        </div>`;
                      })
                      .join('')}
                  </div>
                </div>`
              : '';
          const logoHtml = inst.logo
            ? `<img src="${inst.logo}" alt="${inst.label}" loading="lazy" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" />`
            : `<span>${env.emoji || '💼'}</span>`;
          const pvDetailSub = hasTax
            ? `<span style="display:block;font-size:10px;color:#94A3B8;margin-top:2px;">Brut ${formatSignedEur(pvBrut, 0)} · Impôts ${formatSignedEur(tax, 0)}</span>`
            : useQuintessaRef
              ? `<span style="display:block;font-size:10px;color:#94A3B8;margin-top:2px;">Versé 100 000 € (${formatPct((pvDisplay / quintessaInvested) * 100, 2)})</span>`
              : '';
          const rawTax = String(env.taxLabel || '').replace(/\s+/g, ' ').trim();
          const shortTax = rawTax.length > 42
            ? (rawTax.includes('8 ans') ? 'AV > 8 ans · 17,2 % PS UC / 7,5 % FE' : `${rawTax.slice(0, 38)}…`)
            : (rawTax || 'Source : onglet Vero');
          const footerText = missingFromNetSum
            ? `⚠️ Somme NET Sheets : ${formatEur(env.latestNet, 0)} (total réel ${formatEur(env.latestBrut, 0)})`
            : shortTax;
          return `
          <article class="envelope-card" style="border-color:${inst.border};box-shadow:inset 0 0 0 1px ${inst.border}33;display:flex;flex-direction:column;">
            <div class="envelope-header">
              <div class="envelope-id" style="min-width:0;">
                <div class="envelope-logo" style="background:#fff;padding:2px;overflow:hidden;flex-shrink:0;">${logoHtml}</div>
                <div style="min-width:0;">
                  <span class="envelope-name" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${env.name}</span>
                  <span class="envelope-provider" style="color:${inst.badgeColor};font-weight:600;">${inst.label}</span>
                </div>
              </div>
              <span class="envelope-badge" style="background:${inst.badgeBg};color:${inst.badgeColor};border:1px solid ${inst.border}55;flex-shrink:0;">${inst.label}</span>
            </div>
            <div class="envelope-metrics">
              <div>
                <span class="env-metric-label">${state.taxModeNet ? 'Valorisation nette' : 'Valorisation brute'}</span>
                <span class="env-metric-val tabular-nums">${formatEur(val, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">${hasPv ? (state.taxModeNet && hasTax ? 'Plus-value nette' : 'Plus-value brute') : 'Part du patrimoine'}</span>
                <span class="env-metric-val ${hasPv ? pvClass : ''} tabular-nums">${hasPv ? formatSignedEur(pvDisplay, 0) : `${share.toFixed(1).replace('.', ',')} %`}</span>
                ${pvDetailSub}
              </div>
              <div>
                <span class="env-metric-label">Relevé</span>
                <span class="env-metric-val">${state.veroPerso.monthLabel || '—'}</span>
              </div>
              <div>
                <span class="env-metric-label">Poids</span>
                <span class="env-metric-val tabular-nums">${share.toFixed(1).replace('.', ',')} %</span>
              </div>
            </div>
            ${subLinesHtml}
            <div class="progress-track" style="margin-top:auto;padding-top:8px;">
              <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%;background:${inst.badgeColor};"></div>
            </div>
            <div class="envelope-footer" title="${rawTax.replace(/"/g, '&quot;')}">
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${footerText}</span>
              <span style="flex-shrink:0;">${share.toFixed(1).replace('.', ',')} %</span>
            </div>
          </article>`;
        })
        .join('');
      return;
    }

    const vBourse = Number(kv.BOURSE_VERO_BRUT || 0);
    const vBoursePru = Number(kv.BOURSE_VERO_PRU || 0);
    const veroScpi = (scpi || []).filter((r) => /v[eé]ro/i.test(r.titulaire || ''));
    const vImmoNet = veroScpi.reduce((s, r) => s + (Number(r.netAvoir) || 0), 0);
    const vImmoInv = veroScpi.reduce((s, r) => s + (Number(r.investi) || 0), 0);
    const vTot = Math.max(1, vBourse + vImmoNet);

    const vGlobalEnvs = [
      {
        name: 'Bourse & ETF — Véro',
        provider: 'AV Spirit 2 · PER Suravenir · PEA Fortuneo',
        badge: 'Bourse',
        emoji: '📈',
        val: vBourse,
        pru: vBoursePru,
        footerLeft: 'Détail exact connecté (gid=1198709616)',
      },
      {
        name: 'Immobilier SCPI — Véro',
        provider: 'Titulaire : Véro (_DATA_API)',
        badge: 'SCPI',
        emoji: '🏢',
        val: vImmoNet,
        pru: vImmoInv,
        footerLeft: 'Onglet "Immo Vero" en attente pour détail loyers',
      },
    ];

    container.innerHTML =
      vGlobalEnvs
        .map((env) => {
          const pv = env.val - env.pru;
          const pvPct = env.pru > 0 ? (pv / env.pru) * 100 : 0;
          const pvClass = pv >= 0 ? 'up' : 'down';
          const share = (env.val / vTot) * 100;
          return `
          <article class="envelope-card">
            <div class="envelope-header">
              <div class="envelope-id">
                <div class="envelope-logo"><span>${env.emoji}</span></div>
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
                <span class="env-metric-val tabular-nums">${formatEur(env.val, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">Plus-value</span>
                <span class="env-metric-val ${pvClass} tabular-nums">${formatSignedEur(pv, 0)} (${formatPct(pvPct, 1)})</span>
              </div>
              <div>
                <span class="env-metric-label">Capital investi</span>
                <span class="env-metric-val tabular-nums">${formatEur(env.pru, 0)}</span>
              </div>
              <div>
                <span class="env-metric-label">Part affichée</span>
                <span class="env-metric-val tabular-nums">${share.toFixed(1).replace('.', ',')} %</span>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%"></div>
            </div>
            <div class="envelope-footer">
              <span>${env.footerLeft}</span>
            </div>
          </article>`;
        })
        .join('') +
      `<article class="envelope-card" style="opacity:0.9;">
        <div class="envelope-header">
          <div class="envelope-id">
            <div class="envelope-logo"><span>🔗</span></div>
            <div>
              <span class="envelope-name">Épargne, Livrets &amp; Fonds € — Véro</span>
              <span class="envelope-provider">Onglet Google Sheets "Vero" non encore relié</span>
            </div>
          </div>
          <span class="envelope-badge">En attente</span>
        </div>
        <p class="sub-card-subtitle" style="margin-top:8px;">Aucune donnée de David n'est affichée ici. Envoyez l'URL CSV publiée (<code>gid</code>) de l'onglet <strong>Vero</strong> pour afficher toutes ses enveloppes (livrets, comptes, fonds euros).</p>
      </article>`;
    return;
  }

  // ==================== VÉRO — BOURSE & ETF (4 ENVELOPPES, BARRES SEGMENTÉES & LIGNES SÉPARÉES) ====================
  if (state.selectedPortfolioId === 'vero_bourse') {
    window.__veroEnvsOverride = null;
    const vSum = state.veroEtfSummary || {};
    const vpEnvs = state.veroPerso?.envelopes || [];
    const findVpLine = (envRe, lineRe) => {
      const env = vpEnvs.find((e) => envRe.test(String(e.name || '')));
      if (!env) return 0;
      const sl = (env.subLines || []).find((s) => lineRe.test(String(s.label || '')));
      return sl ? Number(sl.latestVal || 0) : 0;
    };
    const pickPos = (liveObj, fallbackVal) => {
      const lv = Number(liveObj?.total || 0);
      if (lv > 0) return { val: lv, pru: Number(liveObj?.pru || 0), pv: Number(liveObj?.pv || 0), hasPv: true };
      const fv = Number(fallbackVal || 0);
      return { val: fv, pru: 0, pv: 0, hasPv: false };
    };

    const pSp500 = pickPos(vSum.sp500, findVpLine(/spirit/i, /sp500|s&p|500/i));
    const pWld = pickPos(vSum.msciSur, findVpLine(/suravenir/i, /msci|world|wld/i));
    const pComgest = pickPos(vSum.comgest, findVpLine(/suravenir/i, /comgest/i));
    const pEwld = pickPos(vSum.ewld, 0);
    const pDcam = pickPos(vSum.dcam, 0);
    const peaFallbackTot = findVpLine(/^pea$/i, /./i) || Number(vpEnvs.find((e) => /^pea$/i.test(String(e.name || '').trim()))?.latestBrut || 0);
    const pNatCons = pickPos(null, findVpLine(/^per$/i, /conserv/i));
    const pNatDyn = pickPos(null, findVpLine(/^per$/i, /dynamic/i));

    const findVpEnv = (envRe) => vpEnvs.find((e) => envRe.test(String(e.name || '').trim()));
    const vpTaxOf = (envRe) => {
      const env = findVpEnv(envRe);
      if (!env) return { ben: NaN, tax: NaN };
      return { ben: Number(env.latestBen), tax: Number(env.latestTax) };
    };

    const cards = [
      {
        name: 'AV Linxea Spirit 2',
        inst: 'Linxea',
        logo: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
        border: 'rgba(249, 115, 22, 0.72)',
        badgeBg: 'rgba(249, 115, 22, 0.16)',
        badgeColor: '#FB923C',
        taxRate: PS_AV_RATE,
        vpRef: vpTaxOf(/spirit/i),
        footer: 'Prélèvements sociaux 17,2 %',
        lines: [{ label: 'ETF Amundi S&P 500 (500.PA)', val: pSp500.val, pru: pSp500.pru, pv: pSp500.pv, hasPv: pSp500.hasPv }],
      },
      {
        name: 'PER — Suravenir',
        inst: 'Linxea',
        logo: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
        border: 'rgba(249, 115, 22, 0.72)',
        badgeBg: 'rgba(249, 115, 22, 0.16)',
        badgeColor: '#FB923C',
        taxRate: PFU_RATE,
        vpRef: vpTaxOf(/suravenir/i),
        footer: 'PER · IR + 31,4 %',
        lines: [
          { label: 'MSCI World (WLD.PA)', val: pWld.val, pru: pWld.pru, pv: pWld.pv, hasPv: pWld.hasPv },
          { label: 'Comgest Monde C (FR0000284689)', val: pComgest.val, pru: pComgest.pru, pv: pComgest.pv, hasPv: pComgest.hasPv },
        ],
      },
      {
        name: 'PEA — Fortuneo',
        inst: 'Fortuneo',
        logo: 'icons/Fortuneo.jpg',
        border: 'rgba(16, 185, 129, 0.72)',
        badgeBg: 'rgba(16, 185, 129, 0.16)',
        badgeColor: '#34D399',
        taxRate: 0.184,
        vpRef: vpTaxOf(/^pea$/i),
        footer: 'Prélèvements sociaux 18,4 % (> 5 ans)',
        lines:
          pEwld.val + pDcam.val > 0
            ? [
                { label: 'MSCI World (EWLD · LU2655993207)', val: pEwld.val, pru: pEwld.pru, pv: pEwld.pv, hasPv: pEwld.hasPv },
                { label: 'MSCI World (DCAM · FR001400U5Q4)', val: pDcam.val, pru: pDcam.pru, pv: pDcam.pv, hasPv: pDcam.hasPv },
              ]
            : [{ label: 'MSCI World (EWLD · DCAM)', val: peaFallbackTot, pru: 0, pv: 0, hasPv: false }],
      },
      {
        name: 'PER — Banque Populaire',
        inst: 'Banque Populaire',
        logo: 'icons/banquepopulaire.jpg',
        border: 'rgba(0, 119, 200, 0.72)',
        badgeBg: 'rgba(0, 119, 200, 0.16)',
        badgeColor: '#60A5FA',
        taxRate: PFU_RATE,
        vpRef: vpTaxOf(/^per$/i),
        footer: 'PER · IR + 31,4 %',
        lines: [
          { label: 'FA Natixis ESG Conserv Fund', val: pNatCons.val, pru: 0, pv: 0, hasPv: false },
          { label: 'FA Natixis ESG Dynamic Fund', val: pNatDyn.val, pru: 0, pv: 0, hasPv: false },
        ],
      },
    ]
      .map((c) => {
        const activeLines = c.lines.filter((l) => l.val > 0);
        const totalVal = activeLines.reduce((s, l) => s + l.val, 0);
        const totalPru = activeLines.reduce((s, l) => s + l.pru, 0);
        const vpBen = Number(c.vpRef?.ben);
        const vpTax = Number(c.vpRef?.tax);
        const useVpPv = Number.isFinite(vpBen) && Math.abs(vpBen) > 0.01;
        const totalPv = useVpPv ? vpBen : activeLines.reduce((s, l) => s + l.pv, 0);
        const exactTax = useVpPv && Number.isFinite(vpTax) ? vpTax : NaN;
        const hasPv = useVpPv || activeLines.some((l) => l.hasPv);
        return { ...c, activeLines, totalVal, totalPru, totalPv, exactTax, hasPv };
      })
      .filter((c) => c.totalVal > 0);

    const grandTotal = cards.reduce((s, c) => s + c.totalVal, 0) || 1;
    const segPalette = ['#38BDF8', '#10B981', '#F59E0B', '#A78BFA'];

    container.innerHTML = cards
      .map((c) => {
        const rawPv = c.hasPv ? c.totalPv : 0;
        const hasExactTax = Number.isFinite(c.exactTax) && Math.abs(c.exactTax) > 0.01;
        const taxAbs = hasExactTax ? Math.abs(c.exactTax) : c.hasPv ? getTaxDeduction(rawPv, c.taxRate) : 0;
        const pvBrut = rawPv;
        const pvNet = rawPv - taxAbs;
        const dispVal = c.totalVal - (state.taxModeNet ? taxAbs : 0);
        const dispPv = state.taxModeNet ? pvNet : pvBrut;
        const pvPct = c.totalPru > 0 ? (dispPv / c.totalPru) * 100 : 0;
        const share = (c.totalVal / grandTotal) * 100;
        const pvClass = dispPv >= 0 ? 'up' : 'down';
        const pvBreakdownHtml = c.hasPv
          ? `<span style="display:block;font-size:10px;color:#94A3B8;margin-top:2px;">Brut ${formatSignedEur(pvBrut, 0)} · Impôts -${formatEur(taxAbs, 0)} · Net ${formatSignedEur(pvNet, 0)}</span>`
          : '';
        const lineTot = c.totalVal || 1;
        const linesHtml = `
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.14);">
            <div style="display:flex;height:6px;border-radius:999px;overflow:hidden;gap:2px;margin-bottom:8px;background:rgba(15,23,42,0.5);">
              ${c.activeLines
                .map((l, i) => {
                  const pct = (l.val / lineTot) * 100;
                  return `<div style="width:${Math.max(2, pct).toFixed(1)}%;background:${segPalette[i % segPalette.length]};" title="${l.label} : ${formatEur(l.val, 0)} (${pct.toFixed(1).replace('.', ',')} %)"></div>`;
                })
                .join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${c.activeLines
                .map((l, i) => {
                  const pct = (l.val / lineTot) * 100;
                  const col = segPalette[i % segPalette.length];
                  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                    <span style="display:flex;align-items:center;gap:6px;min-width:0;color:#CBD5E1;">
                      <span style="width:8px;height:8px;border-radius:999px;background:${col};flex-shrink:0;"></span>
                      <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${l.label}</span>
                    </span>
                    <span class="tabular-nums" style="white-space:nowrap;color:#F8FAFC;font-weight:600;">${formatEur(l.val, 0)} <span style="color:#94A3B8;font-weight:400;font-size:11px;">(${pct.toFixed(1).replace('.', ',')} %)</span></span>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`;

        return `
        <article class="envelope-card" style="border-color:${c.border};box-shadow:inset 0 0 0 1px ${c.border}33;display:flex;flex-direction:column;">
          <div class="envelope-header">
            <div class="envelope-id" style="min-width:0;">
              <div class="envelope-logo" style="background:#fff;padding:2px;overflow:hidden;flex-shrink:0;">
                <img src="${c.logo}" alt="${c.inst}" loading="lazy" style="width:100%;height:100%;object-fit:contain;border-radius:8px;" />
              </div>
              <div style="min-width:0;">
                <span class="envelope-name" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.name}</span>
                <span class="envelope-provider" style="color:${c.badgeColor};font-weight:600;">${c.inst}</span>
              </div>
            </div>
            <span class="envelope-badge" style="background:${c.badgeBg};color:${c.badgeColor};border:1px solid ${c.border}55;flex-shrink:0;">${c.inst}</span>
          </div>
          <div class="envelope-metrics">
            <div>
              <span class="env-metric-label">Valorisation</span>
              <span class="env-metric-val tabular-nums">${formatEur(dispVal, 0)}</span>
            </div>
            <div>
              <span class="env-metric-label">${c.hasPv ? (state.taxModeNet ? 'Plus-value nette' : 'Plus-value brute') : 'Part'}</span>
              <span class="env-metric-val ${c.hasPv ? pvClass : ''} tabular-nums">${c.hasPv ? formatSignedEur(dispPv, 0) : `${share.toFixed(1).replace('.', ',')} %`}</span>
              ${pvBreakdownHtml}
            </div>
            <div>
              <span class="env-metric-label">Capital investi</span>
              <span class="env-metric-val tabular-nums">${c.totalPru > 0 ? formatEur(c.totalPru, 0) : '—'}</span>
            </div>
            <div>
              <span class="env-metric-label">Poids</span>
              <span class="env-metric-val tabular-nums">${share.toFixed(1).replace('.', ',')} %</span>
            </div>
          </div>
          ${linesHtml}
          <div class="progress-track" style="margin-top:auto;padding-top:8px;">
            <div class="progress-fill" style="width:${Math.min(100, Math.max(4, share))}%;background:${c.badgeColor};"></div>
          </div>
          <div class="envelope-footer">
            <span>${c.footer}</span>
            <span>${share.toFixed(1).replace('.', ',')} %</span>
          </div>
        </article>`;
      })
      .join('');
    return;
  } else {
    window.__veroEnvsOverride = null;
  }

  // Ventilation exacte depuis state.etfSummary (MSCI World en PEA, AEEM en Spirit 2, Or en CTO)
  const etfByName = (re) => (state.etfSummary || []).find((e) => re.test(e.name || ''));
  const msciRow = etfByName(/^MSCI W TOT/i);
  const aeemRow = etfByName(/^AEEM/i);
  const goldRow = etfByName(/^GOLD/i);

  const hasSplit = Boolean(msciRow && Number.isFinite(msciRow.total) && msciRow.total > 0);
  const msciVal = hasSplit ? msciRow.total : (peaVal || peaPru + peaPv);
  const msciPru = hasSplit && Number.isFinite(msciRow.pru) ? msciRow.pru : peaPru;
  const msciPv = hasSplit && Number.isFinite(msciRow.pv) ? msciRow.pv : peaPv;

  const envelopes = [
    {
      name: 'PEA — Fortuneo',
      provider: 'MSCI World (EWLD · DCAM)',
      badge: 'PEA',
      favicon: 'https://www.google.com/s2/favicons?domain=fortuneo.fr&sz=64',
      val: msciVal,
      pru: msciPru,
      pv: msciPv,
      taxRate: 0.184,
      share: bourseDavidBrut > 0 ? (msciVal / bourseDavidBrut) * 100 : 0,
      footerLeft: 'Prélèvements sociaux 18,4 % (exonéré IR > 5 ans)',
    },
    ...(aeemRow && Number.isFinite(aeemRow.total) && aeemRow.total > 0
      ? [{
          name: 'Assurance-Vie — Linxea Spirit 2 (AEEM)',
          provider: 'ETF Émergents (LU1681045370)',
          badge: 'AV Spirit 2',
          favicon: 'https://www.google.com/s2/favicons?domain=linxea.com&sz=64',
          val: aeemRow.total,
          pru: Number.isFinite(aeemRow.pru) ? aeemRow.pru : 0,
          pv: Number.isFinite(aeemRow.pv) ? aeemRow.pv : 0,
          taxRate: PS_AV_RATE,
          share: bourseDavidBrut > 0 ? (aeemRow.total / bourseDavidBrut) * 100 : 0,
          footerLeft: 'Prélèvements sociaux 17,2 % (0,50 % env. + 0,20 % ETF)',
        }]
      : []),
    ...(goldRow && Number.isFinite(goldRow.total) && goldRow.total > 0
      ? [{
          name: 'CTO — Fortuneo (Or)',
          provider: 'Amundi Physical Gold (FR0013416716)',
          badge: 'CTO',
          favicon: 'icons/gold.jpg',
          val: goldRow.total,
          pru: Number.isFinite(goldRow.pru) ? goldRow.pru : 0,
          pv: Number.isFinite(goldRow.pv) ? goldRow.pv : 0,
          taxRate: PFU_RATE,
          share: bourseDavidBrut > 0 ? (goldRow.total / bourseDavidBrut) * 100 : 0,
          footerLeft: 'PFU 31,4 % (Compte-Titres Ordinaire)',
        }]
      : []),
    {
      name: 'Assurance-Vie — Linxea Avenir 2',
      provider: 'ETF S&P 500 (LU0496786574)',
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

  const finalEnvelopes = window.__veroEnvsOverride || envelopes;
  container.innerHTML = finalEnvelopes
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
    const hmDesc = hmEl.closest(".sub-card")?.querySelector(".sub-card-desc");
    if (hmDesc) {
      hmDesc.textContent = `Variation mois par mois — ${scopeLabel} (vert = hausse, rouge = baisse)`;
    }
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

  const histTable = document.getElementById('history-table');
  const histCard = histTable?.closest('.card');
  if (histCard) {
    histCard.classList.toggle('hidden', state.selectedPortfolioId === 'vero_global');
  }
  if (state.selectedPortfolioId === 'vero_global') {
    const vp = state.veroPerso || {};
    const vDates = Array.isArray(vp.dates) ? vp.dates : [];
    const latestIdx = vDates.length - 1;
    const latestLabel = latestIdx >= 0 ? vDates[latestIdx].label : 'déc. 2026';
    const latestNet = latestIdx >= 0 ? Number(vp.bilanNetHistory?.[latestIdx] || 0) : 0;
    const latestBourse = latestIdx >= 0 ? Number(vp.bourseHistory?.[latestIdx] || 0) : 0;
    const latestImmo = latestIdx >= 0 ? Number(vp.immoHistory?.[latestIdx] || 0) : 0;
    let vHistCard = document.getElementById('vero-history-card');
    if (!vHistCard && histCard?.parentNode) {
      vHistCard = document.createElement('div');
      vHistCard.id = 'vero-history-card';
      vHistCard.className = 'card sub-card';
      histCard.parentNode.appendChild(vHistCard);
    }
    if (vHistCard) {
      vHistCard.classList.remove('hidden');
      vHistCard.innerHTML = `
        <div class="sub-card-header">
          <div>
            <h3>Relevés mensuels — Véro</h3>
            <p class="sub-card-subtitle">Suivi mensuel démarré en décembre 2026 (les prochains mois s'ajouteront automatiquement).</p>
          </div>
          <span class="sub-card-badge">Véro</span>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th style="text-align:right;">Total net Véro</th>
                <th style="text-align:right;">Actions / ETF</th>
                <th style="text-align:right;">Immo SCPI</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${latestLabel}</strong></td>
                <td style="text-align:right;" class="tabular-nums">${formatEur(latestNet, 0)}</td>
                <td style="text-align:right;" class="tabular-nums">${formatEur(latestBourse, 0)}</td>
                <td style="text-align:right;" class="tabular-nums">${formatEur(latestImmo, 0)}</td>
              </tr>
            </tbody>
          </table>
        </div>`;
    }
    return;
  } else {
    document.getElementById('vero-history-card')?.classList.add('hidden');
  }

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
  cac40: {
    name: 'CAC 40',
    tag: 'Indice France',
    subtitle: 'Euronext Paris — 40 grandes valeurs françaises (^FCHI)',
    icon: 'globe',
    yahooSymbol: '^FCHI',
    tvSymbol: 'EURONEXT:PX1',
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

const __relayInFlight = new Map();
const __relayQueue = [];
let __relayActiveCount = 0;
const RELAY_MAX_CONCURRENT = 12;

function __runNextRelayTask() {
  while (__relayActiveCount < RELAY_MAX_CONCURRENT && __relayQueue.length > 0) {
    const job = __relayQueue.shift();
    __relayActiveCount++;
    job()
      .catch(() => {})
      .finally(() => {
        __relayActiveCount--;
        __runNextRelayTask();
      });
  }
}

function __enqueueRelayFetch(fn) {
  return new Promise((resolve, reject) => {
    __relayQueue.push(async () => {
      try { resolve(await fn()); } catch (e) { reject(e); }
    });
    __runNextRelayTask();
  });
}

async function __fetchRelayJsonDirect(ticker, range) {
  const url = `${URL_RELAIS}?ticker=${encodeURIComponent(ticker)}&range=${encodeURIComponent(range)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url, 9000);
      if (!res.ok) throw new Error(`Relais HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 1) throw err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return null;
}

function __extractRelayPoints(ticker, range, json) {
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
  return { points, prevClose };
}

async function fetchRelayChart(ticker, range = '1d') {
  const cacheKey = `${ticker}_${range}`;
  if (state.relayCache[cacheKey] && state.relayCache[cacheKey].length) {
    return state.relayCache[cacheKey];
  }
  if (__relayInFlight.has(cacheKey)) {
    return __relayInFlight.get(cacheKey);
  }

  const lsKey = `relay_fb_${cacheKey}`;
  const run = __enqueueRelayFetch(async () => {
    const json = await __fetchRelayJsonDirect(ticker, range);
    let { points, prevClose } = __extractRelayPoints(ticker, range, json);

    // Fallback direct sur 5d (sans repasser par la file d'attente -> zéro deadlock !)
    if (range === '1d' && !points.length) {
      try {
        const fbJson = await __fetchRelayJsonDirect(ticker, '5d');
        const fbRes = __extractRelayPoints(ticker, '5d', fbJson);
        if (fbRes.points.length) {
          state.relayCache[`${ticker}_5d`] = fbRes.points;
          points = fbRes.points;
        }
      } catch (_) {}
    }

    if (points.length) {
      state.relayCache[cacheKey] = points;
      try {
        const slim = points.slice(-60).map((p) => [p.ts, p.value]);
        localStorage.setItem(lsKey, JSON.stringify({ ts: Date.now(), prevClose, pts: slim }));
      } catch (_) {}
    }
    return points;
  }).catch((err) => {
    try {
      const raw = localStorage.getItem(lsKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.pts) && parsed.pts.length && Date.now() - parsed.ts < 6 * 3600 * 1000) {
          const pts = parsed.pts.map(([ts, value]) => ({ ts, dateObj: new Date(ts * 1000), open: value, high: value, low: value, value }));
          if (range === '1d' && Number.isFinite(parsed.prevClose) && parsed.prevClose > 0) {
            if (!state.relayPrevClose) state.relayPrevClose = {};
            state.relayPrevClose[ticker] = parsed.prevClose;
          }
          state.relayCache[cacheKey] = pts;
          return pts;
        }
      }
    } catch (_) {}
    throw err;
  }).finally(() => {
    __relayInFlight.delete(cacheKey);
  });

  __relayInFlight.set(cacheKey, run);
  return run;
}

async function fetchMacroSeries(macroId, period) {
  const cacheKey = `${macroId}_${period}`;
  if (state.macroHistoryCache[cacheKey]) {
    return state.macroHistoryCache[cacheKey];
  }

  const meta = MACRO_META[macroId];
  let points = [];

  if (meta.coinGeckoId) {
    const isLongPeriod = period === '3Y' || period === '3ANS' || period === 'MAX';
    const yahooCryptoSym = meta.yahooSymbol || (meta.coinGeckoId === 'bitcoin' ? 'BTC-EUR' : 'ETH-EUR');
    if (isLongPeriod && yahooCryptoSym) {
      // CoinGecko gratuit bloque > 365 jours : on passe par Yahoo Finance via Cloudflare Worker !
      const yRange = period === 'MAX' ? 'max' : '5y';
      const yPts = await fetchRelayChart(yahooCryptoSym, yRange);
      if (period === '3Y' || period === '3ANS') {
        const cutoff = new Date();
        cutoff.setFullYear(cutoff.getFullYear() - 3);
        const sliced = yPts.filter((p) => p.dateObj >= cutoff);
        points = sliced.length >= 2 ? sliced : yPts;
      } else {
        points = yPts;
      }
    } else {
      try {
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
          points = fromMidnight.length >= 2 ? fromMidnight : rawPts;
        } else {
          points = rawPts;
        }
      } catch (_cgErr) {
        // Fallback automatique sur Yahoo Finance si CoinGecko est limité (429)
        const { range } = getYahooRangeInterval(period);
        points = await fetchRelayChart(yahooCryptoSym, range);
      }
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
    'cac40',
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
    if (typeof renderPortfolioSidebar === 'function') {
      renderPortfolioSidebar(buildPortfolios(state.rawData));
    }
    if (window.lucide) window.lucide.createIcons();
  }

  // Précharger les cours 1m de Véro (500.PA, WLD.PA, EWLD.PA, DCAM.PA) pour ne JAMAIS afficher 0 € même si Google Sheets recalcule
  try {
    const veroHoldings = getPortfolioHoldingsForIntraday('vero_bourse');
    if (veroHoldings.length) {
      const series = await Promise.all(
        veroHoldings.map(async (h) => {
          try {
            const pts = await fetchRelayChart(h.ticker, '1d');
            return { ...h, pts };
          } catch (_) {
            return { ...h, pts: [] };
          }
        })
      );
      const valid = series.filter((s) => s.pts.length >= 2);
      if (valid.length) {
        const lastSum = valid.reduce((s, x) => s + x.pts[x.pts.length - 1].value * x.parts, 0);
        const comgestVal = Number(state.veroEtfSummary?.comgest?.total || 0) || 2991.91;
        if (lastSum > 1000) {
          state.veroLiveTotal = lastSum + comgestVal;
          try {
            localStorage.setItem('lastGoodBourseVeroBrut', String(state.veroLiveTotal));
          } catch (_) {}
        }
        // Récupère le vrai chartPreviousClose de chaque ETF Véro via le relais Cloudflare (zéro bug gap d'ouverture)
        try {
          const metas = await Promise.all(
            veroHoldings.map(async (h) => {
              try {
                const r = await fetch(`https://patrimoine-relais.renoultdavid.workers.dev/?ticker=${encodeURIComponent(h.ticker)}&range=1d&interval=1m`);
                if (!r.ok) return 0;
                const d = await r.json();
                const meta = d?.chart?.result?.[0]?.meta;
                const p = Number(meta?.regularMarketPrice);
                const prev = Number(meta?.chartPreviousClose);
                return Number.isFinite(p) && Number.isFinite(prev) && prev > 0 ? (p - prev) * h.parts : 0;
              } catch (_) {
                return 0;
              }
            })
          );
          const sumJour = metas.reduce((a, b) => a + b, 0);
          if (Number.isFinite(sumJour) && Math.abs(sumJour) > 0.5) {
            state.veroLiveJourPrevClose = sumJour;
            try {
              localStorage.setItem('lastGoodBourseVeroJour', String(sumJour));
            } catch (_) {}
          }
        } catch (_) {}
        if (typeof renderPortfolioSidebar === 'function' && state.rawData) {
          renderPortfolioSidebar(buildPortfolios(state.rawData));
        }
      }
    }
  } catch (_) {}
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

  if (portfolioId === 'vero_bourse' || portfolioId === 'vero_global') {
    const veroTx = state.transactionsByOwner.vero || [];
    const sumByTicker = (re) =>
      veroTx
        .filter((t) => t.inPortfolio && re.test(String(t.ticker || '').trim()) && Number.isFinite(t.nbParts))
        .reduce((s, t) => s + t.nbParts, 0);
    const p500 = sumByTicker(/^(EPA:)?500(\.PA)?$/i) || 289.47576;
    const pWld = sumByTicker(/^(EPA:)?WLD(\.PA)?$/i) || 47.1523;
    const pEwld = sumByTicker(/^(EPA:)?EWLD(\.PA)?$/i) || 204;
    const pDcam = sumByTicker(/^(EPA:)?DCAM(\.PA)?$/i) || 170;
    return [
      { ticker: '500.PA', parts: p500 },
      { ticker: 'WLD.PA', parts: pWld },
      { ticker: 'EWLD.PA', parts: pEwld },
      { ticker: 'DCAM.PA', parts: pDcam },
    ].filter((h) => h.parts > 0);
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

    // NE PAS écraser bourseDavidJour/veroLiveJour avec rawTotals[last] - rawTotals[0]
    // car rawTotals[0] est le 1er trade de 09:04 (qui rate tout le gap d'ouverture vs clôture veille !).
    // Pour Véro uniquement, si Google Sheets dit "Chargement en cours...", on met à jour sa valorisation live.
    if (
      range === '1d' &&
      portfolio.id === 'vero_bourse' &&
      Number.isFinite(lastCalc) &&
      lastCalc > 1000
    ) {
      const comgestVal = Number(state.veroEtfSummary?.comgest?.total || 0) || 2991.91;
      state.veroLiveTotal = lastCalc + comgestVal;
    }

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
    const isCryptoHero = macroId === 'btc' || macroId === 'eth';
    const last = points[points.length - 1].value;
    if (isCryptoHero) {
      const cKey = macroId === 'btc' ? 'btc' : 'eth';
      const chg24 = Number(state.cryptoPrices?.[cKey]?.change24h);
      if (Number.isFinite(chg24)) {
        const delta = last - last / (1 + chg24 / 100);
        dayPill.classList.add(chg24 > 0 ? 'up' : chg24 < 0 ? 'down' : 'neutral');
        dayValEl.textContent = `${delta > 0 ? '+' : ''}${formatMacroValue(delta, meta)} (${formatPct(chg24, 2)} · 24h)`;
      } else {
        const first = points[0].value;
        const delta = last - first;
        const pct = first !== 0 ? (delta / first) * 100 : 0;
        dayPill.classList.add(delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral');
        dayValEl.textContent = `${delta > 0 ? '+' : ''}${formatMacroValue(delta, meta)} (${formatPct(pct, 2)})`;
      }
    } else {
      const realPrev =
        state.period === '1J' && meta?.yahooSymbol
          ? Number(state.relayPrevClose?.[meta.yahooSymbol])
          : NaN;
      const first = Number.isFinite(realPrev) && realPrev > 0 ? realPrev : points[0].value;
      const delta = last - first;
      const pct = first !== 0 ? (delta / first) * 100 : 0;
      dayPill.classList.add(delta > 0 ? 'up' : delta < 0 ? 'down' : 'neutral');
      dayValEl.textContent = `${delta > 0 ? '+' : ''}${formatMacroValue(delta, meta)} (${formatPct(pct, 2)})`;
    }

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

  // Bandeau pédagogique dédié au Taux US 10 ans (même style que les fiches entreprises)
  const heroHeader = document.querySelector('.hero-header');
  let us10yStrip = document.getElementById('us10y-explainer-strip');
  if (macroId === 'us10y' && heroHeader) {
    if (!us10yStrip) {
      us10yStrip = document.createElement('div');
      us10yStrip.id = 'us10y-explainer-strip';
      us10yStrip.style.cssText =
        'margin-top:12px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.18);display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;position:relative;z-index:2;';
      us10yStrip.innerHTML = `
        <div style="background:rgba(15,23,42,0.58);border:1px solid rgba(56,189,248,0.28);border-radius:10px;padding:9px 12px;">
          <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#38BDF8;margin-bottom:3px;">🧭 Pourquoi c'est crucial</div>
          <div style="font-size:11.5px;color:#E2E8F0;line-height:1.4;">Le « taux sans risque » mondial : il sert de boussole pour valoriser les actions, l'immobilier, les crédits et les obligations.</div>
        </div>
        <div style="background:rgba(15,23,42,0.58);border:1px solid rgba(239,68,68,0.32);border-radius:10px;padding:9px 12px;">
          <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#F87171;margin-bottom:3px;">↗ Si le taux monte</div>
          <div style="font-size:11.5px;color:#E2E8F0;line-height:1.4;">Pression sur la Tech / croissance (S&amp;P 500, World), crédits &amp; SCPI plus chers, dollar plus fort, vents contraires sur l'or &amp; la crypto.</div>
        </div>
        <div style="background:rgba(15,23,42,0.58);border:1px solid rgba(16,185,129,0.32);border-radius:10px;padding:9px 12px;">
          <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#34D399;margin-bottom:3px;">↘ Si le taux baisse</div>
          <div style="font-size:11.5px;color:#E2E8F0;line-height:1.4;">Soutien fort aux actions (valorisations en hausse), respiration pour l'immobilier / SCPI et contexte favorable à la crypto &amp; l'or.</div>
        </div>`;
      heroHeader.appendChild(us10yStrip);
    }
    us10yStrip.classList.remove('hidden');
  } else if (us10yStrip) {
    us10yStrip.classList.add('hidden');
  }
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
  const isCryptoMacro = macroId === 'btc' || macroId === 'eth';
  const realPrevClose = !isCryptoMacro && meta?.yahooSymbol ? Number(state.relayPrevClose?.[meta.yahooSymbol]) : NaN;
  const baseline = showBaseline
    ? (Number.isFinite(realPrevClose) && realPrevClose > 0 ? realPrevClose : points[0].value)
    : null;
  const dates = points.map((p) =>
    state.period === '1J'
      ? p.dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : isIntraday
        ? p.dateObj.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : p.dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })
  );
  const values = points.map((p) => p.value);
  const isUp = showBaseline && Number.isFinite(baseline)
    ? values[values.length - 1] >= baseline
    : values[values.length - 1] >= values[0];
  const lineCol = isUp ? COLORS.up : COLORS.down;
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

  // Ligne verticale fermeture Paris (17:30) + badge % depuis fermeture sur S&P 500 (1J)
  if (macroId === 'sp500' && state.period === '1J' && Array.isArray(points) && points.length >= 2) {
    const fmtParisHm = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    let closeIdx = -1;
    for (let i = 0; i < points.length; i++) {
      const d = points[i]?.dateObj;
      if (!(d instanceof Date) || Number.isNaN(d.getTime())) continue;
      const hm = fmtParisHm.format(d); // "HH:MM"
      if (hm >= '17:30') {
        closeIdx = i;
        break;
      }
    }
    if (closeIdx >= 0 && closeIdx < points.length - 1) {
      const closeVal = Number(points[closeIdx].value);
      const lastVal = Number(points[points.length - 1].value);
      if (Number.isFinite(closeVal) && closeVal > 0 && Number.isFinite(lastVal)) {
        const diffPts = lastVal - closeVal;
        const diffPct = (diffPts / closeVal) * 100;
        const isPos = diffPts >= 0;
        const badgeColor = isPos ? '#10B981' : '#EF4444';
        const badgeBg = isPos ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)';
        const badgeBorder = isPos ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)';
        const sign = isPos ? '+' : '';
        const pctTxt = `${sign}${diffPct.toFixed(2).replace('.', ',')} %`;
        const ptsTxt = `${sign}${diffPts.toFixed(2).replace('.', ',')} pts`;

        // Ajouter la ligne verticale + zone ombrée après 17:30 sur la série principale
        const mainSer = macroOption.series[0];
        if (mainSer) {
          mainSer.markLine = {
            silent: true,
            symbol: ['none', 'none'],
            data: [
              {
                xAxis: closeIdx,
                lineStyle: { type: 'dashed', color: '#F59E0B', width: 1.8 },
                label: {
                  show: true,
                  position: 'insideStartTop',
                  formatter: 'Fermeture Paris 17:30',
                  color: '#FCD34D',
                  backgroundColor: 'rgba(15, 23, 42, 0.88)',
                  borderColor: 'rgba(245, 158, 11, 0.55)',
                  borderWidth: 1,
                  borderRadius: 4,
                  padding: [3, 7],
                  fontSize: 10.5,
                  distance: 6,
                },
              },
            ],
          };
          mainSer.markArea = {
            silent: true,
            itemStyle: { color: isPos ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)' },
            data: [[{ xAxis: closeIdx }, { xAxis: points.length - 1 }]],
          };
        }

        macroOption.graphic = [
          {
            type: 'text',
            right: 22,
            top: 10,
            z: 20,
            style: {
              text: `Depuis clôture Paris (17:30) : ${pctTxt} (${ptsTxt})`,
              fill: badgeColor,
              font: '600 12px Inter, system-ui, sans-serif',
              backgroundColor: badgeBg,
              borderColor: badgeBorder,
              borderWidth: 1,
              borderRadius: 6,
              padding: [5, 10],
            },
          },
        ];
      }
    }
  }

  // Points d'achat de parts (option activable via bouton "🛒 Achats", désactivée par défaut)
  const bpBtn = document.getElementById('chart-buypoints-btn');
  const buySupportedMap = {
    etf_sp5: { owner: 'david', match: /^SP5/i },
    etf_ewld: { owner: 'david', match: /^EWLD/i },
    etf_dcam: { owner: 'david', match: /^DCAM/i },
    etf_aeem: { owner: 'david', match: /^AEEM/i },
    etf_gold: { owner: 'david', match: /^GOLD/i },
    btc: { owner: 'crypto', match: /BTC/i },
    eth: { owner: 'crypto', match: /ETH/i },
  };
  const bpSpec = buySupportedMap[macroId];
  if (bpBtn) {
    bpBtn.classList.toggle('hidden', !bpSpec);
    bpBtn.classList.toggle('active', Boolean(bpSpec && state.showBuyPoints));
  }
  if (bpSpec && state.showBuyPoints && Array.isArray(points) && points.length >= 2) {
    const txs = (state.transactionsByOwner?.[bpSpec.owner] || []).filter(
      (t) => bpSpec.match.test(String(t.ticker || '').trim()) && Number.isFinite(t.timestamp) && Number.isFinite(t.nbParts) && t.nbParts > 0
    );
    const minTs = points[0].dateObj.getTime() - 4 * 86400000;
    const maxTs = points[points.length - 1].dateObj.getTime() + 4 * 86400000;
    const currentPrice = Number(points[points.length - 1].value);
    const mpData = [];
    txs.forEach((t) => {
      if (t.timestamp < minTs || t.timestamp > maxTs) return;
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < points.length; i++) {
        const diff = Math.abs(points[i].dateObj.getTime() - t.timestamp);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      const isSell = t.nbParts < 0;
      const buyPx = Number.isFinite(t.pruUnit) && t.pruUnit > 0 ? t.pruUnit : Number(points[bestIdx].value);
      const gainEur = Number.isFinite(t.gainEur)
        ? t.gainEur
        : Number.isFinite(currentPrice) && Number.isFinite(buyPx)
          ? (currentPrice - buyPx) * t.nbParts
          : NaN;
      const gainPct = Number.isFinite(t.gainPct)
        ? t.gainPct
        : Number.isFinite(buyPx) && buyPx > 0 && Number.isFinite(currentPrice)
          ? ((currentPrice - buyPx) / buyPx) * 100
          : NaN;
      mpData.push({
        name: isSell ? 'Vente' : 'Achat',
        coord: [bestIdx, Number(points[bestIdx].value)],
        symbol: 'circle',
        symbolSize: isSell ? 11 : 12,
        itemStyle: {
          color: isSell ? '#EF4444' : '#10B981',
          borderColor: '#0F172A',
          borderWidth: 2,
          shadowBlur: 8,
          shadowColor: isSell ? 'rgba(239,68,68,0.55)' : 'rgba(16,185,129,0.55)',
        },
        txMeta: {
          dateStr: t.dateStr || '',
          org: t.organisme || '',
          parts: t.nbParts,
          buyPx,
          valPru: t.valPru,
          gainEur,
          gainPct,
          isSell,
        },
      });
    });

    if (mpData.length > 0 && macroOption.series[0]) {
      const existingMarkLine = macroOption.series[0].markLine;
      const existingMarkArea = macroOption.series[0].markArea;
      macroOption.series[0].markPoint = {
        silent: false,
        data: mpData,
        tooltip: {
          trigger: 'item',
          backgroundColor: '#1E222A',
          borderColor: '#475569',
          textStyle: { color: '#F8FAFC', fontFamily: 'Inter, sans-serif', fontSize: 12 },
          formatter: (p) => {
            const m = p?.data?.txMeta;
            if (!m) return '';
            const signParts = m.parts > 0 ? '+' : '';
            const gainCol = Number.isFinite(m.gainEur) && m.gainEur >= 0 ? '#10B981' : '#EF4444';
            const gainStr = Number.isFinite(m.gainEur)
              ? `${m.gainEur >= 0 ? '+' : ''}${formatEur(m.gainEur, 2)}${Number.isFinite(m.gainPct) ? ` (${formatPct(m.gainPct, 1)})` : ''}`
              : '—';
            return `
              <div style="font-weight:700;color:${m.isSell ? '#F87171' : '#34D399'};margin-bottom:4px;">${m.isSell ? '📉 Vente' : '🛒 Achat'} · ${m.dateStr}</div>
              ${m.org ? `<div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${m.org}</div>` : ''}
              <div>Parts : <strong>${signParts}${m.parts.toFixed(m.parts % 1 === 0 ? 0 : 4).replace('.', ',')}</strong></div>
              <div>Prix unitaire : <strong>${Number.isFinite(m.buyPx) ? formatEur(m.buyPx, 2) : '—'}</strong></div>
              ${Number.isFinite(m.valPru) ? `<div>Montant : <strong>${formatEur(Math.abs(m.valPru), 2)}</strong></div>` : ''}
              <div style="margin-top:4px;font-weight:700;color:${gainCol};">Gain depuis achat : ${gainStr}</div>`;
          },
        },
      };
      if (existingMarkLine) macroOption.series[0].markLine = existingMarkLine;
      if (existingMarkArea) macroOption.series[0].markArea = existingMarkArea;

      // Idée 1 : ligne horizontale PRM (Prix de Revient Moyen pondéré) sur la courbe
      const buyOnly = txs.filter((t) => t.nbParts > 0 && Number.isFinite(t.pruUnit) && t.pruUnit > 0);
      const sumParts = buyOnly.reduce((s, t) => s + t.nbParts, 0);
      const prmAvg = sumParts > 0 ? buyOnly.reduce((s, t) => s + t.nbParts * t.pruUnit, 0) / sumParts : NaN;
      if (Number.isFinite(prmAvg) && prmAvg > 0) {
        const diffPrmPct = Number.isFinite(currentPrice) ? ((currentPrice - prmAvg) / prmAvg) * 100 : NaN;
        const isBelowPrm = Number.isFinite(diffPrmPct) && diffPrmPct < 0;
        const prmLine = {
          yAxis: prmAvg,
          lineStyle: { type: 'dashed', color: isBelowPrm ? '#10B981' : '#38BDF8', width: 1.6 },
          label: {
            show: true,
            position: 'insideStartTop',
            formatter: `PRM · ${formatEur(prmAvg, 2)}${Number.isFinite(diffPrmPct) ? ` (${diffPrmPct >= 0 ? '+' : ''}${diffPrmPct.toFixed(1).replace('.', ',')} %${isBelowPrm ? ' · zone renfort' : ''})` : ''}`,
            color: '#F8FAFC',
            backgroundColor: isBelowPrm ? 'rgba(16,185,129,0.85)' : 'rgba(14,116,144,0.85)',
            borderRadius: 4,
            padding: [2, 7],
            fontSize: 10.5,
          },
        };
        if (!macroOption.series[0].markLine) {
          macroOption.series[0].markLine = { silent: true, symbol: ['none', 'none'], data: [prmLine] };
        } else {
          macroOption.series[0].markLine.data = [...(macroOption.series[0].markLine.data || []), prmLine];
        }
      }
    }
  }

  window.__cleanMainChartOption = macroOption;
  window.__cleanMainChartKey = `${macroId}_${state.period}_${state.assetFilter}_${state.taxModeNet}`;
  state.charts.main.setOption(macroOption, true);

  // Clic sur une bulle d'achat : affiche un bandeau synthétique fixe en bas ou alerte discrète
  state.charts.main.off('click', window.__buyPointClickHandler);
  window.__buyPointClickHandler = (params) => {
    const m = params?.data?.txMeta;
    if (!m) return;
    let infoEl = document.getElementById('buypoint-click-card');
    if (!infoEl) {
      infoEl = document.createElement('div');
      infoEl.id = 'buypoint-click-card';
      infoEl.style.cssText =
        'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:9000;background:#1E222A;border:1px solid #38BDF8;border-radius:12px;padding:12px 16px;box-shadow:0 12px 30px rgba(0,0,0,0.45);color:#F8FAFC;font-size:12.5px;min-width:250px;max-width:92vw;';
      document.body.appendChild(infoEl);
    }
    const gainCol = Number.isFinite(m.gainEur) && m.gainEur >= 0 ? '#10B981' : '#EF4444';
    const gainStr = Number.isFinite(m.gainEur)
      ? `${m.gainEur >= 0 ? '+' : ''}${formatEur(m.gainEur, 2)}${Number.isFinite(m.gainPct) ? ` (${formatPct(m.gainPct, 1)})` : ''}`
      : '—';
    infoEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:6px;">
        <strong style="color:${m.isSell ? '#F87171' : '#34D399'};">${m.isSell ? '📉 Vente' : '🛒 Achat'} · ${m.dateStr}</strong>
        <button type="button" onclick="this.closest('#buypoint-click-card').remove()" style="cursor:pointer;background:none;border:none;color:#94A3B8;font-size:16px;line-height:1;">×</button>
      </div>
      ${m.org ? `<div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${m.org}</div>` : ''}
      <div>Parts : <strong>${m.parts > 0 ? '+' : ''}${m.parts.toFixed(m.parts % 1 === 0 ? 0 : 4).replace('.', ',')}</strong> · Prix : <strong>${Number.isFinite(m.buyPx) ? formatEur(m.buyPx, 2) : '—'}</strong></div>
      <div style="margin-top:4px;font-weight:700;color:${gainCol};">Gain depuis l'achat : ${gainStr}</div>`;
  };
  state.charts.main.on('click', window.__buyPointClickHandler);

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
  cac40: "EURONEXT:PX1",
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
  cac40: "CAC 40 bourse Paris Euronext France",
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
    const meta = MACRO_META[macroId] || {};
    const metaName = meta.name || "";
    const candidates = [query];
    if (metaName && query !== metaName) candidates.push(`${metaName} bourse`, metaName);
    let items = [];
    for (const q of candidates) {
      const res = await fetchWithTimeout(`${URL_RELAIS}?rss=${encodeURIComponent(q)}`, 8000);
      if (!res.ok) continue;
      const xmlText = await res.text();
      if (!xmlText.includes("<item>")) continue; // Ignore la page anti-bot Google "Sorry..."
      const found = parseRss(xmlText);
      if (found.length) {
        items = found;
        break;
      }
    }
    // Secours 1 : Finnhub /company-news si clé enregistrée et action US
    if (!items.length && meta.yahooSymbol && !meta.yahooSymbol.startsWith("^") && !meta.yahooSymbol.includes("=") && !meta.yahooSymbol.endsWith(".PA") && !meta.yahooSymbol.endsWith("-EUR")) {
      const fKey = (localStorage.getItem("patrimoine_finnhub_key_v1") || "").trim();
      if (fKey) {
        try {
          const to = new Date().toISOString().slice(0, 10);
          const from = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
          const cleanSym = meta.yahooSymbol.replace("-", ".");
          const fRes = await fetchWithTimeout(`https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(cleanSym)}&from=${from}&to=${to}&token=${encodeURIComponent(fKey)}`, 7000);
          if (fRes.ok) {
            const arr = await fRes.json();
            if (Array.isArray(arr) && arr.length) {
              items = arr.slice(0, 12).map((n) => ({
                title: n.headline || "",
                link: n.url || "#",
                source: n.source || "Finnhub",
                pubDate: new Date((n.datetime || 0) * 1000),
              }));
            }
          }
        } catch (_e) {}
      }
    }
    if (items.length) {
      state.rssCache[query] = items;
      if (state.selectedMacroId === macroId) renderItems(items);
    } else if (state.selectedMacroId === macroId) {
      // Secours 2 : Timeline TradingView FR officielle (toujours disponible, zéro blocage)
      const tvSym = TV_SYMBOL_MAP[macroId] || meta.tvSymbol || "";
      injectTvWidget(
        "tv-news-widget",
        "https://s3.tradingview.com/external-embedding/embed-widget-timeline.js",
        {
          feedMode: tvSym ? "symbol" : "all_symbols",
          symbol: tvSym || undefined,
          isTransparent: true,
          displayMode: "regular",
          width: "100%",
          height: "100%",
          colorTheme: "dark",
          locale: "fr",
        }
      );
    }
  } catch (err) {
    console.warn("FR RSS fetch failed:", err);
    const tvSym = TV_SYMBOL_MAP[macroId] || MACRO_META[macroId]?.tvSymbol || "";
    injectTvWidget(
      "tv-news-widget",
      "https://s3.tradingview.com/external-embedding/embed-widget-timeline.js",
      {
        feedMode: tvSym ? "symbol" : "all_symbols",
        symbol: tvSym || undefined,
        isTransparent: true,
        displayMode: "regular",
        width: "100%",
        height: "100%",
        colorTheme: "dark",
        locale: "fr",
      }
    );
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
    cac40: "EURONEXT:PX1",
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
    { id: 'pp-heatmap-grid', scopes: ['david_global', 'david_bourse', 'david_crypto'] },
    { id: 'pro-rebalance-card', scopes: ['david_global'] },
    { id: 'pro-fees-card', scopes: ['david_global'] },
    { id: 'pro-arbitrage-card', scopes: ['david_global'] },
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

  // Tableau détaillé des ETF : uniquement dans David — Bourse & ETF (jamais mélangé avec Véro)
  const etfDetail = document.getElementById('etf-detail-card');
  if (etfDetail) {
    etfDetail.classList.toggle('hidden', portfolioId !== 'david_bourse');
  }

  // Panneau Records personnels & Effet boule de neige (David & Véro, 100 % isolés)
  if (typeof window.renderSnowballRecordsPanel === 'function') {
    window.renderSnowballRecordsPanel(portfolioId);
  }

  // Panneau dédié et 100 % isolé dans "Analyses / Loyers" pour Véro (jamais les cartes de David)
  const insightsPanel = document.getElementById('tab-insights');
  let veroNotice = document.getElementById('vero-insights-notice');
  const isVero = typeof portfolioId === 'string' && portfolioId.startsWith('vero_');
  if (insightsPanel && isVero) {
    if (!veroNotice) {
      veroNotice = document.createElement('div');
      veroNotice.id = 'vero-insights-notice';
      veroNotice.className = 'card sub-card';
      veroNotice.style.marginBottom = '16px';
      insightsPanel.prepend(veroNotice);
    }
    veroNotice.classList.remove('hidden');
    const kv = state.rawData?.kv || {};
    const scpiVero = (state.rawData?.scpi || []).filter((r) => /v[eé]ro/i.test(r.titulaire || ''));

    if (portfolioId === 'vero_immo') {
      const inv = scpiVero.reduce((s, r) => s + (Number(r.investi) || 0), 0);
      const net = scpiVero.reduce((s, r) => s + (Number(r.netAvoir) || 0), 0);
      const hausse = scpiVero.reduce((s, r) => s + (Number(r.loyersHausse) || 0), 0);
      const baisse = scpiVero.reduce((s, r) => s + (Number(r.fraisBaisse) || 0), 0);
      const pv = net - inv;
      const vpScpi = (state.veroPerso?.scpiLines || []).filter((l) => l.latestVal > 0);
      const vpScpiTotal = vpScpi.reduce((s, l) => s + l.latestVal, 0) || 1;
      const vpTable = vpScpi.length
        ? `<div class="table-responsive" style="margin-top:14px;">
            <table class="data-table">
              <thead>
                <tr><th>SCPI (onglet Vero)</th><th>Enveloppe</th><th style="text-align:right;">Valorisation</th><th style="text-align:right;">Poids</th></tr>
              </thead>
              <tbody>
                ${vpScpi
                  .slice()
                  .sort((a, b) => b.latestVal - a.latestVal)
                  .map(
                    (l) => `<tr>
                      <td><strong>${l.title}</strong></td>
                      <td>${l.envelope}</td>
                      <td style="text-align:right;" class="tabular-nums">${formatEur(l.latestVal, 0)}</td>
                      <td style="text-align:right;" class="tabular-nums">${((l.latestVal / vpScpiTotal) * 100).toFixed(1).replace('.', ',')} %</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : '';
      veroNotice.innerHTML = `
        <div class="sub-card-header">
          <div>
            <h3>🏢 Loyers &amp; Détail SCPI — Véro (100 % isolé)</h3>
            <p class="sub-card-subtitle">Synthèse des SCPI actives de Véro.</p>
          </div>
          <span class="sub-card-badge">VÉRO</span>
        </div>
        <div class="pro-kpi-grid" style="margin-top:12px;">
          <div class="pro-kpi-card"><span class="k-label">Capital investi</span><strong class="k-val tabular-nums">${formatEur(inv, 2)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Valeur nette actuelle</span><strong class="k-val tabular-nums">${formatEur(net, 2)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Loyers / hausse cumulés</span><strong class="k-val up tabular-nums">${formatSignedEur(hausse, 2)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Frais / baisse (écart net)</span><strong class="k-val ${pv >= 0 ? 'up' : 'down'} tabular-nums">${formatSignedEur(baisse, 0)} (${formatSignedEur(pv, 0)})</strong></div>
        </div>
        ${vpTable}
        <p class="sub-card-subtitle" style="margin-top:12px;">⚠️ Le lien <strong>Immo Vero</strong> (<code>gid=1145121141</code>) renvoie une erreur HTTP 400 de Google Sheets : il suffit de publier cet onglet au format CSV (<em>Fichier → Partager → Publier sur le Web</em>) pour activer sa heatmap mensuelle des loyers.</p>`;
    } else if (portfolioId === 'vero_bourse') {
      const vSum = state.veroEtfSummary || {};
      const rows = [
        { label: 'AV Linxea Spirit 2 (500.PA)', obj: vSum.sp500 },
        { label: 'PER Suravenir (WLD.PA)', obj: vSum.msciSur },
        { label: 'PER Suravenir (Comgest Monde C)', obj: vSum.comgest },
        { label: 'PEA Fortuneo (EWLD)', obj: vSum.ewld },
        { label: 'PEA Fortuneo (DCAM)', obj: vSum.dcam },
      ].filter((r) => r.obj && Number(r.obj.total) > 0);
      const tot = rows.reduce((s, r) => s + Number(r.obj.total || 0), 0) || 1;
      veroNotice.innerHTML = `
        <div class="sub-card-header">
          <div>
            <h3>📊 Analyses Bourse &amp; ETF — Véro (100 % isolé)</h3>
            <p class="sub-card-subtitle">Répartition détaillée des ETF et fonds de Véro.</p>
          </div>
          <span class="sub-card-badge">VÉRO</span>
        </div>
        <div class="table-responsive" style="margin-top:12px;">
          <table class="data-table">
            <thead>
              <tr><th>Support / Enveloppe</th><th style="text-align:right;">Valorisation</th><th style="text-align:right;">PRU</th><th style="text-align:right;">Plus-value</th><th style="text-align:right;">Poids</th></tr>
            </thead>
            <tbody>
              ${rows
                .map((r) => {
                  const val = Number(r.obj.total || 0);
                  const pru = Number(r.obj.pru || 0);
                  const pv = Number(r.obj.pv || 0);
                  const pvPct = pru > 0 ? (pv / pru) * 100 : 0;
                  return `<tr>
                    <td><strong>${r.label}</strong></td>
                    <td style="text-align:right;" class="tabular-nums">${formatEur(val, 2)}</td>
                    <td style="text-align:right;" class="tabular-nums">${formatEur(pru, 2)}</td>
                    <td style="text-align:right;" class="tabular-nums ${pv >= 0 ? 'up' : 'down'}">${formatSignedEur(pv, 2)} (${formatPct(pvPct, 1)})</td>
                    <td style="text-align:right;" class="tabular-nums">${((val / tot) * 100).toFixed(1).replace('.', ',')} %</td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>`;
      if (typeof window.renderVeroBourseAnalysesPanel === 'function') {
        window.renderVeroBourseAnalysesPanel(veroNotice, vSum, state.veroPerso);
      }
    } else {
      const vpEnvs = (state.veroPerso?.envelopes || []).filter((e) => e.latestNet > 0 || e.latestBrut > 0);
      const vTotNet = vpEnvs.reduce((s, e) => s + (e.latestNet || e.latestBrut || 0), 0);
      const vAlloc = { actions: 0, obligations: 0, immobilier: 0, monetaire: 0 };
      vpEnvs.forEach((e) => {
        (e.subLines || []).forEach((sl) => {
          if (sl.alloc.includes('action')) vAlloc.actions += sl.latestVal;
          else if (sl.alloc.includes('oblig')) vAlloc.obligations += sl.latestVal;
          else if (sl.alloc.includes('immob')) vAlloc.immobilier += sl.latestVal;
          else vAlloc.monetaire += sl.latestVal;
        });
        if (!e.subLines?.length) {
          if (e.category.includes('action')) vAlloc.actions += e.latestNet;
          else if (e.category.includes('oblig')) vAlloc.obligations += e.latestNet;
          else if (e.category.includes('immob')) vAlloc.immobilier += e.latestNet;
          else vAlloc.monetaire += e.latestNet;
        }
      });
      const vBourse = Number(kv.BOURSE_VERO_BRUT || 0);
      const vImmo = scpiVero.reduce((s, r) => s + (Number(r.netAvoir) || 0), 0);
      veroNotice.innerHTML = `
        <div class="sub-card-header">
          <div>
            <h3>🧭 Vision &amp; Stratégie — Véro</h3>
            <p class="sub-card-subtitle">Répartition, historique et simulation de Véro${state.veroPerso?.monthLabel ? ` · relevé ${state.veroPerso.monthLabel}` : ''}.</p>
          </div>
          <span class="sub-card-badge">VÉRO</span>
        </div>
        <div class="pro-kpi-grid" style="margin-top:12px;">
          <div class="pro-kpi-card"><span class="k-label">Actions &amp; ETF</span><strong class="k-val tabular-nums">${formatEur(vAlloc.actions || vBourse, 0)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Obligations &amp; Fonds €</span><strong class="k-val tabular-nums">${formatEur(vAlloc.obligations, 0)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Immobilier SCPI</span><strong class="k-val tabular-nums">${formatEur(vAlloc.immobilier || vImmo, 0)}</strong></div>
          <div class="pro-kpi-card"><span class="k-label">Monétaire &amp; Livrets</span><strong class="k-val tabular-nums">${formatEur(vAlloc.monetaire, 0)}</strong></div>
        </div>
        ${vTotNet > 0 ? `<p class="sub-card-subtitle" style="margin-top:12px;">Total net cumulé des ${vpEnvs.length} enveloppes de Véro : <strong>${formatEur(vTotNet, 0)}</strong>.</p>` : ''}`;
      if (typeof window.renderVeroVisionPanel === 'function' && state.veroPerso?.envelopes?.length) {
        window.renderVeroVisionPanel(veroNotice, state.veroPerso, vAlloc, vTotNet);
      }
    }
  } else if (veroNotice) {
    veroNotice.classList.add('hidden');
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
    // Véro : exactement la même structure d'onglets que David (100 % isolée)
    vero_global: ['avoirs', 'insights', 'history'],
    vero_bourse: ['avoirs', 'insights', 'transactions', 'indices'],
    vero_immo: ['avoirs', 'insights'],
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
            : (portfolioId === 'immo_scpi' || portfolioId === 'vero_immo')
              ? 'SCPI Active'
              : 'Avoirs & Enveloppes';
      } else if (tabId === 'insights') {
        labelSpan.textContent =
          (portfolioId === 'david_bourse' || portfolioId === 'vero_bourse')
            ? 'Analyses Bourse & ETF'
            : (portfolioId === 'immo_scpi' || portfolioId === 'vero_immo')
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
  } else if (state.selectedPortfolioId === 'david_global' || state.selectedPortfolioId === 'vero_global') {
    img = 'icons/themes/hero_patrimoine.jpg?v=1';
  } else if (state.selectedPortfolioId === 'david_bourse' || state.selectedPortfolioId === 'vero_bourse') {
    img = 'icons/themes/hero_bourse.jpg?v=1';
  } else if (state.selectedPortfolioId === 'david_crypto') {
    img = 'icons/themes/hero_crypto.jpg?v=1';
  } else if (state.selectedPortfolioId === 'immo_scpi' || state.selectedPortfolioId === 'vero_immo') {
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

function parseVeroPersoRows(rows) {
  const header = rows[0] || [];
  const dateCols = [];
  for (let c = 10; c < header.length; c++) {
    const lbl = String(header[c] || '').trim();
    if (!lbl) continue;
    dateCols.push({ col: c, label: lbl });
  }
  const monthLabel = dateCols[0]?.label || '';
  const chronoCols = dateCols.slice().reverse();

  const envelopes = [];
  const scpiLines = [];
  const bourseHistory = new Array(chronoCols.length).fill(0);
  const immoHistory = new Array(chronoCols.length).fill(0);
  const bilanNetHistory = new Array(chronoCols.length).fill(0);

  let current = null;
  const pickEmoji = (name) => {
    const n = name.toLowerCase();
    if (n.includes('mastercard') || n.includes('chèque') || n.includes('cheque')) return '💳';
    if (n.includes('livret')) return '🏦';
    if (n.includes('pea')) return '📈';
    if (n.includes('spirit') || n.includes('quintessa')) return '🛡️';
    if (n.includes('per')) return '🎯';
    return '💼';
  };
  const pickBadge = (name) => {
    const n = name.toLowerCase();
    if (n.includes('pea')) return 'PEA';
    if (n.includes('spirit')) return 'AV Spirit 2';
    if (n.includes('quintessa')) return 'AV Quintessa';
    if (n.includes('suravenir')) return 'PER Suravenir';
    if (n.includes('per')) return 'PER';
    if (n.includes('livret')) return 'Livret';
    if (n.includes('chèque') || n.includes('cheque') || n.includes('mastercard')) return 'Cash';
    return 'Véro';
  };

  const firstVal = (row, startColIdx) => {
    for (let i = startColIdx; i < dateCols.length; i++) {
      const v = parseFrenchNumber(row[dateCols[i].col]);
      if (Number.isFinite(v)) return v;
    }
    return NaN;
  };

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    const col0 = String(row[0] || '').trim().toUpperCase();
    const support = String(row[1] || '').replace(/\s+/g, ' ').trim();
    const alloc = String(row[3] || '').trim().toLowerCase();
    const caract = String(row[4] || '').replace(/\s+/g, ' ').trim();
    const valType = String(row[9] || '').trim();
    const valTypeLow = valType.toLowerCase();

    if (col0 === 'BILAN' && valTypeLow === 'net') {
      chronoCols.forEach((dc, idx) => {
        const v = parseFrenchNumber(row[dc.col]);
        bilanNetHistory[idx] = Number.isFinite(v) ? v : 0;
      });
      continue;
    }

    if (support) {
      current = {
        name: support,
        emoji: pickEmoji(support),
        badge: pickBadge(support),
        category: alloc || 'autre',
        taxLabel: String(row[8] || '').replace(/\s+/g, ' ').trim(),
        latestBrut: 0,
        latestNet: 0,
        latestBen: 0,
        latestTax: 0,
        subLines: [],
      };
      envelopes.push(current);
    }

    if (!current) continue;

    if (valTypeLow === 'brut') {
      // Lire STRICTEMENT la colonne la plus récente (dateCols[0]) pour ne jamais ressusciter une ligne vendue (0 ou vide)
      const vLatest = dateCols[0] ? parseFrenchNumber(row[dateCols[0].col]) : NaN;
      const valNum = Number.isFinite(vLatest) ? vLatest : 0;
      current.latestBrut += valNum;
      const shortLabel = caract.split(',')[0].slice(0, 32) || alloc || current.name;
      current.subLines.push({ label: shortLabel, alloc, latestVal: valNum });

      if (alloc.includes('action')) {
        chronoCols.forEach((dc, idx) => {
          const v = parseFrenchNumber(row[dc.col]);
          if (Number.isFinite(v)) bourseHistory[idx] += v;
        });
      }
      if (alloc.includes('immobilier') || /scpi/i.test(caract)) {
        const vPrev = dateCols[1] ? parseFrenchNumber(row[dateCols[1].col]) : NaN;
        if (valNum > 0) {
          scpiLines.push({
            envelope: current.name,
            title: caract.replace(/\s+/g, ' ').trim() || 'SCPI',
            latestVal: valNum,
            prevVal: Number.isFinite(vPrev) ? vPrev : NaN,
          });
        }
        chronoCols.forEach((dc, idx) => {
          const v = parseFrenchNumber(row[dc.col]);
          if (Number.isFinite(v)) immoHistory[idx] += v;
        });
      }
    } else if (valTypeLow.startsWith('ben')) {
      // Lire STRICTEMENT la colonne la plus récente pour ne jamais ressusciter une vieille PV (ex: -3795 de 2024 sur Quintessa 2)
      const v = dateCols[0] ? parseFrenchNumber(row[dateCols[0].col]) : NaN;
      if (Number.isFinite(v)) current.latestBen += v;
    } else if (valTypeLow.includes('%')) {
      const v = dateCols[0] ? parseFrenchNumber(row[dateCols[0].col]) : NaN;
      if (Number.isFinite(v)) current.latestTax += v;
    } else if (valTypeLow === 'net') {
      const v = firstVal(row, 0);
      if (Number.isFinite(v)) {
        current.latestNet = v;
        if (current.latestBrut === 0) current.latestBrut = v;
      }
    }
  }

  return {
    envelopes,
    dates: chronoCols,
    monthLabel,
    bilanNetHistory,
    bourseHistory,
    immoHistory,
    scpiLines,
  };
}

async function fetchVeroPerso() {
  try {
    const csvText = await fetchCsvTextWithFallback(VERO_PERSO_CSV_URL);
    const results = Papa.parse(csvText, { header: false, skipEmptyLines: false });
    if (results && results.data && results.data.length) {
      state.veroPerso = parseVeroPersoRows(results.data);
    }
  } catch (err) {
    console.warn('Vero Perso (gid=1094575991) fetch failed:', err);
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

  return cols.map((c) => {
    const parts = getNum('parts', c.idx);
    const cours = getNum('valeur', c.idx);
    const pru = getNum('pru', c.idx);
    const rawTotal = getNum('total', c.idx);
    const rawPv = getNum('plus value', c.idx);
    const rawPvPct = getNum('%', c.idx);
    const rawPrm = getNum('prm', c.idx);

    const isClosed = Number.isFinite(parts) && parts <= 0;
    const total = Number.isFinite(rawTotal)
      ? rawTotal
      : (Number.isFinite(parts) && Number.isFinite(cours) ? parts * cours : NaN);
    // Conserve la PV réalisée (ex: CW8 soldé : 0 € - (-7 919,50 €) = +7 919,50 €)
    const pv = Number.isFinite(rawPv)
      ? rawPv
      : (Number.isFinite(total) && Number.isFinite(pru) ? total - pru : NaN);
    // Si la ligne est soldée (parts <= 0), PRM = NaN (pas de #DIV/0!) et % = NaN (pas de -100 % trompeur)
    const prm = isClosed ? NaN : rawPrm;
    const pvPct = isClosed ? NaN : rawPvPct;

    return {
      name: c.name,
      tag: c.tag,
      isTotal: !!c.isTotal,
      isClosed,
      total,
      pv,
      pvPct,
      gainJ: getNum('gain j', c.idx),
      pru,
      prm,
      parts,
      cours,
      ath: getNum('ath', c.idx),
    };
  });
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
      const partsStr = Number.isFinite(e.parts)
        ? (Math.abs(e.parts - Math.round(e.parts)) < 0.001 ? String(Math.round(e.parts)) : e.parts.toFixed(2).replace('.', ','))
        : '—';
      const pctStr = e.isClosed
        ? '<span class="envelope-badge" style="font-size:10px;opacity:0.85;">Soldé</span>'
        : (Number.isFinite(e.pvPct) ? formatPct(e.pvPct, 2) : '—');
      return `
      <tr class="${e.isTotal ? 'total-row' : ''}${e.isClosed ? ' closed-row' : ''}">
        <td><strong>${e.name}</strong> <span class="envelope-badge" style="margin-left:6px;">${e.tag}</span>${e.isClosed ? ' <span class="envelope-badge" style="margin-left:4px;background:rgba(16,185,129,0.16);color:#6EE7B7;">PV réalisée</span>' : ''}</td>
        <td class="num">${partsStr}</td>
        <td class="num">${Number.isFinite(e.cours) ? formatEur(e.cours, 2) : '—'}</td>
        <td class="num">${Number.isFinite(e.prm) ? formatEur(e.prm, 2) : '—'}</td>
        <td class="num">${Number.isFinite(e.pru) ? formatEur(e.pru, 0) : '—'}</td>
        <td class="num"><strong>${Number.isFinite(e.total) ? formatEur(e.total, 0) : '—'}</strong></td>
        <td class="num ${pvCls}">${Number.isFinite(e.pv) ? formatSignedEur(e.pv, 0) : '—'}</td>
        <td class="num ${pvCls}">${pctStr}</td>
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
          } else if (owner === 'vero') {
            const rows = results.data;
            const getAt = (r, c) => parseFrenchNumber(rows[r]?.[c]);
            const mk = (tot, pv) => {
              const t = Number.isFinite(tot) ? tot : 0;
              const p = Number.isFinite(pv) ? pv : 0;
              return { total: t, pv: p, pru: Math.max(0, t - p) };
            };
            // Recherche dynamique de la ligne d'en-tête "Total BRUT" (résiste aux insertions de lignes)
            let hdrIdx = 1;
            for (let r = 0; r < Math.min(rows.length, 15); r++) {
              const rowStr = (rows[r] || []).join(' ').toLowerCase();
              if (rowStr.includes('total brut')) {
                hdrIdx = r;
                break;
              }
            }
            const totRow = hdrIdx + 1;
            const parsedTotBrut = getAt(totRow, 10);
            const prevV = state.veroEtfSummary || {};
            const keepOr = (val, prev) => (Number.isFinite(val) && val > 0 ? val : prev || 0);
            state.veroEtfSummary = {
              sp500: mk(keepOr(getAt(totRow, 5), prevV.sp500?.total), Number.isFinite(getAt(totRow + 1, 5)) ? getAt(totRow + 1, 5) : prevV.sp500?.pv || 0),
              msciSur: mk(keepOr(getAt(totRow, 6), prevV.msciSur?.total), Number.isFinite(getAt(totRow + 1, 6)) ? getAt(totRow + 1, 6) : prevV.msciSur?.pv || 0),
              comgest: mk(keepOr(getAt(totRow, 7), prevV.comgest?.total), Number.isFinite(getAt(totRow + 1, 7)) ? getAt(totRow + 1, 7) : prevV.comgest?.pv || 0),
              ewld: mk(keepOr(getAt(totRow + 4, 5), prevV.ewld?.total), Number.isFinite(getAt(totRow + 5, 5)) ? getAt(totRow + 5, 5) : prevV.ewld?.pv || 0),
              dcam: mk(keepOr(getAt(totRow + 4, 6), prevV.dcam?.total), Number.isFinite(getAt(totRow + 5, 6)) ? getAt(totRow + 5, 6) : prevV.dcam?.pv || 0),
              totalPru: keepOr(getAt(totRow, 9), prevV.totalPru),
              totalBrut: Number.isFinite(parsedTotBrut) && parsedTotBrut > 1000 ? parsedTotBrut : prevV.totalBrut || 0,
              totalPv: Number.isFinite(getAt(totRow, 11)) ? getAt(totRow, 11) : prevV.totalPv || 0,
              gainJour: Number.isFinite(getAt(totRow, 13)) ? getAt(totRow, 13) : prevV.gainJour,
            };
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
      fetchVeroPerso(),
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
  document.getElementById("chart-buypoints-btn")?.addEventListener("click", () => {
    state.showBuyPoints = !state.showBuyPoints;
    const btn = document.getElementById("chart-buypoints-btn");
    if (btn) btn.classList.toggle("active", Boolean(state.showBuyPoints));
    if (state.selectedMacroId) {
      const pts = state.macroHistoryCache?.[`${state.selectedMacroId}_${state.period}`];
      if (pts && pts.length) {
        renderMacroChart(state.selectedMacroId, pts);
      } else {
        loadMacroChart(state.selectedMacroId);
      }
    }
  });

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

  const etfs = state.etfSummary || [];
  const valOf = (matchFn) =>
    etfs.filter((e) => !e.isTotal && matchFn(e)).reduce((s, e) => s + (Number(e.total) || 0), 0);

  const vCw8 = valOf((e) => /^CW8/i.test(e.name || ""));
  const vEwld = valOf((e) => /^EWLD/i.test(e.name || ""));
  const vDcam = valOf((e) => /^DCAM/i.test(e.name || ""));
  const vAeem = valOf((e) => /^AEEM/i.test(e.name || ""));
  const vSp5 = valOf((e) => /^SP5/i.test(e.name || ""));
  const vGold = valOf((e) => /^GOLD/i.test(e.name || ""));

  const hasExactEtfs = vCw8 + vEwld + vDcam + vAeem + vSp5 > 1000;

  // Frais réels fournis : Spirit 2 = 0,50 %, Avenir 2/Suravenir = 0,60 %, TER exacts ETF
  const lines = hasExactEtfs
    ? [
        { label: "PEA — CW8 (MSCI World)", detail: "0 % env. + 0,38 % ETF", amount: vCw8, ratePct: 0.38 },
        { label: "PEA — EWLD (MSCI World)", detail: "0 % env. + 0,38 % ETF", amount: vEwld, ratePct: 0.38 },
        { label: "PEA — DCAM (MSCI World)", detail: "0 % env. + 0,20 % ETF", amount: vDcam, ratePct: 0.20 },
        { label: "AV Spirit 2 — AEEM (Émergents)", detail: "0,50 % env. + 0,20 % ETF", amount: vAeem, ratePct: 0.70 },
        { label: "AV/PER Avenir 2 & Suravenir — S&P 500", detail: "0,60 % env. + 0,05 % ETF", amount: vSp5, ratePct: 0.65 },
        { label: "Or / Matières premières (ETC)", detail: "0 % env. + 0,12 % ETC", amount: vGold > 0 ? vGold : (Number(latest.alloc.or) || 0), ratePct: 0.12 },
        { label: "Immobilier SCPI (Spirit 2)", detail: "gestion interne est.", amount: Number(latest.alloc.immo) || 0, ratePct: 0.50 },
        { label: "Fonds Euros / Obligations (AV)", detail: "nets de frais", amount: Number(latest.alloc.obligations) || 0, ratePct: 0.0 },
        { label: "Liquidités / Livrets", detail: "sans frais", amount: Number(latest.alloc.monetaire) || 0, ratePct: 0.0 },
        { label: "Cryptomonnaies (hors ordres)", detail: "sans frais courants", amount: Number(latest.alloc.crypto) || 0, ratePct: 0.0 },
      ].filter((l) => l.amount > 0)
    : [
        { label: "Actions / ETF (PEA + AV + PER)", detail: "estimation globale", amount: Number(latest.alloc.actions) || 0, ratePct: 0.54 },
        { label: "Fonds Euros / Obligations (AV)", detail: "nets de frais", amount: Number(latest.alloc.obligations) || 0, ratePct: 0.0 },
        { label: "Immobilier SCPI (Spirit 2)", detail: "gestion interne est.", amount: Number(latest.alloc.immo) || 0, ratePct: 0.50 },
        { label: "Liquidités / Livrets", detail: "sans frais", amount: Number(latest.alloc.monetaire) || 0, ratePct: 0.0 },
        { label: "Cryptomonnaies (hors ordres)", detail: "sans frais courants", amount: Number(latest.alloc.crypto) || 0, ratePct: 0.0 },
        { label: "Or / Matières premières (ETC)", detail: "0,12 % ETC", amount: Number(latest.alloc.or) || 0, ratePct: 0.12 },
      ];

  const totalAssets = lines.reduce((s, l) => s + l.amount, 0);
  const annualFees = lines.reduce((s, l) => s + (l.amount * l.ratePct) / 100, 0);
  const weightedRate = totalAssets > 0 ? (annualFees / totalAssets) * 100 : 0;
  const drag10y = annualFees * ((Math.pow(1.06, 10) - 1) / 0.06);

  sumEl.innerHTML = `
    <div class="fee-summary-banner">
      <div>
        <div style="font-size:11px;color:var(--text-secondary);">Frais réels récurrents / an</div>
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

  const switchAmt = vCw8 + vEwld;
  const simHtml = switchAmt > 100
    ? `
      <div id="fee-switch-sim" style="margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(15,23,42,0.72);border:1px solid rgba(56,189,248,0.28);">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <strong style="font-size:12.5px;color:#E0F2FE;">🔄 Simulateur de bascule : CW8 + EWLD → DCAM (PEA Fortuneo)</strong>
          <span class="sub-card-badge money-mask">${formatEur(switchAmt, 0)} · 0,38 % → 0,20 %</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;font-size:11.5px;color:#CBD5E1;margin-bottom:10px;">
          <label style="display:flex;flex-direction:column;gap:4px;">
            <span>Courtage vente (%) : <strong id="fss-sell-lbl">0,10 %</strong></span>
            <input id="fss-sell" type="range" min="0" max="0.5" step="0.02" value="0.10" style="accent-color:#38BDF8;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;">
            <span>Courtage achat DCAM (%) : <strong id="fss-buy-lbl">0,00 %</strong></span>
            <input id="fss-buy" type="range" min="0" max="0.5" step="0.02" value="0.00" style="accent-color:#10B981;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;">
            <span>Spread A/R estimé (%) : <strong id="fss-spr-lbl">0,08 %</strong></span>
            <input id="fss-spr" type="range" min="0" max="0.4" step="0.02" value="0.08" style="accent-color:#F59E0B;" />
          </label>
        </div>
        <div id="fss-result" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;font-size:11.5px;"></div>
      </div>
    `
    : "";

  tableEl.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Poche / Support</th>
          <th class="num">Encours</th>
          <th class="num">Taux réel</th>
          <th class="num">Coût / an</th>
        </tr>
      </thead>
      <tbody>
        ${lines
          .map((l) => {
            const c = (l.amount * l.ratePct) / 100;
            return `
              <tr>
                <td>
                  <div>${l.label}</div>
                  ${l.detail ? `<div style="font-size:10px;color:#64748B;">${l.detail}</div>` : ""}
                </td>
                <td class="num money-mask">${formatEur(l.amount, 0)}</td>
                <td class="num">${l.ratePct.toFixed(2).replace(".", ",")} %</td>
                <td class="num money-mask">${c > 0 ? formatEur(c, 0) : "0 €"}</td>
              </tr>
            `;
          })
          .join("")}
      </tbody>
    </table>
    <p style="margin:6px 0 0;font-size:10.5px;color:var(--text-secondary);">Calcul exact basé sur vos contrats : Spirit 2 (0,50 %), Avenir 2 / Suravenir (0,60 %), TER ETF (DCAM 0,20 %, CW8/EWLD 0,38 %, AEEM 0,20 %, S&amp;P 500 0,05 %, Gold 0,12 %).</p>
    ${simHtml}
  `;

  if (switchAmt > 100) {
    const updateSim = () => {
      const sellPct = Number(document.getElementById("fss-sell")?.value ?? 0.1);
      const buyPct = Number(document.getElementById("fss-buy")?.value ?? 0);
      const sprPct = Number(document.getElementById("fss-spr")?.value ?? 0.08);
      const sl = document.getElementById("fss-sell-lbl");
      const bl = document.getElementById("fss-buy-lbl");
      const rl = document.getElementById("fss-spr-lbl");
      if (sl) sl.textContent = `${sellPct.toFixed(2).replace(".", ",")} %`;
      if (bl) bl.textContent = `${buyPct.toFixed(2).replace(".", ",")} %`;
      if (rl) rl.textContent = `${sprPct.toFixed(2).replace(".", ",")} %`;

      const oneTimeCost = switchAmt * ((sellPct + buyPct + sprPct) / 100);
      const annualSaving = switchAmt * ((0.38 - 0.20) / 100);
      const breakEvenMonths = annualSaving > 0 ? (oneTimeCost / annualSaving) * 12 : Infinity;
      const gain5y = annualSaving * ((Math.pow(1.07, 5) - 1) / 0.07) - oneTimeCost * Math.pow(1.07, 5);
      const gain10y = annualSaving * ((Math.pow(1.07, 10) - 1) / 0.07) - oneTimeCost * Math.pow(1.07, 10);

      const resEl = document.getElementById("fss-result");
      if (!resEl) return;
      const box = (lbl, val, color) => `
        <div style="padding:8px 10px;border-radius:9px;background:rgba(11,15,23,0.75);border:1px solid rgba(148,163,184,0.16);">
          <div style="font-size:10px;color:#94A3B8;">${lbl}</div>
          <div class="money-mask" style="font-family:'JetBrains Mono',monospace;font-size:13.5px;font-weight:700;color:${color};">${val}</div>
        </div>`;
      resEl.innerHTML =
        box("Coût unique bascule", `-${formatEur(oneTimeCost, 0)}`, "#F87171") +
        box("Économie TER / an", `+${formatEur(annualSaving, 0)} / an`, "#34D399") +
        box("Amortissement", Number.isFinite(breakEvenMonths) ? `${breakEvenMonths.toFixed(1).replace(".", ",")} mois` : "—", "#38BDF8") +
        box("Gain net 5 ans (7 %/an)", `${gain5y >= 0 ? "+" : ""}${formatEur(gain5y, 0)}`, gain5y >= 0 ? "#34D399" : "#F87171") +
        box("Gain net 10 ans (7 %/an)", `${gain10y >= 0 ? "+" : ""}${formatEur(gain10y, 0)}`, gain10y >= 0 ? "#34D399" : "#F87171");
    };
    ["fss-sell", "fss-buy", "fss-spr"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateSim);
    });
    updateSim();
  }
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


