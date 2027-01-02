/* ==========================================================================
   CMS — elementi dei moduli
   ========================================================================== */
export const el = (tag, proprieta = {}, ...figli) => {
  const nodo = document.createElement(tag);
  Object.entries(proprieta).forEach(([nome, valore]) => {
    if (valore === undefined || valore === null || valore === false) return;
    if (nome.startsWith("on")) nodo.addEventListener(nome.slice(2), valore);
    else if (nome === "value") nodo.value = valore;
    else nodo.setAttribute(nome, valore === true ? "" : valore);
  });
  nodo.append(...figli.flat().filter((figlio) => figlio || figlio === 0));
  return nodo;
};

export const bottone = (testo, azione, proprieta = {}) => el("button", { type: "button", class: "cms-bottone", onclick: azione, ...proprieta }, testo);

let progressivo = 0;
export const campo = (etichetta, controllo, aiuto) => {
  const elemento = controllo.matches("input, textarea, select") ? controllo : controllo.querySelector("input, textarea, select");
  elemento.id ||= `cms-${(progressivo += 1)}`;
  const nota = aiuto && el("small", { id: `${elemento.id}-aiuto` }, aiuto);
  if (nota) elemento.setAttribute("aria-describedby", nota.id);
  return el("div", { class: "cms-campo" }, el("label", { for: elemento.id }, etichetta), controllo, nota);
};

export const riga = (valore, alCambio, proprieta = {}) => el("input", { type: "text", value: valore, oninput: ({ target }) => alCambio(target.value), ...proprieta });

const adattaAltezza = (nodo) => {
  nodo.style.height = "auto";
  nodo.style.height = `${nodo.scrollHeight + 2}px`;
};
export const area = (valore, alCambio, proprieta = {}) => {
  const nodo = el("textarea", {
    rows: 1,
    value: valore,
    oninput: () => {
      adattaAltezza(nodo);
      alCambio(nodo.value);
    },
    ...proprieta,
  });
  requestAnimationFrame(() => adattaAltezza(nodo));
  return nodo;
};

// Area di testo con i pulsanti per il corsivo e i link
export const areaRicca = (valore, alCambio, proprieta) => {
  const nodo = area(valore, alCambio, proprieta);
  const avvolgi = (trasforma) => {
    const { selectionStart: inizio, selectionEnd: fine } = nodo;
    const nuovo = trasforma(nodo.value.slice(inizio, fine));
    if (nuovo === null) return;
    nodo.setRangeText(nuovo, inizio, fine, "select");
    nodo.focus();
    nodo.dispatchEvent(new Event("input"));
  };
  return el(
    "div",
    { class: "cms-ricca" },
    el(
      "div",
      { class: "cms-gruppo" },
      bottone("Corsivo", () => avvolgi((scelto) => (/^\*[^*]+\*$/.test(scelto) ? scelto.slice(1, -1) : `*${scelto || "testo"}*`)), { class: "cms-bottone cms-bottone--piccolo" }),
      bottone("Link", () =>
        avvolgi((scelto) => {
          const indirizzo = prompt("Indirizzo del link", "https://")?.trim();
          return indirizzo && indirizzo !== "https://" ? `[${scelto || indirizzo}](${indirizzo.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\s/g, "%20")})` : null;
        }), { class: "cms-bottone cms-bottone--piccolo" })
    ),
    nodo
  );
};

export const scelta = (opzioni, valore, alCambio) =>
  el(
    "select",
    { onchange: ({ target }) => alCambio(opzioni[target.selectedIndex][0]) },
    opzioni.map(([voce, testo]) => el("option", { selected: String(voce) === String(valore) }, testo))
  );

/* Elenco di voci che si possono spostare, eliminare e aggiungere.
   "disegna(voce, i)" restituisce i campi di una voce; "struttura()" va chiamata quando l'elenco cambia; "conferma(voce)" può fermare un'eliminazione. */
export const spostamento = (elenco, i, struttura, nome, elimina = true, conferma = () => true) =>
  el(
    "div",
    { class: "cms-gruppo cms-comandi" },
    bottone("↑", () => struttura(() => elenco.splice(i - 1, 0, ...elenco.splice(i, 1))), { disabled: i === 0, "aria-label": `Sposta su: ${nome}` }),
    bottone("↓", () => struttura(() => elenco.splice(i + 1, 0, ...elenco.splice(i, 1))), { disabled: i === elenco.length - 1, "aria-label": `Sposta giù: ${nome}` }),
    elimina && bottone("✕", () => conferma(elenco[i]) && struttura(() => elenco.splice(i, 1)), { "aria-label": `Elimina: ${nome}` })
  );

export const elenco = (voci, { disegna, struttura, nome, conferma, aggiungi = [] }) =>
  el(
    "div",
    { class: "cms-elenco" },
    voci.map((voce, i) => el("div", { class: "cms-voce" }, el("div", { class: "cms-voce__campi" }, disegna(voce, i)), spostamento(voci, i, struttura, `${nome} ${i + 1}`, true, conferma))),
    el("div", { class: "cms-gruppo" }, aggiungi.map(([testo, nuova]) => bottone(`+ ${testo}`, () => struttura(() => voci.push(nuova())))))
  );

export const sezione = (titolo, ...contenuto) => el("section", { class: "cms-sezione" }, titolo && el("h3", {}, titolo), ...contenuto);

export const scegliFile = (multipli, azione, tipi = "image/*") => {
  const nodo = el("input", { type: "file", accept: tipi, multiple: multipli, onchange: () => nodo.files.length && azione([...nodo.files]) });
  nodo.click();
};
