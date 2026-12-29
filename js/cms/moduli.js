/* ==========================================================================
   CMS — i moduli di ogni pagina
   Ricevono { dati, modifica, struttura, sito, … } da editor.js e cambiano direttamente "dati":
   modifica() aggiorna l'anteprima, struttura(azione) ridisegna anche il pannello.
   ========================================================================== */
import { eVideo, immaginiFisse, linkValido } from "../contenuti.js";
import { ZOOM_MASSIMO, coordinate, stileInquadratura } from "../inquadratura.js";
import { area, areaRicca, bottone, campo, el, elenco, riga, scegliFile, scelta, sezione, spostamento } from "./campi.js";
import { nomePulito } from "./immagini.js";
import { eFileVideo } from "./video.js";

const AIUTO_TESTO = "*parole* = corsivo, [parole](indirizzo) = link. Invio va a capo.";
const righe = (testo) => testo.split("\n");

/* ---------- Home ---------- */
export const moduloHome = ({ dati, modifica }) => [
  sezione(
    "",
    campo("Descrizione", areaRicca(dati.home.descrizione, (testo) => ((dati.home.descrizione = testo), modifica())), AIUTO_TESTO)
  ),
];

/* ---------- Lavori ---------- */
const chiave = (tipologia) => (tipologia || "Altro").toLowerCase();

// I progetti restano sempre raggruppati, come nella pagina
const gruppi = (progetti) => {
  const mappa = new Map();
  progetti.forEach((voce) => {
    if (!mappa.has(chiave(voce.tipologia))) mappa.set(chiave(voce.tipologia), []);
    mappa.get(chiave(voce.tipologia)).push(voce);
  });
  return [...mappa.values()];
};
const tipologie = (progetti) => el("datalist", { id: "cms-tipologie" }, gruppi(progetti).map(([{ tipologia }]) => el("option", { value: tipologia })));

export const moduloLavori = ({ dati, struttura, sito, eliminaProgetto }) => {
  const elenchi = gruppi(dati.progetti);
  const riordina = (azione) =>
    struttura(() => {
      azione();
      dati.progetti = elenchi.flat();
    });

  const nome = riga("", () => {}, { required: true });
  const tipologia = riga("", () => {}, { required: true, list: "cms-tipologie" });
  const anno = riga(String(new Date().getFullYear()), () => {}, { required: true, inputmode: "numeric", pattern: "\\d{4}", title: "Quattro cifre, per esempio 2026" });
  const nuovo = (evento) => {
    evento.preventDefault();
    const base = nomePulito(nome.value, "progetto");
    let id = base;
    for (let n = 2; dati.progetti.some((voce) => voce.id.toLowerCase() === id); n += 1) id = `${base}-${n}`;
    const voce = {
      id,
      nome: nome.value.trim(),
      tipologia: tipologia.value.trim(),
      descrizione: "",
      dati: [{ etichetta: "Anno", valori: [anno.value.trim()] }],
      sezioni: [],
      galleria: [],
    };
    struttura(() => (dati.progetti = gruppi([...dati.progetti]).flatMap((gruppo) => (chiave(gruppo[0].tipologia) === chiave(voce.tipologia) ? [voce, ...gruppo] : gruppo))));
    if (!dati.progetti.includes(voce)) struttura(() => dati.progetti.push(voce));
    sito.vai("lavori", id);
  };

  return [
    ...elenchi.map((gruppo, g) =>
      sezione(
        "",
        el("div", { class: "cms-testata" }, el("h3", {}, gruppo[0].tipologia || "Altro"), spostamento(elenchi, g, riordina, gruppo[0].tipologia, false)),
        gruppo.map((voce, i) =>
          el(
            "div",
            { class: "cms-voce" },
            bottone(voce.nome, () => sito.vai("lavori", voce.id), { class: "cms-progetto" }),
            el(
              "div",
              { class: "cms-gruppo cms-comandi" },
              ...spostamento(gruppo, i, riordina, voce.nome, false).childNodes,
              bottone("✕", () => eliminaProgetto(voce), { "aria-label": `Elimina: ${voce.nome}` })
            )
          )
        )
      )
    ),
    sezione(
      "Nuovo progetto",
      el(
        "form",
        { onsubmit: nuovo },
        campo("Nome", nome),
        el("div", { class: "cms-due" }, campo("Tipologia", tipologia), campo("Anno", anno)),
        tipologie(dati.progetti),
        el("button", { class: "cms-bottone", type: "submit" }, "Crea progetto")
      )
    ),
  ];
};

