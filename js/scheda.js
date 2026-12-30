/* ==========================================================================
   SCHEDA DEL PROGETTO — entra da sinistra, accanto alla lista o alla griglia
   Ogni progetto ha la sua scheda: scegliendone un altro, la nuova scorre sopra la precedente.
   Il movimento è in css/stile.css (.scheda); quale progetto mostrare lo decide js/sito.js.
   ========================================================================== */
import { progetto } from "./contenuti.js";
import { galleria } from "./galleria.js";
import { crea, testoRicco, testoVoce } from "./nodi.js";
import { animazioniAttive, entrataRighe } from "./testi.js";

const informazioni = (voci) => {
  const elenco = crea("dl", "scheda__dati");
  elenco.append(
    ...voci.map(({ etichetta, valori }) => {
      const voce = crea("div");
      const valore = crea("dd", /^anno$/i.test(etichetta) ? "scheda__anno" : "");
      valori.forEach((dato, i) => {
        const nodo = testoRicco(crea("span", valori.length > 1 ? "scheda__valore" : ""), dato);
        if (i < valori.length - 1) nodo.append(",");
        valore.append(nodo, " ");
      });
      if (etichetta) voce.append(crea("dt", "", etichetta));
      voce.append(valore);
      return voce;
    })
  );
  return elenco;
};

const approfondimento = ({ titolo, paragrafi, voci }) => [
  ...(titolo ? [crea("h3", "scheda__etichetta", titolo)] : []),
  ...paragrafi.map((testo) => testoRicco(crea("p"), testo)),
  ...(voci.length ? [informazioni(voci)] : []),
];

// Descrizione, dati (anno compreso) e dati tecnici: tra una sezione e l'altra c'è una linea
const informazioniProgetto = ({ descrizione, dati, sezioni }) =>
  [
    descrizione.testo && [testoRicco(crea("p", "scheda__descrizione"), descrizione)],
    dati.length && [informazioni(dati)],
    ...sezioni.map(approfondimento),
  ]
    .filter((sezione) => sezione && sezione.length)
    .flatMap((sezione, i) => (i ? [crea("hr", "scheda__linea"), ...sezione] : sezione));

const testiProgetto = (dati) => [
  crea("h2", "scheda__nome", dati.nome),
  ...informazioniProgetto(dati),
  ...(dati.righe.length ? [crea("hr", "scheda__linea")] : []),
];

export const schede = ({ contenitore, pronti, chiudi, alTesto }) => {
  let attuale = null; // { id, nodo }
  const composte = new WeakMap(); // scheda → immagini mostrate

  const ferma = (nodo) => Promise.allSettled(nodo.getAnimations().map(({ finished }) => finished));

  const riempi = async (nodo, id) => {
    const testi = crea("div", "scheda__testi");
    const chiusura = crea("button", "voce scheda__chiudi");
    chiusura.type = "button";
    chiusura.append(testoVoce("Chiudi"));
    chiusura.addEventListener("click", chiudi);
    const parti = [testi];
    try {
      const [dati] = await Promise.all([progetto(id), pronti]);
      nodo.setAttribute("aria-label", dati.nome);
      testi.append(...testiProgetto(dati));
      if (dati.righe.length) parti.push(galleria(dati.righe));
      composte.set(nodo, JSON.stringify(dati.righe));
    } catch (errore) {
      console.error(errore);
      testi.append(crea("p", "", "Progetto non disponibile al momento. Riprova tra poco."));
    }
    nodo.removeAttribute("aria-busy");
    nodo.append(...parti, chiusura);
    alTesto();
    if (!animazioniAttive()) return;
    const righe = [...testi.children].flatMap((parte) => (parte.matches("dl") ? [...parte.children] : [parte]));
    const prima = nodo.querySelector(".riga");
    entrataRighe([...righe, ...(prima ? [prima] : [])], { inizio: 0.2, passo: 0.03, durata: 0.35 });
  };

  const apri = (id) => {
    const precedente = attuale;
    const nodo = crea("aside", "scheda");
    nodo.tabIndex = -1;
    nodo.setAttribute("aria-label", "Progetto");
    nodo.setAttribute("aria-busy", "true");
    attuale = { id, nodo };
    contenitore.append(nodo);
    nodo.focus({ preventScroll: true }); // frecce e spazio scorrono subito la scheda
    riempi(nodo, id);
    if (precedente) {
      precedente.nodo.inert = true;
      ferma(nodo).then(() => precedente.nodo.remove());
    }
  };

  // Contenuti modificati nel CMS: si riscrivono i testi, e le immagini solo se sono cambiate
  const aggiorna = async () => {
    if (!attuale || attuale.nodo.hasAttribute("aria-busy")) return;
    const { id, nodo } = attuale;
    const dati = await progetto(id);
    nodo.classList.add("scheda--bozza");
    nodo.querySelector(".scheda__testi").replaceChildren(...testiProgetto(dati));
    const righe = JSON.stringify(dati.righe);
    if (composte.get(nodo) === righe) return;
    composte.set(nodo, righe);
    nodo.querySelector(".galleria")?.remove();
    if (dati.righe.length) nodo.querySelector(".scheda__testi").after(galleria(dati.righe));
  };

  const esci = () => {
    const uscente = attuale;
    attuale = null;
    uscente.nodo.inert = true;
    uscente.nodo.classList.add("scheda--via");
    ferma(uscente.nodo).then(() => uscente.nodo.remove());
  };

  return {
    mostra: (id) => {
      if (id === (attuale?.id ?? null)) return;
      if (id) apri(id);
      else esci();
    },
    aggiorna,
  };
};
