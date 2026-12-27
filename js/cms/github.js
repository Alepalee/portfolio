/* ==========================================================================
   CMS — accesso e salvataggio
   Il sito è statico (GitHub Pages): ogni salvataggio è un commit fatto con l'API di GitHub, che verifica
   i permessi del token. Nel codice non c'è nessuna credenziale: il token resta nel browser di chi accede.
   ========================================================================== */
const REPO = { owner: "Alepalee", repo: "portfolio", branch: "main" };
const CHIAVE = "cms-token"; // la stessa del design precedente: chi aveva già fatto l'accesso resta dentro
const BASE = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}`;

/* ---------- Token ---------- */
export const token = () => {
  try {
    return sessionStorage.getItem(CHIAVE) || localStorage.getItem(CHIAVE);
  } catch {
    return null;
  }
};
export const dimentica = () => {
  try {
    sessionStorage.removeItem(CHIAVE);
    localStorage.removeItem(CHIAVE);
  } catch {
    // Memoria del browser disattivata: non c'è niente da cancellare
  }
};
export const ricorda = (valore, sempre) => {
  dimentica();
  (sempre ? localStorage : sessionStorage).setItem(CHIAVE, valore);
};

/* ---------- Codifiche ---------- */
const inBase64 = (byte) => {
  let binario = "";
  for (let i = 0; i < byte.length; i += 0x8000) binario += String.fromCharCode(...byte.subarray(i, i + 0x8000));
  return btoa(binario);
};
const daBase64 = (testo) => new TextDecoder().decode(Uint8Array.from(atob(testo.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

// Lo stesso codice che Git assegna a un file: riconosce le immagini già presenti
export const codiceGit = async (byte) => {
  const testa = new TextEncoder().encode(`blob ${byte.length}\0`);
  const dati = new Uint8Array(testa.length + byte.length);
  dati.set(testa);
  dati.set(byte, testa.length);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", dati))].map((b) => b.toString(16).padStart(2, "0")).join("");
};

export const codificaPercorso = (percorso) => percorso.split("/").map(encodeURIComponent).join("/");
export const indirizzoGrezzo = (src) => `https://raw.githubusercontent.com/${REPO.owner}/${REPO.repo}/${REPO.branch}/${src}`;

/* ---------- Richieste ---------- */
const chiama = async (percorso, corpo, metodo = corpo ? "POST" : "GET") => {
  const risposta = await fetch(`${BASE}${percorso}`, {
    method: metodo,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(corpo && { "Content-Type": "application/json" }),
    },
    body: corpo && JSON.stringify(corpo),
  });
  if (risposta.ok) return risposta.json();
  if (risposta.status === 401) {
    dimentica();
    throw new Error("Accesso scaduto o non valido: entra di nuovo da admin.html.");
  }
  const { message } = await risposta.json().catch(() => ({}));
  throw Object.assign(new Error(`GitHub: ${message || risposta.status}`), { stato: risposta.status });
};

export const verificaAccesso = async () => {
  const { permissions } = await chiama("");
  if (permissions?.push) return;
  dimentica();
  throw new Error("Questo token non può modificare il repository del sito.");
};

// Stato attuale del ramo: ultimo commit ed elenco dei file
export const situazione = async () => {
  const { object } = await chiama(`/git/ref/heads/${REPO.branch}`);
  const { tree } = await chiama(`/git/commits/${object.sha}`);
  const elenco = await chiama(`/git/trees/${tree.sha}?recursive=1`);
  return { commit: object.sha, albero: tree.sha, file: new Map(elenco.tree.filter(({ type }) => type === "blob").map((voce) => [voce.path, voce])) };
};

export const leggiTesto = async ({ file }, percorso) => daBase64((await chiama(`/git/blobs/${file.get(percorso).sha}`)).content);
export const caricaFile = async (byte) => (await chiama("/git/blobs", { content: inBase64(byte), encoding: "base64" })).sha;

/* Un solo commit con tutte le modifiche: { percorso, contenuto } per un testo, { percorso, sha } per un file già caricato,
   { percorso, elimina: true }. Se intanto il sito è cambiato, GitHub rifiuta e non si sovrascrive niente. */
export const salva = async ({ commit, albero, file }, modifiche, messaggio) => {
  const tree = modifiche.map(({ percorso, contenuto, sha, elimina }) => ({
    path: percorso,
    mode: file.get(percorso)?.mode || "100644",
    type: "blob",
    ...(contenuto === undefined ? { sha: elimina ? null : sha } : { content: contenuto }),
  }));
  const nuovoAlbero = await chiama("/git/trees", { base_tree: albero, tree });
  const nuovo = await chiama("/git/commits", { message: messaggio, tree: nuovoAlbero.sha, parents: [commit] });
  try {
    await chiama(`/git/refs/heads/${REPO.branch}`, { sha: nuovo.sha, force: false }, "PATCH");
  } catch (errore) {
    if (errore.stato === 409 || errore.stato === 422) throw new Error("Il sito è stato modificato altrove proprio adesso. Premi di nuovo Salva.");
    throw errore;
  }
};