/* ---------- Progetto ---------- */
const moduloDati = (voci, { modifica, struttura }) =>
  elenco(voci, {
    struttura,
    nome: "dato",
    aggiungi: [["Dato", () => ({ etichetta: "", valori: [""] })]],
    disegna: (voce) => [
      el(
        "div",
        { class: "cms-dato" },
        riga(voce.etichetta, (testo) => ((voce.etichetta = testo), modifica()), { placeholder: "Etichetta", "aria-label": "Etichetta" }),
        area(voce.valori.join("\n"), (testo) => ((voce.valori = righe(testo)), modifica()), { placeholder: "Valore, uno per riga", "aria-label": "Valori, uno per riga" })
      ),
    ],
  });

const TIPI = [["intera", "Intera"], ["centrata", "Ridotta"], ["coppia", "Coppia"], ["griglia", "Griglia"]];
const LARGHEZZE = ["", "90%", "80%", "70%", "60%", "50%", "40%", "30%"];
const SFALSAMENTI = [[0, "Allineate"], [0.25, "Un quarto"], [0.5, "Metà"], [0.75, "Tre quarti"], [1, "In diagonale"]];
const FORMATI = ["", "1 / 1", "4 / 5", "3 / 4", "2 / 3", "4 / 3", "3 / 2", "16 / 9", "21 / 9"];
const COPPIE = [
  ["", "Alte uguali", {}],
  ["alto", "Larghe uguali, in alto", { larghezzeUguali: true }],
  ["centro", "Larghe uguali, al centro", { larghezzeUguali: true, verticale: "centro" }],
  ["basso", "Larghe uguali, in basso", { larghezzeUguali: true, verticale: "basso" }],
];

// Assegna un valore o, se è quello predefinito, toglie la proprietà
const imposta = (oggetto, nome, valore) => {
  if (valore) oggetto[nome] = valore;
  else delete oggetto[nome];
};

const comandiRiga = (dati, { struttura }) => {
  const menu = (etichetta, opzioni, valore, nome) => campo(etichetta, scelta(opzioni, valore, (nuovo) => struttura(() => imposta(dati, nome, nuovo))));
  const { tipo } = dati;
  const stretta = tipo === "centrata" || dati.larghezza;
  return el(
    "div",
    { class: "cms-due" },
    campo(
      "Disposizione",
      scelta(TIPI, tipo, (nuovo) =>
        struttura(() => {
          dati.tipo = nuovo;
          if (nuovo !== "griglia") {
            dati.immagini = dati.immagini.filter(Boolean);
            delete dati.colonne;
          } else dati.colonne = 2;
          if (nuovo !== "coppia") ["larghezzeUguali", "verticale"].forEach((nome) => delete dati[nome]);
          if (nuovo === "intera" || nuovo === "centrata") ["sfalsamento", "sfalsaPrima"].forEach((nome) => delete dati[nome]);
        })
      )
    ),
    menu("Larghezza", LARGHEZZE.map((valore) => [valore, valore || (tipo === "centrata" ? "Predefinita (70%)" : "Tutta")]), dati.larghezza || "", "larghezza"),
    stretta && menu("Posizione", [["", "Al centro"], ["sinistra", "A sinistra"], ["destra", "A destra"]], dati.allineamento || "", "allineamento"),
    tipo === "griglia" && menu("Colonne", [2, 3, 4].map((n) => [n, n]), dati.colonne || 2, "colonne"),
    tipo === "coppia" &&
      campo(
        "Proporzioni della coppia",
        scelta(COPPIE, dati.larghezzeUguali ? dati.verticale || "alto" : "", (nuovo) =>
          struttura(() => {
            delete dati.larghezzeUguali;
            delete dati.verticale;
            Object.assign(dati, COPPIE.find(([nome]) => nome === nuovo)[2]);
          })
        )
      ),
    (tipo === "coppia" || tipo === "griglia") && menu("Sfalsamento", SFALSAMENTI, dati.sfalsamento || 0, "sfalsamento"),
    dati.sfalsamento && menu("Scende", [[false, "La destra"], [true, "La sinistra"]], Boolean(dati.sfalsaPrima), "sfalsaPrima")
  );
};

