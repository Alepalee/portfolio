/* ==========================================================================
   CMS — preparazione dei video scelti dal computer
   Il file resta com'è: comprimerlo nel browser non è affidabile. Si accettano solo i formati che tutti i browser
   mostrano, e da ogni video si ricava una copertina: si vede durante il caricamento, nel CMS e nella griglia dei lavori.
   ========================================================================== */
import { colloca, nomePulito } from "./immagini.js";

// Limite prudente: oltre, GitHub può rifiutare il file, e su telefono il video sarebbe lento
const PESO_MASSIMO = 35;
const LATO_COPERTINA = 1600;
const CONVERTI = "Convertilo in MP4 (H.264), per esempio con HandBrake, e caricalo di nuovo.";

export const eFileVideo = ({ type, name }) => type.startsWith("video/") || /\.(mp4|m4v|webm|mov)$/i.test(name);

const evento = (nodo, nome) =>
  new Promise((fine, errore) => {
    const tempo = setTimeout(() => errore(new Error("tempo scaduto")), 20000);
    const concludi = (azione) => () => (clearTimeout(tempo), azione());
    nodo.addEventListener(nome, concludi(fine), { once: true });
    nodo.addEventListener("error", concludi(() => errore(new Error("video non leggibile"))), { once: true });
  });

// Codifica della prima traccia video di un MP4: quattro lettere, 12 byte dopo ogni "stsd"
const codifiche = (byte) => {
  const trovate = [];
  for (let i = byte.indexOf(0x73); i >= 0; i = byte.indexOf(0x73, i + 1)) {
    if (byte[i + 1] === 0x74 && byte[i + 2] === 0x73 && byte[i + 3] === 0x64) trovate.push(String.fromCharCode(...byte.subarray(i + 16, i + 20)));
  }
  return trovate;
};

const quasiNero = (tela) => {
  const piccola = document.createElement("canvas");
  piccola.width = piccola.height = 16;
  const contesto = piccola.getContext("2d");
  contesto.drawImage(tela, 0, 0, 16, 16);
  const { data } = contesto.getImageData(0, 0, 16, 16);
  return data.every((valore, i) => i % 4 === 3 || valore < 24);
};

// Il primo fotogramma, da cui parte la riproduzione; se è nero, uno più avanti
const fotogramma = async (video) => {
  const scala = Math.min(1, LATO_COPERTINA / Math.max(video.videoWidth, video.videoHeight));
  const tela = document.createElement("canvas");
  tela.width = Math.round(video.videoWidth * scala);
  tela.height = Math.round(video.videoHeight * scala);
  const durata = Number.isFinite(video.duration) ? video.duration : 0;
  for (const momento of durata ? [0, durata * 0.1, durata * 0.5] : [0]) {
    if (momento) {
      const arrivato = evento(video, "seeked");
      video.currentTime = momento;
      await arrivato;
    }
    tela.getContext("2d").drawImage(video, 0, 0, tela.width, tela.height);
    if (!quasiNero(tela)) break;
  }
  for (const tipo of ["image/webp", "image/jpeg"]) {
    const blob = await new Promise((fine) => tela.toBlob(fine, tipo, 0.82));
    if (blob?.type === tipo) return blob; // Safari non crea WebP: si ripiega su JPG
  }
  throw new Error("copertina non riuscita");
};

/* Come prepara() in immagini.js, con due file: il video e la sua copertina */
export const preparaVideo = async (file, cartella, occupati) => {
  const webm = file.type === "video/webm" || /\.webm$/i.test(file.name);
  if (!webm && !/^video\/(mp4|x-m4v)$/.test(file.type) && !/\.(mp4|m4v)$/i.test(file.name)) throw new Error(`"${file.name}": questo formato non si vede in tutti i browser. ${CONVERTI}`);
  const peso = file.size / 1024 / 1024;
  if (peso > PESO_MASSIMO) throw new Error(`"${file.name}" pesa ${Math.ceil(peso)} MB: il massimo è ${PESO_MASSIMO}. Comprimilo, per esempio con HandBrake, e caricalo di nuovo.`);

  const byte = new Uint8Array(await file.arrayBuffer());
  if (!webm && codifiche(byte).some((codice) => /^(hvc1|hev1|dvh1|dvhe|ap\w\w|mp4v)$/.test(codice))) throw new Error(`"${file.name}": la sua codifica non si vede in tutti i browser. ${CONVERTI}`);

  const blob = new Blob([byte], { type: webm ? "video/webm" : "video/mp4" });
  const anteprima = URL.createObjectURL(blob);
  const video = document.createElement("video");
  let copertina;
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const pronto = evento(video, "loadeddata");
    video.src = anteprima;
    await pronto;
    if (!video.videoWidth) throw new Error("solo audio");
    copertina = await fotogramma(video);
  } catch {
    URL.revokeObjectURL(anteprima);
    throw new Error(`"${file.name}" non è un video che il browser può mostrare. ${CONVERTI}`);
  }
  const { videoWidth: larghezza, videoHeight: altezza } = video;
  video.removeAttribute("src");
  video.load();

  const nome = nomePulito(file.name.replace(/\.[^.]+$/, ""), "video");
  const filmato = await colloca({ byte, anteprima, nome, estensione: webm ? "webm" : "mp4" }, cartella, occupati);
  const immagine = await colloca(
    { byte: new Uint8Array(await copertina.arrayBuffer()), anteprima: URL.createObjectURL(copertina), nome: `${nome}-copertina`, estensione: copertina.type === "image/webp" ? "webp" : "jpg" },
    cartella,
    occupati
  );
  return { file: [filmato, immagine], voce: { src: filmato.src, poster: immagine.src, larghezza, altezza } };
};
