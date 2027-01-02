/* ==========================================================================
   CMS — pannello di modifica sopra il sito
   Caricato da js/sito.js solo nel browser di chi ha fatto l'accesso (admin.html).
   Le modifiche si vedono subito nella pagina; "Salva" le pubblica tutte insieme con un solo commit.
   ========================================================================== */
import { FILE, linkValido, usaBozza } from "../contenuti.js";
import { bottone, el } from "./campi.js";
import { caricaFile, dimentica, indirizzoGrezzo, leggiTesto, salva, situazione, verificaAccesso } from "./github.js";
import { prepara } from "./immagini.js";
import { eFileVideo, preparaVideo } from "./video.js";
import { completaLink, moduloContatti, moduloCurriculum, moduloHome, moduloLavori, moduloProgetto, raggruppa } from "./moduli.js";

const PAGINE = [["home", "Home"], ["lavori", "Lavori"], ["curriculum", "Curriculum"], ["contatti", "Contatti"]];

let sito;
let dati; // i contenuti in modifica
let originale = ""; // com'erano all'ultimo salvataggio
let versione = ""; // codice Git del file da cui si è partiti
let occupato = false;
let ritardo = 0;
let occupati = new Map(); // immagini e video del repository: percorso → codice Git
const nuove = new Map(); // file da caricare: src → { percorso, byte, sha }
const anteprime = new Map(); // src → indirizzo temporaneo, finché la pagina resta aperta

const corpo = el("div", { class: "cms-corpo" });
const stato = el("p", { class: "cms-stato", role: "status" });
const schede = el("nav", { class: "cms-schede", "aria-label": "Pagine" });
const pulsanteSalva = bottone("Salva", () => pubblica(), { class: "cms-bottone cms-bottone--salva" });
const pulsanteAnnulla = bottone("Annulla modifiche", () => annulla());
const pulsanteAnteprima = bottone("Anteprima", () => pannello.classList.toggle("cms--anteprima"), { class: "cms-bottone cms-solo-stretto" });
const pannello = el(
  "aside",
  { class: "cms", "aria-label": "Modifica del sito" },
  el("header", { class: "cms-testa" }, schede, el("div", { class: "cms-gruppo" }, bottone("Chiudi", () => chiudi()), bottone("Esci", () => esci(), { title: "Chiude il CMS e dimentica l'accesso in questo browser" }))),
  corpo,
  el("footer", { class: "cms-piede" }, stato, el("div", { class: "cms-gruppo" }, pulsanteAnteprima, pulsanteAnnulla, pulsanteSalva))
);
const apertura = bottone("Modifica", () => apri(), { class: "cms-bottone cms-apri" });

const scrivi = (testo, tipo = "") => {
  stato.textContent = testo;
  stato.dataset.tipo = tipo;
};

/* ---------- Modifiche ---------- */
const modificato = () => Boolean(dati) && JSON.stringify(dati) !== originale;

const aggiornaPiede = () => {
  const daSalvare = modificato();
  pulsanteSalva.disabled = pulsanteAnnulla.disabled = !daSalvare || occupato;
  corpo.inert = occupato;
  if (daSalvare && !occupato) scrivi("Modifiche non salvate");
  else if (!daSalvare && stato.textContent === "Modifiche non salvate") scrivi("");
};

const mostraNelSito = () => {
  usaBozza(dati, anteprime);
  sito.aggiorna().then(evidenzia, (errore) => scrivi(errore.message, "errore"));
};

const modifica = () => {
  aggiornaPiede();
  clearTimeout(ritardo);
  ritardo = setTimeout(mostraNelSito, 120);
};

const struttura = (azione) => {
  azione();
  modifica();
  disegna();
};

/* ---------- Immagini ---------- */
const immaginiDi = (progetti) => progetti.flatMap(({ galleria }) => galleria.flatMap(({ immagini }) => immagini.filter(Boolean)));
const copertineDi = (progetti) => progetti.map(({ copertina }) => copertina).filter(Boolean);
// Tutti i file usati, comprese le copertine dei video: decide quali caricare e quali si possono eliminare
const percorsi = ({ progetti }) =>
  new Set([...immaginiDi(progetti), ...copertineDi(progetti)].flatMap(({ src, poster }) => [src, poster]).filter(Boolean).map(decodeURIComponent));
const progettoAperto = () => dati.progetti.find(({ id }) => id === sito.dove().id);

