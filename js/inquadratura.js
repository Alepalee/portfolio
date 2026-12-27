/* ==========================================================================
   INQUADRATURA — ritaglio di un'immagine della galleria, scelto nel CMS senza modificare il file
   formato: "4 / 5" (vuoto = proporzioni originali)      adatta: "contain" = intera, senza ritaglio
   punto: "50% 30%" = punto da tenere in vista           zoom: da 1 a 3, attorno a quel punto
   ========================================================================== */
export const ZOOM_MASSIMO = 3;

const cifre = (valore, n) => String(Number(valore.toFixed(n)));
const tra = (minimo, valore, massimo) => Math.min(massimo, Math.max(minimo, valore));

export const coordinate = (punto) => {
  const [x = 50, y = 50] = (punto || "50% 50%").split(/\s+/).map((valore) => (Number.isFinite(parseFloat(valore)) ? tra(0, parseFloat(valore), 100) : 50));
  return { x, y };
};

export const stileInquadratura = ({ formato, adatta, punto, zoom = 1 }) => {
  const stile = {};
  if (formato) stile["aspect-ratio"] = formato;
  if (adatta) stile["object-fit"] = adatta;
  const ingrandimento = tra(1, Number(zoom) || 1, ZOOM_MASSIMO);
  if (!punto && ingrandimento === 1) return stile;
  const { x, y } = coordinate(punto);
  stile["object-position"] = `${cifre(x, 1)}% ${cifre(y, 1)}%`;
  if (ingrandimento > 1) {
    // Quanto ritagliare da ogni lato perché l'immagine ingrandita resti nel suo riquadro
    const taglio = 1 - 1 / ingrandimento;
    stile.scale = cifre(ingrandimento, 3);
    stile["transform-origin"] = stile["object-position"];
    stile["clip-path"] = `inset(${[y, 100 - x, 100 - y, x].map((lato) => `${cifre(lato * taglio, 3)}%`).join(" ")})`;
  }
  return stile;
};
