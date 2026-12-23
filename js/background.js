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
   - SEGUE LO SCORRIMENTO: la nebbia è attaccata alla pagina e sale/scende con essa. Il canvas resta fisso (uno alto
     quanto tutta la pagina costerebbe troppo) ma è un po' più alto della finestra (pad sopra e sotto): mentre si
     scorre si sposta subito con un transform e, a ogni passo della griglia rada, il disegno si rifà più in là nella
     pagina (renderScroll). Anche la deformazione lasciata dal cursore resta attaccata alla pagina.
   - INTERAZIONE COL CURSORE (vedi SETTINGS.interact): il cursore sposta i pixel che attraversa (come un dito
     nell'acqua, poi tornano piano a posto), li allontana leggermente intorno a sé e li accende di verde al passaggio.
   - FLUSSO MODIFICATO DAL CURSORE (stir, steer...): muovendolo si mescola la nebbia. Le forme restano deformate
     (la deformazione si allarga e si ammorbidisce col tempo, ma non torna indietro), la nebbia continua a scorrere
     per qualche secondo nella direzione data, e tutto il flusso piega a lungo verso la direzione dei movimenti.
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
    levels: [0, 0.1, 0.2, 0.3, 0.4], // intensità del verde per ogni livello (0 = nero della pagina)
    coarse: 8, // il rumore si calcola ogni 8 pixel e si interpola: molti meno calcoli
    interact: {
      on: true, // INTERRUTTORE: false = lo sfondo ignora il cursore
      fps: lowEnd ? 30 : 50, // aggiornamenti al secondo mentre il cursore lo sta modificando
      radius: 120, // raggio (px) della zona toccata dal cursore
      push: 0.7, // quanto i pixel vengono trascinati nella direzione del movimento
      maxShift: 70, // spostamento massimo dei pixel (px)
      lens: 22, // quanto i pixel si allontanano dal cursore fermo (px, 0 = niente)
      lensRadius: 90, // raggio (px) di questo allontanamento
      heat: 0.55, // quanto si accende di verde la zona attraversata (0 = niente)
      settle: 0.05, // quanto spostamento resta dopo 1 secondo (più basso = i pixel tornano a posto prima)
      cool: 0.12, // quanto verde in più resta dopo 1 secondo
      // flusso: effetti duraturi
      stir: 0.8, // quanto il movimento del cursore mette in moto la nebbia (0 = niente)
      flowKeep: 0.55, // quanta corrente resta dopo 1 secondo (più alto = la nebbia continua a scorrere più a lungo)
      maxFlow: 500, // velocità massima della corrente (px/s)
      spread: 1.2, // quanto in fretta la deformazione si allarga e si ammorbidisce (non sparisce mai)
      steer: 0.03, // quanto i movimenti del cursore cambiano la direzione di tutto il flusso
      steerKeep: 0.95, // quanta di questa spinta resta dopo 1 secondo (0.95 = dura circa 20 secondi)
      maxSteer: 0.08, // spinta massima sul flusso generale
    },
  };
  const INTERACT = SETTINGS.interact;

  /* --- Rumore morbido (value noise) --- */
  // Da una pagina all'altra la nebbia continua da dove era (stesso disegno, stesso istante) invece di ripartire diversa:
  // seme e tempo restano in sessionStorage, quindi a ogni nuova visita il disegno cambia
  const MEMORY = "site-fog";
  let seed = Math.floor(Math.random() * 2 ** 32);
  let clock = Math.random() * 1000; // punto di partenza diverso a ogni visita
  let resumed = false;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(MEMORY));
    if (saved && Number.isFinite(saved.seed) && Number.isFinite(saved.clock)) {
      ({ seed, clock } = saved);
      resumed = true;
    }
  } catch (error) {
    // senza sessionStorage la nebbia riparte da un disegno nuovo
  }
  window.addEventListener("pagehide", () => {
    try {
      window.sessionStorage.setItem(MEMORY, JSON.stringify({ seed, clock }));
    } catch (error) {
      // non si ricorda
    }
  });
  let randomState = seed;
  const random = () => {
    randomState = (randomState + 0x6d2b79f5) | 0;
    let t = Math.imul(randomState ^ (randomState >>> 15), 1 | randomState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const perm = new Uint8Array(512);
  const values = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    perm[i] = i;
    values[i] = random();
  }
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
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
  // Disturbo lasciato dal cursore, sulla stessa griglia rada del rumore: spostamento (px) e verde in più
  let shiftX = null;
  let shiftY = null;
  let heat = null;
  let energy = 0; // quanto disturbo c'è ancora: a 0 lo sfondo torna al ritmo lento
  // Flusso modificato dal cursore (sempre sulla griglia rada): corrente (px/s) e deformazione permanente (px)
  let flowVX = null;
  let flowVY = null;
  let flowOX = null;
  let flowOY = null;
  let flowTmp = null;
  let flowCols = 0; // colonne della griglia su cui è salvata la deformazione
  // Spinta sul flusso generale (unità del rumore/s) e scorrimento che ne risulta (unità del rumore)
  let steerX = 0;
  let steerY = 0;
  let steerPosX = 0;
  let steerPosY = 0;
  const pointer = { x: -1e4, y: -1e4, px: 0, py: 0, inside: false, moved: false };
  // Scorrimento: margine (px) del canvas sopra e sotto la finestra e posizione della pagina a cui si riferisce il
  // disegno (multiplo del passo della griglia rada, così forme e retinatura restano ferme sulla pagina)
  let pad = 0;
  let renderScroll = 0;
  const scrollTop = () => window.scrollY || root.scrollTop || 0;
  const stepPx = () => SETTINGS.coarse * cell;
  // cursore in coordinate del canvas (verticale): il canvas parte pad px sopra la finestra ed è spostato dal transform
  const pointerY = () => pointer.y + pad + (scrollTop() - renderScroll);
  const placeCanvas = () => {
    canvas.style.transform = `translate3d(0, ${renderScroll - scrollTop()}px, 0)`;
  };

  const layout = () => {
    viewW = window.innerWidth;
    // un po' di margine sotto: su mobile la barra del browser che si nasconde non scopre zone vuote
    viewH = Math.max(viewH, window.innerHeight + (coarsePointer ? 120 : 0));
    pad = stepPx() * 4;
    renderScroll = Math.round(scrollTop() / stepPx()) * stepPx();
    cols = Math.ceil(viewW / cell);
    rows = Math.ceil((viewH + 2 * pad) / cell);
    canvas.style.top = `${-pad}px`;
    placeCanvas();
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * cell}px`;
    canvas.style.height = `${rows * cell}px`;
    image = ctx.createImageData(cols, rows);
    pixels = new Uint32Array(image.data.buffer);
    fieldCols = Math.ceil(cols / SETTINGS.coarse) + 2;
    fieldRows = Math.ceil(rows / SETTINGS.coarse) + 2;
    field = new Float32Array(fieldCols * fieldRows);
    shiftX = new Float32Array(fieldCols * fieldRows);
    shiftY = new Float32Array(fieldCols * fieldRows);
    heat = new Float32Array(fieldCols * fieldRows);
    energy = 0;
    // la deformazione del flusso si conserva quando la finestra cambia misura (copiata sulla nuova griglia)
    const size = fieldCols * fieldRows;
    const keep = (old, oldCols) => {
      const next = new Float32Array(size);
      if (!old || !oldCols) return next;
      const oldRows = old.length / oldCols;
      for (let j = 0; j < fieldRows && j < oldRows; j += 1) {
        for (let i = 0; i < fieldCols && i < oldCols; i += 1) next[j * fieldCols + i] = old[j * oldCols + i];
      }
      return next;
    };
    const oldCols = flowOX ? flowCols : 0;
    flowOX = keep(flowOX, oldCols);
    flowOY = keep(flowOY, oldCols);
    flowVX = new Float32Array(size);
    flowVY = new Float32Array(size);
    flowTmp = new Float32Array(size);
    flowCols = fieldCols;
  };

  // Ammorbidisce la deformazione: ogni punto si avvicina alla media dei vicini (si allarga, non sparisce)
  const diffuse = (values, k) => {
    const w = fieldCols;
    const h = fieldRows;
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const n = j * w + i;
        const l = values[i > 0 ? n - 1 : n];
        const r = values[i < w - 1 ? n + 1 : n];
        const u = values[j > 0 ? n - w : n];
        const d = values[j < h - 1 ? n + w : n];
        flowTmp[n] = values[n] + ((l + r + u + d) * 0.25 - values[n]) * k;
      }
    }
    values.set(flowTmp);
  };

  /* --- Interazione: il cursore trascina, allontana e accende i pixel --- */
  const interactOn = () => INTERACT.on && !reducedMotion.matches;

  // Ad ogni fotogramma: il disturbo si attenua, poi il movimento del cursore ne aggiunge di nuovo
  const disturb = (dt) => {
    const step = SETTINGS.coarse * cell;
    const settle = Math.pow(INTERACT.settle, dt);
    const cool = Math.pow(INTERACT.cool, dt);
    const flowKeep = Math.pow(INTERACT.flowKeep, dt);
    let max = 0;
    let moving = false;
    for (let n = 0; n < heat.length; n += 1) {
      shiftX[n] *= settle;
      shiftY[n] *= settle;
      heat[n] *= cool;
      // la corrente sposta in modo permanente la nebbia, poi rallenta
      const vx = flowVX[n];
      const vy = flowVY[n];
      if (vx || vy) {
        flowOX[n] += vx * dt;
        flowOY[n] += vy * dt;
        flowVX[n] = Math.abs(vx) < 0.5 ? 0 : vx * flowKeep;
        flowVY[n] = Math.abs(vy) < 0.5 ? 0 : vy * flowKeep;
        moving = true;
      }
      const m = Math.abs(shiftX[n]) + Math.abs(shiftY[n]) + heat[n] * 40 + (Math.abs(vx) + Math.abs(vy)) * 0.05;
      if (m > max) max = m;
    }
    if (moving) diffuse(flowOX, Math.min(1, INTERACT.spread * dt));
    if (moving) diffuse(flowOY, Math.min(1, INTERACT.spread * dt));
    // spinta sul flusso generale: si attenua lentamente
    const steerKeep = Math.pow(INTERACT.steerKeep, dt);
    steerX *= steerKeep;
    steerY *= steerKeep;
    steerPosX += steerX * dt;
    steerPosY += steerY * dt;
    energy = max > 0.3 ? max : 0;
    if (!pointer.moved) return;
    pointer.moved = false;
    const mx = pointer.x - pointer.px;
    const my = pointer.y - pointer.py;
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    const dist = Math.hypot(mx, my);
    if (!dist || dist > 300) return; // salto (es. rientro nella finestra): nessun disturbo
    const r = INTERACT.radius;
    const r2 = r * r;
    const i0 = Math.max(0, Math.floor((pointer.x - r) / step));
    const i1 = Math.min(fieldCols - 1, Math.ceil((pointer.x + r) / step));
    const pyc = pointerY();
    const j0 = Math.max(0, Math.floor((pyc - r) / step));
    const j1 = Math.min(fieldRows - 1, Math.ceil((pyc + r) / step));
    const hot = Math.min(1, dist / 30) * INTERACT.heat;
    const cap = INTERACT.maxShift;
    // velocità del cursore (px/s) che passa alla corrente
    const speed = Math.min(dist / Math.max(dt, 1 / 120), INTERACT.maxFlow * 3);
    const kick = (speed / dist) * INTERACT.stir;
    const maxFlow = INTERACT.maxFlow;
    // il flusso generale piega verso la direzione del movimento
    steerX += (mx / SETTINGS.scale) * INTERACT.steer;
    steerY += (my / SETTINGS.scale) * INTERACT.steer;
    const steerLen = Math.hypot(steerX, steerY);
    if (steerLen > INTERACT.maxSteer) {
      steerX *= INTERACT.maxSteer / steerLen;
      steerY *= INTERACT.maxSteer / steerLen;
    }
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const ex = i * step - pointer.x;
        const ey = j * step - pyc;
        const d2 = ex * ex + ey * ey;
        if (d2 >= r2) continue;
        let w = 1 - d2 / r2;
        w *= w; // più forte al centro, sfuma dolcemente verso il bordo
        const n = j * fieldCols + i;
        // i pixel vengono trascinati nella direzione del cursore
        let sx = shiftX[n] + mx * w * INTERACT.push;
        let sy = shiftY[n] + my * w * INTERACT.push;
        const len = Math.hypot(sx, sy);
        if (len > cap) {
          sx *= cap / len;
          sy *= cap / len;
        }
        shiftX[n] = sx;
        shiftY[n] = sy;
        heat[n] = Math.min(1, heat[n] + hot * w);
        // corrente: la nebbia viene spinta e continua a muoversi
        let fx = flowVX[n] + mx * kick * w;
        let fy = flowVY[n] + my * kick * w;
        const flen = Math.hypot(fx, fy);
        if (flen > maxFlow) {
          fx *= maxFlow / flen;
          fy *= maxFlow / flen;
        }
        flowVX[n] = fx;
        flowVY[n] = fy;
      }
    }
    energy = Math.max(energy, 1);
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
        // la nebbia in questo punto arriva da dove la corrente del cursore l'ha spinta
        const n0 = j * fieldCols + i;
        const px = (i * step - flowOX[n0]) * inv - steerPosX;
        const py = (j * step - pad + renderScroll - flowOY[n0]) * inv - steerPosY;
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
    if (interactOn() && (energy || pointer.inside)) {
      renderDisturbed(invK);
      ctx.putImageData(image, 0, 0);
      return;
    }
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

  // Come il disegno normale, ma ogni pixel prende il colore da un punto spostato (trascinamento + lente)
  // e si accende di verde dove il cursore è passato da poco
  const renderDisturbed = (invK) => {
    const invCell = 1 / cell;
    const maxX = cols - 1.001;
    const maxY = rows - 1.001;
    const lensR = INTERACT.lensRadius;
    const lensR2 = lensR * lensR;
    const lensK = pointer.inside ? INTERACT.lens : 0;
    const pyc = pointerY();
    for (let y = 0; y < rows; y += 1) {
      const fy = y * invK;
      const j = fy | 0;
      const ty = fy - j;
      const rowA = j * fieldCols;
      const rowB = rowA + fieldCols;
      const by = (y & 3) << 2;
      const ly = y * cell - pyc;
      let o = y * cols;
      for (let x = 0; x < cols; x += 1) {
        const fx = x * invK;
        const i = fx | 0;
        const tx = fx - i;
        // disturbo in questo punto (interpolato come il rumore)
        const nA = rowA + i;
        const nB = rowB + i;
        const s0 = shiftX[nA] + (shiftX[nA + 1] - shiftX[nA]) * tx;
        const s1 = shiftX[nB] + (shiftX[nB + 1] - shiftX[nB]) * tx;
        let sx = s0 + (s1 - s0) * ty;
        const t0 = shiftY[nA] + (shiftY[nA + 1] - shiftY[nA]) * tx;
        const t1 = shiftY[nB] + (shiftY[nB + 1] - shiftY[nB]) * tx;
        let sy = t0 + (t1 - t0) * ty;
        const h0 = heat[nA] + (heat[nA + 1] - heat[nA]) * tx;
        const h1 = heat[nB] + (heat[nB + 1] - heat[nB]) * tx;
        const warm = h0 + (h1 - h0) * ty;
        // lente: intorno al cursore i pixel si allontanano dal centro
        if (lensK) {
          const lx = x * cell - pointer.x;
          const d2 = lx * lx + ly * ly;
          if (d2 < lensR2) {
            const d = Math.sqrt(d2) || 1;
            const f = 1 - d2 / lensR2;
            const push = lensK * f * f;
            sx += (lx / d) * push;
            sy += (ly / d) * push;
          }
        }
        // il colore arriva da dove il pixel è stato spinto via
        let qx = x - sx * invCell;
        let qy = y - sy * invCell;
        qx = qx < 0 ? 0 : qx > maxX ? maxX : qx;
        qy = qy < 0 ? 0 : qy > maxY ? maxY : qy;
        const gx = qx * invK;
        const gy = qy * invK;
        const gi = gx | 0;
        const gj = gy | 0;
        const ux = gx - gi;
        const uy = gy - gj;
        const m = gj * fieldCols + gi;
        const a = field[m];
        const b = field[m + 1];
        const c = field[m + fieldCols];
        const d = field[m + fieldCols + 1];
        const top1 = a + (b - a) * ux;
        let value = top1 + (c + (d - c) * ux - top1) * uy + warm;
        if (value > 1) value = 1;
        let level = (value * top + bayer[by + (x & 3)]) | 0;
        if (level > top) level = top;
        pixels[o] = palette[level];
        o += 1;
      }
    }
  };

  /* --- Ciclo: pochi aggiornamenti al secondo, fermo quando la scheda è nascosta --- */
  let frameId = 0;
  let lastFrame = 0;
  let cost = 0; // tempo medio di disegno (ms)
  let interval = 1000 / SETTINGS.fps;

  const frame = (now) => {
    frameId = requestAnimationFrame(frame);
    // mentre il cursore modifica lo sfondo gli aggiornamenti sono più frequenti, poi si torna al ritmo lento
    const busy = interactOn() && (energy || pointer.moved);
    const wait = busy ? Math.min(interval, 1000 / INTERACT.fps) : interval;
    if (now - lastFrame < wait - 1) return;
    const dt = Math.min(now - lastFrame, 200) / 1000;
    // tempo che avanza solo mentre l'animazione gira: al ritorno sulla scheda niente salti
    clock += dt;
    lastFrame = now;
    const start = performance.now();
    if (interactOn()) disturb(dt);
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

  // Scorrimento: il canvas si sposta subito con la pagina; quando lo spostamento arriva a un passo della griglia
  // rada il disegno si rifà più avanti nella pagina e il disturbo del cursore scorre con esso
  const shiftRows = (arr, k) => {
    if (!arr) return;
    const w = fieldCols;
    const total = arr.length;
    if (k > 0) {
      arr.copyWithin(0, Math.min(total, k * w));
      arr.fill(0, Math.max(0, total - k * w));
    } else {
      arr.copyWithin(Math.min(total, -k * w), 0);
      arr.fill(0, 0, Math.min(total, -k * w));
    }
  };
  let scrollFrame = 0;
  const syncScroll = () => {
    scrollFrame = 0;
    const step = stepPx();
    const target = Math.round(scrollTop() / step) * step;
    if (target !== renderScroll) {
      const k = Math.round((target - renderScroll) / step);
      [shiftX, shiftY, heat, flowVX, flowVY, flowOX, flowOY].forEach((arr) => shiftRows(arr, k));
      renderScroll = target;
      render(clock);
    }
    placeCanvas();
  };
  window.addEventListener(
    "scroll",
    () => {
      placeCanvas(); // subito, nello stesso fotogramma dello scorrimento
      if (!scrollFrame) scrollFrame = requestAnimationFrame(syncScroll);
    },
    { passive: true }
  );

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

  // Posizione del cursore (solo mouse/trackpad: sui touch lo sfondo non reagisce)
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch" || !INTERACT.on) return;
      if (!pointer.inside) {
        pointer.px = event.clientX;
        pointer.py = event.clientY;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      pointer.moved = true;
    },
    { passive: true }
  );
  const leave = () => {
    pointer.inside = false;
    pointer.moved = false;
  };
  document.documentElement.addEventListener("mouseleave", leave);
  window.addEventListener("blur", leave);
  const watch = (query, fn) => (query.addEventListener ? query.addEventListener("change", fn) : query.addListener(fn));
  watch(reducedMotion, refresh);

  layout();
  render(clock);
  body.prepend(canvas);
  root.classList.add("has-site-ambient");
  // compare con una dissolvenza lenta (vedi .site-ambient in style.css)
  // (prima il browser deve registrare l'opacità 0, altrimenti comparirebbe di colpo); se arriva da un'altra pagina
  // del sito è già presente, senza dissolvenza
  if (resumed) canvas.style.transition = "none";
  void canvas.offsetWidth;
  canvas.classList.add("is-visible");
  refresh();
})();