const selezione = {
  attuale: null,
  scegli: (immagine, ridisegna) => {
    selezione.attuale = immagine;
    if (ridisegna) disegna();
    evidenzia();
  },
};

const evidenzia = () => {
  document.querySelectorAll(".immagine--scelta").forEach((nodo) => nodo.classList.remove("immagine--scelta"));
  const galleria = dati && progettoAperto()?.galleria;
  if (!galleria || !pannello.isConnected || !selezione.attuale) return;
  galleria.forEach(({ immagini }, r) => {
    const i = immagini.indexOf(selezione.attuale);
    if (i >= 0) document.querySelector(`.scheda:not([inert]) [data-posto="${r}-${i}"]`)?.classList.add("immagine--scelta");
  });
};

// Le nuove immagini vanno nella cartella già usata dal progetto
const cartella = (progetto) => {
  const usate = immaginiDi([progetto]).map(({ src }) => decodeURIComponent(src).split("/").slice(0, -1).join("/"));
  return usate.find((percorso) => percorso.endsWith("/Galleria")) || `images/${progetto.id}/Galleria`;
};

const aggiungiImmagini = async (file, inserisci) => {
  const progetto = progettoAperto();
  let errore = "";
  occupato = true;
  aggiornaPiede();
  try {
    const pronte = [];
    for (const [i, voce] of file.entries()) {
      scrivi(`Preparo il file ${i + 1} di ${file.length}…`);
      const pronta = await (eFileVideo(voce) ? preparaVideo : prepara)(voce, cartella(progetto), occupati);
      pronta.file.forEach(({ percorso, src, byte, sha, anteprima, giaPresente }) => {
        anteprime.set(src, anteprima);
        if (!giaPresente) nuove.set(src, { percorso, byte, sha });
      });
      pronte.push({ ...pronta.voce, alt: progetto.nome });
    }
    scrivi("");
    struttura(() => {
      inserisci(pronte);
      if (pronte.length === 1) selezione.attuale = immaginiDi([progetto]).find(({ src }) => src === pronte[0].src);
    });
  } catch ({ message }) {
    errore = message;
  }
  occupato = false;
  scrivi("");
  aggiornaPiede();
  if (errore) scrivi(errore, "errore");
};

const eliminaProgetto = (progetto) => {
  if (!confirm(`Eliminare il progetto "${progetto.nome}"?\n\nSparisce dal sito quando premi Salva.`)) return;
  struttura(() => dati.progetti.splice(dati.progetti.indexOf(progetto), 1));
  if (sito.dove().id) sito.vai("lavori");
};

/* ---------- Pannello ---------- */
const disegna = () => {
  const { stato: pagina, id } = sito.dove();
  const progetto = pagina === "lavori" && dati.progetti.find((voce) => voce.id === id);
  const luogo = `${pagina}/${progetto ? id : ""}`;
  const contesto = { dati, sito, modifica, struttura, selezione, aggiungiImmagini, eliminaProgetto, indirizzo: (src) => anteprime.get(src) || src };
  const modulo = { home: moduloHome, lavori: moduloLavori, curriculum: moduloCurriculum, contatti: moduloContatti }[pagina];

  const stessa = corpo.dataset.luogo === luogo;
  const altezza = stessa ? corpo.scrollTop : 0;
  const fuoco = stessa && corpo.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
  corpo.dataset.luogo = luogo;
  if (!stessa) selezione.attuale = null;

  pannello.classList.toggle("cms--destra", Boolean(progetto)); // dal lato opposto alla scheda
  schede.replaceChildren(...PAGINE.map(([nome, testo]) => bottone(testo, () => sito.vai(nome), { "aria-current": nome === pagina && "page" })));
  corpo.replaceChildren(...(progetto ? moduloProgetto(progetto, contesto) : modulo(contesto)).filter(Boolean));
  corpo.style.minHeight = "";
  requestAnimationFrame(() => (corpo.scrollTop = altezza)); // dopo che le aree di testo hanno preso la loro altezza
  if (fuoco) [...corpo.querySelectorAll("[aria-label]")].find((nodo) => nodo.getAttribute("aria-label") === fuoco)?.focus({ preventScroll: true });
};

