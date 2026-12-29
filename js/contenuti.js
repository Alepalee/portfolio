/* ==========================================================================
   CONTENUTI — legge contenuti/contenuti.json, il file che il CMS modifica
   --------------------------------------------------------------------------
   Nei testi:  *parole* = corsivo,  [parole](indirizzo) = link,  a capo = a capo.
   Un testo è restituito come { testo, html }: "testo" è semplice, "html" contiene solo <br>, <em> e <a href>.
   ========================================================================== */
import { stileInquadratura } from "./inquadratura.js";

export const FILE = "contenuti/contenuti.json";

/* ---------- Lettura ---------- */
let richiesta = null;
let anteprime = new Map(); // immagini appena scelte nel CMS e non ancora pubblicate: percorso → indirizzo temporaneo

const leggi = () => {
  if (!richiesta) {
    richiesta = fetch(FILE, { cache: "no-cache" }).then((risposta) => {
      if (!risposta.ok) throw new Error(`Contenuti non disponibili (${risposta.status})`);
      return risposta.json();
    });
    richiesta.catch(() => (richiesta = null)); // dopo un errore si può riprovare
  }
  return richiesta;
};

// Il CMS mostra nel sito i contenuti che si stanno modificando, prima di salvarli
export const usaBozza = (bozza, immagini) => {
  richiesta = Promise.resolve(bozza);
  anteprime = immagini;
};

/* ---------- Testi ---------- */
const LINK = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;
const escape = (valore) => valore.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const corsivo = (html) => html.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

// Siti, email, telefono e pagine di questo sito. Tutto il resto (per esempio "javascript:") resta testo normale.
export const linkValido = (link) => /^(https?:\/\/|mailto:|tel:|#)/i.test(link);

export const ricco = (sorgente = "") => {
  const link = [];
  const segnato = sorgente.trim().replace(/\u0000/g, "").replace(LINK, (tutto, parole, indirizzo) =>
    linkValido(indirizzo) ? `\u0000${link.push({ parole, indirizzo }) - 1}\u0000` : tutto
  );
  const html = corsivo(escape(segnato))
    .replace(/\n/g, "<br>")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<a href="${escape(link[i].indirizzo)}">${corsivo(escape(link[i].parole))}</a>`);
  const testo = segnato.replace(/\u0000(\d+)\u0000/g, (_, i) => link[i].parole).replace(/\*([^*\n]+)\*/g, "$1");
  return { testo, html };
};

const coloreValido = (colore) => /^#[0-9a-f]{6}$/i.test(colore || "");

const voci = (elenco = []) =>
  elenco.map(({ etichetta, valori }) => ({ etichetta, valori: valori.filter((valore) => valore.trim()).map(ricco) })).filter(({ etichetta, valori }) => etichetta || valori.length);

/* ---------- Immagini e video ----------
   Un video ha anche "poster", la sua copertina, e "comandi": true = parte con un clic, con l'audio;
   altrimenti si ripete da solo, muto, finché è in vista. */
export const eVideo = ({ src }) => /\.(mp4|webm)$/i.test(src);

const immagine = ({ src, alt = "", larghezza = null, altezza = null, poster, comandi, ...scelte }) => ({
  src: anteprime.get(src) || src,
  alt,
  larghezza,
  altezza,
  // L'ingrandimento taglierebbe i comandi del video
  inquadratura: stileInquadratura(comandi ? { ...scelte, zoom: 1 } : scelte),
  ...(eVideo({ src }) && { video: true, poster: anteprime.get(poster) || poster || "", comandi: Boolean(comandi) }),
});

// "posto" è la posizione della riga nel CMS. Uno spazio vuoto della griglia è null.
const rigaGalleria = (riga, posto) => ({
  tipo: "intera",
  colonne: 2, // solo per la griglia
  larghezza: "",
  allineamento: "",
  larghezzeUguali: false,
  verticale: "",
  sfalsamento: 0, // quanto scende una colonna, in parte dell'altezza dell'immagine: 1 = immagine intera
  sfalsaPrima: false,
  ...riga,
  posto,
  immagini: riga.immagini.map((voce) => voce && immagine(voce)),
});

/* ---------- Dati ---------- */
export const home = async () => ({ descrizione: ricco((await leggi()).home.descrizione) });

// Le immagini di una galleria; al posto di un video la sua copertina
export const immaginiFisse = (galleria) =>
  galleria
    .flatMap(({ immagini }) => immagini)
    .filter((voce) => voce && (!eVideo(voce) || voce.poster))
    .map((voce) => (eVideo(voce) ? { src: voce.poster, larghezza: voce.larghezza, altezza: voce.altezza, punto: voce.punto } : voce));

// Immagine nella griglia: quella scelta nel CMS ("copertina") oppure la prima della galleria, di cui conta solo
// il punto da tenere in vista. null se non ce ne sono.
const immagineGriglia = ({ copertina, galleria }) => {
  if (copertina) return { ...immagine(copertina), fondo: coloreValido(copertina.fondo) ? copertina.fondo : "" };
  const prima = immaginiFisse(galleria)[0];
  return prima ? { ...immagine({ src: prima.src, punto: prima.punto }), fondo: "" } : null;
};

// Nell'ordine del CMS. "id" è nell'indirizzo della scheda (#lavori/REBU) e non cambia quando si modifica il nome.
// "anno" è il dato con quell'etichetta.
export const progetti = async () =>
  (await leggi()).progetti.map((progetto) => {
    const { id, nome, tipologia, dati } = progetto;
    const anno = dati.find(({ etichetta }) => /^anno$/i.test(etichetta.trim()));
    return { id, nome, tipologia, anno: anno ? ricco(anno.valori.join(", ")).testo : "", immagine: immagineGriglia(progetto) };
  });

export const progetto = async (id) => {
  const dati = (await leggi()).progetti.find((voce) => voce.id === id);
  if (!dati) throw new Error(`Progetto inesistente: ${id}`);
  return {
    id,
    nome: dati.nome,
    descrizione: ricco(dati.descrizione),
    dati: voci(dati.dati),
    sezioni: dati.sezioni.map((sezione) => ({
      titolo: sezione.titolo || "",
      paragrafi: (sezione.testo || "").split(/\n\s*\n/).filter((testo) => testo.trim()).map(ricco),
      voci: voci(sezione.dati),
    })),
    righe: dati.galleria.map(rigaGalleria).filter(({ immagini }) => immagini.some(Boolean)),
  };
};

// Ogni riga del testo è un paragrafo; quelle che cominciano con "- " sono punti di un elenco.
// Una riga che comincia in minuscolo continua la frase precedente: sul telefono l'a capo sparisce (.cv br).
export const curriculum = async () =>
  (await leggi()).curriculum.map(({ titolo, voci: elenco }) => ({
    titolo,
    voci: elenco.map(({ etichetta, testo }) => ({
      etichetta,
      righe: testo
        .split(/\n(?!\p{Ll})/u)
        .filter((riga) => riga.trim())
        .map((riga) => ({ punto: /^\s*-\s+/.test(riga), ...ricco(riga.replace(/^\s*-\s+/, "").replace(/\s*\n/g, " \n")) })),
    })),
  }));

export const contatti = async () => (await leggi()).contatti.filter(({ nome, link }) => nome.trim() && linkValido(link));
