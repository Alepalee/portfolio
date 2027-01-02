# Portfolio di Alessio Palermo

Sito statico in HTML, CSS e JavaScript, senza compilazione. GitHub Pages lo pubblica dal ramo `main` del repository `Alepalee/portfolio`: <https://alepalee.github.io/portfolio/>.

È una pagina sola con più stati: Home, `#lavori`, `#lavori/REBU` (uno per ogni progetto), `#curriculum` e `#contatti`. Il menu sta sotto la descrizione: Lavori e Curriculum si aprono lì sotto, e il menu resta in alto mentre si scorre; i contatti prendono il posto della descrizione.

Il design precedente è conservato solo in locale, nella cartella `../PortfolioAlt2`, e nella cronologia di Git. Lì il CMS è disattivato, perché scriverebbe in questo repository.

## Struttura

| Percorso | Contenuto |
| --- | --- |
| `contenuti/contenuti.json` | **Tutti i contenuti del sito.** Lo scrive il CMS. |
| `images/` | Le immagini e i video dei progetti. |
| `images/ritratto.jpg` | La foto del curriculum. Non è nel CMS: per cambiarla sostituisci il file, quadrato. |
| `index.html` | La pagina unica. |
| `css/stile.css` | Griglia, tipografia, stati e animazioni. |
| `js/sito.js` | Cambio di stato, inserimento dei contenuti, elenco dei lavori. |
| `js/griglia.js` | I lavori a griglia, alternativa alla lista: usa l'immagine scelta nel CMS o la prima della galleria. |
| `js/scheda.js` | La scheda del progetto. |
| `js/galleria.js`, `js/inquadratura.js` | Le immagini e i video della scheda: righe, sfalsamenti e ritagli. |
| `js/pagine.js` | Curriculum e Contatti. |
| `js/contenuti.js` | Legge `contenuti.json` e converte i testi. |
| `js/nodi.js`, `js/testi.js` | Elementi della pagina e animazione dei testi. |
| `js/vendor/motion.js` | [Motion](https://motion.dev) 15.0.3, versione gratuita (licenza MIT). |
| `admin.html`, `js/cms/`, `css/cms.css` | Il CMS. |
| `404.html`, `js/vecchi-indirizzi.js` | Portano gli indirizzi del design precedente (`REBU.html`) al punto giusto del sito. |

I font arrivano da Adobe Fonts: Cormorant Unicase per il nome e le voci, Cormorant Garamond per il resto (`vvn1vez`). Font, pesi e dimensioni di tutti i testi si cambiano nel blocco "Caratteri" all'inizio di `css/stile.css`.

Le versioni precedenti sono conservate in `css/caratteri/`: `helvetica-neue.css` (Helvetica Neue LT Pro), `akzidenz.css` (Akzidenz-Grotesk Next), `cormorant.css` (Cormorant Unicase e Cormorant Garamond) e `garamond.css` (Bookmania e Garamond Premier Pro). Per usarne una, aggiungi il suo `<link>` in `index.html` dopo `css/stile.css`. Ognuna funziona solo se i suoi font sono nel progetto Adobe indicato nel file: al 30 dicembre 2026 ci sono solo il Cormorant (`vvn1vez`) e l'Helvetica Neue (`zfo5wna`); l'Akzidenz non è più in `zfo5wna` e `ngo5dhk` non risponde. Se li rimetti in un progetto nuovo, cambia il codice nella riga `@import` del file.

## CMS

1. Apri `admin.html` sul sito pubblicato ed entra con un token di GitHub.
2. Il pannello si apre accanto alla pagina: le modifiche si vedono subito, ma restano nel browser.
3. **Salva** le pubblica tutte insieme con un solo commit su `main`. Il sito si aggiorna in uno o due minuti.

Dopo l'accesso, in ogni pagina del sito c'è il pulsante **Modifica**. "Chiudi" nasconde il pannello, "Esci" dimentica anche il token.

- Il token è personale (fine-grained), limitato a questo repository, con permesso *Contents: Read and write*. Resta solo nel browser.
- I titoletti si rinominano, si spostano, si aggiungono e si eliminano in Lavori e in Curriculum. Nei lavori, eliminandone uno si sceglie sotto quale altro spostare i suoi progetti; uno senza progetti resta nel CMS ma nel sito non si vede. Nel curriculum si eliminano anche le voci, dopo una conferma: per togliere solo il titoletto basta lasciarlo vuoto.
- Nei testi `*parole*` diventa corsivo e `[parole](indirizzo)` un link.
- Le immagini JPG, PNG e WebP sono ridotte a 2400 px e convertite in WebP. Safari non può creare WebP: lì le foto restano JPG e i PNG restano come sono.
- In ogni progetto, "Immagine nella griglia" sceglie quella mostrata in Lavori nella vista a griglia, con il suo ritaglio e il suo sfondo. Senza una scelta vale la prima della galleria.
- Nelle gallerie si possono caricare video MP4 (H.264) o WebM, fino a 35 MB. Il file resta com'è: va compresso prima. Il CMS ne ricava una copertina, usata durante il caricamento e nella griglia.
- Un video può ripetersi da solo, muto, finché è in vista, oppure avere i comandi e l'audio.
- Le immagini e i video tolti si possono eliminare anche dal repository: il CMS lo chiede al salvataggio.
- Se i contenuti sono cambiati altrove, il CMS non li sovrascrive e lo segnala.

**I commit del CMS nascono su GitHub.** Prima di lavorare in locale fai *Pull*, altrimenti la copia sul computer resta indietro.

## Anteprima locale

I moduli JavaScript non funzionano aprendo i file con un doppio clic. Da questa cartella:

```
python3 -m http.server 8000
```

e poi `http://localhost:8000`. Anche da qui il CMS legge e salva su GitHub, non nei file locali.

## Da sapere

- L'`id` di un progetto è nell'indirizzo della sua scheda e non cambia quando si modifica il nome.
- Non caricare script di terze parti non affidabili: potrebbero leggere il token di chi usa il CMS.
- I testi sono inseriti dal browser: non sono nell'HTML iniziale, e i motori di ricerca o le anteprime dei link possono non vederli.