/* ---------- Salvataggio ---------- */
// Toglie spazi, voci vuote e righe senza immagini
const ripulisci = (contenuti) => {
  const pulito = structuredClone(contenuti);
  const voci = (elenco) =>
    elenco
      .map(({ etichetta, valori }) => ({ etichetta: etichetta.trim(), valori: valori.map((valore) => valore.trim()).filter(Boolean) }))
      .filter(({ etichetta, valori }) => etichetta || valori.length);
  pulito.home.descrizione = pulito.home.descrizione.trim();
  pulito.progetti.forEach((progetto) => {
    ["nome", "tipologia", "descrizione"].forEach((nome) => (progetto[nome] = progetto[nome].trim()));
    progetto.dati = voci(progetto.dati);
    progetto.sezioni = progetto.sezioni
      .map((sezione) => ({ titolo: sezione.titolo.trim(), ...(sezione.dati ? { dati: voci(sezione.dati) } : { testo: sezione.testo.trim() }) }))
      .filter(({ titolo, testo, dati: elenco }) => titolo || testo || elenco?.length);
    progetto.galleria = progetto.galleria.filter(({ immagini }) => immagini.some(Boolean));
  });
  pulito.titoletti = pulito.titoletti.map((nome) => nome.trim()).filter(Boolean);
  pulito.curriculum = pulito.curriculum
    .map(({ titolo, voci: elenco }) => ({
      titolo: titolo.trim(),
      voci: elenco.map(({ etichetta, testo }) => ({ etichetta: etichetta.trim(), testo: testo.trim() })).filter(({ etichetta, testo }) => etichetta || testo),
    }))
    .filter(({ titolo, voci: elenco }) => titolo || elenco.length);
  pulito.contatti = pulito.contatti.map(({ nome, link }) => ({ nome: nome.trim(), link: completaLink(link) })).filter(({ nome, link }) => nome || link);
  return pulito;
};

const problema = ({ progetti, contatti }) => {
  if (progetti.some(({ nome }) => !nome)) return "C'è un progetto senza nome.";
  const senza = progetti.find(({ tipologia }) => !tipologia);
  if (senza) return `Manca il titoletto di "${senza.nome}".`;
  const contatto = contatti.find(({ nome, link }) => !nome || !linkValido(link));
  return contatto && `Controlla il contatto "${contatto.nome || contatto.link}": servono un nome e un link valido.`;
};

// Tra le immagini tolte dai progetti, quelle che nessun altro file del sito usa
const nonPiuUsate = async (attuale, pulito) => {
  const usate = percorsi(pulito);
  const tolte = [...percorsi(JSON.parse(originale))].filter((percorso) => !usate.has(percorso) && attuale.file.has(percorso));
  if (!tolte.length) return [];
  const pagine = await Promise.all([...attuale.file.keys()].filter((percorso) => /\.(html|css)$/i.test(percorso)).map((percorso) => leggiTesto(attuale, percorso)));
  return tolte.filter((percorso) => !pagine.some((testo) => testo.includes(percorso) || testo.includes(encodeURI(percorso))));
};

const pubblica = async () => {
  if (occupato || !modificato()) return;
  const pulito = ripulisci(dati);
  const errore = problema(pulito);
  if (errore) return scrivi(errore, "errore");
  occupato = true;
  aggiornaPiede();
  let esito = ["Salvato. Il sito pubblico si aggiorna in uno o due minuti.", "fatto"];
  try {
    scrivi("Controllo il repository…");
    const attuale = await situazione();
    if (attuale.file.get(FILE)?.sha !== versione) throw new Error("I contenuti sono stati modificati altrove. Copia i testi che hai scritto, ricarica la pagina e ripeti le modifiche.");

    const usate = percorsi(pulito);
    const daCaricare = [...nuove].filter(([, { percorso }]) => usate.has(percorso));
    const modifiche = [];
    for (const [i, [, voce]] of daCaricare.entries()) {
      scrivi(`Carico il file ${i + 1} di ${daCaricare.length}…`);
      voce.caricata ||= await caricaFile(voce.byte); // se il salvataggio fallisce, la volta dopo non si ricarica
      modifiche.push({ percorso: voce.percorso, sha: voce.caricata });
    }

    const inutili = await nonPiuUsate(attuale, pulito);
    if (inutili.length && confirm(`Questi file non sono più usati nel sito. Eliminarli anche dal repository?\n\n${inutili.join("\n")}\n\nAnnulla = i file restano.`))
      modifiche.push(...inutili.map((percorso) => ({ percorso, elimina: true })));

    scrivi("Salvo…");
    const contenuto = `${JSON.stringify(pulito, null, 2)}\n`;
    await salva(attuale, [...modifiche, { percorso: FILE, contenuto }], "CMS: aggiornati i contenuti");
    dati = pulito;
    originale = JSON.stringify(dati);
    selezione.attuale = null;
    daCaricare.forEach(([src]) => nuove.delete(src));
    inutili.forEach((percorso) => modifiche.some((voce) => voce.elimina && voce.percorso === percorso) && occupati.delete(percorso));
    await leggiVersione();
    mostraNelSito();
    disegna();
  } catch (problemaSalvataggio) {
    esito = [problemaSalvataggio.message, "errore"];
  } finally {
    occupato = false;
    aggiornaPiede();
    scrivi(...esito);
  }
};

