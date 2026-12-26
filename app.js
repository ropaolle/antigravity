(() => {
  const DATA_URL = "games.json";

  const state = {
    allGames: [],
    activeGenre: "All",
    query: "",
    sort: "default",
    source: DATA_URL,
  };

  const els = {
    grid: document.getElementById("gamesGrid"),
    filters: document.getElementById("genreFilters"),
    search: document.getElementById("searchInput"),
    sort: document.getElementById("sortSelect"),
    count: document.getElementById("resultCount"),
    status: document.getElementById("statusMessage"),
    fileInput: document.getElementById("jsonFileInput"),
    sourceLabel: document.getElementById("sourceLabel"),
    modal: document.getElementById("gameModal"),
    modalClose: document.getElementById("modalCloseBtn"),
    modalImage: document.getElementById("modalImage"),
    modalRating: document.getElementById("modalRating"),
    modalGenres: document.getElementById("modalGenres"),
    modalTitle: document.getElementById("modalTitle"),
    modalByline: document.getElementById("modalByline"),
    modalDescription: document.getElementById("modalDescription"),
    modalMetaGrid: document.getElementById("modalMetaGrid"),
    modalTagsWrap: document.getElementById("modalTagsWrap"),
    modalTags: document.getElementById("modalTags"),
  };

  let lastFocusedCard = null;

  function toArray(value) {
    if (Array.isArray(value)) {
      return value.map((item) => String(item).trim()).filter(Boolean);
    }
    if (typeof value === "string" && value.trim()) {
      return [value.trim()];
    }
    return [];
  }

  function safeImageUrl(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) return trimmed;
    if (/^[a-z]+:/i.test(trimmed)) return "";
    return trimmed;
  }

  function createFallbackCover(title, genre) {
    const label = (title || "Game").slice(0, 28);
    const sub = (genre || "Library").toUpperCase().slice(0, 22);
    const palettes = [
      ["#16213e", "#0f3460", "#38bdf8"],
      ["#1f1b2e", "#3b2354", "#c084fc"],
      ["#112a2e", "#1d4d4f", "#2dd4bf"],
      ["#2d1b1e", "#4a252a", "#fb7185"],
      ["#1d241c", "#2d402a", "#86efac"],
    ];
    let hash = 0;
    for (let i = 0; i < label.length; i += 1) {
      hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
    }
    const [c1, c2, accent] = palettes[hash % palettes.length];
    const esc = (s) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}" />
            <stop offset="100%" stop-color="${c2}" />
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill="url(#g)" />
        <circle cx="520" cy="80" r="140" fill="${accent}" opacity="0.14" />
        <circle cx="110" cy="310" r="110" fill="${accent}" opacity="0.1" />
        <text x="48" y="176" fill="#eef2f7" font-family="Segoe UI, system-ui, sans-serif" font-size="34" font-weight="700">${esc(label)}</text>
        <text x="48" y="212" fill="${accent}" font-family="Segoe UI, system-ui, sans-serif" font-size="14" font-weight="700" letter-spacing="2.4">${esc(sub)}</text>
      </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function normalizeGame(raw, index) {
    const title = String(raw.title ?? raw.name ?? `Untitled Game ${index + 1}`).trim();
    const genres = toArray(raw.genres ?? raw.genre);
    const platforms = toArray(raw.platforms ?? raw.platform);
    const tags = toArray(raw.tags);
    const yearRaw = raw.releaseYear ?? raw.year ?? raw.releaseDate;
    const yearMatch = yearRaw != null ? String(yearRaw).match(/\d{4}/) : null;
    const releaseYear = yearMatch ? Number(yearMatch[0]) : null;
    const ratingRaw = Number(raw.rating ?? raw.score);
    const rating = Number.isFinite(ratingRaw) && ratingRaw > 0 ? ratingRaw : null;

    return {
      index,
      id: String(raw.id ?? `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}`),
      title,
      image: safeImageUrl(raw.image ?? raw.cover ?? raw.thumbnail ?? ""),
      genres: genres.length ? genres : ["General"],
      platforms,
      releaseYear,
      rating,
      developer: raw.developer ? String(raw.developer).trim() : "",
      publisher: raw.publisher ? String(raw.publisher).trim() : "",
      players: raw.players ? String(raw.players).trim() : "",
      playtime: raw.playtime ? String(raw.playtime).trim() : "",
      price: raw.price != null ? String(raw.price).trim() : "",
      tags,
      description: raw.description
        ? String(raw.description).trim()
        : raw.summary
          ? String(raw.summary).trim()
          : "No description provided.",
    };
  }

  function extractGameList(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.games)) return payload.games;
    throw new Error("Expected games.json to contain a JSON array or an object with a \"games\" array.");
  }

  function starIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "12");
    svg.setAttribute("height", "12");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      "M12 2.4l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.29l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"
    );
    svg.appendChild(path);
    return svg;
  }

  function formatRating(rating) {
    return Number.isInteger(rating) ? `${rating}.0` : rating.toFixed(1);
  }

  function createChip(text, extraClass = "") {
    const span = document.createElement("span");
    span.className = extraClass ? `chip ${extraClass}` : "chip";
    span.textContent = text;
    return span;
  }

  function setImageWithFallback(img, src, title, genre) {
    const fallback = createFallbackCover(title, genre);
    img.onerror = () => {
      img.onerror = null;
      img.src = fallback;
    };
    img.src = src || fallback;
    img.alt = `${title} cover art`;
  }

  function renderFilters() {
    const genreSet = new Set();
    state.allGames.forEach((g) => g.genres.forEach((genre) => genreSet.add(genre)));
    const genres = ["All", ...Array.from(genreSet).sort((a, b) => a.localeCompare(b))];

    if (!genres.includes(state.activeGenre)) {
      state.activeGenre = "All";
    }

    els.filters.innerHTML = "";
    genres.forEach((genre) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = genre === state.activeGenre ? "filter-pill is-active" : "filter-pill";
      btn.textContent = genre;
      btn.setAttribute("aria-pressed", String(genre === state.activeGenre));
      btn.addEventListener("click", () => {
        state.activeGenre = genre;
        renderFilters();
        renderGrid();
      });
      els.filters.appendChild(btn);
    });
  }

  function getFilteredGames() {
    const q = state.query.trim().toLowerCase();
    const filtered = state.allGames.filter((game) => {
      const matchesGenre =
        state.activeGenre === "All" || game.genres.includes(state.activeGenre);
      if (!matchesGenre) return false;
      if (!q) return true;
      const haystack = [
        game.title,
        game.description,
        game.developer,
        game.publisher,
        ...game.genres,
        ...game.platforms,
        ...game.tags,
        game.releaseYear ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    filtered.sort((a, b) => {
      switch (state.sort) {
        case "rating-desc":
          return (b.rating ?? -1) - (a.rating ?? -1) || a.title.localeCompare(b.title);
        case "year-desc":
          return (b.releaseYear ?? -1) - (a.releaseYear ?? -1) || a.title.localeCompare(b.title);
        case "year-asc":
          return (a.releaseYear ?? 9999) - (b.releaseYear ?? 9999) || a.title.localeCompare(b.title);
        case "title-asc":
          return a.title.localeCompare(b.title);
        default:
          return a.index - b.index;
      }
    });

    return filtered;
  }

  function showStatus(title, paragraphs, actions = []) {
    els.status.innerHTML = "";
    const h2 = document.createElement("h2");
    h2.textContent = title;
    els.status.appendChild(h2);

    paragraphs.forEach((pContent) => {
      const p = document.createElement("p");
      if (typeof pContent === "string") {
        p.textContent = pContent;
      } else {
        p.appendChild(pContent);
      }
      els.status.appendChild(p);
    });

    if (actions.length) {
      const row = document.createElement("div");
      row.className = "status-actions";
      actions.forEach((action) => row.appendChild(action));
      els.status.appendChild(row);
    }

    els.status.hidden = false;
  }

  function hideStatus() {
    els.status.hidden = true;
    els.status.innerHTML = "";
  }

  function openModal(game, triggerEl) {
    lastFocusedCard = triggerEl || null;
    setImageWithFallback(els.modalImage, game.image, game.title, game.genres[0]);

    els.modalRating.innerHTML = "";
    if (game.rating != null) {
      els.modalRating.hidden = false;
      els.modalRating.appendChild(starIcon());
      const score = document.createElement("span");
      score.textContent = `${formatRating(game.rating)} / 5`;
      els.modalRating.appendChild(score);
    } else {
      els.modalRating.hidden = true;
    }

    els.modalGenres.innerHTML = "";
    game.genres.forEach((g) => els.modalGenres.appendChild(createChip(g, "chip-genre")));

    els.modalTitle.textContent = game.title;

    const bylineParts = [];
    if (game.developer) bylineParts.push(game.developer);
    if (game.releaseYear) bylineParts.push(String(game.releaseYear));
    if (game.price) bylineParts.push(game.price);
    els.modalByline.textContent = bylineParts.join(" · ");
    els.modalByline.hidden = bylineParts.length === 0;

    els.modalDescription.textContent = game.description;

    const metaEntries = [
      ["Developer", game.developer],
      ["Publisher", game.publisher],
      ["Released", game.releaseYear ? String(game.releaseYear) : ""],
      ["Platforms", game.platforms.join(", ")],
      ["Players", game.players],
      ["Playtime", game.playtime],
      ["Price", game.price],
    ].filter(([, val]) => Boolean(val));

    els.modalMetaGrid.innerHTML = "";
    metaEntries.forEach(([label, val]) => {
      const box = document.createElement("div");
      box.className = "meta-item";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = val;
      box.append(dt, dd);
      els.modalMetaGrid.appendChild(box);
    });
    els.modalMetaGrid.hidden = metaEntries.length === 0;

    els.modalTags.innerHTML = "";
    if (game.tags.length) {
      game.tags.forEach((tag) => els.modalTags.appendChild(createChip(tag)));
      els.modalTagsWrap.hidden = false;
    } else {
      els.modalTagsWrap.hidden = true;
    }

    if (typeof els.modal.showModal === "function") {
      els.modal.showModal();
    } else {
      els.modal.setAttribute("open", "");
    }
    els.modalClose.focus();
  }

  function closeModal() {
    if (els.modal.open) {
      if (typeof els.modal.close === "function") {
        els.modal.close();
      } else {
        els.modal.removeAttribute("open");
      }
    }
  }

  function createGameCard(game) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "game-card";
    btn.setAttribute("aria-label", `View details for ${game.title}`);

    const media = document.createElement("div");
    media.className = "card-media";

    const img = document.createElement("img");
    img.loading = "lazy";
    setImageWithFallback(img, game.image, game.title, game.genres[0]);
    media.appendChild(img);

    if (game.rating != null) {
      const badge = document.createElement("span");
      badge.className = "rating-badge";
      badge.appendChild(starIcon());
      const score = document.createElement("span");
      score.textContent = formatRating(game.rating);
      badge.appendChild(score);
      media.appendChild(badge);
    }

    if (game.releaseYear) {
      const year = document.createElement("span");
      year.className = "year-badge";
      year.textContent = String(game.releaseYear);
      media.appendChild(year);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const titleRow = document.createElement("div");
    titleRow.className = "card-title-row";
    const title = document.createElement("h2");
    title.className = "card-title";
    title.textContent = game.title;
    titleRow.appendChild(title);

    if (game.price) {
      const price = document.createElement("span");
      price.className = "card-price";
      price.textContent = game.price;
      titleRow.appendChild(price);
    }
    body.appendChild(titleRow);

    if (game.developer) {
      const studio = document.createElement("p");
      studio.className = "card-studio";
      studio.textContent = game.developer;
      body.appendChild(studio);
    }

    const pillRow = document.createElement("div");
    pillRow.className = "pill-row";
    game.genres.slice(0, 2).forEach((g) => pillRow.appendChild(createChip(g, "chip-genre")));
    game.tags.slice(0, 2).forEach((t) => pillRow.appendChild(createChip(t)));
    body.appendChild(pillRow);

    const desc = document.createElement("p");
    desc.className = "card-description";
    desc.textContent = game.description;
    body.appendChild(desc);

    const footer = document.createElement("div");
    footer.className = "card-footer";
    const platforms = document.createElement("span");
    platforms.className = "card-platforms";
    platforms.textContent = game.platforms.length ? game.platforms.join(" · ") : "Details available";
    const cta = document.createElement("span");
    cta.className = "card-cta";
    cta.textContent = "Details →";
    footer.append(platforms, cta);
    body.appendChild(footer);

    btn.append(media, body);
    btn.addEventListener("click", () => openModal(game, btn));
    return btn;
  }

  function renderGrid() {
    const games = getFilteredGames();
    const total = state.allGames.length;
    els.grid.innerHTML = "";
    els.sourceLabel.textContent = `Source: ${state.source}`;

    if (total === 0) {
      els.count.textContent = "0 games";
      return;
    }

    els.count.textContent =
      games.length === total
        ? `${total} ${total === 1 ? "game" : "games"}`
        : `${games.length} of ${total} games`;

    if (games.length === 0) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn btn-primary";
      clearBtn.textContent = "Reset filters";
      clearBtn.addEventListener("click", () => {
        state.activeGenre = "All";
        state.query = "";
        els.search.value = "";
        renderFilters();
        renderGrid();
      });

      showStatus(
        "No matching games",
        ["Try a different search term or clear the active genre filter."],
        [clearBtn]
      );
      return;
    }

    hideStatus();
    const frag = document.createDocumentFragment();
    games.forEach((game) => frag.appendChild(createGameCard(game)));
    els.grid.appendChild(frag);
  }

  function applyPayload(payload, sourceName) {
    const list = extractGameList(payload);
    state.allGames = list.map((item, idx) => normalizeGame(item, idx));
    state.source = sourceName;
    renderFilters();
    if (state.allGames.length === 0) {
      els.grid.innerHTML = "";
      els.count.textContent = "0 games";
      els.sourceLabel.textContent = `Source: ${state.source}`;
      showStatus("Your library is empty", [
        "Add game entries to games.json and reload the page to see them appear here.",
      ]);
      return;
    }
    renderGrid();
  }

  async function loadGames() {
    // On file:// browsers block fetch("games.json") via CORS; use the local
    // games-data.js snapshot immediately so the library opens with zero clicks.
    if (window.location.protocol === "file:" && window.__GAMES_DATA__) {
      try {
        applyPayload(window.__GAMES_DATA__, `${DATA_URL} (local snapshot)`);
        return;
      } catch (snapshotErr) {
        // Fall through to normal error handling below
      }
    }

    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} while loading ${DATA_URL}`);
      }
      const payload = await response.json();
      applyPayload(payload, DATA_URL);
    } catch (err) {
      if (window.__GAMES_DATA__) {
        try {
          applyPayload(window.__GAMES_DATA__, `${DATA_URL} (local snapshot)`);
          return;
        } catch (snapshotErr) {
          // Fall through to normal error state
        }
      }

      state.allGames = [];
      els.grid.innerHTML = "";
      els.filters.innerHTML = "";
      els.count.textContent = "Unavailable";

      const tip = document.createElement("span");
      tip.append("Serve this folder over HTTP (for example, ");
      const cmd = document.createElement("code");
      cmd.textContent = "python -m http.server 8000";
      tip.append(cmd, ") so the browser can read ");
      const file = document.createElement("code");
      file.textContent = "games.json";
      tip.append(file, ", or pick the file directly below.");

      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn";
      retryBtn.textContent = "Retry";
      retryBtn.addEventListener("click", loadGames);

      const pickBtn = document.createElement("button");
      pickBtn.type = "button";
      pickBtn.className = "btn btn-primary";
      pickBtn.textContent = "Select games.json";
      pickBtn.addEventListener("click", () => els.fileInput.click());

      showStatus(
        "Couldn't load games.json",
        [err.message || "Browser security blocked loading the local JSON file.", tip],
        [pickBtn, retryBtn]
      );
    }
  }

  // Event listeners
  els.search.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderGrid();
  });

  els.sort.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderGrid();
  });

  els.fileInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      applyPayload(payload, file.name);
    } catch (err) {
      showStatus("Invalid JSON file", [
        err.message || "Please choose a valid games.json file containing an array of games.",
      ]);
    } finally {
      e.target.value = "";
    }
  });

  els.modalClose.addEventListener("click", closeModal);
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) closeModal();
  });
  els.modal.addEventListener("close", () => {
    if (lastFocusedCard && typeof lastFocusedCard.focus === "function") {
      lastFocusedCard.focus();
      lastFocusedCard = null;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (
      e.key === "/" &&
      document.activeElement !== els.search &&
      !els.modal.open &&
      !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")
    ) {
      e.preventDefault();
      els.search.focus();
    }
  });

  loadGames();
})();
