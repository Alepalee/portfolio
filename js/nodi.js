// Crea un elemento con classe e testo facoltativi
export const crea = (tag, classe, testo) => {
  const nodo = document.createElement(tag);
  if (classe) nodo.className = classe;
  if (testo) nodo.textContent = testo;
  return nodo;
};

// Testo che al passaggio diventa corsivo (.tondo e il suo doppio, disegnato dal CSS)
export const testoVoce = (testo) => {
  const riga = crea("span", "sottolinea");
  riga.dataset.testo = testo;
  riga.append(crea("span", "tondo", testo));
  const contenitore = crea("span", "voce__testo");
  contenitore.append(riga);
  return contenitore;
};

// Testo del CMS con i suoi link, che si aprono in una nuova scheda del browser
export const testoRicco = (nodo, { html }) => {
  nodo.innerHTML = html; // solo <br>, <em> e <a>, già ripuliti da contenuti.js
  nodo.querySelectorAll('a[href^="http"]').forEach((link) => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
  return nodo;
};
