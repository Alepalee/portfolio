/* ==========================================================================
   TEMA CHIARO / SCURO
   Caricato nell'<head> di ogni pagina, prima del CSS: applica subito il tema scelto, così la pagina
   non compare per un istante con l'altro tema.
   - Tema chiaro: i colori di :root in style.css. Tema scuro: html[data-theme="dark"] (style.css, sezione "TEMA SCURO").
   - La scelta resta salvata nel browser (localStorage) per tutte le pagine e le visite successive.
   - Il pulsante nella navigazione lo crea script.js (sezione "PULSANTE TEMA").
   ========================================================================== */
(() => {
  const KEY = "site-theme";
  const root = document.documentElement;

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
    // senza localStorage resta il tema chiaro
  }
  apply(saved);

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
