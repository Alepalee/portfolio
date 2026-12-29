/* ==========================================================================
   CMS — preparazione delle immagini scelte dal computer
   JPG, PNG e WebP diventano WebP con lato massimo di 2400 px; SVG, GIF e gli altri formati restano come sono.
   ========================================================================== */
import { codiceGit, codificaPercorso } from "./github.js";

const LATO_MASSIMO = 2400;

export const nomePulito = (testo, riserva) =>
  testo.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || riserva;

const misura = (indirizzo) =>
  new Promise((fine) => {
    const img = new Image();
    img.onload = () => fine({ larghezza: img.naturalWidth, altezza: img.naturalHeight });
    img.onerror = () => fine(null);
    img.src = indirizzo;
  });

const converti = async (file) => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return null;
  const mappa = await createImageBitmap(file);
  const scala = Math.min(1, LATO_MASSIMO / Math.max(mappa.width, mappa.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(mappa.width * scala);
  tela.height = Math.round(mappa.height * scala);
  tela.getContext("2d").drawImage(mappa, 0, 0, tela.width, tela.height);
  mappa.close();
  // Safari non crea WebP: per le foto si ripiega su JPG
  for (const tipo of file.type === "image/jpeg" ? ["image/webp", "image/jpeg"] : ["image/webp"]) {
    const blob = await new Promise((fine) => tela.toBlob(fine, tipo, 0.86));
    if (blob?.type === tipo && (blob.size < file.size || scala < 1)) return blob;
  }
  return null;
};

/* Dà a un file il suo posto nel repository. "occupati" associa ogni percorso già usato al suo codice Git:
   se lo stesso file c'è già si riusa, se il nome è occupato da un altro si aggiunge un numero. */
export const colloca = async ({ byte, anteprima, nome, estensione }, cartella, occupati) => {
  const sha = await codiceGit(byte);
  let percorso = `${cartella}/${nome}.${estensione}`;
  for (let n = 2; occupati.has(percorso) && occupati.get(percorso) !== sha; n += 1) percorso = `${cartella}/${nome}-${n}.${estensione}`;
  const giaPresente = occupati.has(percorso);
  occupati.set(percorso, sha);
  return { percorso, src: codificaPercorso(percorso), byte, sha, anteprima, giaPresente };
};

/* Restituisce { file, voce }: i file da caricare e la voce da scrivere nei contenuti */
export const prepara = async (file, cartella, occupati) => {
  const blob = (await converti(file).catch(() => null)) || file;
  const byte = new Uint8Array(await blob.arrayBuffer());
  const anteprima = URL.createObjectURL(blob);
  const misure = await misura(anteprima);
  if (!misure) {
    URL.revokeObjectURL(anteprima);
    throw new Error(`"${file.name}" non è un'immagine che il browser può mostrare.`);
  }
  const estensione = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/svg+xml": "svg" }[blob.type] || file.name.split(".").pop().toLowerCase();
  const nome = nomePulito(file.name.replace(/\.[^.]+$/, ""), "immagine");
  const immagine = await colloca({ byte, anteprima, nome, estensione }, cartella, occupati);
  return { file: [immagine], voce: { src: immagine.src, ...(misure.larghezza && { larghezza: misure.larghezza }), ...(misure.altezza && { altezza: misure.altezza }) } };
};
