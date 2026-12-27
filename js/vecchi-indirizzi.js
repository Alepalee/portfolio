/* Il design precedente aveva una pagina per ogni sezione e progetto. GitHub Pages mostra 404.html per le pagine
   che non ci sono più: da qui i vecchi link portano al punto giusto del sito. */
(() => {
  const [, cartella, pagina] = location.pathname.match(/^(.*\/)([^/]+)\.html$/) || [];
  if (!pagina || pagina === "404") return;
  const sezioni = { lavori: "#lavori", curriculum: "#curriculum", chisono: "#curriculum", contatti: "#contatti" };
  location.replace(`${cartella}${sezioni[pagina] || `#lavori/${pagina}`}`);
})();
