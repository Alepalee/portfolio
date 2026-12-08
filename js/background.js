/* ==========================================================================
   SFONDO AMBIENTALE — nebbia di pixel verdi che si muove lentamente
   Caricato da script.js in tutte le pagine, home compresa.
   - Un solo canvas piccolo (un pixel del canvas = un "pixel" quadrato dello sfondo), ingrandito dal browser
     con image-rendering: pixelated: pochi calcoli e nessun elemento in più nella pagina.
   - Il movimento nasce da un rumore morbido deformato da un secondo rumore (domain warping):
     non si ripete mai e cambia piano piano, senza scatti.
   - I colori sono solo il nero della pagina e sfumature scure di --accent, con retinatura a griglia (dithering)
     per lo stesso aspetto pixellato della scia del cursore.
   - Sta dietro a tutto e non intercetta nulla (pointer-events: none): cursore, clic, hover e CMS restano invariati.
   - Si ferma quando la scheda non è visibile; con "riduci movimento" resta un'immagine ferma.
   ========================================================================== */
(() => {
  if (window.__siteBackground) return;
  window.__siteBackground = true;

  const body = document.body;
  if (!body) return;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  const lowEnd = coarsePointer || cores <= 4 || memory <= 4;

  const SETTINGS = {
    cell: lowEnd ? 6 : 3, // lato di ogni pixel dello sfondo (px CSS)
    fps: lowEnd ? 12 : 20, // aggiornamenti al secondo: il movimento è lento, non serve di più
    scale: 800, // grandezza delle "nuvole" (px): più alto = forme più ampie
    speed: 0.01, // velocità con cui la forma si trasforma
    drift: [0.018, -0.011], // lento scorrimento in diagonale
    warp: 10, // quanto le forme si deformano e si torcono
    levels: [0, 0.05, 0.1, 0.2, 0.3], // intensità del verde per ogni livello (0 = nero della pagina)
    coarse: 8, // il rumore si calcola ogni 8 pixel e si interpola: molti meno calcoli
  };

  /* --- Rumore morbido (value noise) --- */
  const perm = new Uint8Array(512);
  const values = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    perm[i] = i;
    values[i] = Math.random();
  }
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i += 1) perm[i + 256] = perm[i];

  const noise = (x, y) => {
    const xf = Math.floor(x);
    const yf = Math.floor(y);
    const xi = xf & 255;
    const yi = yf & 255;
    let u = x - xf;
    let v = y - yf;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = values[perm[perm[xi] + yi]];
    const b = values[perm[perm[xi + 1] + yi]];
    const c = values[perm[perm[xi] + yi + 1]];
    const d = values[perm[perm[xi + 1] + yi + 1]];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  // Due ottave: forme grandi con un po' di dettaglio sui bordi
  const fbm = (x, y) => noise(x, y) * 0.68 + noise(x * 2.03 + 17.1, y * 2.03 + 3.7) * 0.32;

  /* --- Colori: nero della pagina mescolato con --accent --- */
  const toRgb = (value, fallback) => {
    const probe = document.createElement("canvas").getContext("2d");
    probe.fillStyle = "#000";
    probe.fillStyle = value || fallback;
    const hex = /^#([0-9a-f]{6})$/i.exec(probe.fillStyle);
    return hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : fallback;
  };
  // ricalcolati anche quando si cambia tema (chiaro/scuro): lo sfondo della pagina cambia
  let palette = null;
  const buildPalette = () => {
    const style = getComputedStyle(root);
    const accentRgb = toRgb(style.getPropertyValue("--accent").trim(), [0, 208, 108]);
    const pageRgb = toRgb(style.getPropertyValue("--secondary-color").trim(), [0, 0, 0]);
    // ImageData scrive i colori come RGBA; letti come Uint32 (little-endian) diventano 0xAABBGGRR
    palette = new Uint32Array(
      SETTINGS.levels.map((k) => {
        const [r, g, b] = pageRgb.map((p, i) => Math.round(p + (accentRgb[i] - p) * k));
        return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      })
    );
  };
  buildPalette();
  const top = palette.length - 1;

  // Retinatura ordinata 4×4 (Bayer): i passaggi tra un verde e l'altro diventano trame di pixel
  const bayer = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16));

  /* --- Canvas --- */
  const canvas = document.createElement("canvas");
  canvas.className = "site-ambient";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  let cols = 0;
  let rows = 0;
  let cell = SETTINGS.cell;
  let image = null;
  let pixels = null;
  let field = null; // valori del rumore sulla griglia rada
  let fieldCols = 0;
  let fieldRows = 0;
  let viewW = 0;
  let viewH = 0;

  const layout = () => {
    viewW = window.innerWidth;
    // un po' di margine sotto: su mobile la barra del browser che si nasconde non scopre zone vuote
    viewH = Math.max(viewH, window.innerHeight + (coarsePointer ? 120 : 0));
    cols = Math.ceil(viewW / cell);
    rows = Math.ceil(viewH / cell);
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * cell}px`;
    canvas.style.height = `${rows * cell}px`;
    image = ctx.createImageData(cols, rows);
    pixels = new Uint32Array(image.data.buffer);
    fieldCols = Math.ceil(cols / SETTINGS.coarse) + 2;
    fieldRows = Math.ceil(rows / SETTINGS.coarse) + 2;
    field = new Float32Array(fieldCols * fieldRows);
  };

  /* --- Disegno di un fotogramma --- */
  const render = (t) => {
    const step = SETTINGS.coarse * cell; // distanza in px tra due punti della griglia rada
    const inv = 1 / SETTINGS.scale;
    const st = t * SETTINGS.speed;
    const dx = t * SETTINGS.drift[0];
    const dy = t * SETTINGS.drift[1];
    const warp = SETTINGS.warp;

    // 1. rumore sulla griglia rada (pochi punti)
    for (let j = 0; j < fieldRows; j += 1) {
      for (let i = 0; i < fieldCols; i += 1) {
        const px = i * step * inv;
        const py = j * step * inv;
        // forme allungate in diagonale, come banchi di nebbia
        const u = (px * 0.8 + py * 0.6) * 0.75;
        const v = -px * 0.6 + py * 0.8;
        const wx = fbm(u * 0.6 + st, v * 0.6 - st * 0.7) - 0.5;
        const wy = fbm(u * 0.6 + 31.4 - st * 0.6, v * 0.6 + 12.9 + st) - 0.5;
        let n = fbm(u + warp * wx + dx, v + warp * wy + dy);
        // la maggior parte resta scura: solo le zone più "dense" si accendono di verde
        n = (n - 0.3) / 0.5;
        n = n < 0 ? 0 : n > 1 ? 1 : n;
        field[j * fieldCols + i] = n * n * (3 - 2 * n);
      }
    }

    // 2. ogni pixel interpola la griglia rada e sceglie il suo livello di verde con la retinatura
    const k = SETTINGS.coarse;
    const invK = 1 / k;
    for (let y = 0; y < rows; y += 1) {
      const fy = y * invK;
      const j = fy | 0;
      const ty = fy - j;
      const rowA = j * fieldCols;
      const rowB = rowA + fieldCols;
      const by = (y & 3) << 2;
      let o = y * cols;
      for (let x = 0; x < cols; x += 1) {
        const fx = x * invK;
        const i = fx | 0;
        const tx = fx - i;
        const a = field[rowA + i];
        const b = field[rowA + i + 1];
        const c = field[rowB + i];
        const d = field[rowB + i + 1];
        const top1 = a + (b - a) * tx;
        const value = top1 + (c + (d - c) * tx - top1) * ty;
        let level = (value * top + bayer[by + (x & 3)]) | 0;
        if (level > top) level = top;
        pixels[o] = palette[level];
        o += 1;
      }
    }
    ctx.putImageData(image, 0, 0);
  };

  /* --- Ciclo: pochi aggiornamenti al secondo, fermo quando la scheda è nascosta --- */
  let frameId = 0;
  let lastFrame = 0;
  let clock = Math.random() * 1000; // punto di partenza diverso a ogni visita
  let cost = 0; // tempo medio di disegno (ms)
  let interval = 1000 / SETTINGS.fps;

  const frame = (now) => {
    frameId = requestAnimationFrame(frame);
    if (now - lastFrame < interval) return;
    // tempo che avanza solo mentre l'animazione gira: al ritorno sulla scheda niente salti
    clock += Math.min(now - lastFrame, 200) / 1000;
    lastFrame = now;
    const start = performance.now();
    render(clock);
    cost = cost * 0.9 + (performance.now() - start) * 0.1;
    // dispositivo in difficoltà: pixel più grandi e meno aggiornamenti, una volta sola per volta
    if (cost > 6 && cell < 8) {
      cell += 1;
      interval = Math.min(1000 / 10, interval * 1.25);
      cost = 0;
      viewH = 0;
      layout();
    }
  };

  const start = () => {
    if (frameId || reducedMotion.matches || document.hidden) return;
    lastFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const refresh = () => {
    if (reducedMotion.matches) {
      stop();
      render(clock); // versione statica
    } else {
      start();
    }
  };

  let resizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        // si ricostruisce solo se la finestra è cambiata davvero (non per la barra del browser su mobile)
        if (window.innerWidth === viewW && window.innerHeight <= viewH) return;
        if (window.innerWidth !== viewW) viewH = 0;
        layout();
        render(clock);
      }, 150);
    },
    { passive: true }
  );

  window.addEventListener("site-themechange", () => {
    buildPalette();
    render(clock);
  });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  const watch = (query, fn) => (query.addEventListener ? query.addEventListener("change", fn) : query.addListener(fn));
  watch(reducedMotion, refresh);

  layout();
  render(clock);
  body.prepend(canvas);
  root.classList.add("has-site-ambient");
  // compare con una dissolvenza lenta (vedi .site-ambient in style.css)
  requestAnimationFrame(() => canvas.classList.add("is-visible"));
  refresh();
})();