// Ritaglio: si indica sull'immagine intera il punto da tenere in vista, poi si ingrandisce attorno a quello
const inquadratura = (immagine, { modifica, struttura, indirizzo }) => {
  const segno = el("span", { class: "cms-punto" });
  const colloca = () => {
    const { x, y } = coordinate(immagine.punto);
    segno.style.left = `${x}%`;
    segno.style.top = `${y}%`;
  };
  colloca();
  const assegna = (x, y) => {
    const punto = [x, y].map((valore) => `${Math.round(Math.min(100, Math.max(0, valore)))}%`).join(" ");
    imposta(immagine, "punto", punto === "50% 50%" ? "" : punto);
    colloca();
    modifica();
  };
  const punta = (evento) => {
    const { left, top, width, height } = riquadro.getBoundingClientRect();
    assegna(((evento.clientX - left) / width) * 100, ((evento.clientY - top) / height) * 100);
  };
  const riquadro = el(
    "div",
    {
      class: "cms-inquadra",
      tabindex: 0,
      role: "group",
      "aria-label": "Punto da tenere in vista: clicca sull'immagine o usa le frecce",
      onpointerdown: (evento) => {
        riquadro.setPointerCapture(evento.pointerId);
        punta(evento);
      },
      onpointermove: (evento) => riquadro.hasPointerCapture(evento.pointerId) && punta(evento),
      onkeydown: (evento) => {
        const passo = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[evento.key];
        if (!passo) return;
        evento.preventDefault();
        const { x, y } = coordinate(immagine.punto);
        assegna(x + passo[0], y + passo[1]);
      },
    },
    el("img", { src: indirizzo(immagine.poster || immagine.src), alt: "", draggable: "false", width: immagine.larghezza, height: immagine.altezza }),
    segno
  );
  // Alto al massimo 260 px. Gli SVG non hanno sempre una misura propria: vale quella scritta nei contenuti
  riquadro.style.width = `min(100%, ${Math.round((260 * (immagine.larghezza || 1)) / (immagine.altezza || 1))}px)`;
  const zoom = el("input", {
    type: "range",
    min: 1,
    max: ZOOM_MASSIMO,
    step: 0.05,
    value: immagine.zoom || 1,
    oninput: ({ target }) => (imposta(immagine, "zoom", Number(target.value) > 1 ? Number(target.value) : 0), modifica()),
  });
  return [
    el("p", { class: "cms-nota" }, "Clicca il punto dell'immagine da tenere in vista. Conta quando l'immagine è ritagliata o ingrandita."),
    riquadro,
    !immagine.comandi && campo("Ingrandimento", zoom),
    (immagine.punto || immagine.zoom) &&
      bottone("Azzera inquadratura", () =>
        struttura(() => {
          delete immagine.punto;
          delete immagine.zoom;
        })
      ),
  ];
};

const IMMAGINI_E_VIDEO = "image/*,video/mp4,video/webm,.m4v,.mov";

// Il nuovo file prende il posto del vecchio e ne conserva testo e inquadratura
const sostituisci = (immagine, nuova) => {
  ["larghezza", "altezza", "poster"].forEach((nome) => delete immagine[nome]);
  if (!eVideo(nuova)) delete immagine.comandi;
  Object.assign(immagine, nuova, { alt: immagine.alt });
};

