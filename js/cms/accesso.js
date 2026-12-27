/* ==========================================================================
   CMS — pagina di accesso (admin.html)
   ========================================================================== */
import { dimentica, ricorda, token, verificaAccesso } from "./github.js";

const modulo = document.querySelector("form");
const messaggio = document.querySelector("[role=status]");
const entra = async () => {
  messaggio.textContent = "Verifico l'accesso…";
  modulo.inert = true;
  try {
    await verificaAccesso();
    location.replace("./?modifica");
  } catch (errore) {
    messaggio.textContent = errore.message;
  }
  modulo.inert = false;
};

modulo.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  try {
    ricorda(modulo.token.value.trim(), modulo.ricorda.checked);
  } catch {
    messaggio.textContent = "Il browser non permette di conservare l'accesso.";
    return;
  }
  await entra();
  if (messaggio.textContent !== "Verifico l'accesso…") dimentica(); // accesso non riuscito
});

if (token()) entra();
