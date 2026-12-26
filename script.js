// FONT: si chiedono subito Regular, Medium, Bold e l'Extended Bold dei titoli, così document.fonts.ready (usato qui sotto per misurare titoli e lettere)
// aspetta davvero che siano arrivati
if (document.fonts) {
  const root = getComputedStyle(document.documentElement);
  [["400", "--font"], ["500", "--font"], ["700", "--font"], ["700", "--font-title"]].forEach(([weight, name]) => {
    const family = root.getPropertyValue(name);
    if (family) document.fonts.load(`${weight} 16px ${family}`).catch(() => {});
  });
}

// TELEFONI: scorrendo, la barra del browser compare e scompare e la finestra cambia altezza ("resize"). Le misure di questo
// file dipendono solo dalla larghezza: senza questo filtro titoli e spazi si ricalcolerebbero a ogni scorrimento, a scatti.
// Deve restare prima di ogni altro ascoltatore di "resize".
(() => {
  let width = window.innerWidth;
  window.addEventListener(
    "resize",
    (event) => {
      const same = window.innerWidth === width;
      width = window.innerWidth;
      if (same && window.matchMedia("(pointer: coarse)").matches) event.stopImmediatePropagation();
    },
    true,
  );
})();

// Cursore personalizzato (quadrato verde + scia di pixel): codice condiviso in js/cursor.js
(() => {
  const script = document.createElement("script");
  script.src = "js/cursor.js";
  document.head.appendChild(script);
})();

// Sfondo animato a pixel verdi (tutte le pagine, home compresa): codice in js/background.js
// INTERRUTTORE: true = sfondo animato attivo, false = disattivato (pagine con lo sfondo normale)
// (non nelle schede dei progetti aperte sopra Lavori: lì lo sfondo è la superficie nera della scheda)
const SFONDO_ANIMATO = false;
(() => {
  if (!SFONDO_ANIMATO || !document.body || document.documentElement.classList.contains("is-sheet")) return;
  const script = document.createElement("script");
  script.src = "js/background.js";
  document.head.appendChild(script);
})();

// Schede dei progetti: in Lavori i progetti si aprono sopra la pagina; dentro la scheda la pagina del progetto
// si adatta (codice in js/project-sheet.js, stile in style.css sezione "SCHEDE DEI PROGETTI")
(() => {
  const body = document.body;
  if (!body) return;
  const lavori = body.classList.contains("lavori-page") && !body.classList.contains("project-page");
  if (!lavori && !document.documentElement.classList.contains("is-sheet")) return;
  const load = (src) => {
    const script = document.createElement("script");
    script.src = src;
    document.head.appendChild(script);
  };
  load("js/project-sheet.js");
  // Libreria Motion: solo in Lavori, per le animazioni che si possono interrompere a metà (schede e vista
  // Lista/Griglia). Le altre restano in CSS. Se non arriva, schede e viste cambiano senza animazione.
  if (lavori) load("js/vendor/motion.js");
})();

