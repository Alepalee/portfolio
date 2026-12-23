/* ==========================================================================
   SCHEDE DEI PROGETTI — i progetti si aprono sopra la pagina Lavori
   Caricato da script.js in due casi:
   1. Pagina Lavori (lavori.html): cliccando una voce della lista o una copertina della griglia il progetto si
      apre in una scheda sovrapposta, senza cambiare pagina. La pagina Lavori resta caricata sotto: chiudendo la
      scheda si ritrova com'era (scorrimento, lista o griglia).
   2. Dentro la scheda: la scheda mostra la vera pagina del progetto (es. tesi.html?scheda=1) in un iframe, quindi
      layout, animazioni e contenuti sono quelli della pagina originale, gestiti dal CMS come sempre; nessun
      contenuto è duplicato. In questa modalità (html.is-sheet, impostata da js/theme.js) la pagina:
      - nasconde la propria navigazione (resta lo spazio, così il layout non cambia) e non carica lo sfondo animato;
      - tiene ferme le sue animazioni di comparsa finché la scheda non la rivela;
      - avvisa la pagina Lavori quando è pronta (font e copertina caricati);
      - "Guarda altri lavori" e Esc chiudono la scheda; i link alle pagine principali aprono la pagina vera.
   Le pagine dei progetti restano raggiungibili anche direttamente (senza ?scheda=1 si comportano come prima).

   Animazione (stile in style.css, sezione "SCHEDE DEI PROGETTI"):
   - apertura: 1) dalla riga cliccata sale un riquadro verde acido fino a occupare tutta la scheda;
               2) subito dopo una superficie nera scende dall'alto e rivela il progetto, già caricato;
   - chiusura: il contrario (il nero risale e lascia il verde, che si richiude verso la riga).
   Le durate sono in TEMPI qui sotto.
   ========================================================================== */