const moduloImmagine = (galleria, r, i, contesto) => {
  const { struttura, modifica, selezione, aggiungiImmagini } = contesto;
  const { immagini } = galleria[r];
  const immagine = immagini[i];
  const sposta = (riga, posto) =>
    struttura(() => {
      galleria[riga].immagini.splice(posto, 0, ...immagini.splice(i, 1));
      selezione.scegli(immagine);
    });
  const indietro = i > 0 ? () => sposta(r, i - 1) : r > 0 && (() => sposta(r - 1, galleria[r - 1].immagini.length));
  const avanti = i < immagini.length - 1 ? () => sposta(r, i + 1) : r < galleria.length - 1 && (() => sposta(r + 1, 0));
  return el(
    "div",
    { class: "cms-immagine" },
    el(
      "div",
      { class: "cms-gruppo" },
      bottone("←", indietro, { disabled: !indietro, "aria-label": "Sposta l'immagine indietro" }),
      bottone("→", avanti, { disabled: !avanti, "aria-label": "Sposta l'immagine avanti" }),
      bottone("Sostituisci", () => scegliFile(false, (file) => aggiungiImmagini(file, ([nuova]) => sostituisci(immagine, nuova)), IMMAGINI_E_VIDEO)),
      bottone("Elimina", () => struttura(() => immagini.splice(i, 1)))
    ),
    eVideo(immagine) &&
      campo(
        "Riproduzione",
        scelta([[false, "Automatica, senza audio"], [true, "Con i comandi e l'audio"]], Boolean(immagine.comandi), (valore) =>
          struttura(() => {
            imposta(immagine, "comandi", valore);
            if (valore) delete immagine.zoom;
          })
        ),
        "Automatica: il video si ripete finché è in vista."
      ),
    campo("Testo alternativo", riga(immagine.alt || "", (testo) => ((immagine.alt = testo), modifica())), `Descrive ${eVideo(immagine) ? "il video" : "l'immagine"} a chi non può vederl${eVideo(immagine) ? "o" : "a"}.`),
    el(
      "div",
      { class: "cms-due" },
      campo("Formato", scelta(FORMATI.map((valore) => [valore, valore.replace(/ /g, "") || "Originale"]), immagine.formato || "", (valore) => struttura(() => imposta(immagine, "formato", valore)))),
      immagine.formato && campo("Nel formato", scelta([["", "Ritagliata"], ["contain", "Intera"]], immagine.adatta === "contain" ? "contain" : "", (valore) => struttura(() => imposta(immagine, "adatta", valore))))
    ),
    ...inquadratura(immagine, contesto)
  );
};

// Zona in cui si possono trascinare i file dal computer
const eFileImmagine = ({ type }) => type.startsWith("image/");
const ricevi = (azione, accetta = eFileImmagine) => ({
  ondragover: (evento) => evento.dataTransfer.types.includes("Files") && evento.preventDefault(),
  ondrop: (evento) => {
    const file = [...evento.dataTransfer.files].filter(accetta);
    if (!file.length) return;
    evento.preventDefault();
    evento.stopPropagation();
    azione(file);
  },
});

/* Immagine del progetto nella vista a griglia. Senza una scelta ("copertina" assente) vale la prima della galleria.
   Può essere una della galleria o un file a parte; ritaglio e sfondo valgono solo nella griglia. */
const FONDO_GRIGLIA = "#d9d9d9"; // --attesa-immagine in css/stile.css

const moduloCopertina = (progetto, contesto) => {
  const { struttura, modifica, aggiungiImmagini, indirizzo } = contesto;
  const { copertina } = progetto;
  const galleria = immaginiFisse(progetto.galleria);
  const scegli = ({ src, larghezza, altezza }) => (progetto.copertina = { src, ...(larghezza && { larghezza }), ...(altezza && { altezza }) });
  const carica = ([file]) => aggiungiImmagini([file], ([nuova]) => scegli(nuova));

  const mostrata = copertina || galleria[0];
  const img = mostrata && el("img", { src: indirizzo(mostrata.src), alt: "" });
  const anteprima = el("div", { class: "cms-quadrato" }, img || el("span", { class: "cms-nota" }, "Nessuna immagine"));
  const aggiorna = () => {
    if (!img) return;
    img.removeAttribute("style");
    Object.entries(stileInquadratura(copertina || { punto: mostrata.punto })).forEach(([nome, valore]) => img.style.setProperty(nome, valore));
    anteprima.style.background = copertina?.fondo || FONDO_GRIGLIA;
  };
  aggiorna();
  const conAnteprima = { ...contesto, modifica: () => (aggiorna(), modifica()) };

  // Le immagini della galleria senza ripetizioni e, se è un file a parte, quella caricata
  const proposte = new Map(galleria.map((immagine) => [immagine.src, immagine]));
  if (copertina && !proposte.has(copertina.src)) proposte.set(copertina.src, copertina);

  return sezione(
    "Immagine nella griglia",
    el("p", { class: "cms-nota" }, "Rappresenta il progetto in Lavori, nella vista a griglia. Scegline una della galleria o caricane un'altra con +. La galleria non cambia."),
    el(
      "div",
      { class: "cms-copertina", ...ricevi(carica) },
      anteprima,
      el(
        "div",
        { class: "cms-miniature" },
        bottone("Prima della galleria", () => copertina && struttura(() => delete progetto.copertina), { class: "cms-miniatura cms-miniatura--testo", "aria-pressed": String(!copertina), "aria-label": "Griglia: usa la prima immagine della galleria" }),
        [...proposte.values()].map((immagine, i) =>
          el(
            "button",
            {
              type: "button",
              class: "cms-miniatura",
              "aria-pressed": String(copertina?.src === immagine.src),
              "aria-label": `Griglia: usa l'immagine ${i + 1}`,
              onclick: () => copertina?.src !== immagine.src && struttura(() => scegli(immagine)),
            },
            el("img", { src: indirizzo(immagine.src), alt: "", loading: "lazy" })
          )
        ),
        bottone("+", () => scegliFile(false, carica), { class: "cms-miniatura cms-miniatura--nuova", "aria-label": "Griglia: carica un'altra immagine" })
      )
    ),
    copertina &&
      el(
        "div",
        { class: "cms-immagine" },
        el(
          "div",
          { class: "cms-due" },
          campo("Nel quadrato", scelta([["", "Ritagliata"], ["contain", "Intera"]], copertina.adatta || "", (valore) => struttura(() => imposta(copertina, "adatta", valore)))),
          campo(
            "Sfondo",
            el("input", { type: "color", value: copertina.fondo || FONDO_GRIGLIA, oninput: ({ target }) => ((copertina.fondo = target.value), conAnteprima.modifica()), onchange: () => struttura(() => {}) }),
            "Si vede se l'immagine è trasparente o intera."
          )
        ),
        copertina.fondo && el("div", { class: "cms-gruppo" }, bottone("Sfondo predefinito", () => struttura(() => delete copertina.fondo))),
        ...inquadratura(copertina, conAnteprima)
      )
  );
};

