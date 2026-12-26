(() => {
  const DATA_URL = "games.json";

  const PLATFORM_LABELS = {
    ps4: "PS4",
    wii: "Wii",
    wiiware: "WiiWare",
    gamecube: "GameCube",
  };

  const PLATFORM_SHORT = {
    ps4: "PS4",
    wii: "Wii",
    wiiware: "WiiWare",
    gamecube: "GC",
  };

  const INPUT_LABELS = {
    wiimote: "Wii Remote",
    nunchuk: "Nunchuk",
    gamecube: "GameCube Controller",
    classiccontroller: "Classic Controller",
    motionplus: "Wii MotionPlus",
    zapper: "Wii Zapper",
    keyboard: "USB Keyboard",
    microphone: "Microphone",
    mii: "Mii Support",
    wiispeak: "Wii Speak",
  };

  const WRAP_SCAN_TYPES = new Set(["wii", "gamecube"]);

  const state = {
    allGames: [],
    filteredGames: [],
    platform: "all",
    status: "all",
    genre: "all",
    region: "all",
    backup: "all",
    query: "",
    sort: "name-asc",
    source: DATA_URL,
    modalIndex: -1,
    modalFrontCrop: false,
  };

  const els = {
    grid: document.getElementById("gamesGrid"),
    platformFilters: document.getElementById("platformFilters"),
    search: document.getElementById("searchInput"),
    sort: document.getElementById("sortSelect"),
    statusFilter: document.getElementById("statusFilter"),
    genreFilter: document.getElementById("genreFilter"),
    regionFilter: document.getElementById("regionFilter"),
    backupFilter: document.getElementById("backupFilter"),
    resetBtn: document.getElementById("resetFiltersBtn"),
    count: document.getElementById("resultCount"),
    status: document.getElementById("statusMessage"),
    fileInput: document.getElementById("jsonFileInput"),
    sourceLabel: document.getElementById("sourceLabel"),
    modal: document.getElementById("gameModal"),
    modalClose: document.getElementById("modalCloseBtn"),
    modalPrev: document.getElementById("modalPrevBtn"),
    modalNext: document.getElementById("modalNextBtn"),
    modalMedia: document.getElementById("modalMedia"),
    modalMediaBg: document.getElementById("modalMediaBg"),
    modalImage: document.getElementById("modalImage"),
    scanToggle: document.getElementById("scanToggleBtn"),
    modalBadges: document.getElementById("modalBadges"),
    modalTitle: document.getElementById("modalTitle"),
    modalAltName: document.getElementById("modalAltName"),
    modalByline: document.getElementById("modalByline"),
    modalCommentWrap: document.getElementById("modalCommentWrap"),
    modalComment: document.getElementById("modalComment"),
    modalDescription: document.getElementById("modalDescription"),
    modalMetaGrid: document.getElementById("modalMetaGrid"),
    modalInputsWrap: document.getElementById("modalInputsWrap"),
    modalInputs: document.getElementById("modalInputs"),
    modalGenresWrap: document.getElementById("modalGenresWrap"),
    modalGenres: document.getElementById("modalGenres"),
    modalDlcsWrap: document.getElementById("modalDlcsWrap"),
    modalDlcs: document.getElementById("modalDlcs"),
  };

  let lastFocusedCard = null;

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    const mb = bytes / (1024 * 1024);
    if (mb < 1024) return `${mb.toFixed(0)} MB`;
    const gb = mb / 1024;
    if (gb < 1024) return `${gb.toFixed(gb >= 100 ? 0 : 1)} GB`;
    const tb = gb / 1024;
    return `${tb.toFixed(2)} TB`;
  }

  function formatGenre(raw) {
    return raw
      .split(" ")
      .map((word) => {
        const lower = word.toLowerCase();
        if (lower === "rpg" || lower === "jrpg" || lower === "fps" || lower === "2d" || lower === "3d") {
          return lower.toUpperCase();
        }
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      })
      .join(" ");
  }

  function splitCsv(value) {
    if (Array.isArray(value)) {
      return value.map((item) => String(item).trim()).filter(Boolean);
    }
    if (typeof value === "string" && value.trim()) {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  }

  function createFallbackCover(title, typeLabel) {
    const label = (title || "Game").slice(0, 24);
    const sub = (typeLabel || "GAME").toUpperCase();
    const esc = (s) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#192338" />
            <stop offset="100%" stop-color="#0e1420" />
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#g)" />
        <text x="200" y="192" text-anchor="middle" fill="#eef2f7" font-family="Segoe UI, system-ui, sans-serif" font-size="24" font-weight="700">${esc(label)}</text>
        <text x="200" y="226" text-anchor="middle" fill="#38bdf8" font-family="Segoe UI, system-ui, sans-serif" font-size="13" font-weight="700" letter-spacing="2">${esc(sub)}</text>
      </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function normalizeGame(raw, index) {
    const id = String(raw.id ?? `game-${index}`).trim();
    const type = String(raw.type ?? "unknown").trim().toLowerCase();
    const name = String(raw.name ?? raw.title ?? id).trim();
    const altName = raw.altName ? String(raw.altName).trim() : "";
    const date = raw.date ? String(raw.date).trim() : "";
    const yearMatch = date.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : null;
    const size = Number.isFinite(Number(raw.size)) ? Number(raw.size) : 0;
    const genres = splitCsv(raw.genre).map((g) => g.toLowerCase());
    const dlcs = splitCsv(raw.dlcs);
    const inputs = [];
    if (raw.inputs && typeof raw.inputs === "object") {
      Object.entries(raw.inputs).forEach(([key, val]) => {
        if (val === true) {
          inputs.push(INPUT_LABELS[key.toLowerCase()] ?? key);
        }
      });
    }

    return {
      index,
      id,
      type,
      platformLabel: PLATFORM_LABELS[type] ?? type.toUpperCase(),
      platformShort: PLATFORM_SHORT[type] ?? type.toUpperCase(),
      image: `gallery/${encodeURIComponent(type)}/${encodeURIComponent(id)}.webp`,
      name,
      altName: altName && altName !== name ? altName : "",
      date,
      year,
      region: raw.region ? String(raw.region).trim() : "",
      backup: raw.backup ? String(raw.backup).trim() : "",
      size,
      sizeLabel: formatBytes(size),
      genres,
      dlcs,
      inputs,
      playing: Boolean(raw.playing),
      completed: Boolean(raw.completed),
      owner: raw.owner === true,
      version: raw.version ? String(raw.version).trim() : "",
      latestUpdate: raw.latestUpdate ? String(raw.latestUpdate).trim() : "",
      comment: raw.comment ? String(raw.comment).trim() : "",
      description: raw.description ? String(raw.description) : "",
    };
  }

  function renderDescriptionSafely(container, rawText) {
    container.innerHTML = "";
    const text = (rawText || "").trim();
    if (!text) {
      const p = document.createElement("p");
      p.textContent = "No description available.";
      container.appendChild(p);
      return;
    }

    // Split safely on HTML <br> tags or blank lines without using innerHTML
    const normalized = text
      .replace(/<\s*br\s*\/?\s*>/gi, "\n")
      .replace(/\r\n/g, "\n");
    const paragraphs = normalized
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter(Boolean);

    paragraphs.forEach((para) => {
      const p = document.createElement("p");
      const lines = para.split("\n");
      lines.forEach((line, idx) => {
        if (idx > 0) p.appendChild(document.createElement("br"));
        p.appendChild(document.createTextNode(line.trim()));
      });
      container.appendChild(p);
    });
  }

  function createChip(text, extraClass = "") {
    const span = document.createElement("span");
    span.className = extraClass ? `chip ${extraClass}` : "chip";
    span.textContent = text;
    return span;
  }

  function populateSelect(selectEl, defaultLabel, values, formatFn = (v) => v) {
    const prev = selectEl.value;
    selectEl.innerHTML = "";
    const optAll = document.createElement("option");
    optAll.value = "all";
    optAll.textContent = defaultLabel;
    selectEl.appendChild(optAll);

    values.forEach((value) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = formatFn(value);
      selectEl.appendChild(opt);
    });

    selectEl.value = values.includes(prev) ? prev : "all";
  }

  function buildFilters() {
    const platformCounts = new Map();
    const genreCounts = new Map();
    const regions = new Set();
    const backups = new Set();

    state.allGames.forEach((g) => {
      platformCounts.set(g.type, (platformCounts.get(g.type) || 0) + 1);
      g.genres.forEach((genre) => {
        genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
      });
      if (g.region) regions.add(g.region);
      if (g.backup) backups.add(g.backup);
    });

    const orderedPlatforms = ["ps4", "wii", "wiiware", "gamecube"].filter((p) =>
      platformCounts.has(p)
    );
    platformCounts.forEach((_, p) => {
      if (!orderedPlatforms.includes(p)) orderedPlatforms.push(p);
    });

    els.platformFilters.innerHTML = "";
    const items = [
      { id: "all", label: "All", count: state.allGames.length },
      ...orderedPlatforms.map((type) => ({
        id: type,
        label: PLATFORM_LABELS[type] ?? type.toUpperCase(),
        count: platformCounts.get(type),
      })),
    ];

    items.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = item.id === state.platform ? "filter-pill is-active" : "filter-pill";
      btn.setAttribute("aria-pressed", String(item.id === state.platform));

      if (item.id !== "all") {
        const dot = document.createElement("span");
        dot.className = `pill-dot pill-dot-${item.id}`;
        btn.appendChild(dot);
      }

      const nameSpan = document.createElement("span");
      nameSpan.textContent = item.label;
      btn.appendChild(nameSpan);

      const countSpan = document.createElement("span");
      countSpan.className = "pill-count";
      countSpan.textContent = String(item.count);
      btn.appendChild(countSpan);

      btn.addEventListener("click", () => {
        state.platform = item.id;
        buildFilters();
        renderGrid();
      });

      els.platformFilters.appendChild(btn);
    });

    const sortedGenres = Array.from(genreCounts.keys()).sort((a, b) => a.localeCompare(b));
    populateSelect(
      els.genreFilter,
      "Genre: All",
      sortedGenres,
      (g) => `${formatGenre(g)} (${genreCounts.get(g)})`
    );
    populateSelect(
      els.regionFilter,
      "Region: All",
      Array.from(regions).sort((a, b) => a.localeCompare(b))
    );
    populateSelect(
      els.backupFilter,
      "Backup: All",
      Array.from(backups).sort((a, b) => a.localeCompare(b))
    );
  }

  function hasActiveFilters() {
    return (
      state.platform !== "all" ||
      state.status !== "all" ||
      state.genre !== "all" ||
      state.region !== "all" ||
      state.backup !== "all" ||
      state.query.trim() !== ""
    );
  }

  function resetAllFilters() {
    state.platform = "all";
    state.status = "all";
    state.genre = "all";
    state.region = "all";
    state.backup = "all";
    state.query = "";
    els.search.value = "";
    els.statusFilter.value = "all";
    els.genreFilter.value = "all";
    els.regionFilter.value = "all";
    els.backupFilter.value = "all";
    buildFilters();
    renderGrid();
  }

  function computeFilteredGames() {
    const q = state.query.trim().toLowerCase();

    const filtered = state.allGames.filter((g) => {
      if (state.platform !== "all" && g.type !== state.platform) return false;
      if (state.genre !== "all" && !g.genres.includes(state.genre)) return false;
      if (state.region !== "all" && g.region !== state.region) return false;
      if (state.backup !== "all" && g.backup !== state.backup) return false;

      switch (state.status) {
        case "playing":
          if (!g.playing) return false;
          break;
        case "completed":
          if (!g.completed) return false;
          break;
        case "owned":
          if (!g.owner) return false;
          break;
        case "backlog":
          if (g.playing || g.completed) return false;
          break;
        case "notes":
          if (!g.comment) return false;
          break;
        case "dlc":
          if (g.dlcs.length === 0) return false;
          break;
        default:
          break;
      }

      if (!q) return true;
      const haystack = [
        g.name,
        g.altName,
        g.id,
        g.platformLabel,
        g.region,
        g.backup,
        g.comment,
        ...g.genres,
        ...g.dlcs,
        ...g.inputs,
        g.year ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    filtered.sort((a, b) => {
      switch (state.sort) {
        case "name-desc":
          return b.name.localeCompare(a.name);
        case "date-desc":
          return (b.date || "0000").localeCompare(a.date || "0000") || a.name.localeCompare(b.name);
        case "date-asc":
          return (a.date || "9999").localeCompare(b.date || "9999") || a.name.localeCompare(b.name);
        case "size-desc":
          return b.size - a.size || a.name.localeCompare(b.name);
        case "size-asc":
          return a.size - b.size || a.name.localeCompare(b.name);
        case "status": {
          const score = (x) => (x.playing ? 2 : x.completed ? 1 : 0);
          return score(b) - score(a) || a.name.localeCompare(b.name);
        }
        case "type":
          return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
        case "name-asc":
        default:
          return a.name.localeCompare(b.name);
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

  function createGameCard(game, listIndex) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "game-card";
    btn.setAttribute("aria-label", `View details for ${game.name} (${game.platformLabel})`);

    const media = document.createElement("div");
    media.className = `card-media card-media-${game.type}`;
    const fallback = createFallbackCover(game.name, game.platformLabel);

    if (game.type === "wiiware") {
      const bg = document.createElement("img");
      bg.className = "card-media-bg";
      bg.src = game.image;
      bg.alt = "";
      bg.loading = "lazy";
      bg.decoding = "async";
      bg.onerror = () => bg.remove();
      media.appendChild(bg);

      const img = document.createElement("img");
      img.className = "card-cover-img";
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = `${game.name} cover`;
      img.onerror = () => {
        img.onerror = null;
        img.src = fallback;
      };
      img.src = game.image;
      media.appendChild(img);
    } else if (WRAP_SCAN_TYPES.has(game.type)) {
      const bg = document.createElement("img");
      bg.className = "card-media-bg";
      bg.src = game.image;
      bg.alt = "";
      bg.loading = "lazy";
      bg.decoding = "async";
      bg.onerror = () => bg.remove();
      media.appendChild(bg);

      const cropWrap = document.createElement("div");
      cropWrap.className = "cover-front-crop";
      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = `${game.name} front cover`;
      img.onerror = () => {
        img.onerror = null;
        img.src = fallback;
      };
      img.src = game.image;
      cropWrap.appendChild(img);
      media.appendChild(cropWrap);
    } else {
      const img = document.createElement("img");
      img.className = "card-cover-img";
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = `${game.name} cover`;
      img.onerror = () => {
        img.onerror = null;
        img.src = fallback;
      };
      img.src = game.image;
      media.appendChild(img);
    }

    const platformBadge = document.createElement("span");
    platformBadge.className = `platform-badge platform-badge-${game.type}`;
    platformBadge.textContent = game.platformShort;
    media.appendChild(platformBadge);

    if (game.playing) {
      const sb = document.createElement("span");
      sb.className = "status-badge status-badge-playing";
      sb.textContent = "Playing";
      media.appendChild(sb);
    } else if (game.completed) {
      const sb = document.createElement("span");
      sb.className = "status-badge status-badge-completed";
      sb.textContent = "Completed";
      media.appendChild(sb);
    }

    if (game.year || game.region) {
      const strip = document.createElement("div");
      strip.className = "card-bottom-strip";
      if (game.year) {
        const y = document.createElement("span");
        y.className = "micro-badge";
        y.textContent = String(game.year);
        strip.appendChild(y);
      } else {
        strip.appendChild(document.createElement("span"));
      }
      if (game.region) {
        const r = document.createElement("span");
        r.className = "micro-badge";
        r.textContent = game.region;
        strip.appendChild(r);
      }
      media.appendChild(strip);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("h2");
    title.className = "card-title";
    title.textContent = game.name;
    body.appendChild(title);

    const metaParts = [];
    if (game.sizeLabel) metaParts.push(game.sizeLabel);
    if (game.backup) metaParts.push(game.backup);
    if (metaParts.length) {
      const metaLine = document.createElement("p");
      metaLine.className = "card-meta-line";
      metaLine.textContent = metaParts.join(" · ");
      body.appendChild(metaLine);
    }

    const pills = document.createElement("div");
    pills.className = "pill-row";
    game.genres.slice(0, 2).forEach((g) => pills.appendChild(createChip(formatGenre(g), "chip-genre")));
    if (game.dlcs.length > 0) {
      pills.appendChild(createChip(game.dlcs.length === 1 ? "DLC" : `${game.dlcs.length} DLCs`, "chip-dlc"));
    }
    if (pills.children.length) body.appendChild(pills);

    const footer = document.createElement("div");
    footer.className = "card-footer";
    const idSpan = document.createElement("span");
    idSpan.className = "card-id";
    idSpan.textContent = game.id;
    footer.appendChild(idSpan);

    const flags = document.createElement("span");
    flags.className = "card-icons";
    const tags = [];
    if (game.owner) tags.push("Owned");
    if (game.comment) tags.push("Note");
    flags.textContent = tags.join(" · ");
    footer.appendChild(flags);

    body.appendChild(footer);
    btn.append(media, body);
    btn.addEventListener("click", () => openModal(listIndex, btn));
    return btn;
  }

  function renderGrid() {
    const games = computeFilteredGames();
    state.filteredGames = games;

    els.grid.innerHTML = "";
    els.sourceLabel.textContent = `Source: ${state.source}`;
    els.resetBtn.hidden = !hasActiveFilters();

    const total = state.allGames.length;
    if (total === 0) {
      els.count.textContent = "0 games";
      return;
    }

    const totalBytes = games.reduce((sum, g) => sum + g.size, 0);
    const sizeText = totalBytes > 0 ? ` · ${formatBytes(totalBytes)}` : "";
    els.count.textContent =
      games.length === total
        ? `${total} games${sizeText}`
        : `${games.length} of ${total}${sizeText}`;

    if (games.length === 0) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn btn-primary";
      clearBtn.textContent = "Reset filters";
      clearBtn.addEventListener("click", resetAllFilters);
      showStatus(
        "No matching games",
        ["Try widening your search query or clearing one of the active filters."],
        [clearBtn]
      );
      return;
    }

    hideStatus();
    const frag = document.createDocumentFragment();
    games.forEach((game, idx) => frag.appendChild(createGameCard(game, idx)));
    els.grid.appendChild(frag);
  }

  function updateModalScanMode(isWrapScan) {
    if (!isWrapScan) {
      els.modalMedia.classList.remove("is-front-crop");
      els.scanToggle.hidden = true;
      return;
    }
    els.scanToggle.hidden = false;
    els.modalMedia.classList.toggle("is-front-crop", state.modalFrontCrop);
    els.scanToggle.textContent = state.modalFrontCrop ? "View full box scan" : "View front cover";
  }

  function renderModalContent(index) {
    const game = state.filteredGames[index];
    if (!game) return;
    state.modalIndex = index;

    const fallback = createFallbackCover(game.name, game.platformLabel);
    const isWrapScan = WRAP_SCAN_TYPES.has(game.type);
    state.modalFrontCrop = false;
    updateModalScanMode(isWrapScan);

    els.modalMediaBg.onerror = () => {
      els.modalMediaBg.hidden = true;
    };
    els.modalMediaBg.hidden = false;
    els.modalMediaBg.src = game.image;

    els.modalImage.onerror = () => {
      els.modalImage.onerror = null;
      els.modalImage.src = fallback;
    };
    els.modalImage.src = game.image;
    els.modalImage.alt = `${game.name} cover art`;

    els.modalPrev.disabled = index <= 0;
    els.modalNext.disabled = index >= state.filteredGames.length - 1;

    els.modalBadges.innerHTML = "";
    const pBadge = createChip(game.platformLabel, `platform-badge-${game.type}`);
    pBadge.style.borderWidth = "1px";
    els.modalBadges.appendChild(pBadge);
    if (game.region) els.modalBadges.appendChild(createChip(game.region));
    if (game.playing) els.modalBadges.appendChild(createChip("Playing", "chip-playing"));
    if (game.completed) els.modalBadges.appendChild(createChip("Completed", "chip-completed"));
    if (game.owner) els.modalBadges.appendChild(createChip("Owned", "chip-owned"));

    els.modalTitle.textContent = game.name;
    if (game.altName) {
      els.modalAltName.textContent = `Also listed as: ${game.altName}`;
      els.modalAltName.hidden = false;
    } else {
      els.modalAltName.hidden = true;
    }

    const bylineParts = [game.id];
    if (game.date) bylineParts.push(game.date);
    if (game.sizeLabel) bylineParts.push(game.sizeLabel);
    els.modalByline.textContent = bylineParts.join(" · ");

    if (game.comment) {
      els.modalComment.textContent = game.comment;
      els.modalCommentWrap.hidden = false;
    } else {
      els.modalCommentWrap.hidden = true;
    }

    renderDescriptionSafely(els.modalDescription, game.description);

    const metaEntries = [
      ["Game ID", game.id],
      ["Platform", game.platformLabel],
      ["Release Date", game.date || "Unknown"],
      ["Region", game.region],
      ["Size", game.sizeLabel],
      ["Backup", game.backup],
      ["Version", game.version],
      ["Latest Update", game.latestUpdate],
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

    els.modalInputs.innerHTML = "";
    if (game.inputs.length) {
      game.inputs.forEach((inp) => els.modalInputs.appendChild(createChip(inp)));
      els.modalInputsWrap.hidden = false;
    } else {
      els.modalInputsWrap.hidden = true;
    }

    els.modalGenres.innerHTML = "";
    if (game.genres.length) {
      game.genres.forEach((g) => els.modalGenres.appendChild(createChip(formatGenre(g), "chip-genre")));
      els.modalGenresWrap.hidden = false;
    } else {
      els.modalGenresWrap.hidden = true;
    }

    els.modalDlcs.innerHTML = "";
    if (game.dlcs.length) {
      game.dlcs.forEach((d) => els.modalDlcs.appendChild(createChip(d, "chip-dlc")));
      els.modalDlcsWrap.hidden = false;
    } else {
      els.modalDlcsWrap.hidden = true;
    }
  }

  function openModal(index, triggerEl) {
    lastFocusedCard = triggerEl || null;
    renderModalContent(index);
    if (!els.modal.open) {
      if (typeof els.modal.showModal === "function") {
        els.modal.showModal();
      } else {
        els.modal.setAttribute("open", "");
      }
      els.modalClose.focus();
    }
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

  function applyPayload(payload, sourceName) {
    const list = Array.isArray(payload)
      ? payload
      : payload && Array.isArray(payload.games)
        ? payload.games
        : null;
    if (!list) {
      throw new Error('Expected games.json to contain a JSON array or an object with a "games" array.');
    }
    state.allGames = list.map((item, idx) => normalizeGame(item, idx));
    state.source = sourceName;
    buildFilters();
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
      state.filteredGames = [];
      els.grid.innerHTML = "";
      els.platformFilters.innerHTML = "";
      els.count.textContent = "Unavailable";

      const tip = document.createElement("span");
      tip.append("Serve ");
      const folder = document.createElement("code");
      folder.textContent = "ver2";
      tip.append(folder, " over HTTP so the browser can fetch ");
      const file = document.createElement("code");
      file.textContent = "games.json";
      tip.append(file, ", or select the file directly below (images in ");
      const gal = document.createElement("code");
      gal.textContent = "gallery/";
      tip.append(gal, " will still load automatically).");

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

  // Events
  els.search.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderGrid();
  });

  els.sort.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderGrid();
  });

  els.statusFilter.addEventListener("change", (e) => {
    state.status = e.target.value;
    renderGrid();
  });

  els.genreFilter.addEventListener("change", (e) => {
    state.genre = e.target.value;
    renderGrid();
  });

  els.regionFilter.addEventListener("change", (e) => {
    state.region = e.target.value;
    renderGrid();
  });

  els.backupFilter.addEventListener("change", (e) => {
    state.backup = e.target.value;
    renderGrid();
  });

  els.resetBtn.addEventListener("click", resetAllFilters);

  els.fileInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyPayload(JSON.parse(text), file.name);
    } catch (err) {
      showStatus("Invalid JSON file", [
        err.message || "Please choose a valid games.json file.",
      ]);
    } finally {
      e.target.value = "";
    }
  });

  els.modalClose.addEventListener("click", closeModal);
  els.modalPrev.addEventListener("click", () => {
    if (state.modalIndex > 0) renderModalContent(state.modalIndex - 1);
  });
  els.modalNext.addEventListener("click", () => {
    if (state.modalIndex < state.filteredGames.length - 1) {
      renderModalContent(state.modalIndex + 1);
    }
  });
  els.scanToggle.addEventListener("click", () => {
    const game = state.filteredGames[state.modalIndex];
    if (!game) return;
    state.modalFrontCrop = !state.modalFrontCrop;
    updateModalScanMode(WRAP_SCAN_TYPES.has(game.type));
  });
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
    if (els.modal.open) {
      if (e.key === "ArrowLeft" && state.modalIndex > 0) {
        e.preventDefault();
        renderModalContent(state.modalIndex - 1);
      } else if (e.key === "ArrowRight" && state.modalIndex < state.filteredGames.length - 1) {
        e.preventDefault();
        renderModalContent(state.modalIndex + 1);
      }
      return;
    }

    if (
      e.key === "/" &&
      document.activeElement !== els.search &&
      !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")
    ) {
      e.preventDefault();
      els.search.focus();
    }
  });

  loadGames();
})();
