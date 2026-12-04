/* ==========================================================================
   CMS PRIVATO — gestione immagini delle pagine progetto
   --------------------------------------------------------------------------
   Viene caricato da script.js SOLO se nel browser è presente un token di accesso
   (salvato dalla pagina admin.html). I visitatori non scaricano questo file.

   Come funziona la sicurezza:
   - il sito è statico (GitHub Pages): non esiste un server proprio;
   - ogni modifica (upload, eliminazione, layout) diventa un commit nel repository
     tramite l'API di GitHub;
   - è GitHub, lato server, a verificare che il token abbia i permessi di scrittura
     sul repository: senza un token valido nessuna operazione è possibile,
     anche manipolando il codice del browser;
   - nessuna credenziale è scritta nel codice.
   ========================================================================== */

(() => {
  "use strict";

  const REPO = { owner: "Alepalee", repo: "portfolio", branch: "main" };
  const TOKEN_KEY = "cms-token";
  const API = "https://api.github.com";
  const MAX_SIDE = 2400; // lato massimo delle immagini ottimizzate (px)
  const TEXT_EXT = /\.(html|css|js)$/i; // file in cui cercare riferimenti prima di eliminare un'immagine

  const LAYOUTS = {
    full: "Intera",
    pair: "Coppia",
    center: "Centrata",
    grid: "Griglia",
  };
  const WIDTHS = ["", "100%", "90%", "80%", "70%", "60%", "56%", "50%", "40%"];
  const RATIOS = ["", "1 / 1", "4 / 5", "3 / 4", "2 / 3", "4 / 3", "3 / 2", "16 / 9", "21 / 9"];

  /* ---------- Token ---------- */
  const getToken = () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    } catch (error) {
      return null;
    }
  };

  const clearToken = () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      /* niente da fare */
    }
  };

  const token = getToken();
  if (!token) return;

  /* ---------- Utilità ---------- */
  const $ = (tag, attrs = {}, children = []) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === "class") el.className = value;
      else if (key === "text") el.textContent = value;
      else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else if (value !== undefined && value !== null && value !== false) el.setAttribute(key, value);
    });
    [].concat(children).forEach((child) => child && el.append(child));
    return el;
  };

  const escAttr = (value) =>
    String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const escRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const bytesToBase64 = (bytes) => {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  };

  const base64ToText = (b64) => {
    const binary = atob(b64.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8").decode(bytes);
  };

  // Stesso hash che Git usa per i file: serve a riconoscere immagini già presenti (niente duplicati)
  const gitBlobSha = async (bytes) => {
    const header = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const data = new Uint8Array(header.length + bytes.length);
    data.set(header);
    data.set(bytes, header.length);
    const hash = await crypto.subtle.digest("SHA-1", data);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const slugify = (name) =>
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "immagine";

  // Percorso nel repository a partire dall'attributo src (relativo alla radice del sito)
  const repoPath = (src) => {
    if (!src || /^(https?:|data:|blob:|\/\/)/.test(src)) return null;
    try {
      return decodeURIComponent(src.replace(/^\.\//, "").split(/[?#]/)[0]);
    } catch (error) {
      return src;
    }
  };

  const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");

  /* ---------- API GitHub ---------- */
  const gh = async (path, options = {}) => {
    const response = await fetch(`${API}${path}`, {
      method: options.method || "GET",
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (response.status === 401) {
      clearToken();
      throw new Error("Sessione non valida o scaduta: accedi di nuovo da admin.html.");
    }
    if (!response.ok) {
      let message = `${response.status}`;
      try {
        message = (await response.json()).message || message;
      } catch (error) {
        /* risposta senza JSON */
      }
      const error = new Error(`GitHub: ${message}`);
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  };

  const repoUrl = `/repos/${REPO.owner}/${REPO.repo}`;

  const readFile = async (path) => {
    const data = await gh(`${repoUrl}/contents/${encodePath(path)}?ref=${REPO.branch}`);
    return { text: base64ToText(data.content), sha: data.sha };
  };

  const listFolder = async (folder) => {
    try {
      const items = await gh(`${repoUrl}/contents/${encodePath(folder)}?ref=${REPO.branch}`);
      return Array.isArray(items) ? items.filter((item) => item.type === "file") : [];
    } catch (error) {
      if (error.status === 404) return [];
      throw error;
    }
  };

  /* ---------- Pagina corrente ---------- */
  const pageFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html");
  const gallery = document.querySelector(".project-gallery");
  const coverEl = document.querySelector(".project-cover");
  const isProjectPage = document.body.classList.contains("project-page") && gallery;

  if (!isProjectPage) return;

  const projectTitle = (document.querySelector(".works-title")?.getAttribute("aria-label") ||
    document.querySelector(".works-title")?.textContent ||
    document.title).trim();

  /* ---------- Stato ---------- */
  const state = {
    active: false,
    source: "",
    sha: "",
    rows: [],
    cover: null, // { src, file?, blobUrl? }
    originalSrcs: new Set(),
    selected: null, // { row, index }
    dirty: false,
    busy: false,
  };

  let ui = {};

  const markDirty = () => {
    state.dirty = true;
    updateToolbar();
  };

  /* ---------- Lettura del sorgente HTML ---------- */
  const parseSource = (html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const rows = [...doc.querySelectorAll(".project-gallery > .project-gallery-row")].map((row) => ({
      layout: (row.className.match(/project-gallery-row--([\w-]+)/) || [])[1] || "full",
      width: row.style.getPropertyValue("--row-width").trim(),
      images: [...row.querySelectorAll("img")].map((img) => ({
        src: img.getAttribute("src") || "",
        alt: img.getAttribute("alt") || "",
        ratio: img.style.aspectRatio || "",
        fit: img.style.objectFit || "",
        pos: img.style.objectPosition || "",
      })),
    }));
    const cover = doc.querySelector(".project-cover");
    return { rows, cover: cover ? { src: cover.getAttribute("src") || "" } : null };
  };

  const collectSrcs = () => {
    const srcs = new Set();
    state.rows.forEach((row) => row.images.forEach((img) => img.src && !img.file && srcs.add(img.src)));
    if (state.cover && state.cover.src && !state.cover.file) srcs.add(state.cover.src);
    return srcs;
  };

  // Cartella di destinazione proposta: quella più usata dalle immagini della pagina (copertina inclusa)
  const guessFolder = () => {
    const counts = new Map();
    const add = (src, weight = 1) => {
      const path = repoPath(src);
      if (!path || !path.startsWith("images/")) return;
      const folder = path.split("/").slice(0, -1).join("/");
      counts.set(folder, (counts.get(folder) || 0) + weight);
    };
    if (state.cover) add(state.cover.src, 2);
    state.rows.forEach((row) => row.images.forEach((img) => add(img.src)));
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return best && best[0] !== "images" ? best[0] : `images/${slugify(pageFile.replace(/\.html$/, ""))}`;
  };

  /* ---------- Generazione HTML pulito (quello che viene salvato) ---------- */
  const imageStyle = (img) => {
    const parts = [];
    if (img.ratio) parts.push(`aspect-ratio: ${img.ratio}`);
    if (img.fit) parts.push(`object-fit: ${img.fit}`);
    if (img.pos && img.pos !== "50% 50%") parts.push(`object-position: ${img.pos}`);
    return parts.join("; ");
  };

  const galleryMarkup = (indent) => {
    const i1 = indent;
    const i2 = `${indent}  `;
    return state.rows
      .filter((row) => row.images.length > 0)
      .map((row) => {
        const rowStyle = row.width ? ` style="--row-width: ${escAttr(row.width)}"` : "";
        const images = row.images
          .map((img) => {
            const style = imageStyle(img);
            return `${i2}<img src="${escAttr(img.src)}" alt="${escAttr(img.alt)}" loading="lazy"${
              style ? ` style="${escAttr(style)}"` : ""
            }>`;
          })
          .join("\n");
        return `${i1}<div class="project-gallery-row project-gallery-row--${row.layout}"${rowStyle}>\n${images}\n${i1}</div>`;
      })
      .join("\n");
  };

  const buildPageSource = (source) => {
    const match = source.match(/(<section\b[^>]*class="project-gallery"[^>]*>)([\s\S]*?)(\n([ \t]*)<\/section>)/);
    if (!match) throw new Error("Galleria non trovata nel file della pagina.");
    const indent = `${match[4]}  `;
    let next = source.replace(match[0], `${match[1]}\n${galleryMarkup(indent)}${match[3]}`);

    if (state.cover) {
      next = next.replace(/<img\b[^>]*class="project-cover"[^>]*>/, (tag) =>
        tag.replace(/\bsrc="[^"]*"/, `src="${escAttr(state.cover.src)}"`),
      );
    }
    return next;
  };

  /* ---------- Rendering dell'editor ---------- */
  const select = (options, value, onChange, label) =>
    $(
      "select",
      { class: "cms-select", "aria-label": label, onchange: (event) => onChange(event.target.value) },
      options.map(([val, text]) => {
        const option = $("option", { value: val, text });
        if (val === value) option.selected = true;
        return option;
      }),
    );

  const button = (text, onClick, extra = {}) =>
    $("button", { type: "button", class: "cms-btn", text, onclick: onClick, ...extra });

  const filePicker = (multiple, onFiles) => {
    const input = $("input", {
      type: "file",
      accept: "image/*",
      multiple: multiple ? "" : null,
      hidden: "",
      onchange: () => {
        if (input.files.length) onFiles([...input.files]);
        input.value = "";
      },
    });
    document.body.append(input);
    input.click();
    setTimeout(() => input.remove(), 60000);
  };

  const newImage = (file) => ({
    src: "",
    alt: projectTitle,
    ratio: "",
    fit: "",
    pos: "",
    file,
    blobUrl: URL.createObjectURL(file),
  });

  const moveImage = (fromRow, fromIndex, toRow, toIndex) => {
    const [img] = state.rows[fromRow].images.splice(fromIndex, 1);
    if (fromRow === toRow && toIndex > fromIndex) toIndex -= 1;
    state.rows[toRow].images.splice(Math.max(0, Math.min(toIndex, state.rows[toRow].images.length)), 0, img);
    state.selected = { row: toRow, index: state.rows[toRow].images.indexOf(img) };
    markDirty();
    render();
  };

  let drag = null;

  const render = () => {
    gallery.replaceChildren();

    state.rows.forEach((row, r) => {
      const rowEl = $("div", {
        class: `project-gallery-row project-gallery-row--${row.layout}`,
      });
      if (row.width) rowEl.style.setProperty("--row-width", row.width);

      row.images.forEach((img, i) => {
        const isSelected = state.selected && state.selected.row === r && state.selected.index === i;
        const imageEl = $("img", { src: img.blobUrl || img.src, alt: img.alt, draggable: "false" });
        const style = imageStyle(img);
        if (style) imageEl.setAttribute("style", style);

        const item = $(
          "div",
          {
            class: `cms-item${isSelected ? " is-selected" : ""}${img.file ? " is-new" : ""}`,
            draggable: "true",
            tabindex: "0",
            "aria-label": `Immagine ${i + 1} della riga ${r + 1}`,
            onclick: () => {
              state.selected = { row: r, index: i };
              render();
            },
            ondragstart: (event) => {
              drag = { row: r, index: i };
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", "");
            },
            ondragover: (event) => {
              if (!drag) return;
              event.preventDefault();
              item.classList.add("is-drop-target");
            },
            ondragleave: () => item.classList.remove("is-drop-target"),
            ondrop: (event) => {
              item.classList.remove("is-drop-target");
              if (!drag) return; // i file trascinati dal computer vengono gestiti dalla riga
              event.preventDefault();
              moveImage(drag.row, drag.index, r, i);
              drag = null;
            },
            ondragend: () => {
              drag = null;
            },
            onkeydown: (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                state.selected = { row: r, index: i };
                render();
              }
            },
          },
          [
            imageEl,
            $("div", { class: "cms-item-bar" }, [
              button("←", (e) => { e.stopPropagation(); if (i > 0) moveImage(r, i, r, i - 1); }, { title: "Sposta a sinistra", disabled: i === 0 ? "" : null }),
              button("→", (e) => { e.stopPropagation(); if (i < row.images.length - 1) moveImage(r, i, r, i + 2); }, { title: "Sposta a destra", disabled: i === row.images.length - 1 ? "" : null }),
              button("↑", (e) => { e.stopPropagation(); if (r > 0) moveImage(r, i, r - 1, state.rows[r - 1].images.length); }, { title: "Sposta nella riga sopra", disabled: r === 0 ? "" : null }),
              button("↓", (e) => { e.stopPropagation(); if (r < state.rows.length - 1) moveImage(r, i, r + 1, state.rows[r + 1].images.length); }, { title: "Sposta nella riga sotto", disabled: r === state.rows.length - 1 ? "" : null }),
              button("✕", (e) => {
                e.stopPropagation();
                row.images.splice(i, 1);
                state.selected = null;
                markDirty();
                render();
              }, { title: "Rimuovi immagine", class: "cms-btn cms-btn--danger" }),
            ]),
          ],
        );
        rowEl.append(item);
      });

      if (row.images.length === 0) {
        rowEl.append($("div", { class: "cms-empty", text: "Riga vuota: aggiungi immagini (le righe vuote non vengono salvate)" }));
      }

      rowEl.addEventListener("dragover", (event) => {
        if (drag || event.dataTransfer.types.includes("Files")) event.preventDefault();
      });
      rowEl.addEventListener("drop", (event) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        if (drag) {
          moveImage(drag.row, drag.index, r, row.images.length);
          drag = null;
        } else if (event.dataTransfer.files.length) {
          addFiles(r, [...event.dataTransfer.files]);
        }
      });

      const bar = $("div", { class: "cms-row-bar" }, [
        $("span", { class: "cms-row-label", text: `Riga ${r + 1}` }),
        select(Object.entries(LAYOUTS), row.layout, (value) => { row.layout = value; markDirty(); render(); }, "Disposizione"),
        select(WIDTHS.map((w) => [w, w ? `Larghezza ${w}` : "Larghezza standard"]), row.width, (value) => { row.width = value; markDirty(); render(); }, "Larghezza"),
        button("↑", () => { if (r > 0) { state.rows.splice(r - 1, 0, state.rows.splice(r, 1)[0]); state.selected = null; markDirty(); render(); } }, { title: "Sposta riga in alto", disabled: r === 0 ? "" : null }),
        button("↓", () => { if (r < state.rows.length - 1) { state.rows.splice(r + 1, 0, state.rows.splice(r, 1)[0]); state.selected = null; markDirty(); render(); } }, { title: "Sposta riga in basso", disabled: r === state.rows.length - 1 ? "" : null }),
        button("+ Immagini", () => filePicker(true, (files) => addFiles(r, files))),
        button("Elimina riga", () => {
          if (row.images.length && !confirm(`Eliminare la riga ${r + 1} e le sue ${row.images.length} immagini?`)) return;
          state.rows.splice(r, 1);
          state.selected = null;
          markDirty();
          render();
        }, { class: "cms-btn cms-btn--danger" }),
      ]);

      gallery.append($("div", { class: "cms-row-wrap" }, [bar, rowEl]));
    });

    gallery.append(
      $("div", { class: "cms-add-row" }, [
        button("+ Nuova riga", () => {
          state.rows.push({ layout: "full", width: "", images: [] });
          markDirty();
          render();
        }),
      ]),
    );

    renderPanel();
    updateToolbar();
  };

  const addFiles = (rowIndex, files) => {
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (!images.length) return;
    state.rows[rowIndex].images.push(...images.map(newImage));
    markDirty();
    render();
  };

  /* ---------- Pannello impostazioni immagine ---------- */
  const renderPanel = () => {
    const panel = ui.panel;
    panel.replaceChildren();
    const sel = state.selected;
    const img = sel && state.rows[sel.row] && state.rows[sel.row].images[sel.index];
    panel.hidden = !img;
    if (!img) return;

    const refresh = () => {
      markDirty();
      render();
    };

    const [posX, posY] = (img.pos || "50% 50%").split(/\s+/).map((v) => parseFloat(v) || 50);
    const cropping = Boolean(img.ratio) && img.fit !== "contain";

    const range = (label, value, onInput) =>
      $("label", { class: "cms-field" }, [
        $("span", { text: label }),
        $("input", {
          type: "range",
          min: "0",
          max: "100",
          value: String(value),
          disabled: cropping ? null : "",
          oninput: (event) => onInput(Number(event.target.value)),
          onchange: refresh,
        }),
      ]);

    const livePos = (x, y) => {
      img.pos = `${x}% ${y}%`;
      const live = gallery.querySelector(".cms-item.is-selected img");
      if (live) live.style.objectPosition = img.pos;
    };

    panel.append(
      $("div", { class: "cms-panel-head" }, [
        $("strong", { text: `Immagine · riga ${sel.row + 1}` }),
        button("Chiudi", () => { state.selected = null; render(); }),
      ]),
      $("p", { class: "cms-panel-path", text: img.file ? `Nuova: ${img.file.name}` : repoPath(img.src) || img.src }),
      $("label", { class: "cms-field" }, [
        $("span", { text: "Testo alternativo" }),
        $("input", { type: "text", value: img.alt, oninput: (event) => { img.alt = event.target.value; markDirty(); } }),
      ]),
      $("label", { class: "cms-field" }, [
        $("span", { text: "Proporzioni" }),
        select(RATIOS.map((r) => [r, r ? r.replace(/\s/g, "") : "Originali"]), img.ratio.replace(/\s*\/\s*/, " / "), (value) => {
          img.ratio = value;
          if (!value) img.pos = "";
          refresh();
        }, "Proporzioni"),
      ]),
      $("label", { class: "cms-field" }, [
        $("span", { text: "Visualizzazione" }),
        select([["", "Ritaglia (riempi)"], ["contain", "Intera (adatta)"]], img.fit === "contain" ? "contain" : "", (value) => {
          img.fit = value;
          refresh();
        }, "Visualizzazione"),
      ]),
      range("Ritaglio orizzontale", posX, (x) => livePos(x, posY)),
      range("Ritaglio verticale", posY, (y) => livePos(posX, y)),
      cropping ? null : $("p", { class: "cms-hint", text: "Il ritaglio è attivo quando scegli una proporzione e la modalità “Ritaglia”." }),
      button("Sostituisci file…", () =>
        filePicker(false, ([file]) => {
          if (img.blobUrl) URL.revokeObjectURL(img.blobUrl);
          img.file = file;
          img.blobUrl = URL.createObjectURL(file);
          refresh();
        }),
      ),
    );
  };

  /* ---------- Barra degli strumenti ---------- */
  const setStatus = (text, kind = "") => {
    ui.status.textContent = text;
    ui.status.dataset.kind = kind;
  };

  const updateToolbar = () => {
    if (!ui.save) return;
    ui.save.disabled = !state.dirty || state.busy;
    ui.discard.disabled = !state.dirty || state.busy;
    if (state.dirty && !state.busy) setStatus("Modifiche non salvate");
  };

  const buildToolbar = () => {
    ui.folder = $("input", { type: "text", class: "cms-input", value: guessFolder(), "aria-label": "Cartella per le nuove immagini", spellcheck: "false" });
    ui.optimize = $("input", { type: "checkbox", checked: "" });
    ui.status = $("span", { class: "cms-status", role: "status", "aria-live": "polite" });
    ui.save = button("Salva", save, { class: "cms-btn cms-btn--primary" });
    ui.discard = button("Annulla modifiche", () => {
      if (confirm("Annullare tutte le modifiche non salvate?")) start();
    });

    ui.toolbar = $("div", { class: "cms-toolbar", role: "toolbar", "aria-label": "Modifica immagini" }, [
      $("strong", { class: "cms-title", text: `CMS · ${pageFile}` }),
      $("label", { class: "cms-inline" }, [$("span", { text: "Cartella" }), ui.folder]),
      $("label", { class: "cms-inline", title: "Converte JPG/PNG in WebP con lato massimo 2400px" }, [ui.optimize, $("span", { text: "Ottimizza (WebP)" })]),
      coverEl
        ? button("Copertina…", () =>
            filePicker(false, ([file]) => {
              state.cover = { src: state.cover ? state.cover.src : "", file, blobUrl: URL.createObjectURL(file) };
              coverEl.src = state.cover.blobUrl;
              markDirty();
            }),
          )
        : null,
      ui.status,
      ui.discard,
      ui.save,
      button("Esci", exit),
    ]);

    ui.panel = $("aside", { class: "cms-panel", "aria-label": "Impostazioni immagine", hidden: "" });
    document.body.append(ui.toolbar, ui.panel);
  };

  /* ---------- Preparazione file caricati ---------- */
  const prepareFile = async (file) => {
    const optimizable = /^image\/(jpeg|png|webp)$/.test(file.type);
    const original = new Uint8Array(await file.arrayBuffer());
    const baseName = slugify(file.name.replace(/\.[^.]+$/, ""));
    const originalExt = (file.name.match(/\.([^.]+)$/) || [, "jpg"])[1].toLowerCase().replace("jpeg", "jpg");

    if (ui.optimize.checked && optimizable && "createImageBitmap" in window) {
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
        if (blob && blob.type === "image/webp" && (blob.size < original.length || scale < 1)) {
          return { bytes: new Uint8Array(await blob.arrayBuffer()), baseName, ext: "webp" };
        }
      } catch (error) {
        /* se la conversione non riesce si carica il file originale */
      }
    }
    return { bytes: original, baseName, ext: originalExt };
  };

  /* ---------- Salvataggio (un unico commit) ---------- */
  const save = async () => {
    if (state.busy) return;
    const folder = ui.folder.value.trim().replace(/^\/+|\/+$/g, "");
    if (!/^images(\/[\w.-]+)*$/.test(folder)) {
      setStatus("La cartella deve trovarsi dentro images/ (es. images/progetto)", "error");
      return;
    }

    state.busy = true;
    updateToolbar();

    try {
      setStatus("Controllo del repository…");
      const ref = await gh(`${repoUrl}/git/ref/heads/${REPO.branch}`);
      const headSha = ref.object.sha;
      const headCommit = await gh(`${repoUrl}/git/commits/${headSha}`);
      const tree = await gh(`${repoUrl}/git/trees/${headCommit.tree.sha}?recursive=1`);
      const entries = new Map(tree.tree.filter((e) => e.type === "blob").map((e) => [e.path, e]));

      const current = entries.get(pageFile);
      if (!current) throw new Error(`${pageFile} non esiste nel repository.`);
      if (current.sha !== state.sha) {
        throw new Error("La pagina è stata modificata altrove nel frattempo. Ricarica la pagina e ripeti le modifiche.");
      }

      // 1. Caricamento delle nuove immagini (senza duplicati e senza sovrascrivere file diversi)
      const pending = [];
      state.rows.forEach((row) => row.images.forEach((img) => img.file && pending.push(img)));
      if (state.cover && state.cover.file) pending.push(state.cover);

      const existing = await listFolder(folder);
      const shaToPath = new Map(existing.map((f) => [f.sha, f.path]));
      const usedNames = new Set(existing.map((f) => f.name));
      const treeChanges = [];

      for (let n = 0; n < pending.length; n += 1) {
        const item = pending[n];
        setStatus(`Caricamento immagine ${n + 1} di ${pending.length}…`);
        const prepared = await prepareFile(item.file);
        const sha = await gitBlobSha(prepared.bytes);

        let path = shaToPath.get(sha);
        if (!path) {
          let name = `${prepared.baseName}.${prepared.ext}`;
          for (let k = 2; usedNames.has(name); k += 1) name = `${prepared.baseName}-${k}.${prepared.ext}`;
          usedNames.add(name);
          path = `${folder}/${name}`;
          const blob = await gh(`${repoUrl}/git/blobs`, {
            method: "POST",
            body: { content: bytesToBase64(prepared.bytes), encoding: "base64" },
          });
          treeChanges.push({ path, mode: "100644", type: "blob", sha: blob.sha });
          shaToPath.set(sha, path);
        }
        item.pendingSrc = encodePath(path);
      }

      // I percorsi nelle pagine vengono aggiornati solo ora che i file sono pronti
      pending.forEach((item) => {
        item.src = item.pendingSrc;
      });

      // 2. Nuovo HTML della pagina (galleria + copertina)
      setStatus("Aggiornamento della pagina…");
      const nextSource = buildPageSource(state.source);
      treeChanges.push({ path: pageFile, mode: "100644", type: "blob", content: nextSource });

      // La copertina è usata anche come anteprima in lavori.html
      const changedTexts = new Map([[pageFile, nextSource]]);
      if (state.cover && state.cover.file && entries.has("lavori.html")) {
        const lavori = await readFile("lavori.html");
        const pattern = new RegExp(`(<a\\b[^>]*href="${escRegex(pageFile)}"[^>]*\\bdata-preview=")[^"]*(")`);
        if (pattern.test(lavori.text)) {
          const updated = lavori.text.replace(pattern, `$1${escAttr(state.cover.src)}$2`);
          treeChanges.push({ path: "lavori.html", mode: "100644", type: "blob", content: updated });
          changedTexts.set("lavori.html", updated);
        }
      }

      // 3. Eliminazione dei file non più usati da nessuna pagina
      const nowUsed = collectSrcs();
      const removed = [...state.originalSrcs]
        .filter((src) => !nowUsed.has(src))
        .map(repoPath)
        .filter((path) => path && path.startsWith("images/") && entries.has(path));

      const toDelete = [];
      if (removed.length) {
        setStatus("Verifica dei riferimenti alle immagini rimosse…");
        const textFiles = [...entries.keys()].filter((path) => TEXT_EXT.test(path) && !path.startsWith("node_modules/") && !path.startsWith("src/"));
        const texts = await Promise.all(
          textFiles.map(async (path) => {
            if (changedTexts.has(path)) return changedTexts.get(path);
            const blob = await gh(`${repoUrl}/git/blobs/${entries.get(path).sha}`);
            return base64ToText(blob.content);
          }),
        );
        const corpus = texts.join("\n");
        removed.forEach((path) => {
          const encoded = encodePath(path);
          const name = path.split("/").pop();
          const stillUsed =
            corpus.includes(path) || corpus.includes(encoded) || corpus.includes(encodeURI(path)) ||
            (name.includes(" ") && corpus.includes(path.replace(/ /g, "%20")));
          if (!stillUsed) toDelete.push(path);
        });
      }

      if (toDelete.length) {
        const ok = confirm(
          `Queste immagini non sono più usate in nessuna pagina e verranno eliminate dal repository:\n\n${toDelete.join("\n")}\n\nAnnulla = mantieni i file.`,
        );
        if (ok) toDelete.forEach((path) => treeChanges.push({ path, mode: "100644", type: "blob", sha: null }));
      }

      // 4. Commit
      setStatus("Salvataggio…");
      const newTree = await gh(`${repoUrl}/git/trees`, {
        method: "POST",
        body: { base_tree: headCommit.tree.sha, tree: treeChanges },
      });
      const commit = await gh(`${repoUrl}/git/commits`, {
        method: "POST",
        body: { message: `CMS: aggiornate le immagini di ${pageFile}`, tree: newTree.sha, parents: [headSha] },
      });
      await gh(`${repoUrl}/git/refs/heads/${REPO.branch}`, { method: "PATCH", body: { sha: commit.sha, force: false } });

      // Stato aggiornato: il prossimo salvataggio parte da questa versione
      const fresh = await readFile(pageFile);
      state.source = fresh.text;
      state.sha = fresh.sha;
      pending.forEach((item) => {
        delete item.file;
        delete item.pendingSrc;
      });
      state.originalSrcs = collectSrcs();
      state.dirty = false;
      state.busy = false;
      updateToolbar();
      setStatus("Salvato. Il sito pubblico si aggiorna entro 1–2 minuti.", "ok");
    } catch (error) {
      state.busy = false;
      // I file eventualmente già preparati restano in attesa: un nuovo "Salva" riprova tutto
      state.rows.forEach((row) => row.images.forEach((img) => delete img.pendingSrc));
      updateToolbar();
      setStatus(error.message || String(error), "error");
    }
  };

  /* ---------- Avvio / uscita ---------- */
  const start = async () => {
    document.body.classList.add("cms-active");
    try {
      const repo = await gh(repoUrl);
      if (!repo.permissions || !repo.permissions.push) {
        clearToken();
        throw new Error("Il token non ha i permessi di scrittura su questo repository.");
      }
      const file = await readFile(pageFile);
      const parsed = parseSource(file.text);
      Object.assign(state, {
        active: true,
        source: file.text,
        sha: file.sha,
        rows: parsed.rows,
        cover: parsed.cover,
        selected: null,
        dirty: false,
        busy: false,
      });
      state.originalSrcs = collectSrcs();
      if (coverEl && state.cover) coverEl.src = state.cover.src;
      if (!ui.toolbar) buildToolbar();
      render();
      setStatus("Pronto");
    } catch (error) {
      document.body.classList.remove("cms-active");
      alert(`Impossibile avviare il CMS.\n\n${error.message}`);
    }
  };

  const exit = () => {
    if (state.dirty && !confirm("Ci sono modifiche non salvate. Uscire comunque?")) return;
    state.dirty = false;
    const url = new URL(location.href);
    url.searchParams.delete("edit");
    location.href = url.toString();
  };

  window.addEventListener("beforeunload", (event) => {
    if (state.dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  // Pulsante di accesso alla modalità modifica (visibile solo a chi ha il token)
  const launcher = $("button", {
    type: "button",
    class: "cms-launcher",
    text: "Modifica immagini",
    onclick: () => {
      launcher.remove();
      start();
    },
  });

  if (new URLSearchParams(location.search).has("edit")) {
    start();
  } else {
    document.body.append(launcher);
  }
})();
