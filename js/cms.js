/* ==========================================================================
   CMS PRIVATO — modifica delle pagine progetto (e delle pagine del sito con la stessa struttura)
   --------------------------------------------------------------------------
   Caricato da script.js SOLO se nel browser c'è un token di accesso (vedi admin.html),
   dopo js/cms-core.js. I visitatori non scaricano questo file.

   Si possono modificare: nome nell'elenco lavori, anno e tipologia (usati
   dall'ordinamento della pagina Lavori), titolo, dati del progetto, testo introduttivo,
   dati tecnici e galleria di immagini. Nei progetti la descrizione è una sola.
   Ogni salvataggio è un unico commit nel repository (verificato lato server da GitHub).

   Pagine del sito (<body data-cms="page">: Curriculum Vitae, Lavori, Contatti; data-cms="home": Home):
   stesso editor e stesso salvataggio, ma senza le parti dei progetti (elenco lavori, immagine
   nella home, eliminazione). Ogni pagina ha il suo titolo e, dove la struttura lo permette,
   il testo principale (lo stesso componente di Chi sono e dei progetti), aggiungibile ed eliminabile.
   ========================================================================== */

(() => {
  "use strict";

  const core = window.CMSCore;
  if (!core || !core.getToken()) return;

  const { escAttr, escHtml, repoPath, encodePath, slugify, richToHtml, htmlToRich } = core;

  // Valore di un tag letto dalla pagina: testo semplice, o [Nome](indirizzo) se contiene un link
  // Curriculum: parti in verde (*asterischi*) e righe piccole sotto la voce (.project-tag--note, nel CMS ">" davanti)
  const ddToValue = (dd) => {
    const value = dd.querySelector("a[href], .text-accent") ? htmlToRich(dd) : dd.textContent.trim();
    return dd.classList.contains("project-tag--note") ? `> ${value}` : value;
  };
  const { framingPoint, framingStyle, applyFraming, parseFraming, FRAMING_ZOOM_MAX } = core;

  const MAX_SIDE = 2400; // lato massimo delle immagini ottimizzate (px)
  const LAYOUTS = { full: "Intera", pair: "Coppia", center: "Ridotta", grid: "Griglia" };
  // Sfalsamento (griglie e coppie): quanto scende una colonna, in % dell'altezza dell'immagine
  const STAGGERS = [["", "Allineate"], ["25", "Sfalsate di un quarto"], ["50", "Sfalsate a metà"], ["75", "Sfalsate di tre quarti"], ["100", "In diagonale"]];
  const STAGGER_SIDES = [["", "Scende la destra"], ["left", "Scende la sinistra"]];
  const ALIGNS = [["", "Al centro"], ["left", "A sinistra"], ["right", "A destra"]];
  const PAIRS = [["", "Alte uguali"], ["is-equal", "Larghe uguali, in alto"], ["is-equal is-middle", "Larghe uguali, al centro"], ["is-equal is-bottom", "Larghe uguali, in basso"]];
  const WIDTHS = ["", "90%", "80%", "70%", "60%", "50%", "40%", "30%"];
  // Disposizione "Griglia": colonne × righe scelte nel CMS (fino a 4×4), spazi vuoti e disposizione sfalsata
  const GRID_COLS = [2, 3, 4];
  const GRID_ROWS = [1, 2, 3, 4];
  const emptySlot = () => ({ empty: true, src: "", alt: "", ratio: "", fit: "", pos: "" });
  const RATIOS = ["", "1 / 1", "4 / 5", "3 / 4", "2 / 3", "4 / 3", "3 / 2", "16 / 9", "21 / 9"];

  /* ---------- Pagina corrente ---------- */
  const pageFile = decodeURIComponent(location.pathname.split("/").pop() || "index.html");
  const page = document.body;
  const isProject = !page.dataset.cms; // false = pagina del sito (Home, Chi sono, Lavori, Contatti)
  const isHome = page.dataset.cms === "home";
  const noun = isProject ? "progetto" : "pagina";
  const gallery = document.querySelector(".project-gallery"); // assente in Home, Chi sono e Lavori
  // Curriculum Vitae e Home: i blocchi sono righe .about-row dentro .about-grid (nel Curriculum Formazione,
  // Competenze…; nella Home i testi brevi della presentazione), modificabili come i blocchi di testo e di dati
  // tecnici dei progetti (stesso editor)
  const isAbout = (page.classList.contains("about-page") || isHome) && Boolean(document.querySelector(".about-grid"));
  const hasBlocks = Boolean(gallery) || isAbout;
  if (!page.classList.contains("project-page") && !page.dataset.cms) return;

  /* Testo principale: lo stesso componente già usato nel sito, nella posizione tipica di ogni pagina.
     - Curriculum Vitae: <p class="about-intro"> sotto il titolo
     - progetti e Contatti: <p class="project-intro"> dopo la prima schermata
     - Lavori: <p class="project-intro"> tra il titolo e l'elenco
     - Home: <p class="home-intro"> all'inizio della presentazione, prima dei testi brevi (.about-grid) */
  const INTRO = isHome
    ? { cls: "home-intro", attrs: "", before: /\n([ \t]*)<div class="about-grid">/, previewBefore: ".home-story .about-grid" }
    : page.classList.contains("about-page")
    ? { cls: "about-intro", attrs: " data-animate-text", after: /\n([ \t]*)<header class="about-header">[\s\S]*?<\/header>/, previewAfter: ".about-header" }
    : page.classList.contains("project-page")
    ? { cls: "project-intro", attrs: "", before: /\n([ \t]*)(<!-- Approfondimento|<div class="project-details[ "]|<!-- Fine delle informazioni|<!-- Galleria|<section\b[^>]*class="project-gallery")/, previewAfter: ".project-hero" }
    : page.classList.contains("lavori-page")
    ? { cls: "project-intro", attrs: "", after: /\n([ \t]*)<h1 class="works-title">[\s\S]*?<\/h1>/, previewAfter: ".works-title" }
    : null;

  /* ---------- Utilità DOM ---------- */
  // Titolo dei blocchi di testo: un "a capo" nel CMS diventa <br> nella pagina (e viceversa)
  const blockTitleText = (h2) => {
    if (!h2) return "";
    const copy = h2.cloneNode(true);
    copy.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    return copy.textContent.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  };
  const blockTitleLines = (title) => title.split("\n").map((line) => line.trim()).filter(Boolean);
  const blockTitleHtml = (title) => blockTitleLines(title).map((line) => escHtml(line)).join("<br>");
  const blockTitleEl = (title) => {
    const h2 = document.createElement("h2");
    h2.className = "project-tag";
    blockTitleLines(title).forEach((line, i) => {
      if (i) h2.append(document.createElement("br"));
      h2.append(line);
    });
    return h2;
  };

  const $ = (tag, attrs = {}, children = []) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === "class") el.className = value;
      else if (key === "text") el.textContent = value;
      else if (key === "value") el.value = value;
      else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else if (value !== undefined && value !== null && value !== false) el.setAttribute(key, value);
    });
    [].concat(children).forEach((child) => child && el.append(child));
    return el;
  };

  const button = (text, onClick, extra = {}) =>
    $("button", { type: "button", class: "cms-btn", text, onclick: onClick, ...extra });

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

  const field = (label, control, hint) =>
    $("label", { class: "cms-field" }, [$("span", { text: label }), control, hint ? $("small", { class: "cms-hint", text: hint }) : null]);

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

  /* ---------- Stato ---------- */
  const state = {
    source: "",
    sha: "",
    // testi
    title: "",
    meta: [], // { label, value }
    hasMeta: false, // la pagina ha il blocco dei dati (<dl class="project-meta">)
    intro: "",
    hasIntro: false,
    originalIntro: "", // testo principale com'era nel file: se non cambia, il file resta identico
    homeLines: [], // Home: le parole del titolo (ogni <span data-animate-text> del titolo)
    originalHomeLines: [],
    details: [], // { type: "text", title, text } oppure { type: "specs", title, items: [{ label, value }] }
    listing: null, // { name, year, category } nell'elenco lavori
    categories: [],
    // immagini
    rows: [],
    // immagine per la home (data-home in lavori.html): un'immagine della galleria (stesso oggetto)
    // oppure un'immagine solo per la home { src, file?, blobUrl? }; null = il progetto non compare nella home
    home: null,
    homeFraming: { pos: "", zoom: 1 }, // sua inquadratura nella finestra della home (data-home-style)
    // immagine alternativa per la vista a griglia di Lavori (data-grid in lavori.html): { src, file?, blobUrl? };
    // null = nella griglia si usa l'immagine della home
    grid: null,
    gridScale: 100, // dimensione dell'immagine nella griglia, in % (data-grid-scale; 100 = normale)
    originalSrcs: new Set(),
    selected: null,
    // interfaccia
    view: null, // "image" | "content" | null
    dirty: false,
    busy: false,
  };

  let ui = {};

  const plainTitle = () => state.title.replace(/\s*\n\s*/g, " ").trim();

  const markDirty = () => {
    state.dirty = true;
    updateToolbar();
  };

  /* ---------- Chi sono: righe della griglia come blocchi ---------- */
  const specItemsOf = (dl) =>
    [...dl.querySelectorAll(".project-meta-item")].map((item) => ({
      label: (item.querySelector("dt")?.textContent || "").trim(),
      value: [...item.querySelectorAll("dd")].map(ddToValue).filter(Boolean).join(", "),
    }));

  const parseAboutRows = (doc) =>
    [...doc.querySelectorAll(".about-grid > .about-row")].map((row) => {
      const title = (row.querySelector(".about-col-title h2")?.textContent || "").trim();
      const dl = row.querySelector("dl.project-specs");
      if (dl) return { type: "specs", title, plain: row.classList.contains("about-row--plain"), items: specItemsOf(dl) };
      return {
        type: "text",
        title,
        text: [...row.querySelectorAll(".about-col-text p")].map(htmlToRich).join("\n\n"),
        align: row.classList.contains("about-row--left") ? "left" : "right",
      };
    });

  // Stessa evidenziazione e stessi link verdi già usati in Chi sono (text-green, link-green)
  const aboutRich = (text) =>
    richToHtml(text).replace(/class="text-accent"/g, 'class="text-green"').replace(/class="text-link"/g, 'class="link-green"');

  // Voce di una riga del Curriculum: "> testo" = riga piccola sotto la voce, *testo* = in verde
  const aboutTag = (value) => {
    const note = /^>\s*/.test(value);
    return `<dd class="project-tag${note ? " project-tag--note" : ""}">${richToHtml(value.replace(/^>\s*/, ""))}</dd>`;
  };

  const aboutMarkup = (indent) =>
    state.details
      .filter(blockFilled)
      .map((block) => {
        const i = indent;
        const title = block.title.trim()
          ? [`${i}  <div class="about-col-title">`, `${i}    <h2 class="bg-green" data-animate-text>${escHtml(block.title.trim())}</h2>`, `${i}  </div>`]
          : [`${i}  <div class="about-col-title"></div>`];
        if (block.type === "specs") {
          return [
            `${i}<div class="about-row about-row--specs${block.plain ? " about-row--plain" : ""}">`,
            ...(block.title.trim() ? title : []),
            `${i}  <dl class="project-meta project-specs">`,
            ...specItems(block).map((item) =>
              [
                `${i}    <div class="project-meta-item">`,
                `${i}      <dt>${escHtml(item.label.trim())}</dt>`,
                ...metaValues(item.value).map((value) => `${i}      ${aboutTag(value)}`),
                `${i}    </div>`,
              ].join("\n"),
            ),
            `${i}  </dl>`,
            `${i}</div>`,
          ].join("\n");
        }
        const paragraphs = block.text
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean)
          // su una riga sola: l'animazione delle lettere di un testo senza link/evidenziature conserverebbe
          // a capo e rientri del sorgente come spazi visibili
          .map((p) => `${i}    <p data-animate-text>${aboutRich(p)}</p>`);
        return [
          `${i}<div class="about-row${block.align === "left" ? " about-row--left" : ""}">`,
          ...title,
          `${i}  <div class="about-col-text">`,
          ...paragraphs,
          `${i}  </div>`,
          `${i}</div>`,
        ].join("\n");
      })
      .join("\n\n");

  // Fine del <div> che si apre in "start" (conta i <div> annidati)
  const divEnd = (source, start) => {
    const re = /<div\b|<\/div>/g;
    re.lastIndex = start;
    let depth = 0;
    for (let m = re.exec(source); m; m = re.exec(source)) {
      depth += m[0] === "</div>" ? -1 : 1;
      if (depth === 0) return m.index;
    }
    throw new Error("Struttura della griglia di Chi sono non riconosciuta.");
  };

  const buildAbout = (source) => {
    if (JSON.stringify(state.details) === state.originalDetails) return source; // invariati: nessuna riscrittura
    const open = source.match(/\n([ \t]*)<div class="about-grid">/);
    if (!open) throw new Error("Griglia di Chi sono non trovata nel file della pagina.");
    const start = open.index + 1 + open[1].length;
    const close = divEnd(source, start);
    const markup = aboutMarkup(`${open[1]}  `);
    const head = source.slice(0, start) + '<div class="about-grid">';
    return `${head}\n${markup ? `${markup}\n` : ""}${open[1]}${source.slice(close)}`;
  };

  /* ---------- Lettura del sorgente HTML ---------- */
  // Misure dell'immagine (width/height nell'HTML): il browser le riserva lo spazio prima di averla scaricata e la
  // pagina non salta. Per i file caricati dal CMS le calcola prepareFile.
  const parseSize = (img) => ({
    w: parseInt(img.getAttribute("width"), 10) || 0,
    h: parseInt(img.getAttribute("height"), 10) || 0,
  });
  const sizeAttrs = (img) => (img.w && img.h ? ` width="${img.w}" height="${img.h}"` : "");

  const parseSource = (html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const rows = [...doc.querySelectorAll(".project-gallery > .project-gallery-row")].map((row) => ({
      layout: (row.className.match(/project-gallery-row--([\w-]+)/) || [])[1] || "full",
      width: row.style.getPropertyValue("--row-width").trim(),
      cols: parseInt((row.className.match(/\bgrid-cols-(\d)\b/) || [])[1], 10) || 0, // 0 = griglia standard (2 colonne)
      // "" = allineate; senza misura scritta nella pagina = metà
      stagger: row.classList.contains("is-staggered") ? String(parseFloat(row.style.getPropertyValue("--gallery-stagger")) || 50) : "",
      staggerSide: row.classList.contains("is-stagger-left") ? "left" : "",
      align: row.classList.contains("is-left") ? "left" : row.classList.contains("is-right") ? "right" : "",
      pair: ["is-equal", "is-middle", "is-bottom"].filter((name) => row.classList.contains(name)).join(" "),
      // immagini e spazi vuoti della griglia, nell'ordine della pagina
      images: [...row.querySelectorAll("img, .project-gallery-empty")].map((img) =>
        img.classList.contains("project-gallery-empty")
          ? emptySlot()
          : {
              src: img.getAttribute("src") || "",
              alt: img.getAttribute("alt") || "",
              ratio: img.style.aspectRatio || "",
              fit: img.style.objectFit || "",
              ...parseSize(img),
              ...parseFraming(img.getAttribute("style")), // pos e zoom
            },
      ),
    }));
    const title = doc.querySelector(".works-title");
    const intro = INTRO ? doc.querySelector(`.${INTRO.cls}`) : null;
    const homeLines = [...doc.querySelectorAll(".introduction h1 [data-animate-text]")].map((el) => el.textContent.trim());
    return {
      rows,
      title: title ? htmlToRich(title) : "",
      hasMeta: Boolean(doc.querySelector(".project-meta:not(.project-specs)")),
      meta: [...doc.querySelectorAll(".project-meta:not(.project-specs) .project-meta-item")].map((item) => ({
        label: (item.querySelector("dt")?.textContent || "").trim(),
        // più valori (es. i nomi del gruppo di lavoro) = più <dd>: nel CMS separati da virgola
        value: [...item.querySelectorAll("dd")].map(ddToValue).filter(Boolean).join(", "),
      })),
      hasIntro: Boolean(intro),
      intro: intro ? htmlToRich(intro) : "",
      homeLines,
      details: isAbout ? parseAboutRows(doc) : [...doc.querySelectorAll(".project-details")].map((block) =>
        block.classList.contains("project-details--specs")
          ? {
              type: "specs",
              title: (block.querySelector("h2")?.textContent || "").trim(),
              plain: block.classList.contains("project-details--plain"), // valori nel colore del testo invece che colorati
              items: [...block.querySelectorAll(".project-meta-item")].map((item) => ({
                label: (item.querySelector("dt")?.textContent || "").trim(),
                value: [...item.querySelectorAll("dd")].map(ddToValue).filter(Boolean).join(", "),
              })),
            }
          : {
              type: "text",
              title: blockTitleText(block.querySelector("h2")),
              text: [...block.querySelectorAll(".project-details-text p")].map(htmlToRich).join("\n\n"),
              // posizione del testo nella pagina: colonna destra (predefinita) o sinistra
              align: block.classList.contains("project-details--left") ? "left" : "right",
            },
      ),
    };
  };

  const collectSrcs = () => {
    const srcs = new Set();
    state.rows.forEach((row) => row.images.forEach((img) => img.src && !img.file && srcs.add(img.src)));
    if (state.home && state.home.src && !state.home.file) srcs.add(state.home.src);
    if (state.grid && state.grid.src && !state.grid.file) srcs.add(state.grid.src);
    return srcs;
  };

  // Le immagini di ogni progetto sono divise in due sottocartelle della sua cartella: Copertina (l'immagine che compare
  // sotto il titolo nella scheda, cioè l'"Immagine nella home") e Galleria (le immagini della pagina, logo accanto al
  // titolo compreso). Le immagini della vista a griglia di Lavori stanno tutte in images/griglia.
  // Le nuove immagini vanno da sole al posto giusto.
  const ROLE_FOLDERS = { home: "Copertina", gallery: "Galleria" };
  const GRID_FOLDER = "images/griglia";
  const ROLE_NAMES = new Set(["Copertina", "Galleria"]);
  const uploadFolder = (base, role) => (role === "grid" ? GRID_FOLDER : `${base}/${ROLE_FOLDERS[role] || ROLE_FOLDERS.gallery}`);

  // Cartella del progetto proposta per le nuove immagini: quella più usata dalla pagina,
  // senza la sottocartella di utilizzo (es. images/tesi1/Galleria → images/tesi1)
  const guessFolder = () => {
    const counts = new Map();
    const add = (src, weight = 1) => {
      const path = repoPath(src);
      if (!path || !path.startsWith("images/") || path.startsWith(`${GRID_FOLDER}/`)) return;
      const parts = path.split("/").slice(0, -1);
      if (parts.length > 2 && ROLE_NAMES.has(parts[parts.length - 1])) parts.pop();
      const folder = parts.join("/");
      counts.set(folder, (counts.get(folder) || 0) + weight);
    };
    state.rows.forEach((row) => row.images.forEach((img) => add(img.src)));
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return best && best[0] !== "images" ? best[0] : `images/${slugify(pageFile.replace(/\.html$/, ""))}`;
  };

  /* ---------- Generazione HTML (quello che viene salvato) ---------- */
  const imageStyle = (img) => {
    const parts = [];
    if (img.ratio) parts.push(`aspect-ratio: ${img.ratio}`);
    if (img.fit) parts.push(`object-fit: ${img.fit}`);
    const framing = framingStyle(img); // posizione e zoom
    if (framing) parts.push(framing);
    return parts.join("; ");
  };

  // Classi di una riga: disposizione, colonne della griglia, tipo di coppia, sfalsamento, posizione nella colonna
  const canStagger = (row) => row.layout === "grid" || row.layout === "pair";
  const isNarrow = (row) => row.layout === "center" || Boolean(row.width && row.width !== "100%");
  const rowClass = (row) => {
    const grid = row.layout === "grid";
    return (
      `project-gallery-row project-gallery-row--${row.layout}` +
      (grid && row.cols ? ` grid-cols-${row.cols}` : "") +
      (row.layout === "pair" && row.pair ? ` ${row.pair}` : "") +
      (canStagger(row) && row.stagger ? ` is-staggered${row.staggerSide === "left" ? " is-stagger-left" : ""}` : "") +
      (row.align && isNarrow(row) ? ` is-${row.align}` : "")
    );
  };
  const rowStyles = (row) =>
    [
      row.width ? `--row-width: ${row.width}` : "",
      canStagger(row) && row.stagger ? `--gallery-stagger: ${row.stagger}%` : "",
    ].filter(Boolean).join("; ");

  const galleryMarkup = (indent) =>
    state.rows
      .filter((row) => row.images.some((img) => !img.empty))
      .map((row) => {
        const styles = rowStyles(row);
        const rowStyle = styles ? ` style="${escAttr(styles)}"` : "";
        const images = row.images
          .filter((img) => !img.empty || row.layout === "grid")
          .map((img) => {
            if (img.empty) return `${indent}  <span class="project-gallery-empty" aria-hidden="true"></span>`;
            const style = imageStyle(img);
            return `${indent}  <img src="${escAttr(img.src)}" alt="${escAttr(img.alt)}"${sizeAttrs(img)} loading="lazy"${style ? ` style="${escAttr(style)}"` : ""}>`;
          })
          .join("\n");
        return `${indent}<div class="${rowClass(row)}"${rowStyle}>\n${images}\n${indent}</div>`;
      })
      .join("\n");

  // Valori di un dato: separati da virgola nel CMS, un <dd> ciascuno nella pagina.
  // Un valore può essere un link: [Nome](indirizzo) (la virgola dentro il link non separa i valori,
  // né quella dei decimali: 148,5x210).
  const metaValues = (value) =>
    (value.match(/(?:\[[^\]\n]*\]\([^()\s]*\)|\d,(?=\d)|[^,])+/g) || []).map((part) => part.trim()).filter(Boolean);
  const tagHtml = (value) => richToHtml(value, { accent: false });
  const tagDd = (value) => {
    const dd = $("dd", { class: "project-tag" });
    dd.innerHTML = tagHtml(value);
    return dd;
  };

  const metaMarkup = (indent) =>
    state.meta
      .filter((item) => item.label.trim() || item.value.trim())
      .map((item) =>
        [
          `${indent}<div class="project-meta-item">`,
          `${indent}  <dt>${escHtml(item.label.trim())}</dt>`,
          ...metaValues(item.value).map((value) => `${indent}  <dd class="project-tag">${tagHtml(value)}</dd>`),
          `${indent}</div>`,
        ].join("\n"),
      )
      .join("\n");

  // Blocco vuoto = senza titolo e senza contenuto: non viene salvato
  const specItems = (block) => (block.items || []).filter((item) => item.label.trim() || item.value.trim());
  const blockFilled = (block) =>
    Boolean(block.title.trim() || (block.type === "specs" ? specItems(block).length : (block.text || "").trim()));

  const detailsMarkup = (indent) =>
    state.details
      .filter(blockFilled)
      .map((block) => {
        // Dati tecnici: stessa struttura (e stesso aspetto) della riga dei tag del progetto
        if (block.type === "specs") {
          return [
            `${indent}<div class="project-details project-details--specs${block.plain ? " project-details--plain" : ""}">`,
            // senza titolo niente riquadro verde
            block.title.trim() ? `${indent}  <h2 class="project-tag">${escHtml(block.title.trim())}</h2>` : "",
            `${indent}  <dl class="project-meta project-specs">`,
            ...specItems(block).map((item) =>
              [
                `${indent}    <div class="project-meta-item">`,
                `${indent}      <dt>${escHtml(item.label.trim())}</dt>`,
                ...metaValues(item.value).map((value) => `${indent}      <dd class="project-tag">${tagHtml(value)}</dd>`),
                `${indent}    </div>`,
              ].join("\n"),
            ),
            `${indent}  </dl>`,
            `${indent}</div>`,
          ]
            .filter((line) => line !== "")
            .join("\n");
        }
        const paragraphs = block.text
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => `${indent}    <p>${richToHtml(p)}</p>`)
          .join("\n");
        // senza titolo niente riquadro verde; "--left" = testo nella colonna di sinistra
        return [
          `${indent}<div class="project-details${block.align === "left" ? " project-details--left" : ""}">`,
          block.title.trim() ? `${indent}  <h2 class="project-tag">${blockTitleHtml(block.title)}</h2>` : "",
          `${indent}  <div class="project-details-text">`,
          paragraphs,
          `${indent}  </div>`,
          `${indent}</div>`,
        ]
          .filter((line) => line !== "")
          .join("\n");
      })
      .join("\n\n");

  const buildPageSource = (source) => {
    let next = source;
    const title = plainTitle();

    // Titolo della pagina, scheda del browser e descrizione
    next = next.replace(/(<h1 class="works-title">)[\s\S]*?(<\/h1>)/, `$1${richToHtml(state.title)}$2`);
    if (isProject) {
      next = next.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(title)} — Alessio Palermo</title>`);
      next = next.replace(
        /(<meta name="description" content=")[^"]*(")/,
        `$1${escAttr(title)} — progetto di Alessio Palermo.$2`,
      );
    }

    // Dati del progetto
    next = next.replace(/(<dl class="project-meta">)([\s\S]*?)(\n([ \t]*)<\/dl>)/, (all, open, inner, close, indent) => {
      const markup = metaMarkup(`${indent}  `);
      return `${open}${markup ? `\n${markup}` : ""}${close}`;
    });

    // Testo principale (aggiunto, modificato o eliminato)
    next = buildIntro(next);

    // Home: parole del titolo (solo quelle cambiate; struttura, immagini e animazioni restano)
    if (isHome) {
      next = next.replace(/<header class="introduction">[\s\S]*?<\/h1>/, (block) => {
        let i = 0;
        return block.replace(/(<span data-animate-text>)([^<]*)(<\/span>)/g, (all, open, text, close) => {
          const n = i++;
          const value = state.homeLines[n];
          return value === undefined || value === state.originalHomeLines[n] ? all : `${open}${escHtml(value.trim())}${close}`;
        });
      });
    }

    // Chi sono: righe della griglia (blocchi di testo e di dati tecnici)
    if (isAbout) next = buildAbout(next);

    // Senza galleria (Home, Chi sono, Lavori) non ci sono blocchi di progetto né immagini da salvare
    if (!gallery) return next;

    // Blocchi di testo: sostituiti tutti insieme nella posizione del primo
    // testo: <div class="project-details"> (o "project-details project-details--left")…</div></div>; dati tecnici: <div class="project-details project-details--specs">…</dl></div>
    const blockRe = /([ \t]*)<div class="project-details(?: project-details--(?:specs|left|plain))*">[\s\S]*?<\/(?:div|dl)>\s*<\/div>/g;
    const blocks = [...next.matchAll(blockRe)];
    if (blocks.length) {
      const first = blocks[0];
      const last = blocks[blocks.length - 1];
      const indent = first[1];
      const start = first.index;
      const end = last.index + last[0].length;
      const markup = detailsMarkup(indent);
      // senza blocchi si rimuove anche la riga vuota che li seguiva
      const tail = markup ? end : end + (next.slice(end).match(/^\n[ \t]*\n/) || [""])[0].length - 1;
      next = next.slice(0, start) + markup + next.slice(Math.max(end, tail));
    } else if (state.details.some(blockFilled)) {
      const anchor = next.match(/\n([ \t]*)(<!-- Fine delle informazioni|<!-- Galleria|<section\b[^>]*class="project-gallery")/);
      if (anchor) {
        const pos = anchor.index + 1;
        next = `${next.slice(0, pos)}${detailsMarkup(anchor[1])}\n\n${anchor[1]}${next.slice(pos + anchor[1].length)}`;
      }
    }

    // Galleria
    const match = next.match(/(<section\b[^>]*class="project-gallery"[^>]*>)([\s\S]*?)(\n([ \t]*)<\/section>)/);
    if (!match) throw new Error("Galleria non trovata nel file della pagina.");
    const markup = galleryMarkup(`${match[4]}  `);
    next = next.replace(match[0], `${match[1]}${markup ? `\n${markup}` : ""}${match[3]}`);

    return next;
  };

  const buildIntro = (source) => {
    if (!INTRO) return source;
    const re = new RegExp(`\\n([ \\t]*)<p class="${INTRO.cls}"[^>]*>[\\s\\S]*?<\\/p>`);
    const found = source.match(re);
    const wanted = state.hasIntro && state.intro.trim() !== "";
    const html = richToHtml(state.intro);
    if (found && wanted) {
      if (state.intro === state.originalIntro) return source; // invariato: nessuna riscrittura
      const indent = found[1];
      const open = found[0].match(/<p\b[^>]*>/)[0];
      return source.replace(re, () => `\n${indent}${open}\n${indent}  ${html}\n${indent}</p>`);
    }
    if (found && !wanted) return source.replace(re, ""); // eliminato: titolo e resto della pagina restano
    if (!found && wanted) {
      const element = (indent) => `${indent}<p class="${INTRO.cls}"${INTRO.attrs}>\n${indent}  ${html}\n${indent}</p>`;
      if (INTRO.before) {
        const anchor = source.match(INTRO.before);
        if (anchor) return `${source.slice(0, anchor.index)}\n${element(anchor[1])}\n${source.slice(anchor.index)}`;
      } else {
        const anchor = source.match(INTRO.after);
        if (anchor) {
          const end = anchor.index + anchor[0].length;
          return `${source.slice(0, end)}\n\n${element(anchor[1])}${source.slice(end)}`;
        }
      }
      throw new Error("Non trovo dove inserire il testo principale in questa pagina.");
    }
    return source;
  };

  /* ---------- Anteprima dal vivo dei testi ---------- */
  const previewTexts = () => {
    const titleEl = document.querySelector(".works-title");
    if (isHome) {
      document.querySelectorAll(".introduction h1 [data-animate-text]").forEach((el, i) => {
        if (state.homeLines[i] !== undefined && state.homeLines[i] !== state.originalHomeLines[i]) el.textContent = state.homeLines[i];
      });
    }
    if (titleEl && !isHome) {
      titleEl.innerHTML = richToHtml(state.title);
      titleEl.removeAttribute("aria-label");
    }

    const dl = document.querySelector(".project-meta:not(.project-specs)");
    if (dl) {
      dl.replaceChildren(
        ...state.meta
          .filter((item) => item.label.trim() || item.value.trim())
          .map((item) =>
            $("div", { class: "project-meta-item" }, [
              $("dt", { text: item.label }),
              ...metaValues(item.value).map((value) => tagDd(value)),
            ]),
          ),
      );
    }

    let intro = INTRO ? document.querySelector(`.${INTRO.cls}`) : null;
    if (INTRO && state.hasIntro) {
      if (!intro) {
        intro = $("p", { class: INTRO.cls });
        const before = INTRO.previewBefore ? document.querySelector(INTRO.previewBefore) : null;
        const after = INTRO.previewAfter ? document.querySelector(INTRO.previewAfter) : null;
        if (before) before.before(intro);
        else if (after) after.after(intro);
      }
      intro.innerHTML = richToHtml(state.intro);
      intro.classList.remove("project-reveal");
    } else if (intro) {
      intro.remove();
      intro = null;
    }
    if (isAbout) {
      // anteprima senza animazione delle lettere (data-animate-text tolto: il testo si vede subito)
      const grid = document.querySelector(".about-grid");
      if (grid) grid.innerHTML = aboutMarkup("").replace(/ data-animate-text/g, "");
      return;
    }
    if (!gallery) return;

    document.querySelectorAll(".landing-content .project-details").forEach((el) => el.remove());
    const anchor = intro || document.querySelector(".project-hero");
    let after = anchor;
    state.details
      .filter(blockFilled)
      .forEach((block) => {
        const el = block.type === "specs"
          ? $("div", { class: `project-details project-details--specs${block.plain ? " project-details--plain" : ""}` }, [
              block.title.trim() ? $("h2", { class: "project-tag", text: block.title }) : null,
              $("dl", { class: "project-meta project-specs" }, specItems(block).map((item) =>
                $("div", { class: "project-meta-item" }, [
                  $("dt", { text: item.label }),
                  ...metaValues(item.value).map((value) => tagDd(value)),
                ]),
              )),
            ])
          : $("div", { class: `project-details${block.align === "left" ? " project-details--left" : ""}` }, [
          block.title.trim() ? blockTitleEl(block.title) : null,
          $(
            "div",
            { class: "project-details-text" },
            block.text
              .split(/\n\s*\n/)
              .filter((p) => p.trim())
              .map((p) => {
                const para = document.createElement("p");
                para.innerHTML = richToHtml(p);
                return para;
              }),
          ),
        ]);
        after.after(el);
        after = el;
      });
  };

  /* ---------- Inquadratura: un solo strumento per tutte le immagini ----------
     Anteprima trascinabile + zoom + posizione orizzontale/verticale + ripristino.
     target: oggetto con pos ("x% y%" o "") e zoom; fit: come l'immagine riempie il riquadro
     ("cover" ritaglia, "contain" intera, "natural" = riquadro con le proporzioni dell'immagine);
     ratio: proporzioni del riquadro ("4 / 3") o "" = quelle dell'immagine;
     basePos: posizione usata quando target.pos è vuoto; live(): aggiorna la pagina; commit(): modifica da salvare. */
  const framingEditor = ({ target, src, fit = "cover", ratio = "", basePos = "50% 50%", live = () => {}, commit }) => {
    target.zoom = target.zoom || 1;
    const image = $("img", { src, alt: "", draggable: "false" });
    image.style.objectFit = fit === "contain" ? "contain" : "cover";
    const frame = $("div", { class: "cms-frame", "data-cursor": "grab", title: "Trascina per spostare l'immagine" }, [image]);
    // proporzioni del riquadro; le anteprime molto verticali si restringono invece di deformarsi
    const setRatio = (w, h) => {
      if (!(w > 0 && h > 0)) return;
      frame.style.aspectRatio = `${w} / ${h}`;
      frame.style.width = `min(100%, ${Math.round((260 * w) / h)}px)`;
    };
    if (ratio) setRatio(...String(ratio).split("/").map((v) => parseFloat(v)));
    const natural = () => {
      if (!ratio && image.naturalWidth) setRatio(image.naturalWidth, image.naturalHeight);
    };
    image.addEventListener("load", natural);
    if (image.complete) natural();

    const point = () => framingPoint(target.pos || basePos);
    const setPoint = (x, y) => {
      target.pos = `${Math.round(x * 10) / 10}% ${Math.round(y * 10) / 10}%`;
    };
    const zoomText = $("span", { class: "cms-frame-value" });
    const inputs = {};

    const update = () => {
      // senza inquadratura personalizzata l'anteprima mostra la posizione predefinita del sito
      applyFraming(image, target.pos || target.zoom > 1 ? target : { pos: basePos, zoom: 1 });
      const { x, y } = point();
      inputs.zoom.value = String(Math.round(target.zoom * 100));
      inputs.x.value = String(x);
      inputs.y.value = String(y);
      zoomText.textContent = `${Math.round(target.zoom * 100)}%`;
      live();
    };

    // Trascinamento diretto: l'immagine segue il puntatore (con il ritaglio non restano mai aree vuote)
    let drag = null;
    frame.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      frame.setPointerCapture(event.pointerId);
      const box = frame.getBoundingClientRect();
      const nw = image.naturalWidth || box.width;
      const nh = image.naturalHeight || box.height;
      const fitScale = fit === "contain" ? Math.min(box.width / nw, box.height / nh) : Math.max(box.width / nw, box.height / nh);
      // di quanti px si sposta l'immagine per ogni punto percentuale di posizione
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        start: point(),
        spanX: box.width - target.zoom * nw * fitScale,
        spanY: box.height - target.zoom * nh * fitScale,
      };
      frame.classList.add("is-dragging");
    });
    frame.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const move = (start, delta, span) => (Math.abs(span) < 0.5 ? start : Math.min(100, Math.max(0, start + (delta * 100) / span)));
      setPoint(move(drag.start.x, event.clientX - drag.x, drag.spanX), move(drag.start.y, event.clientY - drag.y, drag.spanY));
      update();
    });
    const endDrag = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag = null;
      frame.classList.remove("is-dragging");
      commit();
    };
    frame.addEventListener("pointerup", endDrag);
    frame.addEventListener("pointercancel", endDrag);

    const slider = (key, label, min, max, onInput, extra = null) => {
      inputs[key] = $("input", {
        type: "range",
        min: String(min),
        max: String(max),
        oninput: (event) => {
          onInput(Number(event.target.value));
          update();
        },
        onchange: commit,
      });
      return $("label", { class: "cms-field" }, [$("span", { class: "cms-frame-label" }, [document.createTextNode(label), extra]), inputs[key]]);
    };

    const editor = $("div", { class: "cms-framing" }, [
      frame,
      slider("zoom", "Zoom ", 100, FRAMING_ZOOM_MAX * 100, (value) => {
        if (!target.pos) target.pos = `${point().x}% ${point().y}%`;
        target.zoom = value / 100;
      }, zoomText),
      slider("x", "Ritaglio orizzontale", 0, 100, (value) => setPoint(value, point().y)),
      slider("y", "Ritaglio verticale", 0, 100, (value) => setPoint(point().x, value)),
      $("div", { class: "cms-inline" }, [
        button("Ripristina inquadratura", () => {
          target.pos = "";
          target.zoom = 1;
          update();
          commit();
        }),
      ]),
      $("p", {
        class: "cms-hint",
        text:
          fit === "contain"
            ? "Trascina l'immagine nell'anteprima per spostarla. In modalità “Intera” restano i margini dell'immagine: per riempire il riquadro scegli “Ritaglia”."
            : "Trascina l'immagine nell'anteprima per spostarla; lo zoom ingrandisce attorno al punto scelto. Il riquadro resta sempre pieno.",
      }),
    ]);
    update();
    return editor;
  };

  /* ---------- Galleria in modifica ---------- */
  const newImage = (file) => ({
    src: "",
    alt: plainTitle(),
    ratio: "",
    fit: "",
    pos: "",
    file,
    blobUrl: URL.createObjectURL(file),
  });

  const moveImage = (fromRow, fromIndex, toRow, toIndex) => {
    const from = state.rows[fromRow];
    const to = state.rows[toRow];
    const img = from.images[fromIndex];
    // da una griglia a un'altra riga: al suo posto resta uno spazio vuoto, le altre immagini non si spostano
    if (from.layout === "grid" && fromRow !== toRow) from.images[fromIndex] = emptySlot();
    else from.images.splice(fromIndex, 1);
    if (fromRow === toRow && toIndex > fromIndex) toIndex -= 1;
    // aggiunta in fondo a una griglia: prima gli spazi vuoti
    const free = to.layout === "grid" && fromRow !== toRow && toIndex >= to.images.length ? to.images.findIndex((slot) => slot.empty) : -1;
    if (free >= 0) to.images[free] = img;
    else to.images.splice(Math.max(0, Math.min(toIndex, to.images.length)), 0, img);
    state.selected = { row: toRow, index: state.rows[toRow].images.indexOf(img) };
    markDirty();
    renderGallery();
  };

  // Dentro una griglia: scambia due caselle (immagini o spazi vuoti), le altre restano dove sono
  const swapSlots = (r, i, j) => {
    const { images } = state.rows[r];
    [images[i], images[j]] = [images[j], images[i]];
    state.selected = { row: r, index: j };
    markDirty();
    renderGallery();
  };

  // Frecce ↑ ↓: in una griglia l'immagine va nella casella sopra o sotto, altrimenti nella riga vicina
  const verticalMove = (r, i, direction) => {
    const row = state.rows[r];
    const slot = i + direction * (row.cols || 2);
    if (row.layout === "grid" && slot >= 0 && slot < row.images.length) return () => swapSlots(r, i, slot);
    const next = state.rows[r + direction];
    return next ? () => moveImage(r, i, r + direction, next.images.length) : null;
  };
  const moveButtons = (r, i) => {
    const last = state.rows[r].images.length - 1;
    const make = (label, title, move) =>
      button(label, (event) => { event.stopPropagation(); if (move) move(); }, { title, disabled: move ? null : "" });
    return [
      make("←", "Sposta a sinistra", i > 0 ? () => swapSlots(r, i, i - 1) : null),
      make("→", "Sposta a destra", i < last ? () => swapSlots(r, i, i + 1) : null),
      make("↑", "Sposta sopra", verticalMove(r, i, -1)),
      make("↓", "Sposta sotto", verticalMove(r, i, 1)),
    ];
  };

  const selectImage = (r, i) => {
    state.selected = { row: r, index: i };
    state.view = "image";
    renderGallery();
  };

  let drag = null;

  const renderGallery = () => {
    if (!gallery) {
      updateToolbar();
      return;
    }
    // l'anteprima resta dov'era: svuotando e ridisegnando la galleria il browser la farebbe scorrere
    const scroller = gallery.closest(".cms-stage") || document.scrollingElement;
    const scrollTop = scroller.scrollTop;
    gallery.replaceChildren();

    state.rows.forEach((row, r) => {
      const rowEl = $("div", { class: rowClass(row) });
      const isGrid = row.layout === "grid";
      if (rowStyles(row)) rowEl.setAttribute("style", rowStyles(row));

      row.images.forEach((img, i) => {
        if (img.empty) {
          rowEl.append(emptySlotItem(row, r, i));
          return;
        }
        const isSelected = state.view === "image" && state.selected && state.selected.row === r && state.selected.index === i;
        const imageEl = $("img", {
          src: img.blobUrl || img.src,
          alt: img.alt,
          draggable: "false",
          // spazio riservato: ridisegnando la galleria l'anteprima non salta
          width: !img.file && img.w ? img.w : null,
          height: !img.file && img.h ? img.h : null,
        });
        const style = imageStyle(img);
        if (style) imageEl.setAttribute("style", style);

        const item = $(
          "div",
          {
            class: `cms-item${isSelected ? " is-selected" : ""}${img.file ? " is-new" : ""}${img === state.home ? " is-home" : ""}`,
            draggable: "true",
            tabindex: "0",
            "aria-label": `Immagine ${i + 1} della riga ${r + 1}`,
            onclick: () => selectImage(r, i),
            onkeydown: (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectImage(r, i);
              }
            },
            ondragstart: (event) => {
              drag = { row: r, index: i };
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", "");
            },
            ondragend: () => {
              drag = null;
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
              const from = drag;
              drag = null;
              if (isGrid && from.row === r) swapSlots(r, from.index, i);
              else moveImage(from.row, from.index, r, i);
            },
          },
          [
            imageEl,
            $("div", { class: "cms-item-bar" }, [
              ...moveButtons(r, i),
              isGrid
                ? button("▢", (e) => {
                    e.stopPropagation();
                    row.images[i] = emptySlot();
                    state.selected = null;
                    markDirty();
                    renderGallery();
                  }, { title: "Togli l'immagine e lascia vuoto questo spazio della griglia" })
                : null,
              button("✕", (e) => {
                e.stopPropagation();
                row.images.splice(i, 1);
                state.selected = null;
                markDirty();
                renderGallery();
              }, { title: "Rimuovi immagine", class: "cms-btn cms-btn--danger" }),
            ]),
          ],
        );
        rowEl.append(item);
      });

      if (row.images.length === 0) {
        rowEl.append($("div", { class: "cms-empty", text: "Riga vuota: aggiungi immagini o trascinale qui (le righe vuote non vengono salvate)" }));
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
        ...rowControls(row).map((control) => control.element),
        button("↑", () => { if (r > 0) { state.rows.splice(r - 1, 0, state.rows.splice(r, 1)[0]); state.selected = null; markDirty(); renderGallery(); } }, { title: "Sposta riga in alto", disabled: r === 0 ? "" : null }),
        button("↓", () => { if (r < state.rows.length - 1) { state.rows.splice(r + 1, 0, state.rows.splice(r, 1)[0]); state.selected = null; markDirty(); renderGallery(); } }, { title: "Sposta riga in basso", disabled: r === state.rows.length - 1 ? "" : null }),
        button("+ Immagini", () => filePicker(true, (files) => addFiles(r, files))),
        button("Elimina riga", () => {
          const count = row.images.filter((img) => !img.empty).length;
          if (count && !confirm(`Eliminare la riga ${r + 1} e le sue ${count} immagini?`)) return;
          state.rows.splice(r, 1);
          state.selected = null;
          markDirty();
          renderGallery();
        }, { class: "cms-btn cms-btn--danger" }),
      ]);

      gallery.append($("div", { class: "cms-row-wrap" }, [bar, rowEl]));
    });

    gallery.append(
      $("div", { class: "cms-add-row" }, [
        button("+ Nuova riga di immagini", () => {
          state.rows.push({ layout: "full", width: "", cols: 0, stagger: "", staggerSide: "", align: "", pair: "", images: [] });
          markDirty();
          renderGallery();
        }),
      ]),
    );

    scroller.scrollTop = scrollTop;
    requestAnimationFrame(() => { scroller.scrollTop = scrollTop; }); // dopo che script.js ha disposto le griglie
    renderPanel();
    // la scelta dell'immagine per la home segue le modifiche alla galleria (aggiunte, rimozioni, sostituzioni)
    if (ui.homePicker && ui.homePicker.isConnected) fillHomePicker(ui.homePicker);
    updateToolbar();
  };

  /* ---------- Righe: disposizione, dimensione della griglia, sfalsamento, larghezza, posizione ---------- */
  // Cambiando disposizione gli spazi vuoti restano solo nelle griglie
  const setLayout = (row, value) => {
    row.layout = value;
    if (value === "grid") row.cols = row.cols || 2;
    else row.images = row.images.filter((img) => !img.empty);
  };

  const gridSize = (row) => {
    const cols = row.cols || 2;
    return { cols, rows: Math.max(1, Math.ceil(row.images.length / cols)) };
  };

  // Nuova dimensione: gli spazi mancanti diventano vuoti, quelli vuoti in eccesso in fondo spariscono
  // (le immagini non vengono mai tolte: se sono più degli spazi continuano nelle righe successive)
  const setGridSize = (row, cols, rows) => {
    row.cols = cols;
    const total = cols * rows;
    while (row.images.length < total) row.images.push(emptySlot());
    while (row.images.length > total && row.images[row.images.length - 1].empty) row.images.pop();
    state.selected = null;
  };

  // Impostazioni di una riga, uguali nella barra sopra la riga e nel pannello dell'immagine: solo quelle che servono
  // alla disposizione scelta
  const rowControls = (row) => {
    const control = (label, options, value, onChange) => {
      const known = options.some(([v]) => v === value) ? options : [...options, [value, value]];
      return {
        label,
        element: select(known, value, (v) => {
          onChange(v);
          markDirty();
          renderGallery();
        }, label),
      };
    };
    const list = [control("Disposizione", Object.entries(LAYOUTS), row.layout, (v) => setLayout(row, v))];
    if (row.layout === "grid") {
      const size = gridSize(row);
      const options = GRID_ROWS.flatMap((rows) => GRID_COLS.map((cols) => [`${cols}x${rows}`, `${cols} colonne × ${rows}`]));
      const value = `${size.cols}x${size.rows}`;
      if (!options.some(([v]) => v === value)) options.push([value, `${size.cols} colonne × ${size.rows}`]);
      list.push(control("Griglia", options, value, (v) => setGridSize(row, ...v.split("x").map(Number))));
    }
    if (row.layout === "pair" && !row.stagger) list.push(control("Coppia", PAIRS, row.pair, (v) => { row.pair = v; }));
    if (canStagger(row)) {
      list.push(control("Sfalsamento", STAGGERS.map(([v, text]) => [v, v && v !== "100" ? `${text} (${v}%)` : text]), row.stagger, (v) => { row.stagger = v; }));
      if (row.stagger) list.push(control("Lato", (row.cols > 2 && row.layout === "grid") ? [["", "Scendono le colonne pari"], ["left", "Scendono le dispari"]] : STAGGER_SIDES, row.staggerSide, (v) => { row.staggerSide = v; }));
    }
    list.push(control("Larghezza", WIDTHS.map((w) => [w, w ? `Larga ${w}` : row.layout === "center" ? "Larga 70% (standard)" : "Larghezza piena"]), row.width, (v) => { row.width = v; }));
    if (isNarrow(row)) list.push(control("Posizione", ALIGNS, row.align, (v) => { row.align = v; }));
    return list;
  };

  // Spazio vuoto della griglia: ci si può trascinare un'immagine (anche dal computer) o caricarne una
  const emptySlotItem = (row, r, i) => {
    const fill = (img) => {
      row.images[i] = img;
      state.selected = { row: r, index: i };
      markDirty();
      renderGallery();
    };
    const slot = $(
      "div",
      {
        class: "cms-item cms-slot-empty",
        "aria-label": `Spazio vuoto ${i + 1} della riga ${r + 1}`,
        ondragover: (event) => {
          if (!drag && !event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          slot.classList.add("is-drop-target");
        },
        ondragleave: () => slot.classList.remove("is-drop-target"),
        ondrop: (event) => {
          slot.classList.remove("is-drop-target");
          event.preventDefault();
          if (drag) {
            // l'immagine trascinata prende questo spazio; dove stava resta uno spazio vuoto (se era in una griglia)
            const from = state.rows[drag.row];
            const img = from.images[drag.index];
            if (from.layout === "grid") from.images[drag.index] = emptySlot();
            else from.images.splice(drag.index, 1);
            drag = null;
            fill(img);
          } else {
            const file = [...event.dataTransfer.files].find((f) => f.type.startsWith("image/"));
            if (file) fill(newImage(file));
          }
        },
      },
      [
        $("span", { class: "cms-slot-label", text: "Spazio vuoto" }),
        $("div", { class: "cms-inline" }, [
          button("+ Immagine", () => filePicker(false, ([file]) => fill(newImage(file)))),
          button("✕", () => {
            row.images.splice(i, 1);
            markDirty();
            renderGallery();
          }, { title: "Elimina lo spazio (le caselle successive scorrono indietro)", class: "cms-btn cms-btn--danger" }),
        ]),
      ],
    );
    return slot;
  };

  const addFiles = (rowIndex, files) => {
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (!images.length) return;
    const row = state.rows[rowIndex];
    // in una griglia le nuove immagini occupano prima gli spazi vuoti, poi si aggiungono in fondo
    images.map(newImage).forEach((img) => {
      const free = row.layout === "grid" ? row.images.findIndex((slot) => slot.empty) : -1;
      if (free >= 0) row.images[free] = img;
      else row.images.push(img);
    });
    markDirty();
    renderGallery();
  };

  /* ---------- Pannelli laterali ----------
     Schermi ampi: colonna fissa a sinistra con "Testi e dati" in alto e le impostazioni
     dell'immagine selezionata in basso; a destra l'anteprima della pagina, ridotta in scala.
     Schermi stretti: i pannelli compaiono uno alla volta dal basso. */
  const SPLIT_QUERY = window.matchMedia("(min-width: 900px)");
  const isSplit = () => SPLIT_QUERY.matches;

  const selectedImage = () => {
    const sel = state.selected;
    const img = sel && state.rows[sel.row] ? state.rows[sel.row].images[sel.index] || null : null;
    return img && !img.empty ? img : null;
  };

  const updatePanels = () => {
    if (!ui.contentPanel) return;
    if (isSplit()) {
      ui.contentPanel.hidden = false;
      ui.imagePanel.hidden = !gallery; // senza galleria non ci sono immagini da impostare
    } else {
      ui.contentPanel.hidden = state.view !== "content";
      ui.imagePanel.hidden = !(state.view === "image" && selectedImage());
    }
  };

  // Ridisegna un pannello mantenendo la posizione di scorrimento
  const refill = (panel, fill) => {
    const scroll = panel.scrollTop;
    panel.replaceChildren();
    fill(panel);
    panel.scrollTop = scroll;
    updatePanels();
  };

  const renderContent = () => {
    if (ui.contentPanel) refill(ui.contentPanel, renderContentPanel);
  };

  const renderImageSettings = () => {
    if (!ui.imagePanel) return;
    refill(ui.imagePanel, (panel) => {
      const img = selectedImage();
      if (img) {
        renderImagePanel(panel, img, state.selected);
        return;
      }
      panel.append(
        $("div", { class: "cms-panel-head" }, [$("strong", { text: "Impostazioni immagine" })]),
        $("p", { class: "cms-panel-empty", text: "Seleziona un'immagine nell'anteprima per modificarne dimensioni, posizione, proporzioni e ritaglio." }),
      );
    });
  };

  // Chiamata dalla galleria a ogni modifica: aggiorna solo il pannello dell'immagine
  const renderPanel = () => renderImageSettings();

  const closePanel = () => {
    state.view = null;
    state.selected = null;
    renderGallery();
  };

  const renderImagePanel = (panel, img, sel) => {
    const refresh = () => {
      markDirty();
      renderGallery();
    };

    // Inquadratura: anteprima con le stesse proporzioni dell'immagine nella pagina
    const framing = framingEditor({
      target: img,
      src: img.blobUrl || img.src,
      fit: img.fit === "contain" ? "contain" : img.ratio ? "cover" : "natural",
      ratio: img.ratio,
      live: () => {
        const live = gallery.querySelector(".cms-item.is-selected img");
        if (live) applyFraming(live, img);
      },
      commit: refresh,
    });

    const row = state.rows[sel.row];
    const r = sel.row;
    const i = sel.index;
    const sectionTitle = (text) => $("h3", { class: "cms-section-title", text });

    panel.append(
      $("div", { class: "cms-panel-head" }, [
        $("strong", { text: `Impostazioni immagine · riga ${r + 1}, n. ${i + 1}` }),
        button("Deseleziona", closePanel),
      ]),
      $("p", { class: "cms-panel-path", text: img.file ? `Nuova: ${img.file.name}` : repoPath(img.src) || img.src }),
      $("section", { class: "cms-section" }, [
        sectionTitle("Dimensioni e posizione"),
        $("div", { class: "cms-two cms-row-fields" }, rowControls(row).map((control) => field(control.label, control.element))),
        $("p", { class: "cms-hint", text: "Valgono per tutta la riga. Lo spazio tra le immagini resta sempre uguale, qualunque sia il formato." }),
        $("div", { class: "cms-move" }, [
          $("span", { text: "Sposta" }),
          ...moveButtons(r, i),
          button("Rimuovi", () => {
            row.images.splice(i, 1);
            state.selected = null;
            refresh();
          }, { class: "cms-btn cms-btn--danger" }),
        ]),
      ]),
      sectionTitle("Proporzioni e ritaglio"),
      field(
        "Proporzioni",
        select(RATIOS.map((r) => [r, r ? r.replace(/\s/g, "") : "Originali"]), img.ratio.replace(/\s*\/\s*/, " / "), (value) => {
          img.ratio = value;
          refresh();
        }, "Proporzioni"),
      ),
      field(
        "Visualizzazione",
        select([["", "Ritaglia (riempi)"], ["contain", "Intera (adatta)"]], img.fit === "contain" ? "contain" : "", (value) => {
          img.fit = value;
          refresh();
        }, "Visualizzazione"),
      ),
      framing,
      sectionTitle("File"),
      field("Testo alternativo", $("input", { type: "text", value: img.alt, oninput: (event) => { img.alt = event.target.value; markDirty(); } })),
      state.listing
        ? img === state.home
          ? $("p", { class: "cms-hint cms-hint--accent", text: "✓ Questa è l'immagine mostrata nella home." })
          : button("Mostra questa immagine nella home", () => setHome(img), { class: "cms-btn cms-btn--accent" })
        : null,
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

  // Sincronizza l'anno tra l'elenco lavori e il dato "Anno" della pagina
  const yearMetaIndex = () => state.meta.findIndex((item) => /^anno$/i.test(item.label.trim()));

  // Progetti: righe della descrizione nella scheda (al massimo INTRO_MAX_LINES) e colonna visibile senza scorrere
  const INTRO_MAX_LINES = 14;
  const showInfoFit = () => {
    const info = document.querySelector(".project-info");
    if (!ui.infoFit || !info) return;
    const intro = info.querySelector(".project-intro");
    const lines = intro ? Math.ceil(intro.offsetHeight / parseFloat(getComputedStyle(intro).lineHeight)) || 0 : 0;
    const tooLong = lines > INTRO_MAX_LINES;
    const scrolls = info.dataset.fit === "scroll";
    const count = `${lines} ${lines === 1 ? "riga" : "righe"} su ${INTRO_MAX_LINES}`;
    ui.infoFit.textContent = tooLong
      ? `⚠ Descrizione: ${count}. Accorciala.`
      : scrolls
      ? `⚠ Descrizione: ${count}, ma con questi dati la colonna non si vede tutta: nella scheda bisogna scorrere. Accorcia il testo o togli qualche dato.`
      : `✓ Descrizione: ${count}. La colonna si vede tutta senza scorrere.`;
    ui.infoFit.dataset.fit = tooLong || scrolls ? "scroll" : "full";
  };
  document.addEventListener("project-info-fit", showInfoFit);

  const renderContentPanel = (panel) => {
    const textChanged = () => {
      markDirty();
      previewTexts();
    };

    const input = (value, onInput, attrs = {}) =>
      $("input", { type: "text", value, oninput: (event) => { onInput(event.target.value); textChanged(); }, ...attrs });

    const textarea = (value, onInput, rows = 4) =>
      $("textarea", { rows: String(rows), oninput: (event) => { onInput(event.target.value); textChanged(); } }, [document.createTextNode(value)]);

    // Campo di testo con il pulsante per i link: seleziona le parole, premi il pulsante e scrivi l'indirizzo.
    // Nel testo il link diventa [parole](indirizzo): si può anche scrivere o correggere a mano.
    const LINK_ADDRESS = /^(https?:\/\/|mailto:|tel:|#)|^[\w\-./]+\.html(#[\w-]*)?$/i;
    // Trasforma in link le parole selezionate in un campo (testo o tag): chiede l'indirizzo e scrive [parole](indirizzo)
    const linkSelection = (field) => {
      const { selectionStart: start, selectionEnd: end } = field;
      const words = field.value.slice(start, end);
      if (!words.trim() || /[\[\]\n]/.test(words)) {
        alert("Seleziona nel campo le parole da trasformare in link (su una sola riga), poi premi di nuovo il pulsante.");
        return;
      }
      let url = (prompt(`Indirizzo del link per "${words.trim()}":\n(es. https://sito.it, mailto:nome@email.it, lavori.html)`) || "").trim();
      if (!url) return;
      if (/^www\./i.test(url)) url = `https://${url}`;
      else if (!/^[a-z]+:/i.test(url) && /^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(url)) url = `mailto:${url}`;
      if (!LINK_ADDRESS.test(url) || /[()\s]/.test(url)) {
        alert("Indirizzo non valido: usa un sito (https://...), un'email (mailto:...) o una pagina del sito (es. lavori.html).");
        return;
      }
      // gli spazi all'inizio e alla fine della selezione restano fuori dal link
      const lead = words.match(/^\s*/)[0];
      const trail = words.match(/\s*$/)[0];
      field.setRangeText(`${lead}[${words.trim()}](${url})${trail}`, start, end, "end");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.focus();
    };

    const richTextarea = (value, onInput, rows = 4) => {
      const area = textarea(value, onInput, rows);
      const addLink = () => linkSelection(area);
      return $("div", { class: "cms-rich" }, [
        area,
        button("Aggiungi link alla selezione", addLink, { class: "cms-btn cms-btn--small" }),
      ]);
    };

    const section = (title, children) =>
      $("section", { class: "cms-section" }, [$("h3", { class: "cms-section-title", text: title }), ...children]);

    // Elenco lavori (ordinamento)
    const listingSection = !isProject
      ? null
      : state.listing
      ? section("Elenco lavori", [
          field("Nome nell'elenco", input(state.listing.name, (v) => { state.listing.name = v; })),
          $("div", { class: "cms-two" }, [
            field(
              "Anno",
              input(state.listing.year, (v) => {
                state.listing.year = v;
                const idx = yearMetaIndex();
                if (idx >= 0) {
                  state.meta[idx].value = v;
                  const metaInput = panel.querySelector(`[data-meta-value="${idx}"]`);
                  if (metaInput) metaInput.value = v;
                }
              }, { inputmode: "numeric", maxlength: "4", pattern: "\\d{4}" }),
            ),
            field("Tipologia", input(state.listing.category, (v) => { state.listing.category = v; }, { list: "cms-categories" })),
          ]),
          $("datalist", { id: "cms-categories" }, state.categories.map((c) => $("option", { value: c }))),
          $("p", { class: "cms-hint", text: "Anno e tipologia servono all'ordinamento della pagina Lavori: l'elenco viene riordinato automaticamente per anno." }),
        ])
      : section("Elenco lavori", [$("p", { class: "cms-hint", text: "Questa pagina non è presente in lavori.html." })]);

    // Immagine nella home (finestra tra "Portfolio," e "Io sono")
    ui.homePicker = $("div", { class: "cms-home-picker" });
    fillHomePicker(ui.homePicker);
    const homeSection = isProject && state.listing
      ? section("Immagine nella home", [
          ui.homePicker,
          $("p", {
            class: "cms-hint",
            text: "Compare nella finestra della home tra “Portfolio,” e “Io sono”, ritagliata per riempirla (l'anteprima qui sopra ha le stesse proporzioni). Senza immagine il progetto non compare nella home.",
          }),
        ])
      : null;

    // Immagine alternativa per la vista a griglia di Lavori (facoltativa)
    ui.gridPicker = $("div", { class: "cms-home-picker cms-grid-picker" });
    fillGridPicker(ui.gridPicker);
    const gridSection = isProject && state.listing
      ? section("Immagine alternativa per visualizzazione griglia", [
          ui.gridPicker,
          gridScaleControl(),
          $("p", {
            class: "cms-hint",
            text: "Usata solo nella vista Griglia della pagina Lavori, con le sue proporzioni (orizzontale o verticale). Senza immagine alternativa la griglia usa l'immagine della home.",
          }),
        ])
      : null;

    // Titolo
    const titleSection = isHome
      ? section("Titolo", [
          ...state.homeLines.map((line, i) =>
            field(HOME_LABELS[i] || `Parte ${i + 1}`, input(line, (v) => { state.homeLines[i] = v; })),
          ),
          $("p", { class: "cms-hint", text: "Le parole del titolo della home: posizione, dimensioni, immagini e animazioni restano quelle attuali." }),
        ])
      : section("Titolo", [
      field("Titolo della pagina", textarea(state.title, (v) => { state.title = v; }, 2), "Vai a capo per spezzare il titolo su più righe."),
    ]);

    // Dati del progetto
    const metaRows = state.meta.map((item, i) => {
      const valueInput = input(item.value, (v) => {
          item.value = v;
          if (i === yearMetaIndex() && state.listing) {
            state.listing.year = v;
            const yearInput = panel.querySelector('[inputmode="numeric"]');
            if (yearInput) yearInput.value = v;
          }
        }, { "aria-label": "Valore", placeholder: "Valore (più nomi: separati da virgola)", "data-meta-value": String(i) });
      return $("div", { class: "cms-list-row cms-list-row--link" }, [
        input(item.label, (v) => { item.label = v; }, { "aria-label": "Etichetta", placeholder: "Etichetta" }),
        valueInput,
        button("Link", () => linkSelection(valueInput), { title: "Trasforma in link le parole selezionate nel valore" }),
        button("↑", () => { if (i > 0) { state.meta.splice(i - 1, 0, state.meta.splice(i, 1)[0]); textChanged(); renderContent(); } }, { title: "Sposta su", disabled: i === 0 ? "" : null }),
        button("↓", () => { if (i < state.meta.length - 1) { state.meta.splice(i + 1, 0, state.meta.splice(i, 1)[0]); textChanged(); renderContent(); } }, { title: "Sposta giù", disabled: i === state.meta.length - 1 ? "" : null }),
        button("✕", () => { state.meta.splice(i, 1); textChanged(); renderContent(); }, { title: "Rimuovi", class: "cms-btn cms-btn--danger" }),
      ]);
    });
    const metaSection = !state.hasMeta ? null : section("Dati del progetto", [
      $("p", {
        class: "cms-hint",
        text: "Riga dei tag sotto il titolo, nell'ordine scelto qui. Anno e Progetto mostrano solo il valore. Più valori in un dato (es. Gruppo di lavoro: Nome, Nome, Nome) vanno su una riga a sé. Link: seleziona un nome nel valore e premi \"Link\" (diventa [Nome](indirizzo)).",
      }),
      ...metaRows,
      button("+ Aggiungi dato", () => { state.meta.push({ label: "", value: "" }); textChanged(); renderContent(); }),
    ]);

    // Progetti: una sola descrizione, con le righe contate sotto il campo (misura fatta sull'anteprima)
    ui.infoFit = isProject ? $("p", { class: "cms-hint cms-fit", role: "status" }) : null;
    showInfoFit();
    const introName = isProject ? "Descrizione del progetto" : "Testo principale";

    // Testo principale: indipendente dal titolo, si aggiunge, si modifica e si elimina
    const introSection = !INTRO
      ? null
      : state.hasIntro
      ? section(introName, [
          ui.infoFit,
          field("Testo", richTextarea(state.intro, (v) => { state.intro = v; }, 6), "Metti tra *asterischi* le parti da evidenziare in verde. Vai a capo per una nuova riga. Link: seleziona le parole e premi \"Aggiungi link alla selezione\" (nel testo diventano [parole](indirizzo))."),
          button("Elimina testo principale", () => {
            if (state.intro.trim() && !confirm("Eliminare il testo principale? Il titolo resta com'è.")) return;
            state.hasIntro = false;
            textChanged();
            renderContent();
          }, { class: "cms-btn cms-btn--danger" }),
        ])
      : section(introName, [
          $("p", { class: "cms-hint", text: isHome ? "Il testo grande con cui inizia la presentazione, sotto la prima schermata." : "Il testo grande sotto il titolo, con lo stesso stile delle altre pagine." }),
          button("+ Aggiungi testo principale", () => {
            state.hasIntro = true;
            textChanged();
            renderContent();
          }),
        ]);

    // Blocchi: testo (titolo + paragrafi) oppure dati tecnici (titolo + righe etichetta/valore, come la riga dei tag)
    const moveRow = (list, i, d) => { list.splice(i + d, 0, list.splice(i, 1)[0]); textChanged(); renderContent(); };
    const specsEditor = (block) => {
      block.items = block.items || [];
      return [
        ...block.items.map((item, j) => {
          const valueInput = input(item.value, (v) => { item.value = v; }, { "aria-label": "Valore", placeholder: "Valore (più valori: separati da virgola)" });
          return $("div", { class: "cms-list-row cms-list-row--link" }, [
            input(item.label, (v) => { item.label = v; }, { "aria-label": "Etichetta", placeholder: "Etichetta (es. Formato)" }),
            valueInput,
            button("Link", () => linkSelection(valueInput), { title: "Trasforma in link le parole selezionate nel valore" }),
            button("↑", () => { if (j > 0) moveRow(block.items, j, -1); }, { title: "Sposta su", disabled: j === 0 ? "" : null }),
            button("↓", () => { if (j < block.items.length - 1) moveRow(block.items, j, 1); }, { title: "Sposta giù", disabled: j === block.items.length - 1 ? "" : null }),
            button("✕", () => { block.items.splice(j, 1); textChanged(); renderContent(); }, { title: "Rimuovi", class: "cms-btn cms-btn--danger" }),
          ]);
        }),
        button("+ Aggiungi riga", () => { block.items.push({ label: "", value: "" }); textChanged(); renderContent(); }),
      ];
    };
    const blocks = state.details.map((block, i) =>
      $("div", { class: "cms-block" }, [
        $("div", { class: "cms-block-head" }, [
          $("strong", { text: `${block.type === "specs" ? "Dati tecnici" : "Blocco"} ${i + 1}` }),
          button("↑", () => { if (i > 0) { state.details.splice(i - 1, 0, state.details.splice(i, 1)[0]); textChanged(); renderContent(); } }, { title: "Sposta su", disabled: i === 0 ? "" : null }),
          button("↓", () => { if (i < state.details.length - 1) { state.details.splice(i + 1, 0, state.details.splice(i, 1)[0]); textChanged(); renderContent(); } }, { title: "Sposta giù", disabled: i === state.details.length - 1 ? "" : null }),
          button("Elimina", () => {
            if (blockFilled(block) && !confirm(`Eliminare il blocco "${block.title || i + 1}"?`)) return;
            state.details.splice(i, 1);
            textChanged();
            renderContent();
          }, { class: "cms-btn cms-btn--danger" }),
        ]),
        field("Titolo del blocco", textarea(block.title, (v) => { block.title = v; }, 2), "Facoltativo: se lo lasci vuoto il blocco non ha il riquadro verde. Vai a capo per spezzare il titolo su più righe."),
        block.type === "specs"
          ? field(
              "Colore dei valori",
              select([["", "Colorati (come i tag)"], ["plain", "Colore del testo (bianco / nero)"]], block.plain ? "plain" : "", (value) => {
                block.plain = value === "plain";
                textChanged();
              }, "Colore dei valori"),
            )
          : isProject
          ? null // progetti: titolo sopra e testo sotto, i blocchi si affiancano da soli
          : field(
              "Posizione del testo",
              select([["right", "Colonna di destra"], ["left", "Colonna di sinistra"]], block.align === "left" ? "left" : "right", (value) => {
                block.align = value;
                textChanged();
              }, "Posizione del testo"),
            ),
        ...(block.type === "specs"
          ? [$("p", { class: "cms-hint", text: isAbout
              ? "Etichetta = testo verde a destra (data, livello). Valori = voci a sinistra, separate da virgola: *asterischi* = verde; un valore che comincia con > va a capo, più piccolo, sotto la voce. Link: seleziona le parole nel valore e premi \"Link\"."
              : "Righe come quella dei tag sotto il titolo: etichetta piccola + valore in verde. Link: seleziona le parole nel valore e premi \"Link\"." }), ...specsEditor(block)]
          : [field("Testo", richTextarea(block.text, (v) => { block.text = v; }, 7), "Lascia una riga vuota tra un paragrafo e l'altro. *Asterischi* = verde. Link: seleziona le parole e premi \"Aggiungi link alla selezione\" (nel testo diventano [parole](indirizzo)).")]),
      ]),
    );
    const detailsSection = !hasBlocks ? null : section(isHome ? "Testi brevi della presentazione" : isAbout ? "Sezioni (Formazione, Competenze…) e dati tecnici" : "Dati tecnici", [
      ...blocks,
      isProject ? null : button("+ Aggiungi blocco di testo", () => { state.details.push({ type: "text", title: "", text: "", align: "right" }); textChanged(); renderContent(); }),
      button("+ Aggiungi blocco di dati tecnici", () => { state.details.push({ type: "specs", title: isProject ? "" : "Info", plain: false, items: [{ label: "", value: "" }] }); textChanged(); renderContent(); }),
    ]);

    // Eliminazione del progetto
    const dangerSection = !isProject ? null : section("Elimina progetto", [
      $("p", { class: "cms-hint", text: "Elimina questa pagina e la sua voce dall'elenco lavori. Operazione definitiva." }),
      button("Elimina questo progetto…", removeProject, { class: "cms-btn cms-btn--danger" }),
    ]);

    panel.append(
      $("div", { class: "cms-panel-head" }, [$("strong", { text: isProject ? "Testi e dati del progetto" : "Testi della pagina" }), button("Chiudi", closePanel, { class: "cms-btn cms-only-narrow" })]),
      // le sezioni assenti in questa pagina sono null: append() le scriverebbe come testo "null"
      ...[listingSection, homeSection, gridSection, titleSection, metaSection, introSection, detailsSection, dangerSection].filter(Boolean),
    );
  };

  // Home: nomi dei campi per le parole del titolo, nell'ordine in cui compaiono
  const HOME_LABELS = ["Nome"];

  /* ---------- Immagine nella home ---------- */
  // Proporzioni della finestra della home: un solo valore, --home-image-ratio in style.css
  const homeImageRatio = () =>
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--home-image-ratio")) || 2;

  const setHome = (image) => {
    if (state.home && state.home !== image && state.home.blobUrl && !galleryImages().includes(state.home)) {
      URL.revokeObjectURL(state.home.blobUrl);
    }
    if (image !== state.home) state.homeFraming = { pos: "", zoom: 1 }; // nuova immagine: inquadratura da capo
    state.home = image;
    markDirty();
    renderGallery(); // aggiorna anche le miniature della scelta
  };

  const galleryImages = () => state.rows.flatMap((row) => row.images).filter((img) => !img.empty);

  // Anteprima della scelta attuale + miniature delle immagini della pagina tra cui scegliere
  const fillHomePicker = (box) => {
    const images = galleryImages();
    const current = state.home;
    const currentUrl = current ? current.blobUrl || current.src : "";
    const own = current && !images.includes(current); // immagine caricata solo per la home

    box.replaceChildren(
      currentUrl
        ? framingEditor({
            target: state.homeFraming,
            src: currentUrl,
            fit: "cover",
            ratio: `${homeImageRatio()} / 1`, // le stesse proporzioni della finestra della home (style.css)
            commit: markDirty,
          })
        : $("div", { class: "cms-home-preview is-empty" }, [$("span", { text: "Nessuna immagine: il progetto non compare nella home" })]),
      $("p", {
        class: "cms-panel-path",
        text: !current ? "" : current.file ? `Nuova: ${current.file.name}` : repoPath(current.src) || current.src,
      }),
      images.length
        ? $(
            "div",
            { class: "cms-home-thumbs", role: "group", "aria-label": "Immagini della pagina" },
            images.map((image, n) =>
              $(
                "button",
                {
                  type: "button",
                  class: `cms-home-thumb${image === current ? " is-selected" : ""}`,
                  title: image === current ? "Immagine della home" : "Usa nella home",
                  "aria-pressed": image === current ? "true" : "false",
                  "aria-label": `Immagine ${n + 1} della pagina`,
                  onclick: () => setHome(image),
                },
                [$("img", { src: image.blobUrl || image.src, alt: "" })],
              ),
            ),
          )
        : $("p", { class: "cms-hint", text: "La pagina non ha ancora immagini nella galleria: puoi caricarne una solo per la home." }),
      $("div", { class: "cms-inline" }, [
        button(own ? "Sostituisci immagine…" : "Carica un'altra immagine…", () =>
          filePicker(false, ([file]) => setHome({ src: "", file, blobUrl: URL.createObjectURL(file) })),
        ),
        current ? button("Nessuna", () => setHome(null), { class: "cms-btn cms-btn--danger" }) : null,
      ]),
    );
  };

  /* ---------- Immagine alternativa per la griglia ---------- */
  const setGrid = (image) => {
    if (state.grid && state.grid.blobUrl) URL.revokeObjectURL(state.grid.blobUrl);
    state.grid = image;
    markDirty();
    if (ui.gridPicker) fillGridPicker(ui.gridPicker);
    if (ui.showGridScale) ui.showGridScale();
  };

  // Anteprima con le proporzioni dell'immagine (nessun ritaglio) + carica / sostituisci / elimina
  const fillGridPicker = (box) => {
    const current = state.grid;
    const url = current ? current.blobUrl || current.src : "";
    box.replaceChildren(
      url
        ? $("div", { class: "cms-grid-preview" }, [$("img", { src: url, alt: "" })])
        : $("div", { class: "cms-home-preview is-empty" }, [$("span", { text: "Nessuna immagine alternativa: nella griglia compare l'immagine della home" })]),
      $("p", {
        class: "cms-panel-path",
        text: !current ? "" : current.file ? `Nuova: ${current.file.name}` : repoPath(current.src) || current.src,
      }),
      $("div", { class: "cms-inline" }, [
        button(current ? "Sostituisci immagine…" : "Carica immagine…", () =>
          filePicker(false, ([file]) => setGrid({ src: "", file, blobUrl: URL.createObjectURL(file) })),
        ),
        current ? button("Elimina", () => setGrid(null), { class: "cms-btn cms-btn--danger" }) : null,
      ]),
    );
  };

  // Dimensione nella griglia (50–200%): anteprima in un riquadro grande come una casella della griglia
  // (tratteggiato); oltre il 100% l'immagine esce dalla casella, come succede nella pagina Lavori
  const GRID_SCALE_MIN = 50;
  const GRID_SCALE_MAX = 200;
  const gridScaleControl = () => {
    const value = $("span", { class: "cms-frame-value" });
    const img = $("img", { alt: "" });
    const cell = $("div", { class: "cms-grid-scale-cell" }, [$("div", { class: "cms-grid-scale-frame" }, [img])]);
    const input = $("input", { type: "range", min: String(GRID_SCALE_MIN), max: String(GRID_SCALE_MAX), step: "5" });
    const show = () => {
      const scale = state.gridScale;
      input.value = String(scale);
      value.textContent = ` ${scale}%`;
      cell.style.setProperty("--grid-scale", String(scale / 100));
      const current = state.grid || state.home;
      const url = current ? current.blobUrl || current.src : "";
      img.hidden = !url;
      if (url && img.getAttribute("src") !== url) img.src = url;
    };
    input.addEventListener("input", () => {
      state.gridScale = Number(input.value);
      markDirty();
      show();
    });
    ui.showGridScale = show;
    show();
    return $("div", { class: "cms-grid-scale" }, [
      $("label", { class: "cms-field" }, [$("span", { class: "cms-frame-label" }, [document.createTextNode("Dimensione nella griglia"), value]), input]),
      $("div", { class: "cms-grid-scale-stage" }, [cell]),
      $("div", { class: "cms-inline" }, [
        button("Ripristina 100%", () => {
          if (state.gridScale === 100) return;
          state.gridScale = 100;
          markDirty();
          show();
        }),
      ]),
      $("p", { class: "cms-hint", text: "Il riquadro tratteggiato è lo spazio di una copertina nella griglia: sotto il 100% l'immagine si rimpicciolisce, sopra il 100% si ingrandisce e può uscire dal riquadro." }),
    ]);
  };

  /* ---------- Barra degli strumenti ---------- */
  const setStatus = (text, kind = "") => {
    if (!ui.status) return;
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
    ui.folder = $("input", { type: "text", class: "cms-input", value: guessFolder(), "aria-label": "Cartella del progetto per le nuove immagini (divise da sole in Copertina e Galleria; quelle della griglia in images/griglia)", spellcheck: "false" });
    ui.optimize = $("input", { type: "checkbox", checked: "" });
    ui.status = $("span", { class: "cms-status", role: "status", "aria-live": "polite" });
    ui.save = button("Salva", save, { class: "cms-btn cms-btn--primary" });
    ui.discard = button("Annulla modifiche", () => {
      if (confirm("Annullare tutte le modifiche non salvate?")) {
        state.dirty = false;
        location.reload();
      }
    });

    ui.toolbar = $("div", { class: "cms-toolbar", role: "toolbar", "aria-label": `Modifica ${noun}` }, [
      $("strong", { class: "cms-title", text: `CMS · ${pageFile}` }),
      button("Testi e dati", () => {
        state.view = state.view === "content" ? null : "content";
        state.selected = null;
        renderGallery();
      }, { class: "cms-btn cms-btn--accent cms-only-narrow" }),
      gallery ? $("label", { class: "cms-inline", title: "Le nuove immagini vanno da sole nelle sottocartelle Copertina (immagine della scheda) e Galleria; quelle della griglia in images/griglia" }, [$("span", { text: "Cartella progetto" }), ui.folder]) : null,
      gallery ? $("label", { class: "cms-inline", title: "Converte JPG/PNG in WebP con lato massimo 2400px" }, [ui.optimize, $("span", { text: "Ottimizza (WebP)" })]) : null,
      ui.status,
      ui.discard,
      ui.save,
      $("a", { class: "cms-btn", href: "admin.html", text: "Progetti" }),
      button("Esci", exit),
    ]);

    ui.contentPanel = $("aside", { class: "cms-panel cms-panel--content", "aria-label": isProject ? "Testi e dati del progetto" : "Testi della pagina", hidden: "" });
    ui.imagePanel = $("aside", { class: "cms-panel cms-panel--image", "aria-label": "Impostazioni immagine", hidden: "" });
    ui.sidebar = $("div", { class: "cms-sidebar" }, [ui.contentPanel, ui.imagePanel]);
    document.body.append(ui.sidebar, ui.toolbar);
    setupStage();
  };

  /* ---------- Anteprima in scala ----------
     La pagina viene impaginata alla larghezza reale della finestra (stesso layout del sito)
     e poi ridotta in proporzione per stare nell'area a destra: nessuna deformazione,
     scorrimento solo verticale. */
  const setupStage = () => {
    const main = document.querySelector("main.landing-page");
    if (!main) return;
    ui.stage = $("div", { class: "cms-stage" });
    ui.stageInner = $("div", { class: "cms-stage-inner" });
    main.before(ui.stage);
    ui.stage.append(ui.stageInner);
    ui.stageInner.append(main);

    const fit = () => {
      document.body.style.setProperty("--cms-toolbar-h", `${ui.toolbar.offsetHeight}px`);
      const split = isSplit();
      document.body.classList.toggle("cms-split", split);
      if (!split) {
        main.style.width = "";
        main.style.transform = "";
        ui.stageInner.style.height = "";
        return;
      }
      const layoutWidth = window.innerWidth;
      const scale = Math.min(1, ui.stageInner.clientWidth / layoutWidth);
      main.style.width = `${layoutWidth}px`;
      main.style.transform = `scale(${scale})`;
      ui.stageInner.style.height = `${Math.ceil(main.offsetHeight * scale)}px`;
    };

    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(() => fit());
      observer.observe(main);
      observer.observe(ui.toolbar);
    }
    window.addEventListener("resize", fit);
    SPLIT_QUERY.addEventListener("change", () => {
      fit();
      updatePanels();
    });
    fit();
  };

  /* ---------- Preparazione file caricati ---------- */
  const measureFile = (file) =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      const done = () => {
        URL.revokeObjectURL(url);
        resolve({ w: image.naturalWidth || 0, h: image.naturalHeight || 0 });
      };
      image.onload = done;
      image.onerror = done;
      image.src = url;
    });

  const prepareFile = async (file) => {
    const optimizable = /^image\/(jpeg|png|webp)$/.test(file.type);
    const original = new Uint8Array(await file.arrayBuffer());
    const baseName = slugify(file.name.replace(/\.[^.]+$/, "")).replace(/^progetto$/, "immagine");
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
          return { bytes: new Uint8Array(await blob.arrayBuffer()), baseName, ext: "webp", w: canvas.width, h: canvas.height };
        }
      } catch (error) {
        /* se la conversione non riesce si carica il file originale */
      }
    }
    return { bytes: original, baseName, ext: originalExt, ...(await measureFile(file)) };
  };

  /* ---------- Salvataggio (un unico commit) ---------- */
  const validate = () => {
    if (isHome) {
      if (state.homeLines.some((line) => !line.trim())) return "Le parole del titolo non possono essere vuote.";
    } else if (!plainTitle()) return "Il titolo non può essere vuoto.";
    if (state.listing) {
      if (!state.listing.name.trim()) return "Il nome nell'elenco lavori non può essere vuoto.";
      if (!/^\d{4}$/.test(state.listing.year.trim())) return "L'anno deve essere di 4 cifre (es. 2026).";
      if (!state.listing.category.trim()) return "Indica la tipologia del progetto.";
    }
    const folder = ui.folder.value.trim().replace(/^\/+|\/+$/g, "");
    if (gallery && !/^images(\/[\w.-]+)*$/.test(folder)) return "La cartella deve trovarsi dentro images/ (es. images/progetto).";
    return null;
  };

  const save = async () => {
    if (state.busy) return;
    const problem = validate();
    if (problem) {
      setStatus(problem, "error");
      return;
    }
    const folder = ui.folder.value.trim().replace(/^\/+|\/+$/g, "");

    state.busy = true;
    updateToolbar();

    const pending = [];
    try {
      setStatus("Controllo del repository…");
      const ctx = await core.begin();
      const current = ctx.entries.get(pageFile);
      if (!current) throw new Error(`${pageFile} non esiste nel repository.`);
      if (current.sha !== state.sha) {
        throw new Error("La pagina è stata modificata altrove nel frattempo. Ricarica la pagina e ripeti le modifiche.");
      }

      // 1. Nuove immagini (senza duplicati e senza sovrascrivere file diversi), ognuna nella cartella del suo
      //    utilizzo (uploadFolder); un'immagine della galleria scelta anche per la home resta nella galleria
      const roles = new Map();
      state.rows.forEach((row) => row.images.forEach((img) => img.file && roles.set(img, "gallery")));
      if (state.home && state.home.file && !roles.has(state.home)) roles.set(state.home, "home");
      if (state.grid && state.grid.file && !roles.has(state.grid)) roles.set(state.grid, "grid");
      pending.push(...roles.keys());

      const changes = [];
      if (pending.length) {
        const folders = new Map(); // cartella → { shaToPath, usedNames }
        const folderInfo = async (target) => {
          if (!folders.has(target)) {
            const existing = await core.listFolder(target);
            folders.set(target, {
              shaToPath: new Map(existing.map((f) => [f.sha, f.path])),
              usedNames: new Set(existing.map((f) => f.name)),
            });
          }
          return folders.get(target);
        };

        for (let n = 0; n < pending.length; n += 1) {
          const item = pending[n];
          setStatus(`Caricamento immagine ${n + 1} di ${pending.length}…`);
          const target = uploadFolder(folder, roles.get(item));
          const { shaToPath, usedNames } = await folderInfo(target);
          const prepared = await prepareFile(item.file);
          const sha = await core.gitBlobSha(prepared.bytes);

          let path = shaToPath.get(sha);
          if (!path) {
            let name = `${prepared.baseName}.${prepared.ext}`;
            for (let k = 2; usedNames.has(name); k += 1) name = `${prepared.baseName}-${k}.${prepared.ext}`;
            usedNames.add(name);
            path = `${target}/${name}`;
            changes.push({ path, sha: await core.uploadBlob(prepared.bytes) });
            shaToPath.set(sha, path);
          }
          item.pendingSrc = encodePath(path);
          item.w = prepared.w;
          item.h = prepared.h;
        }
        pending.forEach((item) => {
          item.previousSrc = item.src;
          item.src = item.pendingSrc;
        });
      }

      // 2. Pagina del progetto
      setStatus("Aggiornamento della pagina…");
      const nextSource = buildPageSource(state.source);
      changes.push({ path: pageFile, content: nextSource });
      const changedTexts = new Map([[pageFile, nextSource]]);

      // 3. Elenco lavori: nome, anno, tipologia, anteprima della copertina; ordinato per anno
      if (state.listing && ctx.entries.has("lavori.html")) {
        const lavori = await core.readBlobText(ctx, "lavori.html");
        const items = core.parseLavori(lavori);
        const entry = items.find((item) => item.href === pageFile);
        if (entry) {
          entry.name = state.listing.name.trim();
          entry.year = state.listing.year.trim();
          entry.category = state.listing.category.trim();
          entry.home = state.home && state.home.src ? state.home.src : "";
          entry.homeStyle = entry.home ? framingStyle(state.homeFraming) : "";
          entry.grid = state.grid && state.grid.src ? state.grid.src : "";
          entry.gridScale = state.gridScale !== 100 ? String(state.gridScale) : "";
          const updated = core.renderLavori(lavori, items);
          if (updated !== lavori) {
            changes.push({ path: "lavori.html", content: updated });
            changedTexts.set("lavori.html", updated);
          }
        }
      }

      // 4. Immagini non più usate da nessuna pagina
      const nowUsed = collectSrcs();
      pending.forEach((item) => nowUsed.add(item.src));
      const removed = [...state.originalSrcs].filter((src) => !nowUsed.has(src)).map(repoPath);
      if (removed.length) {
        setStatus("Verifica dei riferimenti alle immagini rimosse…");
        const unused = await core.findUnreferenced(ctx, removed, changedTexts);
        if (
          unused.length &&
          confirm(`Queste immagini non sono più usate in nessuna pagina e verranno eliminate dal repository:\n\n${unused.join("\n")}\n\nAnnulla = mantieni i file.`)
        ) {
          unused.forEach((path) => changes.push({ path, delete: true }));
        }
      }

      // 5. Commit
      setStatus("Salvataggio…");
      const result = await core.commit(ctx, changes, `CMS: aggiornato ${pageFile}`);

      const fresh = await core.readFile(pageFile);
      state.source = fresh.text;
      state.sha = fresh.sha;
      pending.forEach((item) => {
        delete item.file;
        delete item.pendingSrc;
        delete item.previousSrc;
      });
      state.originalSrcs = collectSrcs();
      state.originalIntro = state.hasIntro ? state.intro : "";
      state.originalHomeLines = [...state.homeLines];
      state.dirty = false;
      state.busy = false;
      updateToolbar();
      renderContent();
      setStatus(
        result.skippedDeletes.length
          ? `Salvato, ma GitHub non ha eliminato: ${result.skippedDeletes.join(", ")} (i file restano nel repository).`
          : "Salvato. Il sito pubblico si aggiorna entro 1–2 minuti.",
        "ok",
      );
    } catch (error) {
      // Ripristina i percorsi: un nuovo "Salva" ricarica tutto da capo
      pending.forEach((item) => {
        if (item.pendingSrc && "previousSrc" in item) item.src = item.previousSrc;
        delete item.pendingSrc;
        delete item.previousSrc;
      });
      state.busy = false;
      updateToolbar();
      setStatus(error.message || String(error), "error");
    }
  };

  /* ---------- Eliminazione del progetto ---------- */
  const removeProject = async () => {
    const name = (state.listing && state.listing.name) || plainTitle();
    if (!confirm(`Eliminare definitivamente il progetto "${name}"?\n\nLa pagina ${pageFile} e la sua voce nell'elenco lavori verranno rimosse.`)) return;
    state.busy = true;
    updateToolbar();
    setStatus("Eliminazione del progetto…");
    try {
      await core.deleteProject(pageFile, async (paths) =>
        confirm(`Eliminare anche le immagini usate solo da questo progetto?\n\n${paths.join("\n")}\n\nAnnulla = mantieni le immagini.`),
      );
      state.dirty = false;
      location.href = "admin.html?eliminato=" + encodeURIComponent(name);
    } catch (error) {
      state.busy = false;
      updateToolbar();
      setStatus(error.message || String(error), "error");
    }
  };

  /* ---------- Avvio / uscita ---------- */
  const start = async () => {
    document.body.classList.add("cms-active");
    try {
      await core.verifyAccess();
      const [file, lavori] = await Promise.all([
        core.readFile(pageFile),
        core.readFile("lavori.html").catch(() => null),
      ]);
      const parsed = parseSource(file.text);
      const items = lavori ? core.parseLavori(lavori.text) : [];
      const entry = items.find((item) => item.href === pageFile);

      Object.assign(state, {
        source: file.text,
        sha: file.sha,
        rows: parsed.rows,
        title: parsed.title,
        meta: parsed.meta,
        hasMeta: parsed.hasMeta,
        intro: parsed.intro,
        hasIntro: parsed.hasIntro,
        originalIntro: parsed.intro,
        homeLines: parsed.homeLines,
        originalHomeLines: [...parsed.homeLines],
        details: parsed.details,
        originalDetails: JSON.stringify(parsed.details),
        listing: entry ? { name: entry.name, year: entry.year, category: entry.category } : null,
        categories: [...new Set(items.map((item) => item.category).filter(Boolean))].sort(),
        selected: null,
        view: "content",
        dirty: false,
        busy: false,
      });
      // immagine della home: se è anche nella galleria si usa lo stesso oggetto (spostarla o cambiarne il file la segue)
      state.home = entry && entry.home ? parsed.rows.flatMap((row) => row.images).find((image) => image.src === entry.home) || { src: entry.home } : null;
      state.homeFraming = parseFraming(entry ? entry.homeStyle : "");
      state.grid = entry && entry.grid ? { src: entry.grid } : null;
      const gridScale = parseInt(entry && entry.gridScale, 10);
      state.gridScale = gridScale >= GRID_SCALE_MIN && gridScale <= GRID_SCALE_MAX ? gridScale : 100;
      state.originalSrcs = collectSrcs();

      // Mostra tutto subito (senza le comparse allo scroll) e con i testi del file salvato
      document.querySelectorAll(".project-reveal").forEach((el) => el.classList.add("is-visible"));
      previewTexts();

      buildToolbar();
      renderGallery();
      renderContent();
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

  // Pulsante di accesso alla modalità modifica (visibile solo a chi ha effettuato l'accesso)
  const launcher = $("button", {
    type: "button",
    class: "cms-launcher",
    text: `Modifica ${noun}`,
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
