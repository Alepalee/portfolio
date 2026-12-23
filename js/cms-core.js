/* ==========================================================================
   CMS PRIVATO — funzioni condivise (usate da admin.html e da js/cms.js)
   --------------------------------------------------------------------------
   Il sito è statico (GitHub Pages): ogni modifica diventa un commit nel repository
   tramite l'API di GitHub, che verifica lato server i permessi del token.
   Nessuna credenziale è scritta nel codice.
   ========================================================================== */

(() => {
  "use strict";

  const REPO = { owner: "Alepalee", repo: "portfolio", branch: "main" };
  const TOKEN_KEY = "cms-token";
  const API = "https://api.github.com";
  const repoUrl = `/repos/${REPO.owner}/${REPO.repo}`;
  const TEXT_EXT = /\.(html|css|js)$/i; // file in cui cercare riferimenti prima di eliminare un'immagine
  const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

  /* ---------- Token ---------- */
  const getToken = () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    } catch (error) {
      return null;
    }
  };

  const setToken = (token, remember) => {
    try {
      clearToken();
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
      return true;
    } catch (error) {
      return false;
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

  /* ---------- Testo e codifiche ---------- */
  const escAttr = (value) =>
    String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const escHtml = (value) =>
    String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");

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
    String(name)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "progetto";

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

  /* Testo "ricco" semplificato usato nei campi del CMS:
     *parole* = evidenziate in verde (span.text-accent), a capo = <br>,
     [parole](indirizzo) = link (a.text-link; i siti esterni si aprono in una nuova scheda) */
  const LINK_RE = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;

  // Indirizzi ammessi nei link: siti (http/https), email (mailto:), telefono (tel:), pagine del sito e ancore.
  // Tutto il resto (es. "javascript:") resta testo normale.
  const safeUrl = (url) => /^(https?:\/\/|mailto:|tel:|#)/i.test(url) || /^[\w\-./]+\.html(#[\w-]*)?$/i.test(url);

  const accent = (html) => html.replace(/\*([^*\n]+)\*/g, '<span class="text-accent">$1</span>');

  // options.accent === false: senza evidenziazione verde (per i valori dei tag, dove "*" è un carattere normale)
  const richToHtml = (text, options = {}) => {
    const mark = options.accent === false ? (html) => html : accent;
    // i link si mettono da parte prima dell'escape (l'indirizzo va in un attributo) e si rimettono alla fine
    const links = [];
    const marked = String(text)
      .trim()
      .replace(LINK_RE, (all, label, url) => {
        if (!safeUrl(url)) return all;
        links.push({ label, url });
        return `\u0000${links.length - 1}\u0000`;
      });
    return mark(escHtml(marked))
      .replace(/\n/g, "<br>")
      .replace(/\u0000(\d+)\u0000/g, (all, index) => {
        const { label, url } = links[Number(index)];
        const external = /^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a class="text-link" href="${escAttr(url)}"${external}>${mark(escHtml(label))}</a>`;
      });
  };

  const htmlToRich = (node) => {
    let out = "";
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        out += child.textContent.replace(/\s+/g, " ");
      } else if (child.nodeName === "BR") {
        out += "\n";
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const inner = htmlToRich(child);
        const href = child.nodeName === "A" ? child.getAttribute("href") || "" : "";
        // text-green (Chi sono) e text-accent (progetti) sono la stessa evidenziazione verde
        if (child.classList.contains("text-accent") || child.classList.contains("text-green")) out += `*${inner.trim()}*`;
        else if (href && safeUrl(href)) out += `[${inner.trim()}](${href})`;
        else out += inner;
      }
    });
    return out.replace(/ *\n */g, "\n").trim();
  };

  /* ---------- API GitHub ---------- */
  const gh = async (path, options = {}) => {
    const token = getToken();
    if (!token) throw new Error("Accesso richiesto: entra da admin.html.");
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

  // La verifica dei permessi è fatta da GitHub: serve il permesso di scrittura sul repository
  const verifyAccess = async () => {
    const repo = await gh(repoUrl);
    if (!repo.permissions || !repo.permissions.push) {
      clearToken();
      throw new Error("Il token non ha il permesso di scrittura su questo repository.");
    }
    return true;
  };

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

  /* ---------- Commit in più passaggi ----------
     begin() legge lo stato attuale del branch; commit() crea un unico commit con tutte le modifiche.
     Ogni modifica: { path, content } (testo), { path, sha } (file già caricato come blob) o { path, delete: true }. */
  const begin = async () => {
    const ref = await gh(`${repoUrl}/git/ref/heads/${REPO.branch}`);
    const headSha = ref.object.sha;
    const headCommit = await gh(`${repoUrl}/git/commits/${headSha}`);
    const tree = await gh(`${repoUrl}/git/trees/${headCommit.tree.sha}?recursive=1`);
    const entries = new Map(tree.tree.filter((e) => e.type === "blob").map((e) => [e.path, e]));
    return { headSha, treeSha: headCommit.tree.sha, entries };
  };

  const uploadBlob = async (bytes) =>
    (await gh(`${repoUrl}/git/blobs`, { method: "POST", body: { content: bytesToBase64(bytes), encoding: "base64" } })).sha;

  const readBlobText = async (ctx, path) => {
    const blob = await gh(`${repoUrl}/git/blobs/${ctx.entries.get(path).sha}`);
    return base64ToText(blob.content);
  };

  const commit = async (ctx, changes, message) => {
    // Un solo cambiamento per percorso (vale l'ultimo); niente eliminazioni di file inesistenti
    const byPath = new Map();
    changes.forEach((change) => byPath.set(change.path, change));
    const list = [...byPath.values()].filter((change) => !change.delete || ctx.entries.has(change.path));

    // Per i file già presenti si usa il loro modo reale (alcuni file del repository sono
    // salvati come "eseguibili", 100755: con un modo diverso GitHub non li trova)
    const modeOf = (path) => (ctx.entries.has(path) ? ctx.entries.get(path).mode : "100644");
    const toTree = (items) =>
      items.map((change) => {
        const mode = modeOf(change.path);
        if (change.delete) return { path: change.path, mode, type: "blob", sha: null };
        if (change.sha) return { path: change.path, mode, type: "blob", sha: change.sha };
        return { path: change.path, mode, type: "blob", content: change.content };
      });

    let newTree;
    let skippedDeletes = [];
    try {
      newTree = await gh(`${repoUrl}/git/trees`, { method: "POST", body: { base_tree: ctx.treeSha, tree: toTree(list) } });
    } catch (error) {
      // Se GitHub rifiuta le eliminazioni, si salva comunque tutto il resto e i file restano
      const deletes = list.filter((change) => change.delete);
      if (!deletes.length || error.status !== 422) throw error;
      skippedDeletes = deletes.map((change) => change.path);
      newTree = await gh(`${repoUrl}/git/trees`, {
        method: "POST",
        body: { base_tree: ctx.treeSha, tree: toTree(list.filter((change) => !change.delete)) },
      });
    }

    const created = await gh(`${repoUrl}/git/commits`, {
      method: "POST",
      body: { message, tree: newTree.sha, parents: [ctx.headSha] },
    });
    try {
      await gh(`${repoUrl}/git/refs/heads/${REPO.branch}`, { method: "PATCH", body: { sha: created.sha, force: false } });
    } catch (error) {
      if (error.status === 422 || error.status === 409) {
        throw new Error("Il sito è stato modificato altrove nello stesso momento. Ricarica la pagina e riprova.");
      }
      throw error;
    }
    return { sha: created.sha, skippedDeletes };
  };

  /* Restituisce, tra i percorsi indicati, quelli non più usati da nessun file del sito.
     changedTexts: testi già aggiornati in questo commit (percorso → testo); excluded: file che verranno eliminati. */
  const findUnreferenced = async (ctx, paths, changedTexts = new Map(), excluded = new Set()) => {
    const candidates = [...new Set(paths)].filter((path) => path && path.startsWith("images/") && ctx.entries.has(path));
    if (!candidates.length) return [];
    const textFiles = [...ctx.entries.keys()].filter(
      (path) => TEXT_EXT.test(path) && !excluded.has(path) && !path.startsWith("node_modules/") && !path.startsWith("src/"),
    );
    const texts = await Promise.all(
      textFiles.map((path) => (changedTexts.has(path) ? changedTexts.get(path) : readBlobText(ctx, path))),
    );
    const corpus = texts.join("\n");
    return candidates.filter((path) => {
      const variants = [path, encodePath(path), encodeURI(path), path.replace(/ /g, "%20")];
      return !variants.some((variant) => corpus.includes(variant));
    });
  };

  /* ---------- Inquadratura delle immagini (zoom e posizione) ----------
     Valida per tutte le immagini gestite dal CMS (galleria, copertina, immagine della home).
     Non crea copie dei file: salva solo parametri CSS nello stile dell'immagine.
     - pos: "x% y%" = punto di interesse (object-position); "" = posizione predefinita del sito
     - zoom: 1 = nessun ingrandimento. L'immagine si ingrandisce attorno al punto di interesse
       (scale + transform-origin) e clip-path la riporta dentro il suo riquadro: il layout non cambia
       e, con il ritaglio (object-fit: cover), non restano mai aree vuote. */
  const FRAMING_ZOOM_MAX = 3;
  const round = (value, digits) => Number(Number(value).toFixed(digits));

  const framingPoint = (pos) => {
    const [x, y] = String(pos || "50% 50%")
      .trim()
      .split(/\s+/)
      .map((v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 50));
    return { x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y ?? 50)) };
  };

  // Proprietà CSS dell'inquadratura ({} se è quella predefinita)
  const framingProps = ({ pos = "", zoom = 1 } = {}) => {
    const props = {};
    const z = Math.min(FRAMING_ZOOM_MAX, Math.max(1, Number(zoom) || 1));
    const hasPos = pos && pos !== "50% 50%";
    if (!hasPos && z === 1) return props;
    const { x, y } = framingPoint(pos);
    const point = `${round(x, 1)}% ${round(y, 1)}%`;
    if (hasPos || z > 1) props["object-position"] = point;
    if (z > 1) {
      const k = 1 - 1 / z; // quanto ritagliare per ogni lato, in proporzione alla distanza dal punto di interesse
      props.scale = String(round(z, 3));
      props["transform-origin"] = point;
      props["clip-path"] = `inset(${round(y * k, 3)}% ${round((100 - x) * k, 3)}% ${round((100 - y) * k, 3)}% ${round(x * k, 3)}%)`;
    }
    return props;
  };

  const framingStyle = (framing) =>
    Object.entries(framingProps(framing))
      .map(([key, value]) => `${key}: ${value}`)
      .join("; ");

  // Applica l'inquadratura a un elemento (anteprime dal vivo); toglie quella precedente
  const applyFraming = (el, framing) => {
    ["object-position", "scale", "transform-origin", "clip-path"].forEach((key) => el.style.removeProperty(key));
    Object.entries(framingProps(framing)).forEach(([key, value]) => el.style.setProperty(key, value));
  };

  // Legge zoom e posizione da uno stile salvato (attributo style o data-home-style)
  const parseFraming = (style) => {
    const probe = document.createElement("span");
    probe.setAttribute("style", style || "");
    const pos = probe.style.objectPosition || "";
    const zoom = parseFloat(probe.style.scale) || 1;
    return { pos: pos === "50% 50%" ? "" : pos, zoom: Math.min(FRAMING_ZOOM_MAX, Math.max(1, zoom)) };
  };

  /* ---------- Elenco lavori (lavori.html) ---------- */
  const LIST_RE = /(<ol class="unified-project-list">)([\s\S]*?)(\n([ \t]*)<\/ol>)/;

  const parseLavori = (text) => {
    const match = text.match(LIST_RE);
    if (!match) throw new Error("Elenco dei lavori non trovato in lavori.html.");
    const doc = new DOMParser().parseFromString(`<ol>${match[2]}</ol>`, "text/html");
    return [...doc.querySelectorAll("li")].map((li) => {
      const link = li.querySelector(".unified-project-link");
      const pick = (selector) => (li.querySelector(selector)?.textContent || "").replace(/[ \t\r\n]+/g, " ").trim();
      return {
        href: link?.getAttribute("href") || "",
        preview: link?.getAttribute("data-preview") || "",
        home: link?.getAttribute("data-home") || "", // immagine mostrata nella home (scelta dal CMS)
        homeStyle: link?.getAttribute("data-home-style") || "", // sua inquadratura (zoom e posizione)
        grid: link?.getAttribute("data-grid") || "", // immagine alternativa per la vista a griglia (facoltativa)
        gridScale: link?.getAttribute("data-grid-scale") || "", // sua dimensione nella griglia, in % (vuoto = 100)
        name: pick(".unified-project-name"),
        year: pick(".unified-project-year"),
        category: pick(".unified-project-category"),
      };
    });
  };

  // Riscrive l'elenco ordinandolo per anno (dal più recente); a parità di anno resta l'ordine esistente
  const renderLavori = (text, items) => {
    const match = text.match(LIST_RE);
    if (!match) throw new Error("Elenco dei lavori non trovato in lavori.html.");
    const i1 = `${match[4]}  `;
    const i2 = `${i1}  `;
    const i3 = `${i2}  `;
    const sorted = items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => (parseInt(b.item.year, 10) || 0) - (parseInt(a.item.year, 10) || 0) || a.index - b.index)
      .map(({ item }) => item);
    const markup = sorted
      .map((item) => {
        const preview = item.preview ? ` data-preview="${escAttr(item.preview)}"` : "";
        const home =
          (item.home ? ` data-home="${escAttr(item.home)}"` : "") +
          (item.home && item.homeStyle ? ` data-home-style="${escAttr(item.homeStyle)}"` : "") +
          (item.grid ? ` data-grid="${escAttr(item.grid)}"` : "") +
          (item.gridScale ? ` data-grid-scale="${escAttr(item.gridScale)}"` : "");
        return [
          `${i1}<li class="unified-project-item">`,
          `${i2}<a class="unified-project-link" href="${escAttr(item.href)}"${preview}${home}>`,
          `${i3}<span class="unified-project-name">${escHtml(item.name)}</span>`,
          `${i3}<span class="unified-project-meta unified-project-year">${escHtml(item.year)}</span>`,
          `${i3}<span class="unified-project-meta unified-project-category">${escHtml(item.category)}</span>`,
          `${i2}</a>`,
          `${i1}</li>`,
        ].join("\n");
      })
      .join("\n");
    return text.replace(match[0], `${match[1]}\n${markup}${match[3]}`);
  };

  /* ---------- Nuova pagina progetto ---------- */
  const projectTemplate = ({ title, year, category }) => {
    const t = escHtml(title);
    return `<!doctype html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escAttr(title)} — progetto di Alessio Palermo.">
  <title>${t} — Alessio Palermo</title>
  <!-- Font scaricati subito: i titoli animati aspettano che siano pronti -->
  <link rel="preload" href="fonts/FunnelDisplay.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="fonts/FunnelSans.woff2" as="font" type="font/woff2" crossorigin>
  <!-- Sfondo animato: scaricato insieme al resto, così è pronto appena compare la pagina -->
  <link rel="preload" href="js/background.js" as="script">
  <!-- Tema chiaro/scuro scelto dal visitatore: applicato prima di disegnare la pagina (niente lampi) -->
  <script src="js/theme.js"></script>
  <!-- Icona del sito nella scheda del browser (il personaggio della home): SVG, PNG di riserva e icona per iPhone -->
  <link rel="icon" href="images/favicon/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="images/favicon/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="images/favicon/apple-touch-icon.png">
  <link rel="stylesheet" href="css/style.css">
  <!-- Testi correnti in Funnel Sans, testi grandi in Funnel Display: per tornare alla versione precedente cancella questa riga -->
  <link rel="stylesheet" href="css/funnel-sans.css">
  <script src="script.js" defer></script>
</head>
<body class="lavori-page project-page">
  <main class="landing-page">
    <div class="landing-canvas">
      <!-- Navigazione globale (uguale in tutte le pagine: stile in css/style.css, sezione NAVIGAZIONE GLOBALE).
           Tre riquadri: le altre pagine principali, tranne quella in cui ci si trova. -->
      <nav class="works-mode-header site-nav" aria-label="Navigazione principale">
        <a class="works-home-link" href="index.html">Alepa.le</a>
        <a href="lavori.html">Lavori</a>
        <a href="contatti.html">Contatti</a>
      </nav>

      <section class="landing-content">
        <!-- Prima schermata: titolo, copertina e dati del progetto (il resto appare scrollando) -->
        <div class="project-hero">
          <!-- Titolo e immagine di copertina -->
          <header class="project-header">
            <h1 class="works-title">${t}</h1>
            <img class="project-cover" src="${EMPTY_IMAGE}" alt="Copertina del progetto ${escAttr(title)}">
          </header>

          <!-- Dati del progetto: aggiungi o rimuovi blocchi .project-meta-item -->
          <dl class="project-meta">
            <div class="project-meta-item">
              <dt>Progetto</dt>
              <dd class="project-tag">${escHtml(category)}</dd>
            </div>
            <div class="project-meta-item">
              <dt>Anno</dt>
              <dd class="project-tag">${escHtml(year)}</dd>
            </div>
            <div class="project-meta-item">
              <dt>Ruolo</dt>
              <dd class="project-tag">Designer</dd>
            </div>
          </dl>
        </div>

        <!-- Testo introduttivo (le parti in evidenza vanno in <span class="text-accent">) -->
        <p class="project-intro">
          Testo introduttivo del progetto.
        </p>

        <!-- Approfondimento: etichetta a sinistra, testo a destra. Duplica il blocco per altre sezioni -->
        <div class="project-details">
          <h2 class="project-tag">Progetto</h2>
          <div class="project-details-text">
            <p>Descrizione del progetto.</p>
          </div>
        </div>

        <!-- Galleria. Classi riga: --full (1 immagine a tutta larghezza), --pair (2 affiancate),
             --center (1 immagine centrata, più stretta), --grid (griglia 2 colonne di tavole) -->
        <section class="project-gallery" aria-label="Immagini del progetto">
        </section>
        <!-- Pulsante verso l'elenco dei lavori (stile in css/style.css, sezione "GUARDA ALTRI LAVORI") -->
        <a class="more-works" href="lavori.html">Guarda altri lavori</a>
      </section>

      <footer>
        <p>Copyright 2026 — ©Alessio Palermo</p>
        <p> <a href="https://www.instagram.com/alepa.archive/">@alepa.archive</a> — <a href="https://www.instagram.com/alepa.le/">@alepa.le</a></p>
      </footer>
    </div>
  </main>
</body>
</html>
`;
  };

  // Crea pagina + voce nell'elenco lavori in un unico commit. Restituisce il nome del file creato.
  const createProject = async ({ title, year, category }) => {
    const ctx = await begin();
    const base = slugify(title);
    let file = `${base}.html`;
    for (let k = 2; ctx.entries.has(file); k += 1) file = `${base}-${k}.html`;

    const lavori = await readBlobText(ctx, "lavori.html");
    const items = parseLavori(lavori);
    items.unshift({ href: file, preview: "", name: title, year, category });

    await commit(
      ctx,
      [
        { path: file, content: projectTemplate({ title, year, category }) },
        { path: "lavori.html", content: renderLavori(lavori, items) },
      ],
      `CMS: nuovo progetto ${title}`,
    );
    return file;
  };

  /* Elimina pagina + voce dell'elenco. confirmImages(paths) decide se eliminare anche
     le immagini che non sono usate da nessun'altra pagina. */
  const deleteProject = async (file, confirmImages) => {
    const ctx = await begin();
    if (!ctx.entries.has(file)) throw new Error(`${file} non esiste nel repository.`);

    const page = await readBlobText(ctx, file);
    const doc = new DOMParser().parseFromString(page, "text/html");
    const images = [...doc.querySelectorAll(".project-header img, .project-gallery img")]
      .map((img) => repoPath(img.getAttribute("src")))
      .filter(Boolean);

    const lavori = await readBlobText(ctx, "lavori.html");
    const all = parseLavori(lavori);
    // anche l'immagine alternativa della griglia, se resta senza altri usi
    const own = all.find((item) => item.href === file);
    if (own && own.grid) images.push(repoPath(own.grid));
    const items = all.filter((item) => item.href !== file);
    const nextLavori = renderLavori(lavori, items);

    const changes = [
      { path: file, delete: true },
      { path: "lavori.html", content: nextLavori },
    ];

    const unused = await findUnreferenced(ctx, images, new Map([["lavori.html", nextLavori]]), new Set([file]));
    if (unused.length && (await confirmImages(unused))) {
      unused.forEach((path) => changes.push({ path, delete: true }));
    }

    await commit(ctx, changes, `CMS: eliminato il progetto ${file}`);
  };

  window.CMSCore = {
    REPO,
    EMPTY_IMAGE,
    getToken,
    setToken,
    clearToken,
    escAttr,
    escHtml,
    escRegex,
    gitBlobSha,
    slugify,
    repoPath,
    encodePath,
    richToHtml,
    htmlToRich,
    gh,
    verifyAccess,
    readFile,
    listFolder,
    begin,
    uploadBlob,
    readBlobText,
    commit,
    findUnreferenced,
    parseLavori,
    renderLavori,
    FRAMING_ZOOM_MAX,
    framingPoint,
    framingProps,
    framingStyle,
    applyFraming,
    parseFraming,
    createProject,
    deleteProject,
  };
})();
