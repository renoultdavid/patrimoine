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