(() => {
  if (window.__projectSheet) return;
  window.__projectSheet = true;

  const root = document.documentElement;
  const SHEET_PARAM = "scheda";
  const TEMPI = {
    green: 260, // fase 1: il verde sale dalla riga
    reveal: 340, // fase 2: il nero scende e rivela il progetto
    hide: 340, // chiusura: il nero risale (come la fase 2 dell'apertura, al contrario)
    collapse: 260, // chiusura: il verde si richiude verso la riga (come la fase 1, al contrario)
    waitMax: 4000, // attesa massima del caricamento del progetto prima di rivelarlo comunque
  };
  const EASE_IN_OUT = [0.65, 0, 0.35, 1];
  // Pagine principali: dentro la scheda i loro link aprono la pagina vera (non dentro la scheda)
  const MAIN_PAGES = ["", "index.html", "lavori.html", "contatti.html", "curriculum.html", "chisono.html", "admin.html"];

  const pageName = (url) => url.pathname.split("/").pop();
  const sameOrigin = (url) => url.origin === window.location.origin;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ========================================================================
     2. DENTRO LA SCHEDA (pagina progetto in modalità scheda)
     ======================================================================== */
  if (root.classList.contains("is-sheet")) {
    const parentWindow = window.parent !== window ? window.parent : null;
    const send = (type, data = {}) => {
      if (parentWindow) parentWindow.postMessage({ projectSheet: type, ...data }, window.location.origin);
    };

    // Rivelata dalla pagina Lavori: le animazioni di comparsa ripartono (style.css: html.is-sheet:not(.sheet-revealed))
    window.addEventListener("message", (event) => {
      if (event.source !== parentWindow || event.origin !== window.location.origin) return;
      if (event.data && event.data.projectSheet === "reveal") {
        root.classList.add("sheet-revealed");
        window.dispatchEvent(new CustomEvent("project-sheet-revealed"));
      }
    });

    // Pronta: font caricati e copertina (o prima immagine) decodificata, al massimo dopo 2,5s
    const decode = (img) => {
      if (!img) return Promise.resolve();
      if (img.complete) return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    };
    const ready = () => {
      const cover = document.querySelector(".project-hero img:not(.project-cover)");
      const waits = [document.fonts ? document.fonts.ready : Promise.resolve(), decode(cover)];
      Promise.race([Promise.all(waits), new Promise((resolve) => setTimeout(resolve, 2500))]).then(() => {
        // due fotogrammi: script.js ha misurato il titolo e sistemato le righe dei dati
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            alignTitle();
            send("ready", { title: document.title });
          })
        );
      });
    };

    // Testo principale (la descrizione del progetto) tra il titolo e la riga dei dati: nella pagina sta sotto la
    // prima schermata, nella scheda si sposta nell'intestazione subito dopo il titolo (aspetto in style.css,
    // sezione "SCHEDE DEI PROGETTI"). Nella scheda l'immagine di copertina non compare.
    const placeIntro = () => {
      const header = document.querySelector(".project-hero > .project-header");
      const intro = document.querySelector(".project-hero ~ .project-intro");
      if (!header || !intro) return;
      const title = header.querySelector(".works-title");
      if (title) title.after(intro);
      else header.prepend(intro);
    };

    // Titolo allineato alla X: la cima delle maiuscole della prima riga sta all'altezza del bordo alto della X
    // (su telefono subito sotto la X).
    // Si misura con le metriche del font (lo spazio tra il bordo del riquadro del titolo e la cima delle lettere)
    // e si sposta l'intestazione con un margine negativo, senza cambiare il resto della prima schermata.
    const ink = document.createElement("canvas").getContext("2d");
    // Telefono: il titolo sta sotto la riga della X (non ci passa sopra né accanto); sopra i 768px è alla sua altezza
    const mobile = window.matchMedia("(max-width: 768px)");
    const MOBILE_TITLE_GAP = 16; // px tra il fondo della X e la cima delle maiuscole

    const alignTitle = () => {
      const header = document.querySelector(".project-hero > .project-header");
      const title = header && header.querySelector(".works-title");
      if (!title) return;
      header.style.transition = "none"; // il margine cambia subito, senza transizioni ereditate
      header.style.marginTop = "0px";
      const panel = window.frameElement && window.frameElement.closest(".project-sheet-panel");
      const close = panel && panel.querySelector(".project-sheet-close");
      const closeBox = close ? close.getBoundingClientRect() : null;
      const panelTop = panel ? panel.getBoundingClientRect().top : 0;
      const target = !closeBox
        ? 24
        : mobile.matches
          ? closeBox.bottom - panelTop + MOBILE_TITLE_GAP
          : closeBox.top - panelTop;
      const style = getComputedStyle(title);
      const size = parseFloat(style.fontSize) || 0;
      const lineHeight = parseFloat(style.lineHeight) || size;
      const first = (title.textContent.trim()[0] || "H").toUpperCase();
      ink.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
      const m = ink.measureText(first);
      if (m.fontBoundingBoxAscent === undefined || !size) return;
      const gap = (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
      const capTop = title.getBoundingClientRect().top + window.scrollY + gap;
      header.style.marginTop = `${Math.round((target - capTop) * 10) / 10}px`;
    };
    let alignTimer = 0;
    const scheduleAlign = () => {
      clearTimeout(alignTimer);
      // dopo script.js, che sui cambi di misura (e quando il font è pronto) ricalcola la dimensione del titolo
      alignTimer = setTimeout(alignTitle, 60);
    };
    window.addEventListener("resize", scheduleAlign);
    window.addEventListener("load", scheduleAlign);
    if (document.fonts) document.fonts.ready.then(scheduleAlign);

    const start = () => {
      placeIntro();
      scheduleAlign();
      ready();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();

    // Link: "Guarda altri lavori" (e ogni link a Lavori) chiude la scheda; le pagine principali si aprono al posto
    // di Lavori; gli altri progetti si aprono nella stessa scheda
    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a[href]");
      if (!link || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      if (!sameOrigin(url)) return;
      const name = pageName(url);
      if (url.pathname === window.location.pathname && url.hash) return; // ancora nella stessa pagina
      event.preventDefault();
      if (name === "lavori.html") send("close");
      else if (MAIN_PAGES.includes(name)) send("navigate", { href: url.href });
      else {
        url.searchParams.set(SHEET_PARAM, "1");
        window.location.replace(url.href); // nessuna voce in più nella cronologia
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") send("close");
    });
    return;
  }

  /* ========================================================================
     1. PAGINA LAVORI
     ======================================================================== */
  const body = document.body;
  if (!body || !body.classList.contains("lavori-page") || body.classList.contains("project-page")) return;

  const LINKS = "a.unified-project-link, a.works-grid-link";
  const isProjectLink = (link) => {
    const url = new URL(link.href, window.location.href);
    return sameOrigin(url) && /\.html$/.test(url.pathname) && !MAIN_PAGES.includes(pageName(url));
  };

  // Elementi della scheda: creati una volta sola; l'iframe invece si crea a ogni apertura e si elimina alla chiusura
  const sheet = document.createElement("div");
  sheet.className = "project-sheet";
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="project-sheet-scrim"></div>' +
    '<div class="project-sheet-panel" role="dialog" aria-modal="true" aria-label="Progetto">' +
    '<div class="project-sheet-green"></div>' +
    '<div class="project-sheet-surface"></div>' +
    '<button class="project-sheet-close" type="button" aria-label="Chiudi il progetto"><span></span></button>' +
    "</div>";
  body.append(sheet);
  const scrim = sheet.querySelector(".project-sheet-scrim");
  const panel = sheet.querySelector(".project-sheet-panel");
  const green = sheet.querySelector(".project-sheet-green");
  const surface = sheet.querySelector(".project-sheet-surface");
  const closeButton = sheet.querySelector(".project-sheet-close");

  let state = "closed"; // closed | opening | open | closing
  let frame = null; // iframe del progetto aperto
  let origin = null; // riga cliccata (la scheda nasce e si richiude lì)
  let greenDone = null; // fine della fase 1
  let frameReady = null; // il progetto è pronto per essere rivelato
  let resolveReady = null;
  let historyPushed = false;
  let revealing = false; // fase 2 iniziata: la superficie del progetto è (anche in parte) visibile
  let running = []; // animazioni in corso (si fermano se si chiude durante l'apertura)
  let turn = 0; // apertura in corso: le attese di un'apertura già chiusa non fanno più nulla

  const HIDDEN = "inset(0% 0% 100% 0%)";
  const FULL = "inset(0% 0% 0% 0%)";
  const FULL_PX = "inset(0px 0px 0px 0px)";

  // Animazioni con Motion (js/vendor/motion.js). Un fotogramma null = il valore che si vede in quel momento: così
  // chiudendo a metà apertura il movimento si inverte da lì, senza salti. Senza Motion o con "riduci movimento"
  // si passa subito al valore finale.
  const animate = (element, property, keyframes, ms, ease = "linear") => {
    if (reducedMotion.matches || !window.Motion) {
      element.style[property] = keyframes[keyframes.length - 1];
      return Promise.resolve();
    }
    const animation = window.Motion.animate(element, { [property]: keyframes }, { duration: ms / 1000, ease });
    running.push(animation);
    return new Promise((resolve) => animation.then(resolve, resolve));
  };
  const stopAll = () => {
    running.forEach((animation) => animation.stop());
    running = [];
  };

  // Fascia della riga cliccata in coordinate della scheda (clip-path: inset(sopra destra sotto sinistra))
  const band = () => {
    const box = panel.getBoundingClientRect();
    const row = origin && origin.isConnected ? origin.getBoundingClientRect() : null;
    if (!row || !box.height) return "inset(50% 0 50% 0)";
    const top = Math.min(Math.max(row.top - box.top, 0), box.height);
    const bottom = Math.min(Math.max(box.bottom - row.bottom, 0), box.height - top);
    const left = Math.min(Math.max(row.left - box.left, 0), box.width);
    const right = Math.min(Math.max(box.right - row.right, 0), box.width - left);
    return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
  };

  // Scorrimento bloccato sotto la scheda (senza far saltare la pagina se la barra di scorrimento sparisce)
  const lockScroll = (on) => {
    if (on) {
      const bar = window.innerWidth - root.clientWidth;
      root.style.setProperty("--sheet-scrollbar", `${Math.max(0, bar)}px`);
    }
    root.classList.toggle("sheet-open", on);
  };

  const send = (type) => {
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ projectSheet: type }, window.location.origin);
  };

  const open = (link) => {
    if (state !== "closed") return;
    state = "opening";
    revealing = false;
    turn += 1;
    const mine = turn;
    origin = link.closest(".unified-project-item, .works-grid-item") || link;
    const url = new URL(link.href, window.location.href);
    url.searchParams.set(SHEET_PARAM, "1");

    frameReady = new Promise((resolve) => (resolveReady = resolve));
    frame = document.createElement("iframe");
    frame.className = "project-sheet-frame";
    frame.title = (link.querySelector(".unified-project-name, .works-grid-name") || link).textContent.trim() || "Progetto";
    panel.setAttribute("aria-label", frame.title);
    frame.src = url.href;
    surface.append(frame);
    // il quadrato del cursore della pagina Lavori sparisce mentre il puntatore è sulla scheda (lì c'è il suo)
    frame.addEventListener("pointerenter", () => root.classList.add("sheet-pointer-in"));
    frame.addEventListener("pointerleave", () => root.classList.remove("sheet-pointer-in"));

    lockScroll(true);
    sheet.hidden = false;
    green.style.clipPath = band();
    surface.style.clipPath = HIDDEN;
    closeButton.style.opacity = "0";
    if (!historyPushed) {
      history.pushState({ projectSheet: true }, "");
      historyPushed = true;
    }

    // Fase 1: il verde sale dalla riga a tutta la scheda
    scrim.style.opacity = "0";
    animate(scrim, "opacity", [0, 1], TEMPI.green);
    greenDone = animate(green, "clipPath", [band(), FULL_PX], TEMPI.green, EASE_IN_OUT);

    // Fase 2 appena il verde è completo e il progetto è pronto: il nero scende e lo rivela
    const wait = new Promise((resolve) => setTimeout(resolve, TEMPI.waitMax));
    Promise.all([greenDone, Promise.race([frameReady, wait])]).then(() => {
      if (state !== "opening" || mine !== turn) return;
      revealing = true;
      send("reveal");
      animate(surface, "clipPath", [HIDDEN, FULL], TEMPI.reveal, EASE_IN_OUT).then(() => {
        if (state !== "opening" || mine !== turn) return;
        state = "open";
        running = [];
        try {
          frame.contentWindow.focus(); // tastiera e rotella scorrono subito il progetto
        } catch (error) {
          closeButton.focus();
        }
      });
      animate(closeButton, "opacity", [0, 1], TEMPI.reveal * 0.5);
    });
  };

  const finishClose = () => {
    stopAll();
    if (frame) frame.remove(); // niente resta del progetto chiuso
    frame = null;
    sheet.hidden = true;
    green.style.clipPath = "";
    surface.style.clipPath = "";
    scrim.style.opacity = "";
    closeButton.style.opacity = "";
    root.classList.remove("sheet-pointer-in");
    lockScroll(false);
    const back = origin && origin.isConnected ? origin.querySelector("a") || origin : null;
    origin = null;
    state = "closed";
    if (back && back.focus) back.focus({ preventScroll: true });
  };

  const close = () => {
    if (state === "closed" || state === "closing") return;
    const from = state === "open" ? FULL : null;
    state = "closing";
    stopAll();
    if (revealing) animate(closeButton, "opacity", [null, 0], TEMPI.hide * 0.5);
    // il nero risale e lascia il verde, che si richiude verso la riga (chiudendo prima che il progetto compaia
    // non c'è nulla da far risalire: il verde torna subito indietro)
    const hidden = revealing ? animate(surface, "clipPath", [from, HIDDEN], TEMPI.hide, EASE_IN_OUT) : Promise.resolve();
    hidden
      .then(() => {
        if (frame) frame.style.visibility = "hidden";
        animate(scrim, "opacity", [null, 0], TEMPI.collapse);
        return animate(green, "clipPath", [null, band()], TEMPI.collapse, EASE_IN_OUT);
      })
      .then(finishClose);
  };

  // Chiusura dalla X, da Esc, da "Guarda altri lavori" o dal tasto Indietro del browser
  const requestClose = () => {
    if (historyPushed && history.state && history.state.projectSheet) history.back(); // poi popstate chiude
    else close();
  };
  window.addEventListener("popstate", () => {
    historyPushed = false;
    close();
  });

  closeButton.addEventListener("click", requestClose);
  scrim.addEventListener("click", requestClose);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state !== "closed") requestClose();
  });

  // Messaggi dalla pagina del progetto
  window.addEventListener("message", (event) => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== window.location.origin) return;
    const type = event.data && event.data.projectSheet;
    if (type === "ready") {
      if (state === "opening") resolveReady();
      else if (state === "open") send("reveal"); // un altro progetto aperto dentro la scheda: subito visibile
      if (event.data.title) panel.setAttribute("aria-label", event.data.title);
    } else if (type === "close") {
      requestClose();
    } else if (type === "navigate" && event.data.href) {
      window.location.href = event.data.href;
    }
  });

  // Clic su una voce della lista o su una copertina della griglia (anche quelle create dopo: delega)
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest(LINKS);
    if (!link || !isProjectLink(link) || (link.target && link.target !== "_self")) return;
    event.preventDefault();
    open(link);
  });

  // Il progetto inizia a caricarsi già al passaggio del mouse (una volta per progetto)
  const prefetched = new Set();
  document.addEventListener(
    "pointerover",
    (event) => {
      const link = event.target.closest && event.target.closest(LINKS);
      if (!link || prefetched.has(link.href) || !isProjectLink(link)) return;
      prefetched.add(link.href);
      const hint = document.createElement("link");
      hint.rel = "prefetch";
      const url = new URL(link.href, window.location.href);
      url.searchParams.set(SHEET_PARAM, "1");
      hint.href = url.href;
      document.head.append(hint);
    },
    { passive: true }
  );

  // Tornando sulla pagina dalla cache del browser con una scheda rimasta aperta
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && state !== "closed") finishClose();
  });
})();
