/* ==========================================================================
   TEMA CHIARO / SCURO
   Caricato nell'<head> di ogni pagina, prima del CSS: applica subito il tema scelto, così la pagina
   non compare per un istante con l'altro tema.
   - Tema chiaro: i colori di :root in style.css. Tema scuro: html[data-theme="dark"] (style.css, sezione "TEMA SCURO").
   - TEMA PREDEFINITO: chiaro (DEFAULT). Chi non ha ancora scelto vede il tema chiaro in tutte le pagine.
     Per tornare al tema scuro come predefinito: DEFAULT = "dark".
   - La scelta resta salvata nel browser (localStorage) per tutte le pagine e le visite successive.
     KEY è cambiata ("site-theme-2") quando il predefinito è passato allo scuro: le scelte salvate prima
     (spesso il chiaro, che era il predefinito) non valgono più, così il sito si apre scuro per tutti.
   - Il pulsante nella navigazione lo crea script.js (sezione "PULSANTE TEMA", interruttore PULSANTE_TEMA).
   - SCELTA_TEMA: false finché il pulsante è spento, così una scelta salvata prima (es. il chiaro) non resta
     bloccata senza modo di cambiarla: tutti vedono DEFAULT. Riaccendendo il pulsante rimettila a true.
   ========================================================================== */
(() => {
  const KEY = "site-theme-2";
  const DEFAULT = "light";
  const SCELTA_TEMA = false;
  const root = document.documentElement;

  // Pagina progetto aperta come scheda sopra la pagina Lavori (iframe con ?scheda=1, vedi js/project-sheet.js):
  // la classe serve subito, prima del CSS, perché la pagina non compaia per un istante col suo aspetto normale
  try {
    if (window.parent !== window && new URLSearchParams(window.location.search).has("scheda")) root.classList.add("is-sheet");
  } catch (error) {
    // nessuna modalità scheda
  }

  const apply = (theme) => {
    if (theme === "dark") root.dataset.theme = "dark";
    else delete root.dataset.theme;
  };

  let saved = null;
  try {
    saved = window.localStorage.getItem(KEY);
    // Pagina Lavori: vista a griglia scelta in una visita precedente (selettore Lista/Griglia, script.js),
    // applicata qui per non mostrare la lista per un istante
    if (window.localStorage.getItem("works-view") === "grid") root.dataset.worksView = "grid";
  } catch (error) {
    // senza localStorage vale il tema predefinito
  }
  apply(SCELTA_TEMA && (saved === "light" || saved === "dark") ? saved : DEFAULT);

  window.siteTheme = {
    get: () => (root.dataset.theme === "dark" ? "dark" : "light"),
    set(theme) {
      apply(theme);
      try {
        window.localStorage.setItem(KEY, theme);
      } catch (error) {
        // la scelta vale solo per questa pagina
      }
      // cursore e sfondo animato ricalcolano i loro colori
      window.dispatchEvent(new CustomEvent("site-themechange", { detail: { theme } }));
    },
  };
})();
