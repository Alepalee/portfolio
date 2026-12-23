/* ==========================================================================
   CURSORE PERSONALIZZATO — quadrato verde acido con scia a evidenziatore pixellato
   Condiviso da tutte le pagine: lo carica script.js (e admin.html).
   - Solo con un vero puntatore (mouse/trackpad): sui dispositivi touch non compare.
   - Il quadrato è del colore di accento (--accent) e resta sempre contrastato: è una "lente" fatta di sei strati
     sovrapposti (LAYERS) che, pixel per pixel, guarda quanto è chiaro ciò che ha sotto. Dove l'accento si distingue
     mostra l'accento; dove sotto c'è già l'accento (o un colore altrettanto chiaro) mostra il colore del sito che
     risalta di più. I colori si calcolano da --accent, --secondary-color e --tertiary-color (updateColor).
   - Non intercetta nulla (pointer-events: none): clic, hover, selezione e trascinamenti restano invariati.
   - Con "riduci movimento" la scia è disattivata.
   ========================================================================== */
(() => {
  if (window.__siteCursor) return;
  window.__siteCursor = true;

  const SETTINGS = {
    trail: false, // INTERRUTTORE della scia: false = disattivata (temporaneamente), true = attiva
    width: 14.4, // lato dei quadrati che formano il tratto (px): il quadrato del cursore è 18
    grid: 3, // griglia dei pixel: il tratto si allinea a questa griglia (più alto = più "pixellato")
    irregularity: 0.16, // variazione dello spessore lungo il tratto (0.16 = ±16%), per un segno organico
    wobble: 3, // irregolarità dei bordi (px): il tratto ondeggia appena intorno al percorso
    spacing: 3, // distanza minima (px) tra due punti registrati del percorso
    maxPoints: 900, // punti attivi al massimo: i più vecchi vengono eliminati
    life: [500, 1000], // durata (ms) di ogni punto del tratto prima di sparire del tutto
    taper: 0.5, // quanto si assottiglia il tratto mentre svanisce (0 = per niente)
  };

  // Elementi che fanno cambiare forma al quadrato
  const LINK =
    'a[href], button, [role="button"], [role="link"], [role="tab"], summary, select, label[for], ' +
    'input[type="submit"], input[type="button"], input[type="reset"], input[type="checkbox"], ' +
    'input[type="radio"], input[type="file"], [onclick], [data-cursor="link"]';
  const GRAB = '.guide-grab, .cms-item, [draggable="true"], [data-cursor="grab"]';
  const TEXT =
    'textarea, input:not([type]), input[type="text"], input[type="password"], input[type="email"], ' +
    'input[type="search"], input[type="url"], input[type="number"], input[type="tel"], [contenteditable=""], [contenteditable="true"]';

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const random = (min, max) => min + Math.random() * (max - min);

  // Strati della lente, dal basso, ognuno fuso con ciò che ha sotto (mix-blend-mode in style.css):
  // gray toglie i colori, burn manda al nero i pixel sotto la soglia, dodge manda al bianco tutti gli altri;
  // gain, add e diff trasformano bianco e nero nei due colori scelti.
  // Sono elementi separati perché la fusione funziona solo tra elementi affiancati.
  const LAYERS = ["gray", "burn", "dodge", "gain", "add", "diff"];

  let layers = []; // tutti gli strati; cursor è il primo (misure e stato)
  let cursor = null;
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let active = false;
  let visible = false;
  let pressed = false;
  let kind = "default";
  let x = -100;
  let y = -100;
  let last = null; // ultimo punto aggiunto al tratto
  let points = []; // punti del tratto: { x, y, born, life, width, start }
  let lifeWalk = (SETTINGS.life[0] + SETTINGS.life[1]) / 2; // durata che cambia piano piano lungo il tratto
  let widthWalk = 0; // variazione di spessore che cambia piano piano lungo il tratto
  let wobbleWalk = 0; // ondeggiamento intorno al percorso, che cambia piano piano lungo il tratto
  let frameId = 0;
  let drawn = null; // zona del canvas disegnata nell'ultimo fotogramma
  let dirty = false;
  let updateColor = () => {}; // impostato all'accensione
  let accent = "#6eff45"; // colore della scia, calcolato all'avvio da --accent e dallo sfondo

  /* --- Stato del quadrato --- */
  const setState = () => {
    if (!cursor) return;
    let state = kind;
    if (kind === "grab" && pressed) state = "grabbing";
    layers.forEach((layer) => {
      layer.dataset.state = state;
      layer.classList.toggle("is-pressed", pressed);
      layer.classList.toggle("is-visible", visible);
    });
    measureBox();
  };

  // Misure del quadrato lette solo quando cambia stato (e a fine transizione), non a ogni fotogramma:
  // leggerle durante il disegno costringerebbe il browser a ricalcolare gli stili ogni volta
  let boxHalfX = 12;
  let boxHalfY = 12;
  const measureBox = () => {
    const box = cursor && cursor.firstElementChild;
    if (!box) return;
    boxHalfX = box.offsetWidth / 2 + 3;
    boxHalfY = box.offsetHeight / 2 + 3;
  };

  const kindOf = (target) => {
    if (!(target instanceof Element)) return "default";
    if (target.closest(TEXT)) return "text";
    if (target.closest(GRAB)) return "grab";
    const link = target.closest(LINK);
    if (link && !link.matches(":disabled, [aria-disabled='true']")) return "link";
    return "default";
  };

  /* --- Scia a evidenziatore (un solo canvas) --- */
  const resize = () => {
    if (!canvas) return;
    // La scia è fatta di quadrati di 3px: basta la risoluzione normale anche sugli schermi Retina
    // (4 volte meno pixel da disegnare e da fondere con la pagina a ogni fotogramma)
    dpr = 1;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = null; // ridimensionare il canvas lo svuota già
  };

  const trailOn = () => SETTINGS.trail && Boolean(ctx) && !reducedMotion.matches;

  // Passo casuale ma piccolo: durata e spessore cambiano gradualmente, senza strappi lungo il tratto
  const walk = (value, step, min, max) => Math.min(max, Math.max(min, value + random(-step, step)));

  const addPoint = (px, py, now, start) => {
    if (points.length >= SETTINGS.maxPoints) points.shift();
    lifeWalk = walk(lifeWalk, 90, SETTINGS.life[0], SETTINGS.life[1]);
    widthWalk = walk(widthWalk, 0.05, -1, 1);
    wobbleWalk = walk(wobbleWalk, 0.18, -1, 1);
    points.push({
      x: px,
      y: py,
      born: now,
      life: lifeWalk,
      width: SETTINGS.width * (1 + widthWalk * SETTINGS.irregularity),
      wobble: wobbleWalk * SETTINGS.wobble,
      start, // true = inizio di un nuovo tratto (non si collega al punto precedente)
    });
  };

  // Aggiunge un punto quando il puntatore si è spostato abbastanza: se il mouse è fermo non nasce nessun tratto
  const trail = (nx, ny, now) => {
    if (!trailOn()) {
      last = { x: nx, y: ny };
      return;
    }
    if (!last) {
      last = { x: nx, y: ny };
      addPoint(nx, ny, now, true);
      return;
    }
    const distance = Math.hypot(nx - last.x, ny - last.y);
    if (distance > 400) {
      // salto (es. rientro nella finestra): niente tratto attraverso la pagina
      last = { x: nx, y: ny };
      addPoint(nx, ny, now, true);
      return;
    }
    if (distance < SETTINGS.spacing) return;
    last = { x: nx, y: ny };
    addPoint(nx, ny, now, false);
  };

  const draw = (now) => {
    // cancella solo la zona disegnata al fotogramma precedente
    if (drawn) ctx.clearRect(drawn.x, drawn.y, drawn.w, drawn.h);
    drawn = null;
    points = points.filter((p) => now - p.born < p.life);
    if (!points.length) return;
    const g = SETTINGS.grid;
    // Ogni punto, spostato di poco perpendicolarmente al percorso (bordi irregolari)
    const at = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const age = Math.min(1, (now - p.born) / p.life);
      return {
        x: p.x - ((b.y - a.y) / len) * p.wobble,
        y: p.y + ((b.x - a.x) / len) * p.wobble,
        fade: 1 - age * age, // resta piena più a lungo, poi si spegne (stessa curva della scia di pixel)
        size: p.width * (1 - age * SETTINGS.taper),
      };
    });
    // Il tratto è una fila di quadrati (come il cursore) allineati alla griglia: un evidenziatore pixellato.
    // Ogni cella della griglia ("pixel") tiene solo il valore più visibile tra i quadrati che la coprono
    // e viene disegnata una volta sola: le sovrapposizioni non creano macchie più dense.
    const cells = new Map();
    const stamp = (px, py, size, fade) => {
      const n = Math.max(1, Math.round(size / g));
      const cx = Math.round(px / g - n / 2);
      const cy = Math.round(py / g - n / 2);
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < n; j += 1) {
          const key = (cx + i) * 100000 + (cy + j);
          if (!(cells.get(key) >= fade)) cells.set(key, fade);
        }
      }
    };
    // Tra due punti i quadrati si ripetono ogni "grid" px, così il tratto resta continuo anche nei movimenti veloci
    points.forEach((p, i) => {
      const b = at[i];
      if (p.start || i === 0) {
        stamp(b.x, b.y, b.size, b.fade);
        return;
      }
      const a = at[i - 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / g));
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        stamp(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.size + (b.size - a.size) * t, a.fade + (b.fade - a.fade) * t);
      }
    });
    // Colore sempre pieno (nessuna trasparenza): la scia non sbiadisce ma si sgretola.
    // Ogni pixel ha una sua soglia fissa (casuale ma stabile): quando la scia invecchia sotto quella soglia
    // il pixel si spegne, così il tratto si dissolve a pixel con la stessa curva e durata di prima.
    const threshold = (key) => {
      const n = Math.sin(key * 12.9898) * 43758.5453;
      return n - Math.floor(n);
    };
    ctx.fillStyle = accent;
    ctx.beginPath();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    cells.forEach((fade, key) => {
      if (fade <= threshold(key)) return;
      const cx = Math.round(key / 100000);
      const cy = key - cx * 100000;
      ctx.rect(cx * g, cy * g, g, g);
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    });
    ctx.fill();
    if (minX <= maxX) drawn = { x: minX * g - 1, y: minY * g - 1, w: (maxX - minX + 1) * g + 2, h: (maxY - minY + 1) * g + 2 };
    // sotto il quadrato i due colori uguali si annullerebbero (difference): lì la scia non si disegna
    if (visible && cursor) {
      ctx.clearRect(x - boxHalfX, y - boxHalfY, boxHalfX * 2, boxHalfY * 2);
    }
  };


  /* --- Ciclo di disegno: gira solo finché c'è qualcosa da aggiornare --- */
  const frame = (now) => {
    frameId = 0;
    if (dirty && cursor) {
      const place = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      layers.forEach((layer) => (layer.style.transform = place));
      dirty = false;
    }
    if (ctx) draw(now);
    if (points.length) frameId = requestAnimationFrame(frame);
  };
  const request = () => {
    if (!frameId) frameId = requestAnimationFrame(frame);
  };

  const moveTo = (nx, ny, withTrail) => {
    x = nx;
    y = ny;
    dirty = true;
    if (withTrail) trail(nx, ny, performance.now());
    else last = { x: nx, y: ny };
    request();
  };

  /* --- Eventi --- */
  const onMove = (event) => {
    if (event.pointerType === "touch") return;
    const wasHidden = !visible;
    if (wasHidden) {
      visible = true;
      setState();
    }
    // al rientro nella finestra riparte dalla posizione reale, senza scia
    if (wasHidden) {
      moveTo(event.clientX, event.clientY, false);
      return;
    }
    // tutti i punti intermedi registrati dal browser tra due fotogrammi: il tratto segue fedelmente curve e cambi di direzione
    const now = performance.now();
    const steps = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
    steps.forEach((step) => trail(step.clientX, step.clientY, now));
    moveTo(event.clientX, event.clientY, true);
  };

  const onOver = (event) => {
    if (event.pointerType === "touch") return;
    // dentro un iframe (video incorporati) gli eventi non arrivano: lì resta il cursore del contenuto incorporato
    if (event.target instanceof HTMLIFrameElement) {
      hide();
      return;
    }
    const next = kindOf(event.target);
    if (next !== kind) {
      kind = next;
      setState();
    }
  };

  const onDown = (event) => {
    if (event.pointerType === "touch") {
      hide();
      return;
    }
    pressed = true;
    setState();
  };

  const onUp = () => {
    if (!pressed) return;
    pressed = false;
    setState();
  };

  const hide = () => {
    if (!visible) return;
    visible = false;
    last = null;
    setState();
  };

  // Durante il trascinamento nativo (es. riordino immagini nel CMS) i pointermove si fermano: segue dragover
  const onDragOver = (event) => {
    if (!event.clientX && !event.clientY) return;
    moveTo(event.clientX, event.clientY, true);
  };

  const onLeave = (event) => {
    if (!event.relatedTarget) hide();
  };

  const remember = () => {
    try {
      if (visible) sessionStorage.setItem("site-cursor", JSON.stringify({ x, y }));
      else sessionStorage.removeItem("site-cursor");
    } catch (error) {
      // senza sessionStorage il cursore compare al primo movimento
    }
  };

  const listeners = [
    [window, "pointermove", onMove],
    [window, "pointerover", onOver],
    [window, "pointerdown", onDown],
    [window, "pointerup", onUp],
    [window, "pointercancel", onUp],
    [window, "blur", onUp],
    [document, "dragover", onDragOver],
    [document, "dragend", onUp],
    [document.documentElement, "mouseleave", hide],
    [window, "pointerout", onLeave],
    [window, "pagehide", remember],
    [window, "resize", resize],
  ];

  /* --- Accensione / spegnimento (es. collegando un mouse a un tablet) --- */
  const enable = () => {
    if (active || !document.body) return;
    active = true;

    layers = LAYERS.map((name) => {
      const layer = document.createElement("div");
      layer.className = `site-cursor site-cursor--${name}`;
      layer.setAttribute("aria-hidden", "true");
      layer.innerHTML = '<span class="site-cursor__box"></span>';
      return layer;
    });
    cursor = layers[0];
    // a fine transizione (es. da freccia a link) il quadrato ha la misura nuova
    cursor.addEventListener("transitionend", measureBox);

    canvas = document.createElement("canvas");
    canvas.className = "site-cursor-trail";
    canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("2d");
    resize();
    // Colore della scia: con mix-blend-mode: difference ciò che si vede è |sfondo - colore|.
    // Per ogni canale (rosso, verde, blu) si sceglie il colore che sullo sfondo della pagina dà esattamente --accent.
    const toRgb = (value) => {
      ctx.fillStyle = "#000";
      ctx.fillStyle = value;
      const hex = /^#([0-9a-f]{6})$/i.exec(ctx.fillStyle);
      return hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : null;
    };
    // ricalcolato anche quando si cambia tema (chiaro/scuro): lo sfondo della pagina cambia
    updateColor = () => {
      const style = getComputedStyle(root);
      const want = toRgb(style.getPropertyValue("--accent").trim() || "#6eff45") || [110, 255, 69];
      const page = toRgb(style.getPropertyValue("--secondary-color").trim() || "#000") || [0, 0, 0];
      const mix = want.map((a, i) => {
        const b = page[i];
        if (b + a <= 255) return b + a;
        if (b - a >= 0) return b - a;
        return Math.abs(b + a - 255) < Math.abs(b - a) ? 255 : 0; // nessuna soluzione esatta: la più vicina
      });
      accent = `rgb(${mix.join(", ")})`;

      // Lente del quadrato. light/dark: colori da mostrare sui pixel più chiari/più scuri della soglia, che sta a metà
      // tra la luminosità dello sfondo e quella dell'accento.
      const text = toRgb(style.getPropertyValue("--tertiary-color").trim() || "#fff") || [255, 255, 255];
      const gray = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255; // come la fusione saturation
      const luminance = (c) => {
        const [red, green, blue] = c.map((v) => (v <= 10 ? v / 3294 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const contrast = (a, b) => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((m, n) => n - m);
        return (hi + 0.05) / (lo + 0.05);
      };
      const limit = (gray(want) + gray(page)) / 2;
      const accentIsLighter = gray(want) > gray(page);
      // colori del sito dallo stesso lato dell'accento: il colore alternativo deve risaltare su tutti
      const below = [want, text].filter((c) => gray(c) > limit === accentIsLighter);
      const score = (c) => Math.min(...below.map((under) => contrast(c, under)));
      const other = score(page) > score(text) ? page : text;
      const light = accentIsLighter ? other : want;
      const dark = accentIsLighter ? want : other;
      // bianco → light, nero → dark: moltiplica per la distanza tra i due, poi (canale per canale) somma o sottrae dark
      const css = (c) => `rgb(${c.join(", ")})`;
      const set = (name, value) => root.style.setProperty(name, value);
      set("--cursor-burn", css([1, 1, 1].map(() => Math.round((1 - limit) * 255))));
      set("--cursor-gain", css(light.map((v, i) => Math.abs(v - dark[i]))));
      set("--cursor-add", css(light.map((v, i) => (v >= dark[i] ? dark[i] : 0))));
      set("--cursor-diff", css(light.map((v, i) => (v >= dark[i] ? 0 : dark[i]))));
    };
    updateColor();

    document.body.append(canvas, ...layers);
    root.classList.add("has-site-cursor");

    // Navigando tra le pagine il quadrato ricompare subito dove si trovava il puntatore
    try {
      // (non nelle schede dei progetti: la posizione salvata è quella della pagina Lavori sotto)
      const saved = root.classList.contains("is-sheet") ? null : JSON.parse(sessionStorage.getItem("site-cursor") || "null");
      if (saved && saved.x >= 0 && saved.y >= 0 && saved.x <= window.innerWidth && saved.y <= window.innerHeight) {
        visible = true;
        moveTo(saved.x, saved.y, false);
      }
    } catch (error) {
      // nessuna posizione salvata
    }

    setState();
    listeners.forEach(([target, type, fn]) => target.addEventListener(type, fn, { passive: true, capture: true }));
  };

  const disable = () => {
    if (!active) return;
    active = false;
    listeners.forEach(([target, type, fn]) => target.removeEventListener(type, fn, { capture: true }));
    root.classList.remove("has-site-cursor");
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    points = [];
    layers.forEach((layer) => layer.remove());
    layers = [];
    canvas.remove();
    cursor = canvas = ctx = null;
    visible = false;
  };

  const sync = () => (finePointer.matches ? enable() : disable());
  const watch = (query, fn) =>
    query.addEventListener ? query.addEventListener("change", fn) : query.addListener(fn);
  watch(finePointer, sync);
  watch(reducedMotion, () => {
    points = [];
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  });

  window.addEventListener("site-themechange", () => ctx && updateColor());

  if (document.body) sync();
  else document.addEventListener("DOMContentLoaded", sync);
})();
