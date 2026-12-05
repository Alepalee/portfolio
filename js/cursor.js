/* ==========================================================================
   CURSORE PERSONALIZZATO — quadrato verde acido con scia di pixel
   Condiviso da tutte le pagine: lo carica script.js (e admin.html).
   - Solo con un vero puntatore (mouse/trackpad): sui dispositivi touch non compare.
   - Quadrato e scia usano mix-blend-mode: difference (vedi .site-cursor in style.css),
     quindi invertono i colori sotto di sé senza coprire testi e immagini.
   - Non intercetta nulla (pointer-events: none): clic, hover, selezione e trascinamenti restano invariati.
   - Con "riduci movimento" la scia è disattivata.
   ========================================================================== */
(() => {
  if (window.__siteCursor) return;
  window.__siteCursor = true;

  const SETTINGS = {
    maxParticles: 150, // particelle attive al massimo: le più vecchie vengono eliminate
    spacing: [4, 9], // distanza (px) percorsa tra un pixel e il successivo
    sizes: [3, 4, 5, 5, 6, 6, 8], // lati possibili dei pixel della scia
    jitter: 9, // scostamento casuale dal percorso
    life: [1300, 2600], // durata di un pixel (ms) prima di sparire del tutto
    grid: 2, // i pixel si allineano a questa griglia, per un aspetto più "pixel"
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
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const snap = (value) => Math.round(value / SETTINGS.grid) * SETTINGS.grid;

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
  let last = null; // ultimo punto da cui è partita la scia
  let untilNext = 0; // px mancanti al prossimo pixel della scia
  let particles = [];
  let frameId = 0;
  let dirty = false;
  let accent = "#6eff45";

  /* --- Stato del quadrato --- */
  const setState = () => {
    if (!cursor) return;
    let state = kind;
    if (kind === "grab" && pressed) state = "grabbing";
    cursor.dataset.state = state;
    cursor.classList.toggle("is-pressed", pressed);
    cursor.classList.toggle("is-visible", visible);
  };

  const kindOf = (target) => {
    if (!(target instanceof Element)) return "default";
    if (target.closest(TEXT)) return "text";
    if (target.closest(GRAB)) return "grab";
    const link = target.closest(LINK);
    if (link && !link.matches(":disabled, [aria-disabled='true']")) return "link";
    return "default";
  };

  /* --- Scia di pixel (un solo canvas, nessun elemento DOM per particella) --- */
  const resize = () => {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const trailOn = () => Boolean(ctx) && !reducedMotion.matches;

  const emit = (px, py, now) => {
    if (particles.length >= SETTINGS.maxParticles) particles.shift();
    const size = pick(SETTINGS.sizes);
    particles.push({
      x: snap(px + random(-SETTINGS.jitter, SETTINGS.jitter) - size / 2),
      y: snap(py + random(-SETTINGS.jitter, SETTINGS.jitter) - size / 2),
      size,
      born: now,
      life: random(SETTINGS.life[0], SETTINGS.life[1]),
      drift: random(-6, 10), // px al secondo: si "posano" appena
    });
  };

  // Distribuisce i pixel lungo il tratto percorso: la scia segue il movimento reale, non la frequenza degli eventi
  const trail = (nx, ny, now) => {
    if (!trailOn() || !last) {
      last = { x: nx, y: ny };
      return;
    }
    const dx = nx - last.x;
    const dy = ny - last.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 400) {
      // salto (es. rientro nella finestra): niente scia attraverso la pagina
      last = { x: nx, y: ny };
      untilNext = 0;
      return;
    }
    let travelled = 0;
    while (travelled + untilNext <= distance) {
      travelled += untilNext;
      const t = distance ? travelled / distance : 1;
      emit(last.x + dx * t, last.y + dy * t, now);
      untilNext = random(SETTINGS.spacing[0], SETTINGS.spacing[1]);
    }
    untilNext -= distance - travelled;
    last = { x: nx, y: ny };
  };

  const draw = (now) => {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particles = particles.filter((p) => now - p.born < p.life);
    ctx.fillStyle = accent;
    // sotto il quadrato i due verdi si annullerebbero (difference): lì i pixel non si disegnano
    const half = visible && cursor ? cursor.firstElementChild.offsetWidth / 2 + 3 : 0;
    particles.forEach((p) => {
      const age = (now - p.born) / p.life;
      // si dissolve a scatti, come un pixel che si spegne
      const step = Math.floor(age * 5) / 5;
      const size = Math.max(1, Math.round(p.size * (1 - step * 0.6)));
      ctx.globalAlpha = 1 - step * step; // resta piena più a lungo, poi si spegne
      const shift = Math.round(((now - p.born) / 1000) * p.drift);
      if (half && p.x + p.size > x - half && p.x < x + half && p.y + shift + p.size > y - half && p.y + shift < y + half) return;
      ctx.fillRect(p.x + (p.size - size) / 2, p.y + shift + (p.size - size) / 2, size, size);
    });
    ctx.globalAlpha = 1;
  };

  /* --- Ciclo di disegno: gira solo finché c'è qualcosa da aggiornare --- */
  const frame = (now) => {
    frameId = 0;
    if (dirty && cursor) {
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      dirty = false;
    }
    if (ctx) draw(now);
    if (particles.length) frameId = requestAnimationFrame(frame);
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
    moveTo(event.clientX, event.clientY, !wasHidden);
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
    accent = getComputedStyle(root).getPropertyValue("--accent").trim() || accent;

    cursor = document.createElement("div");
    cursor.className = "site-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<span class="site-cursor__box"></span>';

    canvas = document.createElement("canvas");
    canvas.className = "site-cursor-trail";
    canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("2d");
    resize();

    document.body.append(canvas, cursor);
    root.classList.add("has-site-cursor");

    // Navigando tra le pagine il quadrato ricompare subito dove si trovava il puntatore
    try {
      const saved = JSON.parse(sessionStorage.getItem("site-cursor") || "null");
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
    particles = [];
    cursor.remove();
    canvas.remove();
    cursor = canvas = ctx = null;
    visible = false;
  };

  const sync = () => (finePointer.matches ? enable() : disable());
  const watch = (query, fn) =>
    query.addEventListener ? query.addEventListener("change", fn) : query.addListener(fn);
  watch(finePointer, sync);
  watch(reducedMotion, () => {
    particles = [];
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  });

  if (document.body) sync();
  else document.addEventListener("DOMContentLoaded", sync);
})();