// PULSANTE TEMA — pulsante quadrato in alto a destra, sulla riga della navigazione, grande come i suoi riquadri:
// dentro un'icona pixel del sole (modalità chiara) o della luna (modalità scura); al clic il tema e l'icona cambiano.
// Il tema si applica in js/theme.js; colori del tema scuro e stile del pulsante in style.css ("TEMA SCURO").
// INTERRUTTORE: true = pulsante del tema in tutte le pagine; false = per ora non c'è in nessuna pagina
// (il sito resta nel tema predefinito, scuro: vedi js/theme.js, SCELTA_TEMA)
const PULSANTE_TEMA = false;
(() => {
  if (!PULSANTE_TEMA) return;
  const nav = document.querySelector(".site-nav");
  if (!nav || !window.siteTheme || nav.querySelector(".theme-toggle")) return;
  // icone disegnate su una griglia di 12×12 pixel (un <rect> per ogni tratto orizzontale)
  const icon = (name, rects) =>
    `<svg class="theme-toggle-icon theme-toggle-${name}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle";
  button.setAttribute("role", "switch");
  button.setAttribute("aria-label", "Dark mode");
  button.innerHTML =
    '<span class="theme-toggle-icons" aria-hidden="true">' +
    icon("sun", '<rect x="5" y="0" width="2" height="1"/><rect x="1" y="1" width="1" height="1"/><rect x="5" y="1" width="2" height="1"/><rect x="10" y="1" width="1" height="1"/><rect x="2" y="2" width="1" height="1"/><rect x="9" y="2" width="1" height="1"/><rect x="4" y="3" width="4" height="1"/><rect x="3" y="4" width="6" height="1"/><rect x="0" y="5" width="2" height="1"/><rect x="3" y="5" width="6" height="1"/><rect x="10" y="5" width="2" height="1"/><rect x="0" y="6" width="2" height="1"/><rect x="3" y="6" width="6" height="1"/><rect x="10" y="6" width="2" height="1"/><rect x="3" y="7" width="6" height="1"/><rect x="4" y="8" width="4" height="1"/><rect x="2" y="9" width="1" height="1"/><rect x="9" y="9" width="1" height="1"/><rect x="1" y="10" width="1" height="1"/><rect x="5" y="10" width="2" height="1"/><rect x="10" y="10" width="1" height="1"/><rect x="5" y="11" width="2" height="1"/>') +
    icon("moon", '<rect x="3" y="0" width="4" height="1"/><rect x="1" y="1" width="4" height="1"/><rect x="1" y="2" width="3" height="1"/><rect x="0" y="3" width="3" height="1"/><rect x="0" y="4" width="3" height="1"/><rect x="0" y="5" width="3" height="1"/><rect x="0" y="6" width="4" height="1"/><rect x="11" y="6" width="1" height="1"/><rect x="1" y="7" width="4" height="1"/><rect x="9" y="7" width="3" height="1"/><rect x="1" y="8" width="10" height="1"/><rect x="2" y="9" width="8" height="1"/><rect x="3" y="10" width="6" height="1"/><rect x="4" y="11" width="4" height="1"/>') +
    "</span>";
  const sync = () => button.setAttribute("aria-checked", String(window.siteTheme.get() === "dark"));
  button.addEventListener("click", () => {
    window.siteTheme.set(window.siteTheme.get() === "dark" ? "light" : "dark");
    sync();
  });
  sync();
  nav.append(button);
})();

// Redirect per compatibilità con i vecchi link a index.html#lavori
if (window.location.hash === "#lavori") {
  window.location.replace("lavori.html");
}

/* ==========================================================================
   CRENATURA DELLE LETTERE ANIMATE
   Le animazioni dividono i testi in lettere (.letter, .works-reveal-letter), una per elemento:
   il browser così non applica più la crenatura del font (es. lo spazio tra A e V).
   Per ogni coppia di lettere vicine si misura con un canvas la differenza tra la coppia e le due
   lettere da sole, e la si applica come margine a destra della prima lettera (in em, quindi vale a
   qualsiasi dimensione). Funziona anche sui testi aggiunti dopo (CMS, titoli ridimensionati).
   ========================================================================== */
window.kernLetters = (() => {
  const LETTERS = ".letter, .works-reveal-letter";
  const WORDS = ".animated-word, .works-reveal-word, .letter-word, .animated-copy:not(.animated-copy-rich)";
  const context = document.createElement("canvas").getContext("2d");
  if ("fontKerning" in context) context.fontKerning = "normal";
  const widths = new Map();
  const measure = (font, text) => {
    const key = `${font}|${text}`;
    if (!widths.has(key)) {
      context.font = font;
      widths.set(key, context.measureText(text).width);
    }
    return widths.get(key);
  };
  const transform = (text, mode) => {
    if (mode === "uppercase") return text.toUpperCase();
    if (mode === "lowercase") return text.toLowerCase();
    return text;
  };

  // "f" seguita da f, i, l, j, b, h, k, t: le due lettere restano nello stesso elemento, così il browser usa la legatura
  // del font (fi, fl, ff...). Separate, in alcuni font la "f" urterebbe la lettera dopo.
  const joinLigatures = (letters) => {
    for (let i = letters.length - 2; i >= 0; i -= 1) {
      if (/f$/.test(letters[i].textContent) && /^[fijlbhkt]/.test(letters[i + 1].textContent)) {
        letters[i].textContent += letters[i + 1].textContent;
        letters[i + 1].remove();
        letters.splice(i + 1, 1);
      }
    }
  };

  const kernWord = (word, retried = false) => {
    const letters = [...word.children].filter((el) => el.matches(LETTERS));
    joinLigatures(letters);
    if (letters.length < 2) return;
    const style = getComputedStyle(letters[0]);
    const font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
    // Con font esterni (Adobe Fonts) ogni peso/stile si scarica solo quando serve: si misura solo a font pronto,
    // altrimenti il canvas misurerebbe un altro font e le lettere si accavallerebbero
    if (document.fonts && !document.fonts.check(font)) {
      if (!retried) document.fonts.load(font).then(() => word.isConnected && kernWord(word, true), () => {});
      return;
    }
    const chars = letters.map((el) => transform(el.textContent, style.textTransform));
    letters.forEach((letter, index) => {
      if (index === letters.length - 1) {
        letter.style.removeProperty("margin-right");
        return;
      }
      const a = chars[index];
      const b = chars[index + 1];
      const kern = measure(font, a + b) - measure(font, a) - measure(font, b);
      if (Math.abs(kern) < 0.05) letter.style.removeProperty("margin-right");
      else letter.style.marginRight = `${(kern / 100).toFixed(4)}em`;
    });
  };

  const kern = (root = document) => {
    if (!root.querySelectorAll) return;
    if (root.matches && root.matches(WORDS)) kernWord(root);
    root.querySelectorAll(WORDS).forEach((word) => kernWord(word));
  };

  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(() => {
    kern();
    // Testi suddivisi dopo il caricamento (CMS, testi che salgono)
    let pending = new Set();
    let frame = 0;
    new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) pending.add(node);
      }));
      if (!pending.size || frame) return;
      frame = requestAnimationFrame(() => {
        const nodes = pending;
        pending = new Set();
        frame = 0;
        nodes.forEach((node) => node.isConnected && kern(node));
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
  window.addEventListener("load", () => kern());
  // Un font appena arrivato: le misure prese prima potrebbero essere del carattere di riserva, si rifanno
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener("loadingdone", () => {
      widths.clear();
      kern();
    });
  }
  return kern;
})();

document.addEventListener("DOMContentLoaded", () => {
  /* ==========================================================================
     PAGINA HOME (index.html)
     ========================================================================== */

  // Suddivisione in parole/lettere per testi con elementi annidati (link, evidenziature):
  // la struttura HTML viene mantenuta e l'animazione procede per parola
  const splitRichText = (element) => {
    let wordIndex = 0;

    const walk = (source, target) => {
      source.childNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          // U+2060 impedisce l'a capo tra una parola e un elemento adiacente senza spazio
          // (es. "dell'" + link, "CSS" + virgola), come nel testo non suddiviso
          // lo spazio unificatore (&nbsp;) non divide: le due parole restano sulla stessa riga
          const parts = node.textContent.split(/([^\S\u00A0]+)/).filter(Boolean);
          parts.forEach((part, partIndex) => {
            if (/^[^\S\u00A0]+$/.test(part)) {
              target.appendChild(document.createTextNode(" "));
              return;
            }

            if (partIndex === 0 && node.previousSibling && node.previousSibling.nodeType === Node.ELEMENT_NODE) {
              target.appendChild(document.createTextNode("\u2060"));
            }

            const word = document.createElement("span");
            word.className = "animated-word";

            [...part].forEach((character) => {
              const letter = document.createElement("span");
              letter.className = "letter";
              letter.style.setProperty("--letter-index", wordIndex);
              letter.textContent = character;
              word.appendChild(letter);
            });

            wordIndex += 1;
            target.appendChild(word);

            if (partIndex === parts.length - 1 && node.nextSibling && node.nextSibling.nodeType === Node.ELEMENT_NODE) {
              target.appendChild(document.createTextNode("\u2060"));
            }
          });
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const clone = node.cloneNode(false);
          walk(node, clone);
          target.appendChild(clone);
        }
      });
    };

    const copy = document.createElement("span");
    copy.className = "animated-copy animated-copy-rich";
    walk(element, copy);
    element.textContent = "";
    element.appendChild(copy);
  };

  // Suddivisione in lettere per elementi con data-animate-text (es. navigazione Home)
  document.querySelectorAll("[data-animate-text]").forEach((element) => {
    // presentazione della home: le parole salgono quando il blocco entra nello schermo (HOME — PRESENTAZIONE, più sotto)
    if (element.closest(".home-story")) return;
    if (element.children.length > 0) {
      splitRichText(element);
      return;
    }

    const text = element.textContent;
    const copy = document.createElement("span");
    copy.className = "animated-copy";
    copy.setAttribute("aria-hidden", "true");

    [...text].forEach((character, index) => {
      const letter = document.createElement("span");
      letter.className = `letter letter-${index}${character === " " ? " letter-space" : ""}`;
      letter.textContent = character === " " ? "\u00A0" : character;
      copy.appendChild(letter);
    });

    element.textContent = "";
    element.setAttribute("aria-label", text);
    element.appendChild(copy);
  });

  // Gestione del loader di caricamento numerico
  const loader = document.querySelector(".page-loader");
  const loaderProgress = document.querySelector("#loader-progress");

  // Entrando nel sito da una pagina senza loader (es. un progetto) il caricamento conta come già visto:
  // non deve comparire dopo, aprendo la Home o Chi sono
  if (!loader) {
    try {
      window.sessionStorage.setItem("site-loader-seen", "true");
    } catch (error) {
      // senza sessionStorage non si ricorda
    }
  }

  if (loader && loaderProgress) {
    const loaderDuration = 3000;
    const loaderStart = performance.now();
    let loaderFrame = 0;
    // Il conteggio viene saltato anche se l'utente preferisce ridurre il movimento
    const shouldSkipLoader =
      document.documentElement.classList.contains("skip-home-loader") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Conteggio quasi lineare (appena più lento all'inizio e alla fine): circa un numero ogni 30ms,
    // aggiornato a ogni fotogramma, così si vedono più o meno tutti i numeri da 0 a 100
    const getLoadingValue = (progress) => {
      const eased = progress * 0.8 + (progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2) * 0.2;
      return Math.min(100, Math.floor(eased * 100));
    };

    const revealHome = () => {
      window.requestAnimationFrame(() => {
        document.body.classList.remove("is-loading");
        document.body.classList.add("home-ready");

        window.setTimeout(() => {
          document.body.classList.add("motion-loaded");
        }, 1600);
      });
    };

    // A 100: il numero esce verso l'alto, poi il pannello sale e scopre la pagina
    // (stessa animazione di swipe del resto del sito; tempi in css/style.css, sezione "LOADER")
    const completeLoading = () => {
      loaderProgress.textContent = "100";
      window.setTimeout(() => {
        loader.classList.add("is-complete");
        window.setTimeout(revealHome, 350); // la pagina inizia ad apparire mentre il verde sale
        window.setTimeout(() => loader.remove(), 1300);
      }, 800); // il 100 resta fermo un momento prima che il verde salga
    };

    const updateLoading = () => {
      const progress = Math.min((performance.now() - loaderStart) / loaderDuration, 1);
      loaderProgress.textContent = String(getLoadingValue(progress));
      if (progress >= 1) completeLoading();
      else loaderFrame = window.requestAnimationFrame(updateLoading);
    };

    if (shouldSkipLoader) {
      loader.remove();
      revealHome();
    } else {
      try {
        window.sessionStorage.setItem("site-loader-seen", "true");
      } catch (error) {
        // Continua senza persistenza se lo storage non è disponibile
      }

      updateLoading();
    }
  }

  /* ==========================================================================
     PAGINA LAVORI (lavori.html)
     ========================================================================== */

  // Suddivisione in lettere ed elementi parola per header, titolo e righe della lista
  const worksRevealElements = document.querySelectorAll(
    ".works-mode-header a, .works-title, .unified-project-link span, .more-works",
  );

  if (worksRevealElements.length > 0) {
    worksRevealElements.forEach((element) => {
      // Le parole vengono separate da spazi; un <br> nell'HTML forza un a capo e viene mantenuto
      const tokens = [];
      element.childNodes.forEach((node) => {
        if (node.nodeName === "BR") {
          tokens.push({ lineBreak: true });
        } else {
          node.textContent
            .split(/\s+/)
            .filter(Boolean)
            .forEach((word) => tokens.push({ word }));
        }
      });

      const text = tokens
        .map((token) => (token.lineBreak ? " " : token.word))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const copy = document.createElement("span");
      copy.className = "works-reveal-copy";
      copy.setAttribute("aria-hidden", "true");
      let letterIndex = 0;

      tokens.forEach((token, tokenIndex) => {
        if (token.lineBreak) {
          copy.appendChild(document.createElement("br"));
          return;
        }

        const wordElement = document.createElement("span");
        wordElement.className = "works-reveal-word";

        [...token.word].forEach((character) => {
          const letter = document.createElement("span");
          letter.className = `works-reveal-letter works-letter-${letterIndex}`;
          letter.textContent = character;
          wordElement.appendChild(letter);
          letterIndex += 1;
        });

        copy.appendChild(wordElement);

        const next = tokens[tokenIndex + 1];
        if (next && !next.lineBreak) {
          copy.appendChild(document.createTextNode(" "));
        }
      });

      element.textContent = "";
      element.setAttribute("aria-label", text);
      element.appendChild(copy);
    });

    const body = document.body;
    const homeLink = document.querySelector(".works-home-link");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let worksAnimationTimer = null;

    const startWorksAnimation = () => {
      body.classList.add("works-content-ready");
      // Fine sequenza: ultimo carattere dell'elenco termina a ~1.75s
      worksAnimationTimer = window.setTimeout(() => {
        body.classList.add("works-animation-complete");
      }, 2000);
    };

    // Nelle pagine con il loader (Home e Chi sono) navigazione e titolo partono insieme al resto, dopo il loader;
    // nelle schede dei progetti (js/project-sheet.js) quando la scheda rivela la pagina
    const waitsForLoader = body.classList.contains("is-loading");
    const sheetRoot = document.documentElement;
    const whenHomeReady = (callback) => {
      if (sheetRoot.classList.contains("is-sheet") && !sheetRoot.classList.contains("sheet-revealed")) {
        window.addEventListener("project-sheet-revealed", () => callback(), { once: true });
        return;
      }
      if (!waitsForLoader || body.classList.contains("home-ready")) {
        callback();
        return;
      }

      const observer = new MutationObserver(() => {
        if (body.classList.contains("home-ready")) {
          observer.disconnect();
          callback();
        }
      });
      observer.observe(body, { attributes: true, attributeFilter: ["class"] });
    };

    // L'animazione parte appena il font è pronto, al massimo dopo 2 secondi: con una connessione lenta, partendo prima,
    // i testi si animerebbero ancora invisibili e comparirebbero di colpo all'arrivo del font
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.race([
      fontsReady,
      new Promise((resolve) => window.setTimeout(resolve, 2000)),
    ]).then(() => whenHomeReady(() => window.requestAnimationFrame(startWorksAnimation)));

    // Transizione in uscita verso la Home
    if (homeLink) {
      homeLink.addEventListener("click", (event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          reducedMotion.matches
        ) {
          return;
        }

        event.preventDefault();
        window.clearTimeout(worksAnimationTimer);
        body.classList.remove("works-animation-complete");
        body.classList.add("works-content-exit");
        window.setTimeout(() => {
          window.location.href = homeLink.href;
        }, 280);
      });
    }

    // Tornando indietro dalla cache del browser la pagina riappare già completa
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        window.clearTimeout(worksAnimationTimer);
        body.classList.remove("works-content-exit");
        body.classList.add("works-content-ready", "works-animation-complete");
      }
    });
  }

  /* ==========================================================================
     PAGINE PROGETTO (tesi.html e simili)
     ========================================================================== */

  // Dopo la prima schermata, i contenuti compaiono man mano che si scorre
  // (stessa comparsa anche in Chi sono: tutto ciò che sta sotto il testo principale;
  // in Lavori vale per il testo principale aggiunto dal CMS)
  if (
    document.body.classList.contains("project-page") ||
    document.body.classList.contains("about-page") ||
    document.body.classList.contains("lavori-page")
  ) {
    // Riga dei tag: Anno e Progetto mostrano solo il valore (l'etichetta resta per i lettori di schermo).
    // Rifatto quando il CMS riscrive i dati del progetto.
    const metaList = document.querySelector(".project-meta:not(.project-specs)");
    if (metaList) {
      const markMeta = () =>
        metaList.querySelectorAll(".project-meta-item").forEach((item) => {
          const label = (item.querySelector("dt")?.textContent || "").trim();
          item.classList.toggle("is-value-only", /^(anno|progetto)$/i.test(label));
        });
      markMeta();
      new MutationObserver(markMeta).observe(metaList, { childList: true });
    }

    // Misura quanto spazio c'è sopra la prima schermata, così occupa esattamente l'altezza della finestra
    const hero = document.querySelector(".contact-page .project-hero, .about-hero");
    if (hero) {
      const measureHero = () => {
        hero.style.removeProperty("--hero-top");
        const top = hero.getBoundingClientRect().top + window.scrollY;
        hero.style.setProperty("--hero-top", `${top}px`);
      };
      measureHero();
      window.addEventListener("resize", measureHero);
      window.addEventListener("load", measureHero);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(measureHero);
      }
    }

    const revealTargets = document.querySelectorAll(
      ".project-intro, .project-details, .project-gallery-row, .project-footer, .about-row, .about-footer, .more-works",
    );

    if ("IntersectionObserver" in window && revealTargets.length > 0) {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
              // "Guarda altri lavori": a comparsa finita le lettere si fermano e l'hover le può rianimare
              if (entry.target.classList.contains("more-works")) {
                const letters = entry.target.querySelectorAll(".works-reveal-letter").length;
                window.setTimeout(() => entry.target.classList.add("is-revealed"), 390 + letters * 24 + 300);
              }
            }
          });
        },
        { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
      );

      // Testi (anche quelli aggiunti dal CMS: testo principale e blocchi di testo):
      // stessa animazione di Chi sono, le parole salgono dal basso una dopo l'altra quando il blocco entra nello schermo.
      // Stile in style.css, sezione "TESTI CHE SALGONO".
      document
        .querySelectorAll(".project-intro, .project-details h2, .project-details p, .contact-page .project-specs .project-tag")
        .forEach((element) => {
          if (element.querySelector(".letter") || !element.textContent.trim()) return;
          splitRichText(element);
          element.classList.add("text-swipe");
          element.closest(".project-intro, .project-details")?.classList.add("has-text-swipe");
        });

      // Titoli verdi dei blocchi di testo: se una riga va a capo da sola il riquadro prenderebbe tutta la colonna;
      // qui si stringe sulla riga più lunga, così a destra del titolo non resta spazio verde vuoto.
      // Misure di layout (offset): funzionano anche prima che il titolo compaia.
      const detailTitles = [...document.querySelectorAll(".project-details:not(.project-details--specs) > h2.project-tag")];
      const fitDetailTitles = () =>
        detailTitles.forEach((title) => {
          title.style.removeProperty("width");
          const words = [...title.querySelectorAll(".animated-word")];
          if (!words.length) return;
          const left = Math.min(...words.map((word) => word.offsetLeft));
          // le parole sono più larghe del testo: la maschera ha un margine ai lati (padding di .animated-word), da non contare
          const mask = parseFloat(getComputedStyle(words[0]).paddingLeft) * 2 || 0;
          const right = Math.max(...words.map((word) => word.offsetLeft + word.offsetWidth)) - mask;
          const style = getComputedStyle(title);
          const padding = style.boxSizing === "border-box" ? (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0) : 0;
          // +1: le misure sono arrotondate, senza margine l'ultima parola potrebbe andare a capo
          if (right > left) title.style.width = `${Math.ceil(right - left + padding) + 1}px`;
        });
      if (detailTitles.length) {
        fitDetailTitles();
        window.addEventListener("resize", fitDetailTitles);
        document.addEventListener("project-info-fit", fitDetailTitles); // testi della colonna ridimensionati
        if (document.fonts) document.fonts.ready.then(fitDetailTitles);
      }

      // Righe di dati (riga dei tag sotto il titolo, blocchi di dati tecnici dei progetti, curriculum di Chi sono):
      // come le righe di Contatti, quando entrano nello schermo i filetti si disegnano da sinistra una riga dopo
      // l'altra e, appena tracciato il filetto, le parole della riga salgono dal basso.
      // Le righe si calcolano qui (più voci possono stare sulla stessa riga): --meta-row = riga della voce,
      // --item-left = distanza della voce dal bordo sinistro dell'elenco (da lì parte il filetto).
      // Stile in style.css, sezione "RIGHE DI DATI — COMPARSA CON I FILETTI".
      if (!document.body.classList.contains("contact-page")) {
        const layoutMeta = (list) => {
          const items = [...list.querySelectorAll(":scope > .project-meta-item")];
          const tops = [...new Set(items.map((item) => item.offsetTop))].sort((a, b) => a - b);
          items.forEach((item) => {
            item.style.setProperty("--meta-row", String(tops.indexOf(item.offsetTop)));
            item.style.setProperty("--item-left", `${item.offsetLeft}px`);
          });
          list.style.setProperty("--meta-rows", String(Math.max(1, tops.length)));
        };
        const prepareMeta = (list) => {
          list.querySelectorAll(":scope > .project-meta-item > dt, :scope > .project-meta-item > dd").forEach((el) => {
            if (el.querySelector(".letter") || !el.textContent.trim()) return;
            splitRichText(el);
            el.classList.add("text-swipe");
          });
          layoutMeta(list);
        };
        const metaLists = [...document.querySelectorAll(".project-meta")];
        metaLists.forEach((list) => {
          list.classList.add("meta-draw");
          prepareMeta(list);
          const holder = list.closest(".project-details, .about-row");
          if (holder) {
            holder.classList.add("has-text-swipe"); // il blocco non sfuma: si muovono filetti e parole
          } else {
            // riga dei tag nella prima schermata: compare da sola, dopo il titolo
            list.classList.add("meta-draw--hero", "project-reveal", "has-text-swipe");
            revealObserver.observe(list);
          }
          // CMS: dati riscritti nell'anteprima
          new MutationObserver(() => prepareMeta(list)).observe(list, { childList: true });
        });
        let metaFrame = 0;
        const relayoutMeta = () => {
          cancelAnimationFrame(metaFrame);
          metaFrame = requestAnimationFrame(() => metaLists.forEach(layoutMeta));
        };
        window.addEventListener("resize", relayoutMeta);
        window.addEventListener("load", relayoutMeta);
        document.addEventListener("project-info-fit", relayoutMeta);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayoutMeta);
      }

      revealTargets.forEach((target) => {
        target.classList.add("project-reveal");
        revealObserver.observe(target);
      });
    }
  }
  /* ==========================================================================
     HOME — PRESENTAZIONE (index.html)
     Testo principale (.home-intro) e testi brevi (.about-row nella .about-grid, modificabili dal CMS):
     ogni blocco resta nascosto finché non entra nello schermo, poi le parole salgono dal basso una dopo
     l'altra (stessa animazione dei testi delle pagine progetto: "TESTI CHE SALGONO" in style.css).
     Nei testi brevi prima il titolo, poi il testo. Stile in style.css, sezione "HOME — PRESENTAZIONE".
     ========================================================================== */
  const story = document.querySelector(".home-story");
  if (story) {
    const storyBlocks = [story.querySelector(".home-intro"), ...story.querySelectorAll(".about-grid > .about-row")].filter(Boolean);
    storyBlocks.forEach((block) => {
      const texts = block.matches(".home-intro") ? [block] : [...block.querySelectorAll("h2, p, dt, dd")];
      texts.forEach((element) => {
        if (element.querySelector(".letter") || !element.textContent.trim()) return;
        splitRichText(element);
        element.classList.add("text-swipe");
      });
      block.classList.add("project-reveal", "has-text-swipe");
    });
    if ("IntersectionObserver" in window) {
      const storyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            storyObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.2, rootMargin: "0px 0px -10% 0px" },
      );
      storyBlocks.forEach((block) => storyObserver.observe(block));
    } else {
      storyBlocks.forEach((block) => block.classList.add("is-visible"));
    }
  }

  /* ==========================================================================
     ORDINAMENTO ELENCO LAVORI (lavori.html)
     ========================================================================== */

  const sortList = document.querySelector(".unified-project-list");
  const sortButtons = document.querySelectorAll(".unified-sort-button");

  if (sortList && sortButtons.length > 0) {
    const collator = new Intl.Collator("it", { sensitivity: "base", numeric: true });

    const sortItems = [...sortList.children].map((item, index) => ({
      item,
      index,
      name: item
        .querySelector(".unified-project-name")
        .textContent.replace(/\s+/g, " ")
        .trim(),
      year: parseInt(item.querySelector(".unified-project-year").textContent, 10) || 0,
      category: item
        .querySelector(".unified-project-category")
        .textContent.replace(/[\[\]]/g, "")
        .trim(),
    }));

    const compare = {
      name: (a, b) => collator.compare(a.name, b.name),
      year: (a, b) => a.year - b.year,
      category: (a, b) => collator.compare(a.category, b.category),
    };

    let sortState = { key: null, direction: 1 };

    // Smartphone e vista Griglia: il pulsante "Ordina per" apre e chiude le tre voci (style.css, "LAVORI — LISTA") e mostra quella scelta
    const sortBox = document.querySelector(".unified-sort");
    const sortToggle = document.querySelector(".unified-sort-toggle");
    const openSort = (open) => {
      if (!sortToggle) return;
      sortBox.classList.toggle("is-open", open);
      sortToggle.setAttribute("aria-expanded", String(open));
    };
    if (sortToggle) {
      sortToggle.addEventListener("click", () => openSort(!sortBox.classList.contains("is-open")));
      document.addEventListener("click", (event) => {
        if (!sortBox.contains(event.target)) openSort(false);
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !sortBox.classList.contains("is-open")) return;
        openSort(false);
        sortToggle.focus();
      });
    }

    sortButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.sort;
        // Primo clic: A–Z (Anno: dal più recente); clic successivi invertono l'ordine
        const direction =
          sortState.key === key ? -sortState.direction : key === "year" ? -1 : 1;

        sortState = { key, direction };

        sortItems.sort((a, b) => compare[key](a, b) * direction || a.index - b.index);
        sortItems.forEach(({ item }) => sortList.appendChild(item));

        sortButtons.forEach((other) => {
          if (other === button) {
            other.setAttribute("aria-sort", direction === 1 ? "ascending" : "descending");
          } else {
            other.removeAttribute("aria-sort");
          }
        });

        // anche quando il pulsante non è in vista: cambiando vista mostra già l'ordine attivo
        if (sortToggle) sortToggle.textContent = `Ordina per: ${button.textContent.trim()}`;
        if (sortToggle && sortToggle.offsetParent) {
          openSort(false);
          sortToggle.focus({ preventScroll: true });
          const view = sortList.offsetParent ? sortList : document.querySelector(".works-grid");
          if (view && view.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
          }
        }
      });
    });
  }

});

/* ==========================================================================
   HOME — PERSONAGGIO (index.html)
   Un piccolo personaggio che vive nella home. Stati (uno solo alla volta muove il personaggio):
   - "idle"   (inattivo): sosta con piccoli movimenti di braccia e sopracciglia
   - "walk"   (camminata): segue un percorso; sulle lettere cammina sulla loro sommità,
              tra una lettera e l'altra (o tra lettere e spazio libero) fa un piccolo salto
   - "point"  (indicazione): di lato o da sotto "Chi sono" / "Lavori", li indica con gesti ampi
   - "drag"   (trascinamento): segue mouse o dito
   - "return" (ritorno): dopo il rilascio torna camminando alla sua posizione di riferimento
   Le lettere del titolo sono il "terreno": vedi buildWorld(). Le impostazioni sono in GUIDE_SETTINGS.
   ========================================================================== */
// Personaggio temporaneamente disattivato: il codice resta intatto. Per riattivarlo metti true.
const GUIDE_ENABLED = false;

document.addEventListener("DOMContentLoaded", () => {
  const guide = document.querySelector(".home-guide");
  if (guide && !GUIDE_ENABLED) {
    guide.hidden = true; // non si vede, non si afferra e non parte nessuna animazione
    return;
  }
  const canvas = guide && guide.closest(".landing-canvas");
  const buttons = [...document.querySelectorAll(".site-nav a")];
  if (!guide || !canvas || buttons.length < 2) return;
  // elementi cliccabili sotto il personaggio: lì lascia passare i clic (i pulsanti più la finestra delle copertine)
  const clickables = [...buttons, ...document.querySelectorAll(".home-cover")];

  const GUIDE_SETTINGS = {
    scale: 1.15, // altezza rispetto ai riquadri dei pulsanti
    walkSpeed: 0.85, // velocità di camminata, in larghezze del personaggio al secondo
    walkSpeedCompact: 0.7, // su mobile/touch
    stride: 0.3, // lunghezza di un passo, in larghezze del personaggio
    pauseMin: 700, // sosta tra una camminata e l'altra (ms), scelta a caso tra min e max
    pauseMax: 3800,
    pointEvery: [3, 5], // ogni quante camminate (a caso nell'intervallo) va a indicare un pulsante
    pointTime: 4200, // durata dell'indicazione (ms)
    surfaceChance: 0.85, // probabilità di scegliere le lettere come meta (invece dello spazio libero)
    gap: 0.24, // distanza dal pulsante quando lo indica di lato, in proporzione alla larghezza
    armLimit: 72, // rotazione massima delle braccia (gradi)
  };

  // Geometria del disegno nelle unità del viewBox (vedi index.html)
  const VIEW = { x: -20, y: -20, w: 1239 };
  const ARMS = {
    l: { els: guide.querySelectorAll(".guide-arm-l"), pivot: [214, 530], rest: Math.atan2(-410, -123), out: -1, angle: 0 },
    r: { els: guide.querySelectorAll(".guide-arm-r"), pivot: [985, 530], rest: Math.atan2(-410, 123), out: 1, angle: 0 },
  };
  const BROWS = {
    l: { els: guide.querySelectorAll(".guide-brow-l"), pivot: [456, 267], outer: 1, y: 0, r: 0 },
    r: { els: guide.querySelectorAll(".guide-brow-r"), pivot: [743, 267], outer: -1, y: 0, r: 0 },
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const compactQuery = window.matchMedia("(max-width: 900px), (pointer: coarse)");

  const state = {
    started: false,
    mode: "idle",
    until: 0, // fine della sosta o dell'indicazione
    x: 0, // angolo in alto a sinistra, in px nel canvas
    y: 0,
    on: null, // { island, idx } se è in piedi su delle lettere, null nello spazio libero
    queue: [], // tratti del percorso ancora da fare
    seg: null, // tratto in corso
    then: "idle", // cosa fare all'arrivo
    speed: 0,
    dirX: 0,
    phase: 0, // fase del passo
    gait: 0, // 0 = fermo, 1 = cammina a pieno ritmo
    air: 0, // 0..1 durante i salti
    walks: 0,
    nextPoint: 3, // camminata in cui andrà a indicare un pulsante
    tempo: 1, // ritmo della camminata in corso (cambia a ogni tragitto)
    target: 0, // pulsante da indicare: 0 = Chi sono, 1 = Lavori
    pointMode: "side", // "side" (di lato) o "below" (da sotto)
    point: 0, // 0..1 quanto sta indicando
    tilt: 0,
    grabX: 0,
    grabY: 0,
    dragVX: 0,
    lastMove: 0,
    nextRaise: 0,
    raiseUntil: 0,
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const approach = (current, goal, rate, dt) => current + (goal - current) * (1 - Math.exp(-rate * dt));
  const random = (min, max) => min + Math.random() * (max - min);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Misure ---------- */
  // Posizioni nel canvas calcolate dal layout (ignorano le trasformazioni delle animazioni di entrata)
  const pageOffset = (element) => {
    let x = 0;
    let y = 0;
    for (let node = element; node; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y };
  };
  const boxOf = (element) => {
    const own = pageOffset(element);
    const origin = pageOffset(canvas);
    return { x: own.x - origin.x, y: own.y - origin.y, w: element.offsetWidth, h: element.offsetHeight };
  };
  const size = () => ({ w: guide.offsetWidth, h: guide.offsetHeight });
  const bounds = () => {
    const { w, h } = size();
    return { maxX: Math.max(0, canvas.clientWidth - w), maxY: Math.max(0, canvas.clientHeight - h) };
  };
  const clampPos = (p) => {
    const { maxX, maxY } = bounds();
    return { x: clamp(p.x, 0, maxX), y: clamp(p.y, 0, maxY) };
  };

  /* ---------- Il terreno: sommità delle lettere ---------- */
  // world.glyphs: rettangoli del disegno di ogni lettera (dal contorno reale del carattere, non dal riquadro)
  // world.islands: tratti calpestabili; per ogni punto xs (centro del personaggio) c'è ys (quota dei piedi)
  let world = { glyphs: [], islands: [], edges: [], top: 0, step: 4, reachable: new Set() };
  const measure = document.createElement("canvas").getContext("2d");

  const glyphRects = () => {
    const rects = [];
    document.querySelectorAll(".introduction .letter").forEach((letter) => {
      const cs = getComputedStyle(letter);
      // si misura il carattere come appare (il titolo è in maiuscolo via CSS)
      const raw = letter.textContent;
      const char = cs.textTransform === "uppercase" ? raw.toUpperCase() : cs.textTransform === "lowercase" ? raw.toLowerCase() : raw;
      if (!char.trim()) return;
      const fontSize = parseFloat(cs.fontSize);
      measure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = measure.measureText(char);
      const fontAscent = m.fontBoundingBoxAscent ?? fontSize * 0.8;
      const fontDescent = m.fontBoundingBoxDescent ?? fontSize * 0.2;
      const box = boxOf(letter);
      const baseline = box.y + (box.h - (fontAscent + fontDescent)) / 2 + fontAscent;
      rects.push({
        l: box.x - m.actualBoundingBoxLeft,
        r: box.x + m.actualBoundingBoxRight,
        t: baseline - m.actualBoundingBoxAscent,
        b: baseline + m.actualBoundingBoxDescent,
        line: baseline,
      });
    });
    // anche la foto e la finestra delle copertine sono appoggi
    document.querySelectorAll(".introduction .home-portrait, .introduction .home-cover:not([hidden])").forEach((photo) => {
      const box = boxOf(photo);
      if (box.w) rects.push({ l: box.x, r: box.x + box.w, t: box.y, b: box.y + box.h, line: box.y + box.h });
    });
    return rects;
  };

  // Rettangolo del corpo (senza le punte delle braccia) con l'angolo in alto a sinistra in (x, y)
  const bodyRect = (x, y) => {
    const { w, h } = size();
    return { l: x + w * 0.14, r: x + w * 0.86, t: y + h * 0.06, b: y + h - 1.5 };
  };
  const hitsGlyph = (rect) => world.glyphs.some((g) => g.l < rect.r && g.r > rect.l && g.t < rect.b && g.b > rect.t);
  const blocked = (x, y, pad = 0) => {
    const r = bodyRect(x, y);
    return hitsGlyph({ l: r.l - pad, r: r.r + pad, t: r.t - pad, b: r.b + pad });
  };

  const buildWorld = () => {
    const { w, h } = size();
    const glyphs = glyphRects();
    world = { glyphs, islands: [], edges: [], top: glyphs.length ? Math.min(...glyphs.map((g) => g.t)) : canvas.clientHeight, step: 4 };
    if (!glyphs.length || !w) return;

    // righe di testo (anche quelle create dagli a capo su mobile)
    const lines = [];
    [...glyphs]
      .sort((a, c) => a.line - c.line)
      .forEach((g) => {
        const line = lines.find((item) => Math.abs(item.base - g.line) < h * 0.25);
        if (line) line.glyphs.push(g);
        else lines.push({ base: g.line, glyphs: [g] });
      });

    const feet = w * 0.36 + world.step * 2; // base d'appoggio: piedi del disegno + margine
    const { maxX } = bounds();
    lines.forEach((line) => {
      let current = null;
      const close = () => {
        if (current && current.xs.length >= 3) world.islands.push(current);
        current = null;
      };
      for (let cx = w / 2; cx <= maxX + w / 2; cx += world.step) {
        const support = line.glyphs.filter((g) => g.l < cx + feet / 2 && g.r > cx - feet / 2);
        let fy = null;
        if (support.length) {
          fy = Math.min(...support.map((g) => g.t));
          // in piedi sulla lettera il corpo non deve toccare nessun'altra lettera
          if (fy - h < 0 || blocked(cx - w / 2, fy - h)) fy = null;
        }
        if (fy !== null && current && Math.abs(fy - current.ys[current.ys.length - 1]) > h * 0.35) close();
        if (fy === null) {
          close();
          continue;
        }
        if (!current) current = { xs: [], ys: [], open: [] };
        current.xs.push(cx);
        current.ys.push(fy);
        // "open": sopra c'è solo spazio libero, quindi ci si può arrivare (o andare via) con un salto in verticale
        const r = bodyRect(cx - w / 2, 0);
        current.open.push(!hitsGlyph({ l: r.l, r: r.r, t: 0, b: fy - 1.5 }));
      }
      close();
    });

    // Salti possibili tra un'isola e l'altra (dalle estremità, senza attraversare lettere)
    const islands = world.islands;
    world.edges = islands.map(() => []);
    islands.forEach((a, i) => {
      islands.forEach((b, j) => {
        if (i === j) return;
        const options = [];
        [0, a.xs.length - 1].forEach((ai) =>
          [0, b.xs.length - 1].forEach((bi) => {
            const dist = Math.hypot(a.xs[ai] - b.xs[bi], a.ys[ai] - b.ys[bi]);
            if (dist <= w * 4) options.push({ from: ai, to: bi, dist });
          }),
        );
        options.sort((p, q) => p.dist - q.dist);
        for (const option of options) {
          const height = hopArc(a.xs[option.from], a.ys[option.from], b.xs[option.to], b.ys[option.to]);
          if (height !== null) {
            world.edges[i][j] = { from: option.from, to: option.to, height };
            break;
          }
        }
      });
    });
    world.reachable = reachable();
  };

  // Isole raggiungibili partendo dallo spazio libero (le "buche" chiuse da altre lettere sono escluse)
  const reachable = () => {
    const seen = new Set();
    const queue = [];
    world.islands.forEach((island, i) => {
      if (island.open.some(Boolean)) {
        seen.add(i);
        queue.push(i);
      }
    });
    while (queue.length) {
      const i = queue.shift();
      world.edges[i].forEach((edge, j) => {
        if (edge && !seen.has(j) && world.edges[j][i]) {
          seen.add(j);
          queue.push(j);
        }
      });
    }
    return seen;
  };

  // Altezza di un salto tra due punti d'appoggio (centro, piedi) che non attraversa lettere; null se impossibile
  const hopArc = (ax, ay, bx, by) => {
    const { w, h } = size();
    const base = Math.max(h * 0.4, ay - by + h * 0.35);
    for (const k of [1, 1.6, 2.4]) {
      const height = base * k;
      let ok = true;
      // stessa traiettoria del salto animato, controllata fitta e con un piccolo margine
      for (let t = 0.02; t <= 0.98 && ok; t += 0.02) {
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const fy = lerp(ay, by, e) - height * 4 * e * (1 - e);
        const x = lerp(ax, bx, e) - w / 2;
        const nearEnds = t < 0.12 || t > 0.88; // vicino ai piedi d'appoggio il margine sotto non serve
        if (fy - h < 0 || blocked(x, fy - h - (nearEnds ? 0 : 4), nearEnds ? 0 : 4)) ok = false;
      }
      if (ok) return height;
    }
    return null;
  };

  // Quota libera sopra le lettere in una colonna (angolo in alto a sinistra)
  const freeYAt = (x) => {
    const { h } = size();
    const r = bodyRect(x, 0);
    const above = world.glyphs.filter((g) => g.l < r.r && g.r > r.l).map((g) => g.t);
    const top = above.length ? Math.min(...above) : world.top;
    return clamp(top - h * 1.45, 0, bounds().maxY);
  };

  /* ---------- Pulsanti ---------- */
  const touchesButton = (p, b, m) => {
    const { w, h } = size();
    return p.x < b.x + b.w + m && p.x + w > b.x - m && p.y < b.y + b.h + m && p.y + h > b.y - m;
  };
  // Punto più vicino che non copre i pulsanti
  const awayFromButtons = (start) => {
    const m = size().w * 0.18;
    let p = clampPos(start);
    for (let pass = 0; pass < 2; pass += 1) {
      buttons.forEach((button) => {
        const b = boxOf(button);
        if (!touchesButton(p, b, m)) return;
        const { w, h } = size();
        const options = [
          { x: b.x - m - w, y: p.y },
          { x: b.x + b.w + m, y: p.y },
          { x: p.x, y: b.y - m - h },
          { x: p.x, y: b.y + b.h + m },
        ]
          .map(clampPos)
          .filter((option) => !touchesButton(option, b, m))
          .sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y));
        if (options.length) p = options[0];
      });
    }
    return p;
  };

  // Posti da cui indicare un pulsante: di lato (se c'è spazio sulla riga) e da sotto (se non tocca le lettere)
  const spotsFor = (index) => {
    const button = boxOf(buttons[index]);
    const other = boxOf(buttons[1 - index]);
    const { w, h } = size();
    const spots = [];
    const gap = w * GUIDE_SETTINGS.gap;
    const onLeft = button.x < other.x;
    const sameRow = Math.abs(button.y - other.y) < button.h / 2;
    const sideX = onLeft ? button.x + button.w + gap : button.x - gap - w;
    const fits = onLeft ? sideX + w + gap <= other.x : sideX - gap >= other.x + other.w;
    if (sameRow && fits) spots.push({ mode: "side", p: clampPos({ x: sideX, y: button.y + (button.h - h) / 2 }) });
    // da sotto: centrato sotto il pulsante (spostato verso l'interno della pagina se serve)
    const below = clampPos({ x: button.x + button.w / 2 - w / 2, y: button.y + button.h + h * 0.3 });
    const otherBox = boxOf(buttons[1 - index]);
    if (!touchesButton(below, otherBox, w * 0.1) && !blocked(below.x, below.y)) spots.push({ mode: "below", p: below });
    if (!spots.length) {
      const fallback = awayFromButtons({ x: button.x + button.w * 0.5 - w / 2, y: button.y + button.h + h * 0.35 });
      spots.push({ mode: "below", p: fallback });
    }
    return spots;
  };

  // Posizione di riferimento: accanto a "Chi sono" (di lato se c'è spazio, altrimenti sotto)
  const home = () => {
    const spots = spotsFor(0);
    return spots.find((spot) => spot.mode === "side") || spots[0];
  };

  /* ---------- Braccia ---------- */
  // Rotazione (gradi) che porta il braccio a puntare verso il punto indicato
  const aimAngle = (arm, aim) => {
    const scale = size().w / VIEW.w;
    const px = state.x + (arm.pivot[0] - VIEW.x) * scale;
    const py = state.y + (arm.pivot[1] - VIEW.y) * scale;
    let delta = Math.atan2(aim.y - py, aim.x - px) - arm.rest;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return clamp((delta * 180) / Math.PI, -GUIDE_SETTINGS.armLimit, GUIDE_SETTINGS.armLimit);
  };

  // Riduce la rotazione finché la mano resta fuori dai pulsanti (non copre mai il testo)
  const keepOffButtons = (arm, angle) => {
    const scale = size().w / VIEW.w;
    const boxes = buttons.map(boxOf);
    const reach = (deg, length) => {
      const a = arm.rest + (deg * Math.PI) / 180;
      return {
        x: state.x + (arm.pivot[0] - VIEW.x + Math.cos(a) * length) * scale,
        y: state.y + (arm.pivot[1] - VIEW.y + Math.sin(a) * length) * scale,
      };
    };
    const m = 95 * scale + 4; // metà dello spessore del braccio + un piccolo margine
    const inside = (p) => boxes.some((b) => p.x > b.x - m && p.x < b.x + b.w + m && p.y > b.y - m && p.y < b.y + b.h + m);
    let deg = angle;
    while (Math.abs(deg) > 0 && [500, 380, 260].some((length) => inside(reach(deg, length)))) {
      deg -= Math.sign(deg) * Math.min(3, Math.abs(deg));
    }
    return deg;
  };

  /* ---------- Percorsi ---------- */
  // Tratti: "walk" (spazio libero, in linea retta), "surface" (sulla sommità delle lettere), "hop" (salto)
  const islandPoint = (island, idx) => {
    const { w, h } = size();
    return { x: island.xs[idx] - w / 2, y: island.ys[idx] - h };
  };
  const nearestIdx = (island, cx, onlyOpen) => {
    let best = null;
    island.xs.forEach((x, i) => {
      if (onlyOpen && !island.open[i]) return;
      if (best === null || Math.abs(x - cx) < Math.abs(island.xs[best] - cx)) best = i;
    });
    return best;
  };
  const abovePoint = (island, idx) => {
    const p = islandPoint(island, idx);
    return { x: p.x, y: Math.min(p.y - size().h * 0.6, freeYAt(p.x)) };
  };

  // Nello spazio libero: in linea retta, oppure passando più in alto se in mezzo ci sono lettere
  const freePath = (from, to) => {
    const clear = (a, b) => {
      for (let t = 0; t <= 1; t += 0.08) if (blocked(lerp(a.x, b.x, t), lerp(a.y, b.y, t))) return false;
      return true;
    };
    if (clear(from, to)) return [{ type: "walk", x: to.x, y: to.y }];
    const up = clamp(world.top - size().h * 1.5, 0, bounds().maxY);
    return [
      { type: "walk", x: from.x, y: Math.min(from.y, up) },
      { type: "walk", x: to.x, y: Math.min(to.y, up) },
      { type: "walk", x: to.x, y: to.y },
    ];
  };

  // Ricerca del percorso: nodi = spazio libero (-1) e isole di lettere
  const route = (start, goal) => {
    const islands = world.islands;
    const next = (node) => {
      if (node === -1) return islands.map((island, i) => (island.open.some(Boolean) ? i : null)).filter((i) => i !== null);
      const list = islands.map((_, j) => (world.edges[node][j] ? j : null)).filter((j) => j !== null);
      if (islands[node].open.some(Boolean)) list.push(-1);
      return list;
    };
    const previous = new Map([[start, null]]);
    const queue = [start];
    while (queue.length) {
      const node = queue.shift();
      if (node === goal) break;
      next(node).forEach((n) => {
        if (!previous.has(n)) {
          previous.set(n, node);
          queue.push(n);
        }
      });
    }
    if (!previous.has(goal)) return null;
    const path = [];
    for (let node = goal; node !== null; node = previous.get(node)) path.unshift(node);
    return path;
  };

  // goal: { free: {x, y} } oppure { island, idx }
  const plan = (goal) => {
    const { w } = size();
    const start = state.on ? state.on.island : -1;
    const end = goal.free ? -1 : goal.island;
    const path = route(start, end);
    if (!path) return null;
    const segs = [];
    let idx = state.on ? state.on.idx : null;
    let free = state.on ? null : { x: state.x, y: state.y };
    for (let k = 1; k < path.length; k += 1) {
      const a = path[k - 1];
      const b = path[k];
      if (a === -1) {
        // dallo spazio libero salta giù sulle lettere
        const island = world.islands[b];
        let wanted = b === end ? island.xs[goal.idx] : free.x + w / 2;
        // spesso atterra un po' più in là e raggiunge la meta camminando sulle lettere
        if (b === end && Math.random() < 0.7) wanted += (Math.random() < 0.5 ? -1 : 1) * w * random(1.2, 4);
        const land = nearestIdx(island, wanted, true);
        segs.push(...freePath(free, abovePoint(island, land)));
        segs.push({ type: "hop", island: b, idx: land, height: size().h * 0.2 });
        idx = land;
        free = null;
      } else if (b === -1) {
        // dalle lettere salta su nello spazio libero
        const island = world.islands[a];
        const exit = nearestIdx(island, island.xs[idx], true);
        segs.push({ type: "surface", island: a, idx: exit });
        free = abovePoint(island, exit);
        segs.push({ type: "hop", free: { ...free }, height: size().h * 0.35 });
        idx = null;
      } else {
        const edge = world.edges[a][b];
        segs.push({ type: "surface", island: a, idx: edge.from });
        segs.push({ type: "hop", island: b, idx: edge.to, height: edge.height });
        idx = edge.to;
      }
    }
    if (goal.free) segs.push(...freePath(free, goal.free));
    else segs.push({ type: "surface", island: goal.island, idx: goal.idx });
    return segs;
  };

  /* ---------- Stati ---------- */
  const arrive = (now) => {
    state.seg = null;
    if (state.then === "point") {
      state.mode = "point";
      state.until = now + GUIDE_SETTINGS.pointTime;
    } else {
      state.mode = "idle";
      const long = Math.random() < 0.15 ? 2 : 1;
      state.until = now + random(GUIDE_SETTINGS.pauseMin, GUIDE_SETTINGS.pauseMax) * long * (compactQuery.matches ? 1.5 : 1);
    }
  };

  const beginNext = (now) => {
    const seg = state.queue.shift();
    if (!seg) {
      arrive(now);
      return;
    }
    if (seg.type === "plan") {
      const segs = plan(seg.goal);
      state.queue = segs ? [...segs, ...state.queue] : state.queue;
      beginNext(now);
      return;
    }
    if (seg.type === "wait") {
      seg.left = seg.duration;
      state.dirX = -state.dirX || 1; // si volta a guardare dall'altra parte
    }
    if (seg.type === "hop") {
      const target = seg.free || islandPoint(world.islands[seg.island], seg.idx);
      const { w } = size();
      seg.from = { x: state.x, y: state.y };
      seg.to = target;
      seg.t = 0;
      seg.duration = 0.42 + Math.hypot(target.x - state.x, target.y - state.y) / (w * 2.8);
      state.on = null;
    }
    state.seg = seg;
  };

  // Rende ogni tragitto diverso: ritmo casuale e, a volte, una sosta a metà di un tratto lungo
  const vary = (segs) => {
    const { w } = size();
    const out = [];
    segs.forEach((seg) => {
      if (seg.type === "surface" && Math.random() < 0.35) {
        const island = world.islands[seg.island];
        const from = state.on && state.on.island === seg.island ? state.on.idx : null;
        if (from !== null && Math.abs(island.xs[seg.idx] - island.xs[from]) > w * 1.5) {
          const mid = Math.round(lerp(from, seg.idx, random(0.3, 0.7)));
          out.push({ type: "surface", island: seg.island, idx: mid }, { type: "wait", duration: random(0.4, 1.6) });
        }
      }
      out.push(seg);
    });
    return out;
  };

  const follow = (segs, then, mode) => {
    if (!segs) return false;
    state.tempo = random(0.65, 1.25);
    segs = vary(segs);
    state.queue = segs;
    state.then = then;
    state.mode = mode;
    state.seg = null;
    beginNext(performance.now());
    return true;
  };

  const pickIsland = () => {
    const usable = [...world.reachable];
    if (!usable.length) return null;
    const total = usable.reduce((sum, i) => sum + world.islands[i].xs.length, 0);
    let r = Math.random() * total;
    for (const i of usable) {
      r -= world.islands[i].xs.length;
      if (r <= 0) return { island: i, idx: Math.floor(Math.random() * world.islands[i].xs.length) };
    }
    return { island: usable[0], idx: 0 };
  };

  const randomFreeSpot = () => {
    const { maxX } = bounds();
    const { h } = size();
    const navBottom = Math.max(...buttons.map((b) => { const box = boxOf(b); return box.y + box.h; }));
    for (let i = 0; i < 8; i += 1) {
      const x = random(0, maxX);
      const p = awayFromButtons({ x, y: random(Math.min(navBottom + h * 0.2, freeYAt(x)), freeYAt(x)) });
      if (!blocked(p.x, p.y)) return p;
    }
    return null;
  };

  // Sceglie cosa fare dopo una sosta: a volte indica un pulsante, altrimenti esplora lettere e spazio libero
  const decide = (now) => {
    state.walks += 1;
    if (state.walks >= state.nextPoint) {
      const [minEvery, maxEvery] = GUIDE_SETTINGS.pointEvery;
      state.nextPoint = state.walks + minEvery + Math.floor(Math.random() * (maxEvery - minEvery + 1));
      state.target = 1 - state.target;
      const spots = spotsFor(state.target);
      // alterna le due modalità, senza ripetere sempre la stessa
      const spot =
        spots.length > 1 && Math.random() < 0.65 ? spots.find((s) => s.mode !== state.pointMode) : spots[Math.floor(Math.random() * spots.length)];
      if (follow(plan({ free: spot.p }), "point", "walk")) {
        state.pointMode = spot.mode;
        return;
      }
    }
    for (let i = 0; i < 6; i += 1) {
      // a volte resta sulle stesse lettere e fa solo qualche passo avanti o indietro
      if (state.on && Math.random() < 0.6) {
        const island = world.islands[state.on.island];
        const reach = Math.round((size().w * random(0.6, 3)) / world.step) * (Math.random() < 0.5 ? -1 : 1);
        const idx = clamp(state.on.idx + reach, 0, island.xs.length - 1);
        if (idx !== state.on.idx && follow(plan({ island: state.on.island, idx }), "idle", "walk")) return;
      }
      const onLetters = Math.random() < GUIDE_SETTINGS.surfaceChance ? pickIsland() : null;
      const freeSpot = onLetters ? null : randomFreeSpot();
      const goal = onLetters || (freeSpot && { free: freeSpot });
      if (goal && follow(plan(goal), "idle", "walk")) return;
    }
    state.mode = "idle";
    state.until = now + 1500;
  };

  /* ---------- Animazione ---------- */
  const written = new Map();
  const write = (element, key, value) => {
    if (written.get(element) === value) return;
    written.set(element, value);
    if (key === "style") element.style.transform = value;
    else element.setAttribute(key, value);
  };
  const f = (n) => Math.round(n * 10) / 10;

  let rafId = 0;
  let last = 0;
  const requestFrame = () => {
    if (!rafId && state.started) rafId = window.requestAnimationFrame(frame);
  };

  // Avanza il tratto in corso; restituisce la velocità di camminata (px/s)
  const advance = (seg, dt, now, compact) => {
    const { w } = size();
    const top = w * (compact ? GUIDE_SETTINGS.walkSpeedCompact : GUIDE_SETTINGS.walkSpeed) * state.tempo;
    if (seg.type === "wait") {
      // breve sosta lungo il tragitto: si guarda intorno
      seg.left -= dt;
      state.speed = approach(state.speed, 0, 8, dt);
      if (seg.left <= 0) beginNext(now);
      return 0;
    }
    if (seg.type === "hop") {
      seg.t = Math.min(1, seg.t + dt / seg.duration);
      const e = seg.t < 0.5 ? 2 * seg.t * seg.t : 1 - Math.pow(-2 * seg.t + 2, 2) / 2;
      state.x = lerp(seg.from.x, seg.to.x, e);
      state.y = lerp(seg.from.y, seg.to.y, e) - seg.height * 4 * e * (1 - e);
      state.dirX = Math.sign(seg.to.x - seg.from.x);
      if (seg.t >= 1) {
        state.on = seg.free ? null : { island: seg.island, idx: seg.idx };
        beginNext(now);
      }
      return 0;
    }
    if (seg.type === "surface") {
      // cammina sulla sommità delle lettere: la quota dei piedi segue il profilo
      const island = world.islands[seg.island];
      const goalX = island.xs[seg.idx] - w / 2;
      const dx = goalX - state.x;
      const distance = Math.abs(dx);
      state.speed = approach(state.speed, top * clamp(distance / (w * 0.6) + 0.12, 0, 1), 3.5, dt);
      const step = Math.min(distance, state.speed * dt);
      state.x += Math.sign(dx) * step;
      state.dirX = Math.sign(dx) || state.dirX;
      state.phase += step / (w * GUIDE_SETTINGS.stride);
      const fi = clamp((state.x + w / 2 - island.xs[0]) / world.step, 0, island.xs.length - 1);
      const i0 = Math.floor(fi);
      // quota più alta tra i due campioni vicini: i piedi restano sempre sopra il bordo della lettera
      const fy = Math.min(island.ys[i0], island.ys[Math.min(i0 + 1, island.ys.length - 1)]);
      // sale subito, scende in modo morbido: non entra mai nella lettera
      state.y = Math.min(approach(state.y, fy - size().h, 14, dt), fy - size().h);
      state.on = { island: seg.island, idx: Math.round(fi) };
      if (distance <= 0.75) {
        state.x = goalX;
        state.y = island.ys[seg.idx] - size().h;
        state.on = { island: seg.island, idx: seg.idx };
        beginNext(now);
      }
      return state.speed;
    }
    // spazio libero
    const dx = seg.x - state.x;
    const dy = seg.y - state.y;
    const distance = Math.hypot(dx, dy);
    state.speed = approach(state.speed, top * clamp(distance / (w * 0.6) + 0.12, 0, 1), 3.5, dt);
    const step = Math.min(distance, state.speed * dt);
    if (distance > 0.5) {
      state.x += (dx / distance) * step;
      state.y += (dy / distance) * step;
      state.dirX = dx / distance;
      state.phase += step / (w * GUIDE_SETTINGS.stride);
    }
    if (distance <= 0.75) {
      state.x = seg.x;
      state.y = seg.y;
      beginNext(now);
    }
    return state.speed;
  };

  function frame(now) {
    rafId = 0;
    const still = reducedMotion.matches;
    const compact = compactQuery.matches;
    const dt = last && now - last < 200 ? (now - last) / 1000 : 1 / 60;
    last = now;
    const t = now / 1000;
    const { w, h } = size();
    const ease = (current, goal, rate) => (still ? goal : approach(current, goal, rate, dt));

    // 1. Spostamento: solo il percorso in corso (o il trascinamento) cambia la posizione
    let walkSpeed = 0;
    if (state.mode === "drag") {
      state.dragVX = approach(state.dragVX, 0, 6, dt);
    } else if (state.seg) {
      walkSpeed = advance(state.seg, dt, now, compact);
    } else {
      state.speed = approach(state.speed, 0, 6, dt);
      if (!still && (state.mode === "idle" || state.mode === "point") && now > state.until) decide(now);
    }

    const hopping = state.seg && state.seg.type === "hop";
    state.air = ease(state.air, hopping ? 1 : 0, 10);
    state.gait = ease(state.gait, state.seg && !hopping ? clamp(walkSpeed / (w * 0.5), 0, 1) : 0, 6);
    const stepWave = Math.sin(state.phase * Math.PI); // un passo ogni mezzo ciclo
    state.point = ease(state.point, state.mode === "point" ? 1 : 0, 3);
    const lively = still ? 0 : compact ? 0.6 : 1;

    // Indicazione: gesti a impulsi (due scosse ravvicinate, poi una pausa) per attirare l'attenzione
    const pulse = Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.6)), 2) * lively;
    const shake = Math.sin(t * 17) * pulse;

    // 2. Braccia
    const b = boxOf(buttons[state.target]);
    const aim = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const near = aim.x < state.x + w / 2 ? ARMS.l : ARMS.r;
    const far = near === ARMS.l ? ARMS.r : ARMS.l;
    const below = state.pointMode === "below";
    let wantNear;
    let wantFar;
    if (state.mode === "drag") {
      // scalcia un po' mentre è sollevato
      wantNear = near.out * (22 + Math.sin(t * 11) * 8 * lively);
      wantFar = far.out * (22 + Math.sin(t * 11 + 1.6) * 8 * lively);
    } else {
      // camminata: braccia alternate a ritmo dei passi; salto: braccia in alto; inattivo: leggera oscillazione
      const swing = stepWave * 24 * state.gait;
      const idleL = Math.sin(t * 1.3) * 5 * lively * (1 - state.gait);
      const idleR = Math.sin(t * 1.3 + 2.1) * 5 * lively * (1 - state.gait);
      const base = {
        l: (swing + idleL) * (1 - state.air) + ARMS.l.out * 26 * state.air,
        r: (swing + idleR) * (1 - state.air) + ARMS.r.out * 26 * state.air,
      };
      const side = (arm) => (arm === ARMS.l ? "l" : "r");
      // braccio verso il pulsante: lo punta e lo "scuote"; da sotto lo puntano entrambe le braccia
      // da sotto le braccia restano alzate: possono ruotare poco verso il corpo, così sporgono verso l'alto
      const upward = (arm, deg) => (below ? (arm.out > 0 ? Math.max(deg, -14) : Math.min(deg, 14)) : deg);
      const pointNear = keepOffButtons(near, upward(near, aimAngle(near, aim)) + shake * 20);
      const pointFar = below
        ? keepOffButtons(far, upward(far, aimAngle(far, aim)) + far.out * 10 - shake * 20)
        : far.out * (26 + Math.abs(shake) * 22) + Math.sin(t * 1.6) * 5 * lively;
      wantNear = base[side(near)] * (1 - state.point) + pointNear * state.point;
      wantFar = base[side(far)] * (1 - state.point) + pointFar * state.point;
    }
    near.angle = ease(near.angle, wantNear, 9);
    far.angle = ease(far.angle, wantFar, 9);

    // 3. Sopracciglia (coordinate con le braccia)
    if (!still && state.mode === "idle" && now > state.nextRaise) {
      state.raiseUntil = now + 300;
      state.nextRaise = now + (compact ? 4500 : 2600) + Math.random() * 3000;
    }
    const raise = now < state.raiseUntil ? -16 : 0;
    Object.values(BROWS).forEach((brow) => {
      const isNear = (brow === BROWS.l) === (near === ARMS.l);
      let y = ((isNear || below ? -28 : 0) - pulse * 24) * state.point;
      y += -(6 + Math.abs(stepWave) * 6) * state.gait - 22 * state.air + raise;
      let r = ((isNear ? 10 : -4) + pulse * 6) * brow.outer * state.point + state.dirX * 5 * state.gait;
      if (state.mode === "drag") {
        y = -30;
        r = 9 * brow.outer;
      }
      brow.y = ease(brow.y, y, 12);
      brow.r = ease(brow.r, r, 12);
    });

    // 4. Corpo: oscilla a ogni passo e si inclina nella direzione di marcia; saltella quando indica
    const toward = Math.sign(aim.x - (state.x + w / 2));
    let tilt =
      (stepWave * 4 + state.dirX * 4) * state.gait +
      state.dirX * 5 * state.air +
      (below ? Math.sin(t * 9) * 3 * pulse : toward * (6 + pulse * 4)) * state.point;
    if (state.mode === "drag") tilt = clamp(state.dragVX * 0.012, -10, 10);
    state.tilt = ease(state.tilt, still ? 0 : tilt, 8);
    const bob = still
      ? 0
      : -Math.abs(stepWave) * h * (state.on ? 0.025 : 0.07) * state.gait -
        Math.abs(Math.sin(t * 8)) * h * 0.09 * pulse * state.point -
        Math.abs(Math.sin(t * 2)) * h * 0.01 * lively * (1 - state.gait);
    // inclinandosi un angolo dei piedi scenderebbe: si alza di quel tanto, così resta appoggiato sopra la lettera
    const lift = w * 0.17 * Math.abs(Math.sin((state.tilt * Math.PI) / 180));

    // Quando passa sopra un pulsante lascia passare i clic
    const passing = state.mode !== "drag" && clickables.some((button) => touchesButton(state, boxOf(button), 2));
    guide.classList.toggle("is-passing", passing);

    write(guide, "style", `translate3d(${f(state.x)}px, ${f(state.y + bob - lift)}px, 0) rotate(${f(state.tilt)}deg)`);
    Object.values(ARMS).forEach((arm) =>
      arm.els.forEach((el) => write(el, "transform", `rotate(${f(arm.angle)} ${arm.pivot.join(" ")})`)),
    );
    Object.values(BROWS).forEach((brow) =>
      brow.els.forEach((el) =>
        write(el, "transform", `translate(0 ${f(brow.y)}) rotate(${f(brow.r)} ${brow.pivot.join(" ")})`),
      ),
    );

    if (!still || state.mode === "drag") requestFrame();
  }

  /* ---------- Trascinamento (mouse e touch): si sposta l'intero personaggio ---------- */
  const canvasPoint = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left - canvas.clientLeft, y: event.clientY - rect.top - canvas.clientTop };
  };

  // Dove "atterra" dopo il rilascio: sulle lettere se ha i piedi vicino alla loro sommità,
  // nello spazio libero se da lì può tornare senza attraversare lettere,
  // altrimenti (lasciato dentro il testo o in una "buca") esce con un salto verso il punto valido più vicino
  const landingAfterDrop = (goal) => {
    const { w, h } = size();
    const cx = state.x + w / 2;
    const feet = state.y + h;
    let nearest = null;
    for (const i of world.reachable) {
      const island = world.islands[i];
      const idx = nearestIdx(island, cx, false);
      const onTop = Math.abs(island.xs[idx] - cx) <= world.step && feet <= island.ys[idx] + 2 && island.ys[idx] - feet < h * 0.8;
      if (onTop) return [{ type: "hop", island: i, idx, height: h * 0.15 }];
      const d = Math.hypot(island.xs[idx] - cx, island.ys[idx] - feet);
      if (!nearest || d < nearest.d) nearest = { island: i, idx, d };
    }
    const touching = buttons.some((button) => touchesButton(state, boxOf(button), 2));
    const straight = freePath({ x: state.x, y: state.y }, goal);
    if (!touching && !blocked(state.x, state.y) && straight.length === 1) return [];
    const free = awayFromButtons({ x: state.x, y: freeYAt(state.x) });
    const freeDistance = Math.hypot(free.x - state.x, free.y - state.y);
    if (nearest && nearest.d < freeDistance) return [{ type: "hop", island: nearest.island, idx: nearest.idx, height: h * 0.6 }];
    return [{ type: "hop", free, height: h * 0.6 }];
  };

  let activePointer = null;

  const onMove = (event) => {
    if (event.pointerId !== activePointer) return;
    event.preventDefault();
    const p = canvasPoint(event);
    const next = clampPos({ x: p.x - state.grabX, y: p.y - state.grabY });
    const now = performance.now();
    const dt = Math.max((now - state.lastMove) / 1000, 0.008);
    state.dragVX = state.dragVX * 0.6 + ((next.x - state.x) / dt) * 0.4;
    state.x = next.x;
    state.y = next.y;
    state.lastMove = now;
    requestFrame();
  };

  const onUp = (event) => {
    if (event.pointerId !== activePointer) return;
    activePointer = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    guide.classList.remove("is-dragging");
    state.target = 0;
    const spot = home();
    state.pointMode = spot.mode;
    if (reducedMotion.matches) {
      // movimento ridotto: torna subito al suo posto, senza camminare
      state.x = spot.p.x;
      state.y = spot.p.y;
      state.mode = "point";
      requestFrame();
      return;
    }
    // Atterra, poi torna camminando (e saltando tra le lettere) alla posizione di riferimento
    state.on = null;
    follow([...landingAfterDrop(spot.p), { type: "plan", goal: { free: spot.p } }], "point", "return");
    requestFrame();
  };

  guide.addEventListener("pointerdown", (event) => {
    if (!state.started || activePointer !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    const p = canvasPoint(event);
    activePointer = event.pointerId;
    state.mode = "drag";
    state.seg = null;
    state.queue = [];
    state.on = null;
    state.grabX = p.x - state.x;
    state.grabY = p.y - state.y;
    state.dragVX = 0;
    state.lastMove = performance.now();
    guide.classList.add("is-dragging");
    // Ascolto sulla finestra: il trascinamento continua anche se il puntatore esce dal disegno
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    requestFrame();
  });

  // Cambi di dimensione (finestra, caratteri caricati): ricalcola il terreno e riparte dalla posizione di riferimento
  const relayout = () => {
    if (!state.started) return;
    const height = buttons[0].offsetHeight * GUIDE_SETTINGS.scale; // alto quanto i riquadri dei pulsanti, ingrandito di GUIDE_SETTINGS.scale
    if (height) guide.style.height = `${height}px`;
    buildWorld();
    if (state.mode === "drag") return;
    const spot = home();
    state.x = spot.p.x;
    state.y = spot.p.y;
    state.on = null;
    state.seg = null;
    state.queue = [];
    state.target = 0;
    state.pointMode = spot.mode;
    state.mode = "point";
    state.until = performance.now() + GUIDE_SETTINGS.pointTime;
    requestFrame();
  };
  let relayoutTimer = 0;
  const scheduleRelayout = () => {
    window.clearTimeout(relayoutTimer);
    relayoutTimer = window.setTimeout(relayout, 150);
  };
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(scheduleRelayout);
    [canvas, ...clickables].forEach((element) => observer.observe(element));
  } else {
    window.addEventListener("resize", scheduleRelayout);
  }
  reducedMotion.addEventListener?.("change", requestFrame);

  // Compare insieme alla Home, dopo il caricamento, accanto a "Chi sono"
  const start = () => {
    if (state.started) return;
    state.started = true;
    relayout();
    state.nextRaise = performance.now() + 2500;
    guide.classList.add("is-ready");
  };
  const whenHomeReady = () => {
    if (document.body.classList.contains("home-ready")) {
      start();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!document.body.classList.contains("home-ready")) return;
      observer.disconnect();
      start();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  };
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((resolve) => window.setTimeout(resolve, 800))]).then(whenHomeReady);
});

/* ==========================================================================
   HOME — ICONA CHE SI AGITA (index.html, .home-icon)
   Al passaggio del mouse (o al tocco) l'icona fa gli stessi gesti del personaggio quando indica un pulsante:
   due scosse ravvicinate delle braccia, sopracciglia alzate, saltello e oscillazione, poi una breve pausa.
   Quando il mouse esce torna ferma con dolcezza. Con "riduci movimento" non si muove.
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const svg = document.querySelector(".home-icon svg");
  const figure = svg && svg.querySelector(".home-icon-body");
  if (!figure) return;

  const ICON_SETTINGS = {
    arms: 24, // quanto si aprono le braccia (gradi)
    shake: 20, // ampiezza delle scosse (gradi)
    jump: 74, // altezza del saltello, in unità del disegno (alto 818)
    tilt: 4, // oscillazione del corpo (gradi)
    tapTime: 2400, // durata dopo un tocco (ms)
  };
  // Perni nelle unità del viewBox, gli stessi del personaggio
  const parts = (name) => svg.querySelectorAll(`.guide-${name}`);
  const ARMS = [
    { els: parts("arm-l"), pivot: "214 530", out: -1 },
    { els: parts("arm-r"), pivot: "985 530", out: 1 },
  ];
  const BROWS = [
    { els: parts("brow-l"), pivot: "456 267", outer: 1 },
    { els: parts("brow-r"), pivot: "743 267", outer: -1 },
  ];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let active = false;
  let amount = 0; // 0 = ferma, 1 = si agita del tutto
  let time = 0; // secondi dall'inizio dei gesti
  let last = 0;
  let rafId = 0;
  let tapTimer = 0;

  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    amount += ((active ? 1 : 0) - amount) * (1 - Math.exp(-9 * dt));
    if (!active && amount < 0.004) {
      amount = 0;
      rafId = 0;
      [figure, ...[...ARMS, ...BROWS].flatMap((part) => [...part.els])].forEach((el) => el.removeAttribute("transform"));
      return;
    }

    const pulse = Math.max(0, Math.sin(time * Math.PI * 1.6)) ** 2;
    const shake = Math.sin(time * 17) * pulse;
    const set = (els, value) => els.forEach((el) => el.setAttribute("transform", value));
    ARMS.forEach(({ els, pivot, out }) =>
      set(els, `rotate(${((out * ICON_SETTINGS.arms + shake * ICON_SETTINGS.shake) * amount).toFixed(2)} ${pivot})`),
    );
    BROWS.forEach(({ els, pivot, outer }) =>
      set(els, `translate(0 ${((-28 - pulse * 24) * amount).toFixed(2)}) rotate(${((10 + pulse * 6) * outer * amount).toFixed(2)} ${pivot})`),
    );
    const jump = -Math.abs(Math.sin(time * 8)) * ICON_SETTINGS.jump * pulse * amount;
    const tilt = Math.sin(time * 9) * ICON_SETTINGS.tilt * pulse * amount;
    figure.setAttribute("transform", `translate(0 ${jump.toFixed(2)}) rotate(${tilt.toFixed(2)} 600 778)`);
    rafId = requestAnimationFrame(frame);
  };

  const start = () => {
    window.clearTimeout(tapTimer);
    if (reducedMotion.matches) return;
    active = true;
    if (rafId) return;
    time = 0;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  };
  const stop = () => {
    active = false;
  };

  svg.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") start();
  });
  svg.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") stop();
  });
  // Telefoni e tablet: non c'è l'hover, si agita per un momento quando la si tocca
  svg.addEventListener("click", (event) => {
    if (event.pointerType !== "touch") return;
    start();
    tapTimer = window.setTimeout(stop, ICON_SETTINGS.tapTime);
  });
});

/* ==========================================================================
   CMS PRIVATO
   Solo chi ha effettuato l'accesso da admin.html ha un token in questo browser:
   in quel caso si caricano gli strumenti di modifica. I visitatori non scaricano nulla.
   ========================================================================== */
(() => {
  let hasToken = false;
  try {
    hasToken = Boolean(sessionStorage.getItem("cms-token") || localStorage.getItem("cms-token"));
  } catch (error) {
    hasToken = false;
  }
  if (!hasToken) return;

  const load = () => {
    // pagine progetto e pagine del sito modificabili (<body data-cms>: Home, Chi sono, Lavori, Contatti)
    if (!document.body.classList.contains("project-page") && !document.body.dataset.cms) return;
    // non nelle schede dei progetti aperte sopra Lavori: si modifica dalla pagina del progetto
    if (document.documentElement.classList.contains("is-sheet")) return;
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "css/cms.css";
    document.head.appendChild(style);
    // prima le funzioni condivise, poi l'editor (in quest'ordine)
    ["js/cms-core.js", "js/cms.js"].forEach((src) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      document.body.appendChild(script);
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();

/* ==========================================================================
   TITOLI A TUTTA LARGHEZZA E COPERTINA ACCANTO AL TITOLO (pagine interne, non la home)
   Progetti: tutti i titoli hanno la stessa dimensione (--title-fit in style.css), ridotta solo se una parola
   non starebbe nella riga; al centro della loro colonna.
   Lavori, Contatti, Curriculum: dimensione --header-fit, tra due filetti (style.css).
   Stile in style.css, sezione "TITOLI GRANDI".
   L'HTML non cambia (solo classi e stili aggiunti dallo script). Anche nel CMS il layout resta questo:
   quando il CMS riscrive il titolo, le misure si rifanno sul testo nuovo.
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;
  if (body.classList.contains("home-page")) return;
  const title = document.querySelector(".landing-content .works-title");
  if (!title) return;

  const isWord = (el) => /[\p{L}\p{N}]/u.test(el.textContent);
  const header = title.closest(".project-header");

  // Riquadri delle parole del titolo: le parole animate (.works-reveal-word) oppure, se il CMS ha riscritto
  // il titolo con testo semplice, le parole misurate direttamente nel testo
  const wordBoxes = () => {
    const spans = [...title.querySelectorAll(".works-reveal-word")];
    if (spans.length) return spans.map((el) => el.getBoundingClientRect());
    const boxes = [];
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const match of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        boxes.push(range.getBoundingClientRect());
      }
    }
    return boxes;
  };
  // Zoom dell'anteprima (il CMS mostra la pagina rimpicciolita): le misure a schermo vanno divise per questo
  const zoom = () => {
    const width = title.offsetWidth;
    return width ? title.getBoundingClientRect().width / width || 1 : 1;
  };
  const countWords = () => (title.textContent.match(/[\p{L}\p{N}]+/gu) || []).length;

  // Titolo riscritto dal CMS (testo semplice): anche qui il trattino resta attaccato alla parola prima
  const glueDashes = () => {
    if (title.querySelector(".works-reveal-word")) return;
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement.closest(".title-keep")) nodes.push(node);
    }
    nodes.forEach((node) => {
      const match = /(\S+)\s+([–—-])(?=\s|$)/u.exec(node.textContent);
      if (!match) return;
      const rest = node.splitText(match.index);
      const after = rest.splitText(match[0].length);
      const keep = document.createElement("span");
      keep.className = "title-keep";
      const gap = document.createElement("span");
      gap.className = "title-gap";
      keep.append(match[1], gap, match[2]);
      rest.replaceWith(keep);
      if (!after.textContent) after.remove();
    });
  };

  const setup = () => {
    title.classList.add("is-fitted");
    title.classList.toggle("is-single-word", countWords() < 2);
    if (header) header.classList.add("has-fitted-title");
    // Il trattino resta attaccato alla parola prima ("POV –"): la giustificazione non li separa
    const words = [...title.querySelectorAll(".works-reveal-word")];
    words.forEach((dash, i) => {
      const prev = words[i - 1];
      const space = dash.previousSibling;
      if (!prev || isWord(dash) || !isWord(prev) || prev.closest(".title-keep")) return;
      if (!space || space.nodeType !== Node.TEXT_NODE || space.previousSibling !== prev || space.textContent.trim()) return;
      const keep = document.createElement("span");
      keep.className = "title-keep";
      const gap = document.createElement("span");
      gap.className = "title-gap";
      prev.before(keep);
      keep.append(prev, gap, dash);
      space.remove();
    });
  };

  // Progetti: dimensione --title-fit (style.css) × larghezza della pagina, uguale per tutti i titoli;
  // si riduce solo se una parola da sola non starebbe nella larghezza del titolo.
  const page = title.closest(".project-info") || title.closest(".landing-content") || title.parentElement;
  const isProject = body.classList.contains("project-page") && !body.classList.contains("contact-page");

  // Lavori, Contatti, Chi sono: stessa dimensione per tutti (--header-fit in style.css × larghezza della
  // pagina, la media tra "Lavori" e il vecchio "I miei contatti" a tutta larghezza); si riduce solo se una parola
  // da sola non starebbe nella riga
  const fitFullWidth = () => {
    // Spazio disponibile misurato col titolo piccolissimo: a dimensione piena una parola più larga dello schermo
    // (es. "Curriculum" su telefono) allargherebbe il contenitore e la misura, e il titolo uscirebbe dallo schermo
    title.style.fontSize = "1px";
    const host = title.parentElement;
    const hostStyle = getComputedStyle(host);
    const width = host.clientWidth - (parseFloat(hostStyle.paddingLeft) || 0) - (parseFloat(hostStyle.paddingRight) || 0);
    if (width <= 0) return;
    const ratio = parseFloat(getComputedStyle(title).getPropertyValue("--header-fit")) || 0.126;
    title.style.fontSize = "100px";
    const scale = zoom();
    const widest = Math.max(...wordBoxes().map((box) => box.width), 1) / scale;
    const size = Math.min(page.clientWidth * ratio, (100 * width) / widest * 0.995);
    title.style.fontSize = `${Math.floor(size * 100) / 100}px`;
    title.style.lineHeight = "0.88";
  };

  const fit = () => {
    if (!title.classList.contains("is-fitted")) return;
    glueDashes();
    if (window.kernLetters) window.kernLetters(title);
    if (!isProject) {
      fitFullWidth();
      return;
    }
    title.style.removeProperty("font-size");
    if (!title.clientWidth) return;
    const ratio = parseFloat(getComputedStyle(title).getPropertyValue("--title-fit")) || 0.073;
    const target = page.clientWidth * ratio;
    title.style.lineHeight = getComputedStyle(title).getPropertyValue("--title-leading").trim() || "0.78";

    const overflows = (size) => {
      title.style.fontSize = `${size}px`;
      // spazio disponibile per una parola: la larghezza del titolo senza i margini interni
      const style = getComputedStyle(title);
      const inner = title.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
      const limit = inner * zoom() + 0.5;
      return wordBoxes().some((box) => box.width > limit);
    };
    let size = target;
    if (overflows(size)) {
      let low = 0;
      let high = target;
      for (let i = 0; i < 16; i += 1) {
        const mid = (low + high) / 2;
        if (overflows(mid)) high = mid;
        else low = mid;
      }
      size = low;
    }
    size = Math.floor(size * 0.995 * 100) / 100;
    title.style.fontSize = `${size}px`;
  };

  if (!isProject) title.classList.add("is-full-width");
  setup();
  fit();

  let frame = 0;
  const scheduleFit = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  };
  window.addEventListener("resize", scheduleFit);
  // la larghezza del contenuto può cambiare anche senza ridimensionare la finestra (anteprima del CMS)
  if ("ResizeObserver" in window) {
    let lastWidth = page.clientWidth;
    new ResizeObserver(() => {
      if (page.clientWidth === lastWidth) return; // solo la larghezza: l'altezza cambia con il titolo stesso
      lastWidth = page.clientWidth;
      scheduleFit();
    }).observe(page);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener("load", fit);

  // CMS: quando riscrive il titolo (anteprima mentre si scrive) o i dati del progetto, rifà le misure.
  // Osserva solo i cambi di contenuto: fit() cambia soltanto stili, quindi non si richiama da solo.
  new MutationObserver(() => {
    title.classList.toggle("is-single-word", countWords() < 2);
    scheduleFit();
  }).observe(title, { childList: true, characterData: true, subtree: true });
  const hero = title.closest(".project-hero, .about-hero, .landing-content");
  if (hero) new MutationObserver(scheduleFit).observe(hero, { childList: true });
});

/* ==========================================================================
   HOME — NOME (index.html)
   Il nome (.home-name-line, una riga per ogni <span>; ora una sola: "Alepa.le") occupa quasi tutta la larghezza:
   --header-fit (style.css) × larghezza della pagina; si riduce solo se le parole non ci starebbero.
   Rifatto quando cambia la larghezza, quando il font è pronto e quando il CMS cambia le parole.
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  if (!document.body.classList.contains("home-page")) return;
  const name = document.querySelector(".home-name");
  const lines = name ? [...name.querySelectorAll(".home-name-line")] : [];
  if (!lines.length) return;
  const page = name.closest(".landing-content");

  const fit = (retried = false) => {
    const width = name.clientWidth;
    if (!width) return;
    const style = getComputedStyle(lines[0]);
    const font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
    if (document.fonts && !document.fonts.check(font)) {
      if (retried !== true) document.fonts.load(font).then(() => fit(true), () => {});
      return;
    }
    const setSize = (px) => lines.forEach((line) => (line.style.fontSize = `${px}px`));
    setSize(100);
    const widest = Math.max(...lines.map((line) => line.offsetWidth));
    if (widest <= 0) return;
    const ratio = parseFloat(getComputedStyle(name).getPropertyValue("--header-fit")) || 0.2;
    setSize(Math.floor(Math.min((100 * width) / widest, page.clientWidth * ratio) * 100) / 100);
  };

  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => fit());
  };
  fit();
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  // anteprima del CMS: parole riscritte o larghezza del contenuto cambiata
  new MutationObserver(schedule).observe(name, { childList: true, characterData: true, subtree: true });
  if ("ResizeObserver" in window) {
    let lastWidth = name.clientWidth;
    new ResizeObserver(() => {
      if (name.clientWidth === lastWidth) return;
      lastWidth = name.clientWidth;
      schedule();
    }).observe(name);
  }
});

/* ==========================================================================
   LAVORI — VISTA A GRIGLIA (lavori.html)
   - Selettore Lista / Griglia (stesso linguaggio dell'interruttore del tema, ma orizzontale) in alto a
     destra, sulla riga della navigazione. La scelta resta salvata nel browser (localStorage "works-view"); js/theme.js la applica
     subito all'apertura (html[data-works-view="grid"]), così la pagina non mostra prima la lista.
   - La griglia si costruisce dall'elenco esistente (nessun dato duplicato): stesso ordine della lista (anche
     dopo un riordino), stessi link. Immagine: data-grid (immagine alternativa scelta nel CMS) oppure, se manca,
     data-home (quella della home e dell'hover della lista), con le proporzioni originali.
   - Caselle quadrate separate da filetti; in fondo a ogni casella nome, anno e tipologia (centrati).
     Hover: riempimento verde che sale dal basso (solo CSS).
   Stile in style.css, sezione "LAVORI — VISTA A GRIGLIA".
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const list = document.querySelector("body.lavori-page:not(.project-page) .unified-project-list");
  const page = document.querySelector(".landing-page");
  if (!list || !page) return;
  const content = list.closest(".works-content");
  const root = document.documentElement;
  const KEY = "works-view";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --- Griglia --- */
  const grid = document.createElement("ol");
  grid.className = "works-grid";
  grid.setAttribute("aria-label", "Lavori (griglia)");
  content.append(grid);

  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const tile = (link) => {
    const name = text(link.querySelector(".unified-project-name"));
    const src = link.getAttribute("data-grid") || link.getAttribute("data-home") || link.getAttribute("data-preview");
    const item = document.createElement("li");
    item.className = "works-grid-item";
    // dimensione scelta nel CMS (data-grid-scale, in %): ingrandisce o rimpicciolisce l'immagine nella sua casella
    const scale = parseFloat(link.getAttribute("data-grid-scale"));
    if (scale > 0 && scale !== 100) item.style.setProperty("--grid-scale", String(scale / 100));
    const a = document.createElement("a");
    a.className = "works-grid-link";
    a.href = link.getAttribute("href");
    a.dataset.name = name;
    a.setAttribute("aria-label", `${name} — vai al progetto`);
    const frame = document.createElement("span");
    frame.className = "works-grid-frame";
    if (src) {
      const img = document.createElement("img");
      img.className = "works-grid-img";
      img.alt = "";
      img.loading = "lazy"; // prima di src: altrimenti Firefox e Safari la scaricano comunque subito
      img.decoding = "async";
      img.src = src;
      frame.append(img);
    } else {
      frame.classList.add("is-empty");
      frame.textContent = name;
    }
    // informazioni centrate in fondo alla casella: nome, anno e tipologia
    const info = document.createElement("span");
    info.className = "works-grid-info";
    info.setAttribute("aria-hidden", "true");
    const part = (cls, value) => {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = value;
      info.append(span);
    };
    part("works-grid-name", name);
    part("works-grid-meta", [text(link.querySelector(".unified-project-year")), text(link.querySelector(".unified-project-category"))].filter(Boolean).join(" — "));
    a.append(frame, info);
    item.append(a);
    return item;
  };

  const build = () => {
    grid.replaceChildren(...[...list.querySelectorAll(".unified-project-link")].map(tile));
  };
  build();
  // riordino della lista (Nome / Anno / Tipologia): la griglia segue lo stesso ordine
  new MutationObserver(build).observe(list, { childList: true });

  /* --- Selettore Lista / Griglia --- */
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "works-view-toggle";
  toggle.setAttribute("role", "switch");
  toggle.setAttribute("aria-label", "Vista a griglia");
  toggle.innerHTML =
    '<span class="works-view-text works-view-list" aria-hidden="true">Lista</span>' +
    '<span class="theme-toggle-track works-view-track" aria-hidden="true"><span class="theme-toggle-knob works-view-knob"></span></span>' +
    '<span class="works-view-text works-view-grid" aria-hidden="true">Griglia</span>';
  // In alto a destra, sulla riga della navigazione
  page.append(toggle);

  const isGrid = () => root.dataset.worksView === "grid";
  const sync = () => toggle.setAttribute("aria-checked", String(isGrid()));
  sync();

  // Passaggio morbido (Motion): la vista attuale svanisce, poi la nuova compare (le copertine una dopo l'altra).
  // Si può cambiare idea a metà: ogni clic riparte da come si vede la pagina in quel momento.
  let target = isGrid() ? "grid" : "list";
  let turn = 0; // passaggio in corso: quelli superati da un nuovo clic non fanno più nulla
  const views = () => [content.querySelector(".unified-sort"), list, grid].filter(Boolean);
  const shown = () => views().filter((el) => el.offsetParent !== null);
  const apply = () => {
    if (target === "grid") root.dataset.worksView = "grid";
    else delete root.dataset.worksView;
    sync();
  };
  toggle.addEventListener("click", async () => {
    target = target === "grid" ? "list" : "grid";
    try {
      window.localStorage.setItem(KEY, target);
    } catch (error) {
      // la scelta vale solo per questa pagina
    }
    if (reduced || !window.Motion) {
      apply();
      return;
    }
    const { animate, stagger } = window.Motion;
    turn += 1;
    const mine = turn;
    toggle.setAttribute("aria-checked", String(target === "grid")); // il quadratino si sposta subito
    if (isGrid() === (target === "grid")) {
      animate(shown(), { opacity: 1 }, { duration: 0.16, ease: "easeOut" }); // ripensamento: la vista torna piena
      return;
    }
    await animate(shown(), { opacity: 0 }, { duration: 0.16, ease: "easeOut" });
    if (mine !== turn) return;
    apply();
    views().forEach((el) => animate(el, { opacity: 1 }, { duration: 0 }));
    const incoming = target === "grid" ? [...shown().filter((el) => el !== grid), ...grid.children] : shown();
    if (!incoming.length) return;
    animate(
      incoming,
      { opacity: [0, 1], y: [12, 0] },
      { duration: 0.32, delay: (i, total) => stagger(0.03)(Math.min(i, 12), total), ease: [0.22, 1, 0.36, 1] },
    );
  });

});

document.addEventListener("DOMContentLoaded", () => {
  /* ==========================================================================
     CURRICULUM — RIQUADRI VERDI DEI TITOLI SUGLI SCHERMI STRETTI
     Le lettere animate sono in una riga sola che non va a capo: qui vengono raggruppate per parola (gli spazi
     diventano la distanza tra le parole, style.css), così un titolo più largo della colonna ("Esperienze
     lavorative" su telefono) va a capo tra le parole e resta grande come gli altri. Il riquadro verde si
     stringe sulla riga più lunga.
     ========================================================================== */
  const greenBoxes = [...document.querySelectorAll("body.about-page .about-row .bg-green")];
  if (greenBoxes.length) {
    greenBoxes.forEach((box) => {
      const copy = box.querySelector(".animated-copy");
      if (!copy || copy.classList.contains("has-words")) return;
      let word = null;
      [...copy.children].forEach((letter) => {
        if (letter.classList.contains("letter-space")) {
          letter.remove();
          word = null;
          return;
        }
        if (!word) {
          word = document.createElement("span");
          word.className = "letter-word";
          copy.append(word);
        }
        word.append(letter);
      });
      copy.classList.add("has-words");
    });
    const fitBoxes = () =>
      greenBoxes.forEach((box) => {
        const copy = box.querySelector(".animated-copy.has-words");
        if (!copy) return;
        copy.style.removeProperty("width");
        const words = [...copy.querySelectorAll(".letter-word")];
        const tops = new Set(words.map((word) => Math.round(word.offsetTop)));
        if (tops.size < 2) return; // una riga sola: niente da sistemare
        // misure di layout (offset), non getBoundingClientRect: prima della comparsa il riquadro è schiacciato
        // dall'animazione (scaleX 0) e le misure a schermo sarebbero zero
        const left = Math.min(...words.map((word) => word.offsetLeft));
        const right = Math.max(...words.map((word) => word.offsetLeft + word.offsetWidth));
        copy.style.width = `${Math.ceil(right - left) + 1}px`;
      });
    fitBoxes();
    window.addEventListener("resize", fitBoxes);
    if (document.fonts) document.fonts.ready.then(fitBoxes);
  }
});

/* ==========================================================================
   PRIMA COMPARSA
   Il contenuto resta nascosto (html.is-preparing, messa da js/theme.js) finché tutte le sezioni qui sopra non hanno
   diviso i testi in lettere e misurato i titoli con il font giusto: così si vede solo l'animazione di comparsa.
   Deve restare l'ultimo blocco del file. Al massimo 2 secondi, come l'attesa dei font delle animazioni.
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((resolve) => window.setTimeout(resolve, 2000))]).then(() =>
    window.requestAnimationFrame(() => document.documentElement.classList.remove("is-preparing")),
  );
});

/* ==========================================================================
   PAGINE PROGETTO — CONTROLLO DELLA COLONNA DELLE INFORMAZIONI E DISPOSIZIONE DELLE IMMAGINI
   - Colonna sinistra (.project-info): le misure dei testi sono uguali in tutti i progetti (style.css). Qui si controlla
     solo se si vede tutta senza scorrere: data-fit sulla colonna ("full" | "scroll"), letto dal CMS.
   - Coppie: --ratio = proporzioni di ogni immagine, così le due sono alte uguali e lo spazio attorno è sempre lo stesso.
   - Griglie: ogni immagine sta subito sotto quella della sua colonna, con lo stesso spazio qualunque sia il formato.
   - Sfalsate (griglie e coppie): alcune colonne partono più in basso, di --gallery-stagger × altezza dell'immagine.
   Stile in style.css, sezione "PAGINE PROGETTO — DUE COLONNE".
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const info = document.querySelector(".project-info");
  const media = document.querySelector(".project-media");
  if (!info || !media) return;
  const editing = () => document.body.classList.contains("cms-active");

  const columns = window.matchMedia("(min-width: 769px)"); // sotto c'è una colonna sola, che scorre con la pagina

  const fitInfo = () => {
    // nel CMS la colonna è alta quanto il testo: si confronta con l'altezza che ha nella scheda (662px su 655px)
    const room = editing() ? info.clientWidth * (662 / 655) : info.clientHeight;
    info.dataset.fit = !columns.matches || info.scrollHeight <= room ? "full" : "scroll";
    document.dispatchEvent(new CustomEvent("project-info-fit"));
  };

  const setRatios = () =>
    media.querySelectorAll(".project-gallery-row--pair > *").forEach((item) => {
      const img = item.matches("img") ? item : item.querySelector("img");
      if (!img) return;
      const [w, h = 1] = (img.style.aspectRatio || "").split("/").map(parseFloat);
      const ratio = w > 0 && h > 0
        ? w / h
        : (Number(img.getAttribute("width")) || img.naturalWidth) / (Number(img.getAttribute("height")) || img.naturalHeight);
      if (ratio > 0 && Number.isFinite(ratio)) item.style.setProperty("--ratio", ratio.toFixed(4));
    });

  /* ---------- Disposizione delle immagini ---------- */
  // Quanto scende la colonna: percentuale dell'altezza dell'immagine più la stessa parte dello spazio, così al 100%
  // la seconda immagine comincia esattamente uno spazio sotto la fine della prima
  const staggerOf = (row, height, gap) => {
    if (!row.classList.contains("is-staggered")) return 0;
    const amount = parseFloat(row.style.getPropertyValue("--gallery-stagger"));
    return Math.round(((height + gap) * (amount >= 0 ? amount : 50)) / 100);
  };
  const isShifted = (row, col) => col % 2 === (row.classList.contains("is-stagger-left") ? 0 : 1);
  const isSlot = (item) => item.matches(".project-gallery-empty, .cms-slot-empty");

  const layoutGrid = (row) => {
    const items = [...row.children].filter((item) => !item.matches(".cms-empty"));
    if (!items.length) {
      row.classList.remove("is-packed");
      return;
    }
    const style = getComputedStyle(row);
    const cols = style.gridTemplateColumns.split(" ").length;
    const gap = Math.round(parseFloat(style.columnGap)) || 0;
    if (!row.clientWidth) return;
    row.classList.add("is-packed");
    const heights = items.map((item) => (isSlot(item) ? 0 : item.offsetHeight));
    // gli spazi vuoti sono alti quanto l'immagine più alta della loro riga (nel CMS almeno 120px: contengono i pulsanti)
    items.forEach((item, i) => {
      if (!isSlot(item)) return;
      const start = i - (i % cols);
      heights[i] = Math.max(...heights.filter((_, k) => k >= start && k < start + cols && !isSlot(items[k])), editing() ? 120 : 0);
    });
    const shift = staggerOf(row, heights.find((height, i) => height && !isSlot(items[i])) || 0, gap);
    const tops = Array.from({ length: cols }, (_, col) => (isShifted(row, col) ? shift : 0));
    items.forEach((item, i) => {
      const col = i % cols;
      item.style.gridColumn = String(col + 1);
      item.style.gridRow = `${tops[col] + 1} / span ${Math.max(1, heights[i])}`;
      tops[col] += heights[i] + gap;
    });
  };

  const layoutPair = (row) => {
    const [first, second] = row.children;
    const stacked = getComputedStyle(row).display !== "flex"; // telefono: una sotto l'altra, niente sfalsamento
    const upper = row.classList.contains("is-stagger-left") ? second : first;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    row.style.setProperty("--pair-shift", `${second && !stacked ? staggerOf(row, upper.offsetHeight, gap) : 0}px`);
  };

  const layoutGallery = () => {
    setRatios();
    media.querySelectorAll(".project-gallery-row--grid").forEach(layoutGrid);
    media.querySelectorAll(".project-gallery-row--pair.is-staggered").forEach(layoutPair);
  };

  // le altezze dipendono solo dalla larghezza: basta rifarle quando cambia quella della colonna
  let mediaWidth = 0;
  const watchMedia = () => {
    if (media.clientWidth === mediaWidth) return;
    mediaWidth = media.clientWidth;
    layoutGallery();
  };

  // dopo i ridimensionamenti del titolo (due fotogrammi), che cambia l'altezza della colonna
  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(fitInfo);
    });
  };

  // colonne raggiungibili da tastiera: si scorrono con le frecce
  media.tabIndex = 0;
  media.setAttribute("role", "region");
  media.setAttribute("aria-label", "Immagini del progetto");

  layoutGallery();
  fitInfo();
  schedule();
  window.addEventListener("load", schedule);
  window.addEventListener("load", layoutGallery);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(info);
  else window.addEventListener("resize", schedule);
  // CMS: testi riscritti nell'anteprima, immagini aggiunte o spostate
  new MutationObserver(schedule).observe(info, { childList: true, characterData: true, subtree: true });
  if ("ResizeObserver" in window) new ResizeObserver(watchMedia).observe(media);
  else window.addEventListener("resize", watchMedia);
  new MutationObserver(layoutGallery).observe(media, { childList: true, subtree: true });
  media.addEventListener("load", layoutGallery, true); // immagini nuove senza misure nell'HTML
});
