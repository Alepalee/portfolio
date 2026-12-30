/* ==========================================================================
   INTERFACCIA — una sola pagina con quattro stati: "home", "lavori", "curriculum" e "contatti"
   In "lavori" si può aprire la scheda di un progetto: #lavori/REBU (js/scheda.js).
   Lo stato è in <html data-stato>: tutto l'aspetto e le transizioni sono in css/stile.css.
   ========================================================================== */
import { home, progetti } from "./contenuti.js";
import { tessera } from "./griglia.js";
import { crea, testoRicco, testoVoce } from "./nodi.js";
import { paginaContatti, paginaCurriculum } from "./pagine.js";
import { schede } from "./scheda.js";
import { animazioniAttive, entrata, entrataRighe } from "./testi.js";

const radice = document.documentElement;
const contenitoreDescrizione = document.querySelector("[data-descrizione]");
const contenitoreElenco = document.querySelector("[data-elenco]");
const contenitoreGriglia = document.querySelector("[data-griglia]");
const contenitoreCurriculum = document.querySelector("[data-curriculum]");
const contenitoreContatti = document.querySelector("[data-contatti]");
const TITOLI = { home: "Alessio Palermo", lavori: "Lavori — Alessio Palermo", curriculum: "Curriculum — Alessio Palermo", contatti: "Contatti — Alessio Palermo" };
const TITOLO_BREVE = ["lavori", "curriculum"]; // qui il titolo si abbrevia in "ale. / pale"

/* ---------- Entrata dei testi ---------- */
// I font e i pesi in uso si leggono dal blocco "Caratteri" del CSS
const FONT = { titolo: ["titolo"], voci: ["menu", "lista", "contatti"], titoletti: ["titoletti", "numeri"], testi: ["home", "scheda", "cv"], etichette: ["etichette", "grassetti-cv"], dettagli: ["vista", "dati-griglia"] };
const fontInUso = () => {
  const stile = getComputedStyle(radice);
  const valore = (nome) => stile.getPropertyValue(nome).trim();
  const tondi = Object.entries(FONT).flatMap(([gruppo, pesi]) => pesi.map((peso) => `${valore(`--peso-${peso}`)} 1em ${valore(`--font-${gruppo}`)}`));
  return [...new Set([...tondi, ...tondi.map((font) => `italic ${font}`)])];
};
const attesa = (ms) => new Promise((fine) => setTimeout(fine, ms));
const foglioPronto = (link) =>
  link.sheet ? null : new Promise((fine) => ["load", "error"].forEach((evento) => link.addEventListener(evento, fine, { once: true })));

// I testi si misurano solo con stili e font definitivi: Safari può eseguire gli script prima di averli applicati.
// Se Adobe Fonts tarda si parte comunque.
const fogli = [...document.querySelectorAll('link[rel="stylesheet"]')];
const fontPronti = (async () => {
  const caricamento = Promise.all(fogli.map(foglioPronto)).then(() =>
    Promise.allSettled(fontInUso().map((font) => document.fonts.load(font)))
  );
  await Promise.race([caricamento, attesa(2500)]);
  await foglioPronto(document.querySelector('link[href="css/stile.css"]'));
})();
let inizioArrivo = 0;
const concludi = {}; // per stato: chi esce finisce l'animazione mentre sfuma, chi rientra la ricomincia

const entraTitolo = async () => {
  await fontPronti;
  inizioArrivo = performance.now();
  if (!animazioniAttive()) {
    delete radice.dataset.arrivo;
    return;
  }
  const titolo = [...document.querySelectorAll(".nome .sottolinea")];
  radice.dataset.arrivo = "testi";
  entrata(titolo.map((elemento, i) => ({ elemento, per: "parole", inizio: i * 0.18, passo: 0 })));
  entrataRighe([...document.querySelectorAll(".menu li")], { inizio: 0.4, passo: 0.08, durata: 0.45 });
  await attesa(650);
  delete radice.dataset.arrivo; // sottolineatura, con le transizioni del CSS
};

