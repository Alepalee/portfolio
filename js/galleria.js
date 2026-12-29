/* ==========================================================================
   GALLERIA — le righe di immagini e video composte nel CMS, adattate alla larghezza della scheda
   Le proporzioni arrivano dalle misure delle immagini: posizioni e altezze le calcola il CSS, senza misurare la pagina.
   ========================================================================== */
import { crea } from "./nodi.js";

const proporzione = ({ inquadratura, larghezza, altezza }) => {
  const [w, h = 1] = (inquadratura["aspect-ratio"] || "").split("/").map(parseFloat);
  if (w > 0 && h > 0) return w / h;
  return larghezza && altezza ? larghezza / altezza : 1;
};

const figura = ({ src, alt }, subito, pronta) => {
  const img = crea("img");
  img.alt = alt;
  img.loading = subito ? "eager" : "lazy";
  img.decoding = "async";
  img.addEventListener("load", pronta, { once: true });
  img.addEventListener("error", pronta, { once: true });
  img.src = src;
  return img;
};

// I video automatici si scaricano e si muovono solo quando sono in vista
const inVista = new IntersectionObserver(
  (voci) =>
    voci.forEach(({ target: video, isIntersecting }) => {
      if (!isIntersecting) return video.pause();
      // Se il browser non li fa partire (per esempio con il risparmio energetico) compaiono i comandi
      video.play().catch(({ name }) => name === "NotAllowedError" && (video.controls = true));
    }),
  { threshold: 0.25 }
);

const filmato = ({ src, alt, poster, comandi }, pronta) => {
  const video = crea("video");
  const automatico = !comandi && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (alt) video.setAttribute("aria-label", alt);
  video.playsInline = true; // su iPhone non passa a schermo intero
  video.preload = "none";
  video.controls = !automatico;
  if (!comandi) video.muted = video.defaultMuted = video.loop = true;
  if (automatico) inVista.observe(video);
  video.src = src;
  if (poster) {
    video.poster = poster;
    const copertina = new Image();
    copertina.onload = copertina.onerror = pronta;
    copertina.src = poster;
  } else pronta();
  return video;
};

const riquadro = (immagine, subito, posto) => {
  const nodo = crea("div", "immagine");
  nodo.dataset.posto = posto; // riga e numero: il CMS ci ritrova l'immagine
  nodo.style.setProperty("--proporzione", proporzione(immagine).toFixed(4));
  const pronta = () => nodo.classList.add("immagine--pronta");
  const contenuto = immagine.video ? filmato(immagine, pronta) : figura(immagine, subito, pronta);
  if (immagine.larghezza) contenuto.width = immagine.larghezza;
  if (immagine.altezza) contenuto.height = immagine.altezza;
  Object.entries(immagine.inquadratura).forEach(([nome, valore]) => contenuto.style.setProperty(nome, valore));
  nodo.append(contenuto);
  return nodo;
};

// Ogni colonna è una pila: un'immagine sta subito sotto la precedente, qualunque sia il formato
const griglia = ({ immagini, colonne, sfalsamento, sfalsaPrima, posto }, subito) => {
  const prima = immagini.find(Boolean);
  return Array.from({ length: colonne }, (_, c) => {
    const colonna = crea("div", "riga__colonna");
    if (sfalsamento && c % 2 === (sfalsaPrima ? 0 : 1)) {
      colonna.classList.add("riga__sfalsata");
      colonna.style.setProperty("--altezza", (1 / proporzione(prima)).toFixed(4));
    }
    immagini.forEach((immagine, i) => {
      if (i % colonne !== c) return;
      if (immagine) return colonna.append(riquadro(immagine, subito, `${posto}-${i}`));
      // Uno spazio vuoto è alto quanto l'immagine più alta della sua riga
      const inizio = i - c;
      const vicine = immagini.slice(inizio, inizio + colonne).filter(Boolean);
      const vuoto = crea("div", "riga__vuoto");
      if (vicine.length) vuoto.style.aspectRatio = Math.min(...vicine.map(proporzione)).toFixed(4);
      colonna.append(vuoto);
    });
    return colonna;
  });
};

const coppia = ({ immagini, larghezzeUguali, sfalsamento, sfalsaPrima, posto }, subito) => {
  const riquadri = immagini.map((immagine, i) => riquadro(immagine, subito, `${posto}-${i}`));
  if (sfalsamento && riquadri.length === 2) {
    const [prima, seconda] = immagini.map(proporzione);
    const alta = sfalsaPrima ? seconda : prima;
    const bassa = riquadri[sfalsaPrima ? 0 : 1];
    bassa.classList.add("riga__sfalsata");
    bassa.style.setProperty("--altezza", (larghezzeUguali ? 0.5 / alta : 1 / (prima + seconda)).toFixed(4));
  }
  return riquadri;
};

export const galleria = (righe) => {
  const nodo = crea("div", "galleria");
  nodo.append(
    ...righe.map((dati, i) => {
      const { tipo, larghezza, allineamento, verticale, larghezzeUguali, sfalsamento } = dati;
      const riga = crea("div", `riga riga--${tipo}`);
      if (larghezzeUguali) riga.classList.add("riga--uguali");
      if (allineamento) riga.dataset.allineamento = allineamento;
      if (verticale) riga.dataset.verticale = verticale;
      if (larghezza) riga.style.setProperty("--larghezza", larghezza);
      if (sfalsamento) riga.style.setProperty("--sfalsamento", sfalsamento);
      const subito = i === 0;
      if (tipo === "griglia") riga.append(...griglia(dati, subito));
      else if (tipo === "coppia") riga.append(...coppia(dati, subito));
      else riga.append(...dati.immagini.map((immagine, n) => riquadro(immagine, subito, `${dati.posto}-${n}`)));
      return riga;
    })
  );
  return nodo;
};