const leggiVersione = async () => {
  const attuale = await situazione();
  versione = attuale.file.get(FILE)?.sha;
  if (!versione) throw new Error("Su GitHub non c'è ancora questa versione del sito: pubblicala, poi il CMS si apre.");
  return attuale;
};

const annulla = () => {
  if (!confirm("Annullare tutte le modifiche non salvate?")) return;
  dati = JSON.parse(originale);
  selezione.attuale = null;
  mostraNelSito();
  if (sito.dove().id && !progettoAperto()) sito.vai("lavori");
  disegna();
  aggiornaPiede();
};

/* ---------- Apertura e chiusura ---------- */
const apri = async () => {
  apertura.disabled = true;
  apertura.textContent = "Apro…";
  try {
    if (!dati) {
      await verificaAccesso();
      const attuale = await leggiVersione();
      dati = JSON.parse(await leggiTesto(attuale, FILE));
      raggruppa(dati);
      originale = JSON.stringify(dati);
      occupati = new Map([...attuale.file].filter(([percorso]) => percorso.startsWith("images/")).map(([percorso, { sha }]) => [percorso, sha]));
      mostraNelSito();
    }
    apertura.remove();
    document.body.append(pannello);
    disegna();
    aggiornaPiede();
  } catch (errore) {
    alert(`Il CMS non si è aperto.\n\n${errore.message}`);
  } finally {
    apertura.disabled = false;
    apertura.textContent = "Modifica";
  }
};

const chiudi = () => {
  pannello.remove();
  apertura.textContent = modificato() ? "Modifiche non salvate" : "Modifica";
  document.body.append(apertura);
  evidenzia();
  const indirizzo = new URL(location.href);
  indirizzo.searchParams.delete("modifica");
  history.replaceState(null, "", indirizzo);
};

const esci = () => {
  if (modificato() && !confirm("Ci sono modifiche non salvate. Uscire e perderle?")) return;
  dimentica();
  originale = JSON.stringify(dati);
  location.href = "admin.html";
};

export const avvia = (interfaccia) => {
  sito = interfaccia;
  document.head.append(el("link", { rel: "stylesheet", href: "css/cms.css" }));
  document.body.append(apertura);

  // I clic e il tasto Esc nel pannello non devono chiudere la scheda del progetto
  pannello.addEventListener("click", (evento) => evento.stopPropagation());
  pannello.addEventListener("keydown", (evento) => evento.key === "Escape" && evento.stopPropagation());
  // Un file lasciato fuori dalle zone previste non deve sostituire la pagina
  ["dragover", "drop"].forEach((nome) => pannello.addEventListener(nome, (evento) => evento.preventDefault()));

  sito.alCambio(() => pannello.isConnected && disegna());

  // Un clic su un'immagine della scheda ne apre le impostazioni
  document.addEventListener("click", ({ target }) => {
    const posto = pannello.isConnected && target.closest(".scheda [data-posto]")?.dataset.posto;
    if (!posto) return;
    const [r, i] = posto.split("-");
    selezione.scegli(progettoAperto().galleria[r].immagini[i], true);
    requestAnimationFrame(() => corpo.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" }));
  });

  // Un'immagine o un video appena salvati possono non essere ancora pubblicati: intanto si prendono dal repository
  document.addEventListener(
    "error",
    ({ target }) => {
      if (!["IMG", "VIDEO"].includes(target.nodeName) || target.dataset.grezza) return;
      const percorso = target.src.split(new URL(".", location.href).href)[1];
      if (!percorso?.startsWith("images/")) return;
      target.dataset.grezza = "";
      target.src = indirizzoGrezzo(percorso);
    },
    true
  );

  addEventListener("beforeunload", (evento) => modificato() && evento.preventDefault());
  if (new URLSearchParams(location.search).has("modifica")) apri();
};