const moduloGalleria = (progetto, contesto) => {
  const { struttura, selezione, aggiungiImmagini, indirizzo } = contesto;
  const { galleria } = progetto;
  const riceviTutto = (azione) => ricevi(azione, (file) => eFileImmagine(file) || eFileVideo(file));
  const inRiga = (dati) => (file) =>
    aggiungiImmagini(file, (nuove) =>
      nuove.forEach((nuova) => {
        const vuoto = dati.immagini.indexOf(null);
        if (vuoto >= 0) dati.immagini[vuoto] = nuova;
        else dati.immagini.push(nuova);
      })
    );
  const nuoveRighe = (file) => aggiungiImmagini(file, (nuove) => galleria.push(...nuove.map((nuova) => ({ tipo: "intera", immagini: [nuova] }))));

  return sezione(
    "Immagini e video",
    el("p", { class: "cms-nota" }, "Video in MP4 (H.264) o WebM, al massimo 35 MB. Sotto i 10 MB si caricano bene anche da telefono."),
    galleria.map((dati, r) => {
      const scelto = dati.immagini.findIndex((immagine) => immagine && immagine === selezione.attuale);
      return el(
        "div",
        { class: "cms-riga", ...riceviTutto(inRiga(dati)) },
        el("div", { class: "cms-testata" }, el("h4", {}, `Riga ${r + 1}`), spostamento(galleria, r, struttura, `riga ${r + 1}`)),
        comandiRiga(dati, contesto),
        el(
          "div",
          { class: "cms-miniature" },
          dati.immagini.map((immagine, i) =>
            immagine
              ? el(
                  "button",
                  {
                    type: "button",
                    class: eVideo(immagine) ? "cms-miniatura cms-miniatura--video" : "cms-miniatura",
                    "aria-pressed": String(i === scelto),
                    "aria-label": `${eVideo(immagine) ? "Video" : "Immagine"} ${i + 1} della riga ${r + 1}`,
                    onclick: () => selezione.scegli(i === scelto ? null : immagine, true),
                  },
                  el("img", { src: indirizzo(immagine.poster || immagine.src), alt: "", loading: "lazy" })
                )
              : bottone("Vuoto ✕", () => struttura(() => dati.immagini.splice(i, 1)), { class: "cms-miniatura cms-miniatura--vuota", "aria-label": `Elimina lo spazio vuoto ${i + 1}` })
          ),
          bottone("+", () => scegliFile(true, inRiga(dati), IMMAGINI_E_VIDEO), { class: "cms-miniatura cms-miniatura--nuova", "aria-label": `Aggiungi immagini o video alla riga ${r + 1}` })
        ),
        dati.tipo === "griglia" && bottone("+ Spazio vuoto", () => struttura(() => dati.immagini.push(null)), { class: "cms-bottone cms-bottone--piccolo" }),
        scelto >= 0 && moduloImmagine(galleria, r, scelto, contesto)
      );
    }),
    el("div", { class: "cms-rilascio", ...riceviTutto(nuoveRighe) }, bottone("+ Immagini o video", () => scegliFile(true, nuoveRighe, IMMAGINI_E_VIDEO)), el("span", { class: "cms-nota" }, "o trascina qui i file"))
  );
};