// Curriculum: titoletti, righe e punti elenco entrano uno dopo l'altro
const RIGHE = {
  lavori: () => (radice.dataset.vista === "griglia" ? contenitoreGriglia.querySelectorAll("li") : contenitoreElenco.querySelectorAll("h2, li")),
  curriculum: () => contenitoreCurriculum.querySelectorAll("h2, p, li"),
  contatti: () => contenitoreContatti.querySelectorAll("li"),
};

const entraContenuto = (ritardo) => {
  const { stato } = radice.dataset;
  concludi[stato]?.();
  if (!animazioniAttive()) return;
  concludi[stato] =
    stato === "home"
      ? entrata([{ elemento: contenitoreDescrizione, per: "parole", inizio: ritardo, passo: 0.018 }])
      : entrataRighe([...RIGHE[stato]()], { inizio: ritardo, passo: 0.022, durata: 0.28 });
};

// Al primo caricamento il contenuto segue il titolo; se arriva più tardi entra subito
const contenutoCaricato = (stato) => {
  if (radice.dataset.stato !== stato) return;
  entraContenuto(Math.max(0, 0.5 - (performance.now() - inizioArrivo) / 1000));
};

/* ---------- Stati ---------- */
const statoDaIndirizzo = () => {
  const [, stato = "home", id = ""] = location.hash.match(/^#(lavori|curriculum|contatti)(?:\/(.+))?$/) || [];
  return { stato, id: (stato === "lavori" && decodeURIComponent(id)) || null };
};
const indirizzo = (stato, id) =>
  stato === "home" ? location.pathname + location.search : `#${stato}${id ? `/${encodeURIComponent(id)}` : ""}`;

let aperto = null; // id del progetto nella scheda
let daTastiera = false;
const osservatori = []; // il CMS segue la pagina mostrata
const telefono = matchMedia("(max-width: 700px) and (orientation: portrait)");

const areaLavori = document.querySelector(".lavori__area");
const linkProgetto = (id) => {
  const contenitore = radice.dataset.vista === "griglia" ? contenitoreGriglia : contenitoreElenco;
  return [...contenitore.querySelectorAll("[data-progetto]")].find((link) => link.dataset.progetto === id);
};

// Il progetto aperto resta evidenziato nell'elenco e nella griglia
const segnaAperto = () => {
  areaLavori.querySelectorAll("[data-progetto]").forEach((link) => {
    if (link.dataset.progetto === aperto) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  const link = aperto && linkProgetto(aperto);
  document.title = link ? `${link.dataset.nome} — Alessio Palermo` : TITOLI[radice.dataset.stato];
};

// Ciò che la scheda copre non deve ricevere il focus: titolo, menu e scelta della vista, e sul telefono anche l'elenco
const copri = () => {
  document.querySelectorAll(".scena, .menu, .vista").forEach((parte) => (parte.inert = Boolean(aperto)));
  document.querySelector(".lavori").inert = Boolean(aperto) && telefono.matches;
};
telefono.addEventListener("change", copri);

/* ---------- Lista o griglia ---------- */
const VISTA = "vista-lavori";

const mostraVista = (vista) => {
  radice.dataset.vista = vista;
  document.querySelectorAll("[data-scegli-vista]").forEach((scelta) => scelta.setAttribute("aria-pressed", scelta.dataset.scegliVista === vista));
};

const vistaScelta = () => {
  try {
    return localStorage.getItem(VISTA) === "griglia" ? "griglia" : "lista";
  } catch {
    return "lista";
  }
};

const cambiaVista = (vista) => {
  if (vista === radice.dataset.vista) return;
  concludi.lavori?.();
  mostraVista(vista);
  try {
    localStorage.setItem(VISTA, vista);
  } catch {
    // senza memoria del browser la scelta vale fino alla chiusura della pagina
  }
  window.scrollTo(0, 0);
  accordaCorsivi(); // la lista nascosta non si può misurare
  entraContenuto(0);
};

document.querySelectorAll("[data-scegli-vista]").forEach((scelta) => scelta.addEventListener("click", () => cambiaVista(scelta.dataset.scegliVista)));

const vai = (stato, id = null) => {
  history.pushState(null, "", indirizzo(stato, id));
  mostra({ stato, id });
};
const chiudiScheda = () => vai("lavori");

const pannello = schede({
  contenitore: document.querySelector("[data-schede]"),
  pronti: fontPronti,
  chiudi: chiudiScheda,
  alTesto: () => accordaCorsivi(),
});

const mostra = ({ stato, id }) => {
  const cambia = stato !== radice.dataset.stato;
  const breve = TITOLO_BREVE.includes(stato);
  radice.dataset.stato = stato;
  radice.dataset.titolo = breve ? "breve" : "intero";
  document.querySelectorAll(".menu [data-vai]").forEach((voce) => {
    if (voce.dataset.vai === stato) voce.setAttribute("aria-current", "page");
    else voce.removeAttribute("aria-current");
  });
  if (cambia) accordaCorsivi();
  // Dopo l'uscita del contenuto precedente (--uscita nel CSS); lavori e curriculum aspettano anche che il titolo si abbrevi
  if (cambia) entraContenuto(breve ? 0.24 : 0.14);

  const precedente = aperto;
  aperto = id;
  copri();
  segnaAperto();
  pannello.mostra(id);
  // Chi naviga da tastiera, chiudendo la scheda, si ritrova sul progetto che aveva scelto
  if (precedente && !id && stato === "lavori" && daTastiera) linkProgetto(precedente)?.focus({ preventScroll: true });
  osservatori.forEach((azione) => azione({ stato, id }));
};

document.addEventListener("click", (evento) => {
  if (evento.button || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
  const link = evento.target.closest("[data-vai], [data-progetto]");
  if (!link) {
    // Un clic fuori dalla scheda la chiude
    if (aperto && !evento.target.closest(".scheda, a, button")) chiudiScheda();
    return;
  }
  evento.preventDefault();
  const { vai: stato, progetto: id } = link.dataset;
  if (id) {
    daTastiera = evento.detail === 0;
    vai("lavori", id === aperto ? null : id); // un secondo clic sul progetto aperto chiude la scheda
    return;
  }
  if (stato === radice.dataset.stato) {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return;
  }
  if (stato !== "home") window.scrollTo(0, 0);
  vai(stato);
});

document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && aperto) chiudiScheda();
});

window.addEventListener("popstate", () => mostra(statoDaIndirizzo()));

/* ---------- Contenuti ---------- */
const mostraDescrizione = async () => {
  const [{ descrizione }] = await Promise.all([home(), fontPronti]);
  testoRicco(contenitoreDescrizione, descrizione);
};

const vocePerProgetto = ({ id, nome }, numero) => {
  const voce = crea("li");
  const link = crea("a", "voce voce--progetto");
  const pulito = nome.replace(/\s+/g, " ");
  link.href = indirizzo("lavori", id);
  link.dataset.progetto = id;
  link.dataset.nome = pulito;
  link.append(crea("span", "voce__numero", String(numero).padStart(2, "0")), testoVoce(pulito));
  voce.append(link);
  return voce;
};

// I gruppi seguono l'ordine in cui le tipologie compaiono nei contenuti, i numeri l'ordine mostrato
const raggruppa = (elenco) => {
  const gruppi = new Map();
  elenco.forEach((voce) => {
    const nome = voce.tipologia || "Altro";
    const chiave = nome.toLowerCase();
    if (!gruppi.has(chiave)) gruppi.set(chiave, { nome, voci: [] });
    gruppi.get(chiave).voci.push(voce);
  });
  return [...gruppi.values()];
};

const gruppiPerTipologia = (gruppi) => {
  const quanti = gruppi.reduce((totale, { voci }) => totale + voci.length, 0);
  // css/stile.css ne ricava l'altezza dell'elenco, perché stia tutto nella finestra
  radice.style.setProperty("--progetti", quanti);
  radice.style.setProperty("--gruppi", gruppi.length);
  let numero = 0;
  return gruppi.map(({ nome, voci }) => {
    const gruppo = crea("section", "gruppo");
    const lista = crea("ol");
    lista.start = numero + 1;
    lista.append(...voci.map((voce) => vocePerProgetto(voce, ++numero)));
    gruppo.append(crea("h2", "gruppo__titolo", nome), lista);
    return gruppo;
  });
};

// Rapporto tra la larghezza del corsivo e quella del tondo, diverso per ogni nome, e quanto il tondo sporge (in em)
const accordaCorsivi = () => {
  const voci = [...document.querySelectorAll(".voce")];
  voci.forEach((voce) => voce.classList.remove("voce--lunga"));
  const misure = voci.map((voce) => {
    const riga = voce.querySelector(".sottolinea");
    const tondo = voce.querySelector(".tondo");
    return {
      voce,
      riga,
      corsivo: riga.offsetWidth,
      tondo: tondo.offsetWidth,
      corpo: parseFloat(getComputedStyle(voce).fontSize),
      suPiuRighe: voce.querySelector(".voce__testo").offsetHeight > tondo.offsetHeight * 1.6,
    };
  });
  misure.forEach(({ voce, riga, corsivo, tondo, corpo, suPiuRighe }) => {
    if (!corsivo || !tondo) return; // elenco nascosto: si misura quando compare
    voce.classList.toggle("voce--lunga", suPiuRighe);
    if (!suPiuRighe) riga.style.setProperty("--stretta", (corsivo / tondo).toFixed(4));
    voce.parentElement.style.setProperty("--sporgenza", `${((tondo - corsivo) / corpo).toFixed(4)}em`);
  });
};

const mostraElenco = async () => {
  const [elenco] = await Promise.all([progetti(), fontPronti]);
  const gruppi = raggruppa(elenco);
  contenitoreElenco.replaceChildren(...gruppiPerTipologia(gruppi));
  contenitoreGriglia.replaceChildren(...gruppi.flatMap(({ voci }) => voci).map((voce) => tessera(voce, indirizzo("lavori", voce.id))));
  segnaAperto();
};

const mostraPagina = async (componi, contenitore) => {
  const [nodi] = await Promise.all([componi(), fontPronti]);
  contenitore.replaceChildren(...nodi);
};

const PARTI = {
  home: mostraDescrizione,
  lavori: mostraElenco,
  curriculum: () => mostraPagina(paginaCurriculum, contenitoreCurriculum),
  contatti: () => mostraPagina(paginaContatti, contenitoreContatti),
};

const conErrore = async (stato, contenitore, tag) => {
  try {
    await PARTI[stato]();
    accordaCorsivi();
    contenutoCaricato(stato);
  } catch (errore) {
    console.error(errore);
    contenitore.replaceChildren(crea(tag, "avviso", "Contenuti non disponibili al momento. Ricarica la pagina per riprovare."));
  }
};

/* ---------- Avvio ---------- */
mostraVista(vistaScelta());
mostra(statoDaIndirizzo());
entraTitolo();
conErrore("home", contenitoreDescrizione, "span");
conErrore("lavori", contenitoreElenco, "p");
conErrore("curriculum", contenitoreCurriculum, "p");
conErrore("contatti", contenitoreContatti, "li");

/* ---------- CMS ----------
   Si carica solo nel browser di chi ha fatto l'accesso da admin.html. */
export const sito = {
  dove: statoDaIndirizzo,
  vai,
  alCambio: (azione) => osservatori.push(azione),
  // Mostra i contenuti modificati, senza animazioni
  aggiorna: async () => {
    Object.values(concludi).forEach((fine) => fine());
    await Promise.all([...Object.values(PARTI).map((parte) => parte()), pannello.aggiorna()]);
    accordaCorsivi();
  },
};

const accesso = () => {
  try {
    return sessionStorage.getItem("cms-token") || localStorage.getItem("cms-token");
  } catch {
    return null;
  }
};
if (accesso()) import("./cms/editor.js").then(({ avvia }) => avvia(sito));
