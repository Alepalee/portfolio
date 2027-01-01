/* ==========================================================================
   GRIGLIA DEI LAVORI — un riquadro per progetto, con l'immagine scelta nel CMS o la prima della galleria
   Nome, anno e tipologia compaiono al passaggio, sopra l'immagine nella tonalità dello sfondo (css/stile.css, .tessera).
   ========================================================================== */
import { crea } from "./nodi.js";

const copertina = ({ src, inquadratura }) => {
  const img = crea("img");
  img.alt = ""; // il nome del progetto è già nel link
  img.loading = "lazy";
  img.decoding = "async";
  Object.entries(inquadratura).forEach(([nome, valore]) => img.style.setProperty(nome, valore));
  const pronta = () => img.classList.add("pronta");
  img.addEventListener("load", pronta, { once: true });
  img.src = src;
  if (img.complete) pronta();
  return img;
};

export const tessera = ({ id, nome, anno, tipologia, immagine }, indirizzo) => {
  const pulito = nome.replace(/\s+/g, " ");
  const voce = crea("li");
  const link = crea("a", immagine ? "tessera" : "tessera tessera--senza-immagine");
  link.href = indirizzo;
  link.dataset.progetto = id;
  link.dataset.nome = pulito;
  if (immagine?.fondo) link.style.background = immagine.fondo;
  const testi = crea("span", "tessera__testi");
  testi.append(crea("span", "tessera__nome", pulito), " ");
  const dati = [anno, tipologia].filter(Boolean).join(" / ");
  if (dati) testi.append(crea("span", "tessera__dato", dati));
  link.append(...(immagine ? [copertina(immagine)] : []), testi);
  voce.append(link);
  return voce;
};
