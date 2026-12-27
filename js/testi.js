/* ==========================================================================
   TESTI ANIMATI — divide i testi in lettere o parole e li fa entrare con Motion
   A fine animazione i nodi originali tornano al loro posto.
   ========================================================================== */
const MOLLA = { type: "spring", bounce: 0, visualDuration: 0.1 };

export const animazioniAttive = () =>
  Boolean(window.Motion) && !matchMedia("(prefers-reduced-motion: reduce)").matches;

const crea = (classe, testo) => {
  const nodo = document.createElement("span");
  nodo.className = classe;
  if (testo) nodo.textContent = testo;
  return nodo;
};

// Posizione dei pezzi nel testo ancora intero: serve a conservare kerning e a capo
const misura = ({ elemento, per }) => {
  const cammino = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const intervallo = document.createRange();
  const testi = [];
  let dopoBr = true;
  let precedente = -Infinity;
  while (cammino.nextNode()) {
    const nodo = cammino.currentNode;
    if (nodo.nodeName === "BR") dopoBr = true;
    if (nodo.nodeType !== Node.TEXT_NODE || !nodo.data.trim()) continue;
    const parole = [...nodo.data.matchAll(/\S+/g)].map((trovata) => {
      let posizione = trovata.index;
      const pezzi = (per === "lettere" ? [...trovata[0]] : [trovata[0]]).map((testo) => {
        intervallo.setStart(nodo, posizione);
        intervallo.setEnd(nodo, (posizione += testo.length));
        return { testo, x: intervallo.getBoundingClientRect().left };
      });
      const aCapo = !dopoBr && pezzi[0].x < precedente;
      dopoBr = false;
      precedente = pezzi.at(-1).x;
      return { inizio: trovata.index, fine: posizione, pezzi, aCapo };
    });
    testi.push({ nodo, parole });
  }
  return testi;
};

const dividi = (elemento, testi) => {
  const pezzi = [];
  const involucri = testi.map(({ nodo, parole }) => {
    const involucro = crea("diviso");
    involucro.setAttribute("aria-hidden", "true");
    let fine = 0;
    for (const parola of parole) {
      involucro.append(nodo.data.slice(fine, parola.inizio));
      if (parola.aCapo) involucro.append(document.createElement("br"));
      const contenitore = crea("diviso__parola");
      for (const { testo, x } of parola.pezzi) {
        const span = crea("diviso__pezzo", testo);
        contenitore.append(span);
        pezzi.push({ span, x });
      }
      involucro.append(contenitore);
      fine = parola.fine;
    }
    involucro.append(nodo.data.slice(fine));
    return { involucro, nodo };
  });
  const copia = crea("solo-lettori", elemento.textContent);
  involucri.forEach(({ involucro, nodo }) => nodo.replaceWith(involucro));
  elemento.prepend(copia);
  return {
    pezzi,
    ripristina: () => {
      involucri.forEach(({ involucro, nodo }) => involucro.replaceWith(nodo));
      copia.remove();
    },
  };
};

// Riporta ogni pezzo dov'era prima della divisione
const allinea = (gruppi) => {
  const correzioni = gruppi.flatMap(({ pezzi }) => {
    const corpo = pezzi.length ? parseFloat(getComputedStyle(pezzi[0].span).fontSize) : 1;
    const nuove = pezzi.map(({ span }) => span.getBoundingClientRect().left);
    return pezzi.map(({ span, x }, i) => {
      const stessaRiga = i > 0 && x > pezzi[i - 1].x;
      const scarto = stessaRiga ? x - pezzi[i - 1].x - (nuove[i] - nuove[i - 1]) : 0;
      return [span, scarto / corpo];
    });
  });
  correzioni.forEach(([span, scarto]) => {
    if (Math.abs(scarto) > 0.0005) span.style.marginLeft = `${scarto.toFixed(4)}em`;
  });
};

// Anima i pezzi e restituisce la funzione che conclude subito
const avvia = (pezzi, valori, opzioni, alTermine) => {
  if (!pezzi.length) return () => {};
  const animazione = window.Motion.animate(pezzi, valori, opzioni);
  let conclusa = false;
  const concludi = () => {
    if (conclusa) return;
    conclusa = true;
    removeEventListener("resize", concludi);
    animazione.complete();
    alTermine?.();
  };
  addEventListener("resize", concludi);
  animazione.then(concludi);
  return concludi;
};

/* testi: [{ elemento, per: "lettere" | "parole", inizio, passo }], tempi in secondi */
export const entrata = (testi) => {
  const misure = testi.map(misura);
  const gruppi = testi.map(({ elemento }, i) => dividi(elemento, misure[i]));
  allinea(gruppi);

  const ritardi = gruppi.flatMap(({ pezzi }, g) => pezzi.map((_, i) => testi[g].inizio + i * testi[g].passo));
  const pezzi = gruppi.flatMap((gruppo) => gruppo.pezzi.map(({ span }) => span));
  return avvia(
    pezzi,
    { opacity: [0, 1], y: ["0.4em", "0em"] },
    { ...MOLLA, delay: (i) => ritardi[i] },
    () => gruppi.forEach(({ ripristina }) => ripristina())
  );
};

// Righe intere, non divise: ognuna è un solo blocco e segue la precedente a intervalli uguali
export const entrataRighe = (righe, { inizio, passo, durata }) => {
  righe.forEach((riga) => (riga.style.opacity = 0));
  return avvia(
    righe,
    { opacity: [0, 1], y: ["0.25em", "0em"] },
    { type: "spring", bounce: 0, visualDuration: durata, delay: (i) => inizio + i * passo }
  );
};