export const moduloProgetto = (progetto, contesto) => {
  const { dati, modifica, struttura, sito, eliminaProgetto } = contesto;
  const cambia = (nome) => (testo) => ((progetto[nome] = testo), modifica());
  return [
    bottone("← Tutti i progetti", () => sito.vai("lavori")),
    sezione(
      "",
      campo("Nome", riga(progetto.nome, cambia("nome"))),
      campo(
        "Tipologia",
        el("div", {}, riga(progetto.tipologia, cambia("tipologia"), { list: "cms-tipologie", onchange: () => struttura(() => (dati.progetti = gruppi(dati.progetti).flat())) }), tipologie(dati.progetti)),
        "È il titoletto dell'elenco. Una nuova tipologia crea un nuovo gruppo."
      ),
      campo("Descrizione", areaRicca(progetto.descrizione, cambia("descrizione")), AIUTO_TESTO)
    ),
    sezione("Dati", moduloDati(progetto.dati, contesto)),
    sezione(
      "Altre sezioni",
      elenco(progetto.sezioni, {
        struttura,
        nome: "sezione",
        aggiungi: [
          ["Dati tecnici", () => ({ titolo: "", dati: [{ etichetta: "", valori: [""] }] })],
          ["Testo", () => ({ titolo: "", testo: "" })],
        ],
        disegna: (voce) => [
          campo("Titolo (facoltativo)", riga(voce.titolo, (testo) => ((voce.titolo = testo), modifica()))),
          voce.dati ? moduloDati(voce.dati, contesto) : campo("Testo", areaRicca(voce.testo, (testo) => ((voce.testo = testo), modifica())), `${AIUTO_TESTO} Una riga vuota separa i paragrafi.`),
        ],
      })
    ),
    moduloCopertina(progetto, contesto),
    moduloGalleria(progetto, contesto),
    sezione("", bottone("Elimina il progetto", () => eliminaProgetto(progetto), { class: "cms-bottone cms-bottone--elimina" })),
  ];
};

/* ---------- Curriculum ---------- */
export const moduloCurriculum = ({ dati, modifica, struttura }) => [
  elenco(dati.curriculum, {
    struttura,
    nome: "sezione",
    aggiungi: [["Sezione", () => ({ titolo: "", voci: [{ etichetta: "", testo: "" }] })]],
    disegna: (parte) => [
      campo("Titolo", riga(parte.titolo, (testo) => ((parte.titolo = testo), modifica()))),
      elenco(parte.voci, {
        struttura,
        nome: "voce",
        aggiungi: [["Voce", () => ({ etichetta: "", testo: "" })]],
        disegna: (voce) => [
          campo("Anno o etichetta", riga(voce.etichetta, (testo) => ((voce.etichetta = testo), modifica()), { placeholder: "2025 – in corso" })),
          campo("Testo", areaRicca(voce.testo, (testo) => ((voce.testo = testo), modifica())), "Una riga che comincia con \"- \" diventa un punto dell'elenco."),
        ],
      }),
    ],
  }),
];

/* ---------- Contatti ---------- */
export const completaLink = (testo) => {
  const link = testo.trim();
  if (!link || linkValido(link)) return link;
  if (/^[^\s/@]+@[^\s/@]+\.\w+$/.test(link)) return `mailto:${link}`;
  return /^[\w-]+(\.[\w-]+)+(\/|$)/.test(link) ? `https://${link}` : link;
};

export const moduloContatti = ({ dati, modifica, struttura }) => [
  elenco(dati.contatti, {
    struttura,
    nome: "contatto",
    aggiungi: [["Contatto", () => ({ nome: "", link: "" })]],
    disegna: (voce) => [
      campo("Nome", riga(voce.nome, (testo) => ((voce.nome = testo), modifica()))),
      campo(
        "Link",
        riga(voce.link, (testo) => ((voce.link = testo.trim()), modifica()), { onchange: () => struttura(() => (voce.link = completaLink(voce.link))), placeholder: "https://… oppure nome@email.it" })
      ),
    ],
  }),
];
