/* ==========================================================================
   CURRICULUM E CONTATTI — dai contenuti agli elementi della pagina
   ========================================================================== */
import { contatti, curriculum } from "./contenuti.js";
import { crea, testoRicco, testoVoce } from "./nodi.js";

/* ---------- Curriculum ---------- */

const paragrafi = (righe) => {
  const nodi = [];
  righe.forEach((riga) => {
    if (!riga.punto) return nodi.push(testoRicco(crea("p"), riga));
    if (!nodi.at(-1)?.matches("ul")) nodi.push(crea("ul", "cv__elenco"));
    nodi.at(-1).append(testoRicco(crea("li"), riga));
  });
  return nodi;
};

// Una data sta sulla prima riga ("2026 / Accademia…"), un'altra etichetta ("Avanzate") sopra il testo
const voceCurriculum = ({ etichetta, righe }) => {
  const [prima, ...altre] = righe;
  if (!/^\d{4}/.test(etichetta) || !prima) return [...(etichetta ? [crea("p", "cv__evidenza", etichetta)] : []), ...paragrafi(righe)];
  const riga = crea("p");
  riga.append(crea("em", "cv__evidenza", `${etichetta} /`), " ", testoRicco(crea("span"), prima));
  return [riga, ...paragrafi(altre)];
};

export const paginaCurriculum = async () =>
  (await curriculum()).map(({ titolo, voci }) => {
    const sezione = crea("section", "cv__sezione");
    if (titolo) sezione.append(crea("h2", "cv__titolo", titolo));
    voci.forEach((dati) => {
      const voce = crea("div", "cv__voce");
      voce.append(...voceCurriculum(dati));
      sezione.append(voce);
    });
    return sezione;
  });

/* ---------- Contatti ---------- */

const voceContatto = ({ nome, link }) => {
  const voce = crea("li");
  const collegamento = crea("a", "voce");
  collegamento.href = link;
  if (/^https?:/.test(link)) {
    collegamento.target = "_blank";
    collegamento.rel = "noopener noreferrer";
  }
  collegamento.append(testoVoce(nome));
  voce.append(collegamento);
  return voce;
};

export const paginaContatti = async () => (await contatti()).map(voceContatto);

// In fondo alla pagina: i profili Instagram
export const linkPiede = async () => (await contatti()).filter(({ link }) => /instagram\.com/.test(link)).map(voceContatto);
