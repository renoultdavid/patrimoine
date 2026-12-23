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
      ytSwitcherEl.innerHTML =
        ytItems
          .map(
            (item) => `
          <span class="media-yt-chip">
            <button type="button" class="media-yt-btn${activeYtItem?.id === item.id ? " active" : ""}" data-yt-id="${item.id}">${escapeHtml(item.label)}</button>
            ${item.fixed ? "" : `<button type="button" class="media-yt-del" data-yt-del="${item.id}" title="Supprimer">×</button>`}
          </span>`
          )
          .join("") +
        `<button type="button" class="media-yt-btn" id="open-yt-modal-btn" style="border-color:rgba(56,189,248,0.45);color:#7DD3FC;">📺 Chaînes</button>`;

      document.getElementById("open-yt-modal-btn")?.addEventListener("click", () => {
        let modal = document.getElementById("yt-hub-overlay");
        if (!modal) {
          modal = document.createElement("div");
          modal.id = "yt-hub-overlay";
          modal.style.cssText =
            "position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.88);backdrop-filter:blur(6px);display:flex;flex-direction:column;padding:12px;";
          modal.innerHTML = `
            <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-bottom:8px;">
              <a href="youtube.html" target="_blank" rel="noopener noreferrer" style="color:#CBD5E1;font-size:12px;text-decoration:none;padding:6px 10px;border:1px solid rgba(148,163,184,0.3);border-radius:8px;background:#232830;">Nouvel onglet ↗</a>
              <button type="button" id="close-yt-modal-btn" style="cursor:pointer;color:#F8FAFC;font-size:13px;font-weight:600;padding:6px 14px;border:1px solid rgba(148,163,184,0.35);border-radius:8px;background:#232830;">✕ Fermer</button>
            </div>
            <iframe src="youtube.html" title="Chaînes YouTube favorites" style="flex:1;width:100%;border:1px solid rgba(148,163,184,0.22);border-radius:14px;background:#353B45;" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
          document.body.appendChild(modal);
          modal.querySelector("#close-yt-modal-btn")?.addEventListener("click", () => {
            modal.style.display = "none";
            const ifr = modal.querySelector("iframe");
            if (ifr) ifr.src = "about:blank";
          });
          modal.addEventListener("click", (e) => {
            if (e.target === modal) {
              modal.style.display = "none";
              const ifr = modal.querySelector("iframe");
              if (ifr) ifr.src = "about:blank";
            }
          });
        } else {
          const ifr = modal.querySelector("iframe");
          if (ifr && ifr.src !== new URL("youtube.html", location.href).href) {
            ifr.src = "youtube.html";
          }
          modal.style.display = "flex";
        }
      });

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


