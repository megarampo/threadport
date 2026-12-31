// Popup UI strings. Language comes from the user's choice (tp_lang) or, by
// default, the browser locale. The handoff prompt itself stays in English —
// every model reads it, and the nested-transfer parser depends on it.
"use strict";

const TP_I18N = {
  en: {
    langTitle: "Language / Idioma",
    quotaTitle: "Free transfers left this month",
    quotaGoPro: "Free transfers left this month. Click to go unlimited (€19 once).",
    pro: "Pro",
    quota: "{left}/{limit} free",
    unsupported:
      "Open a conversation on <b>ChatGPT</b>, <b>Claude</b>, <b>Gemini</b>, " +
      "<b>Mistral</b> or <b>Perplexity</b>, then click ThreadPort to move it " +
      "to another AI or save it as Markdown.",
    enableQ: "Enable <b>{ai}</b> support?",
    enableDim:
      "ThreadPort needs one-time permission to read and write conversations " +
      "on this site. Nothing leaves your browser.",
    enableBtn: "Enable",
    loading: "Reading the conversation…",
    loadingDim:
      "Long chats take a few extra seconds: we scroll through the whole " +
      "thread so nothing gets left behind.",
    empty: "No conversation detected on this page yet.",
    emptyDim:
      "If the chat is clearly visible, the site may have updated its layout — " +
      '<a id="report-link" href="#">report it</a> and we\'ll ship a fix fast.',
    reloadHint:
      "Reload the AI tab once and try again (the extension was just installed).",
    detected: "{ai} conversation · <b>{n}</b> messages",
    detected_one: "{ai} conversation · <b>1</b> message",
    continueOn: "Continue this conversation on:",
    autosend: "Send automatically (otherwise it's pasted for you to review)",
    sameChat: "↻ New {ai} chat with this context",
    saveCopy: "Save a copy:",
    copyMd: "Copy as Markdown",
    downloadMd: "Download .md",
    copied: "Copied ✓",
    copyFailed: "Copy failed",
    saved: "Saved ✓",
    limitTitle: "<b>Free limit reached for this month.</b>",
    limitDim: "Unlimited transfers with Pro: €19 once, or €2.99 a month. Markdown export stays free.",
    proHint: '{left} free transfers left this month. <a id="pro-link" href="#">Go unlimited for €19, one time</a>.',
    proHint_one: '1 free transfer left this month. <a id="pro-link" href="#">Go unlimited for €19, one time</a>.',
    upgrade: "Upgrade to Pro",
    review:
      'Is ThreadPort useful? <a id="review-link" href="#">Leave a quick review</a> ' +
      "— it helps more than you'd think.",
    reviewDismiss: "Don't ask again",
    opening: "Opening {ai}…",
    openingTrimmed: "Opening {ai}… (long chat: oldest messages trimmed)",
    error: "Something went wrong: ",
    shelfLabel: "Moving to another account?",
    shelfSave: "Save this chat",
    shelfPick: "Choose several chats",
    shelfSaved: "Saved chats ({n})",
    shelfFull: "No space left",
    shelfKept: "Saved chats stay in this browser until you delete them.",

    // Saved-chats page
    sTitle: "Move chats to another account",
    sIntro:
      "Save the chats you want here, sign in to your other account and open them there. " +
      "Everything stays in this browser until you delete it.",
    sStep1: "1. Choose the chats",
    sFrom: "Your {ai} chats, most recent first:",
    sLoading: "Reading your list of chats…",
    sNoList:
      "To pick from a list, open <b>ChatGPT</b> or <b>Claude</b> in a tab, click ThreadPort there and " +
      "choose “Choose several chats”. On any AI you can also open a chat and press “Save this chat”.",
    sListFail: "Couldn't read the list. Reload the {ai} tab, check that you are signed in and try again.",
    sRetry: "Try again",
    sNone: "This account has no chats yet.",
    sMore: "Load more",
    sMissing: "Missing one? Open it in {ai} and press “Save this chat” in ThreadPort.",
    sAll: "Select all",
    sUntitled: "Untitled chat",
    sSaveSel: "Save selected ({n})",
    sSaving: "Saving {i} of {n}…",
    sSavedN: "{n} saved.",
    sFailedN: "{n} couldn't be read and stay selected. Wait a minute and save them again.",
    sFailedN_one: "1 couldn't be read and stays selected. Wait a minute and save it again.",
    sFull: "The browser's space for this extension is full. Open or delete some saved chats and try again.",
    sIn: "saved",
    sStep2: "2. Sign in to the other account",
    sSame: "<b>Same browser:</b> sign out of the AI, sign in with the other account and come back to this page.",
    sOther:
      "<b>Another browser, profile or computer:</b> download the file here, install ThreadPort there and load it.",
    sDownload: "Download file",
    sLoad: "Load file",
    sFileWarn: "The file holds your chats in plain text. Delete it when you are done.",
    sLoaded: "{n} chats loaded.",
    sLoaded_one: "1 chat loaded.",
    sBadFile: "That isn't a ThreadPort file.",
    sStep3: "3. Open them in the other account",
    sEmpty: "Nothing saved yet.",
    sMsgs: "{n} messages",
    sMsgs_one: "1 message",
    sOpen: "Open in {ai}",
    sAgain: "Open again",
    sOpened: "opened",
    sDelete: "Delete",
    sDeleteAll: "Delete all saved chats",
    sDeleteSure: "Delete the {n} saved chats? The originals in your account are not touched.",
    sDeleteSure_one: "Delete the saved chat? The original in your account is not touched.",
    sYes: "Yes, delete",
    sNo: "Cancel",
    sAuto: "Send it for me, so the chat stays in the new account's history",
    sNote:
      "Each chat opens as a new conversation with the full text. Images, attached files, memory and " +
      "custom instructions don't travel. In very long chats the oldest messages are trimmed.",
    sQuotaFree: "Saving is free. Opening a saved chat uses one transfer: you have {left} of {limit} left this month.",
    sQuotaPro: "Pro: unlimited transfers.",
    sPro: "Go unlimited for €19, one time",
    sLimit: "You have used this month's {limit} free transfers.",
    sLimitKept: "Your saved chats stay here.",
    sLimitPro: "Pro is unlimited: €19 once, or €2.99 a month.",
    sSameAcct:
      "You are still signed in to the account this chat came from. Sign in to the other one first.",
    sAnyway: "Open here anyway",
    sOpening: "Opening {ai}…",
    sArrived: "“{title}” is in the new account.",
    sPasted: "“{title}” is ready in the new tab. Press send there to keep it in that account.",
    sNotArrived: "“{title}” didn't arrive. Check that you are signed in to {ai} and open it again. It didn't use a transfer."
  },
  es: {
    langTitle: "Idioma / Language",
    quotaTitle: "Transferencias gratuitas que te quedan este mes",
    quotaGoPro: "Transferencias gratis que te quedan este mes. Clic para pasar a ilimitadas (€19, pago único).",
    pro: "Pro",
    quota: "{left}/{limit} gratis",
    unsupported:
      "Abre una conversación en <b>ChatGPT</b>, <b>Claude</b>, <b>Gemini</b>, " +
      "<b>Mistral</b> o <b>Perplexity</b> y haz clic en ThreadPort para " +
      "moverla a otra IA o guardarla como Markdown.",
    enableQ: "¿Activar ThreadPort en <b>{ai}</b>?",
    enableDim:
      "ThreadPort necesita permiso, una sola vez, para leer y escribir " +
      "conversaciones en este sitio. Nada sale de tu navegador.",
    enableBtn: "Activar",
    loading: "Leyendo la conversación…",
    loadingDim:
      "Los chats largos tardan unos segundos más: recorremos todo el hilo " +
      "para que no falte nada.",
    empty: "Todavía no se detecta ninguna conversación en esta página.",
    emptyDim:
      "Si el chat está a la vista, puede que el sitio haya cambiado su diseño: " +
      '<a id="report-link" href="#">avísanos</a> y lo arreglamos rápido.',
    reloadHint:
      "Recarga la pestaña de la IA una vez y vuelve a intentarlo (la extensión se acaba de instalar).",
    detected: "Conversación de {ai} · <b>{n}</b> mensajes",
    detected_one: "Conversación de {ai} · <b>1</b> mensaje",
    continueOn: "Continuar esta conversación en:",
    autosend: "Enviar automáticamente (si no, se pega para que lo revises)",
    sameChat: "↻ Nuevo chat en {ai} con este contexto",
    saveCopy: "Guardar una copia:",
    copyMd: "Copiar como Markdown",
    downloadMd: "Descargar .md",
    copied: "Copiado ✓",
    copyFailed: "No se pudo copiar",
    saved: "Guardado ✓",
    limitTitle: "<b>Límite gratuito del mes alcanzado.</b>",
    limitDim: "Transferencias ilimitadas con Pro: €19 una sola vez, o €2,99 al mes. Exportar a Markdown sigue gratis.",
    proHint: 'Te quedan {left} transferencias gratis este mes. <a id="pro-link" href="#">Ilimitadas por €19, pago único</a>.',
    proHint_one: 'Te queda 1 transferencia gratis este mes. <a id="pro-link" href="#">Ilimitadas por €19, pago único</a>.',
    upgrade: "Pasar a Pro",
    review:
      '¿Te resulta útil ThreadPort? <a id="review-link" href="#">Deja una reseña rápida</a>: ' +
      "ayuda más de lo que parece.",
    reviewDismiss: "No volver a preguntar",
    opening: "Abriendo {ai}…",
    openingTrimmed: "Abriendo {ai}… (chat largo: se recortaron los mensajes más antiguos)",
    error: "Algo salió mal: ",
    shelfLabel: "¿Te cambias de cuenta?",
    shelfSave: "Guardar este chat",
    shelfPick: "Elegir varios chats",
    shelfSaved: "Chats guardados ({n})",
    shelfFull: "No queda espacio",
    shelfKept: "Se guardan en este navegador hasta que los borres.",

    // Página de chats guardados
    sTitle: "Pasar chats a otra cuenta",
    sIntro:
      "Guarda aquí los chats que quieras, entra con tu otra cuenta y ábrelos allí. " +
      "Todo se queda en este navegador hasta que lo borres.",
    sStep1: "1. Elige los chats",
    sFrom: "Tus chats de {ai}, del más reciente al más antiguo:",
    sLoading: "Leyendo tu lista de chats…",
    sNoList:
      "Para elegir de una lista, abre <b>ChatGPT</b> o <b>Claude</b> en una pestaña, haz clic en ThreadPort " +
      "y pulsa «Elegir varios chats». En cualquier IA también puedes abrir un chat y pulsar «Guardar este chat».",
    sListFail: "No se pudo leer la lista. Recarga la pestaña de {ai}, comprueba que tienes la sesión iniciada y vuelve a intentarlo.",
    sRetry: "Reintentar",
    sNone: "Esta cuenta todavía no tiene chats.",
    sMore: "Cargar más",
    sMissing: "¿Falta alguno? Ábrelo en {ai} y pulsa «Guardar este chat» en ThreadPort.",
    sAll: "Seleccionar todos",
    sUntitled: "Chat sin título",
    sSaveSel: "Guardar los seleccionados ({n})",
    sSaving: "Guardando {i} de {n}…",
    sSavedN: "{n} guardados.",
    sSavedN_one: "1 guardado.",
    sFailedN: "{n} no se pudieron leer y siguen marcados. Espera un minuto y guárdalos otra vez.",
    sFailedN_one: "1 no se pudo leer y sigue marcado. Espera un minuto y guárdalo otra vez.",
    sFull: "Se llenó el espacio del navegador para esta extensión. Abre o borra algunos chats guardados y vuelve a intentarlo.",
    sIn: "guardado",
    sStep2: "2. Entra con la otra cuenta",
    sSame: "<b>Mismo navegador:</b> cierra la sesión de la IA, entra con la otra cuenta y vuelve a esta página.",
    sOther:
      "<b>Otro navegador, perfil u ordenador:</b> descarga aquí el archivo, instala ThreadPort allí y cárgalo.",
    sDownload: "Descargar archivo",
    sLoad: "Cargar archivo",
    sFileWarn: "El archivo lleva tus chats en texto plano. Bórralo cuando termines.",
    sLoaded: "{n} chats cargados.",
    sLoaded_one: "1 chat cargado.",
    sBadFile: "Ese archivo no es de ThreadPort.",
    sStep3: "3. Ábrelos en la otra cuenta",
    sEmpty: "Todavía no hay nada guardado.",
    sMsgs: "{n} mensajes",
    sMsgs_one: "1 mensaje",
    sOpen: "Abrir en {ai}",
    sAgain: "Abrir otra vez",
    sOpened: "abierto",
    sDelete: "Borrar",
    sDeleteAll: "Borrar todos los chats guardados",
    sDeleteSure: "¿Borrar los {n} chats guardados? Los originales de tu cuenta no se tocan.",
    sDeleteSure_one: "¿Borrar el chat guardado? El original de tu cuenta no se toca.",
    sYes: "Sí, borrar",
    sNo: "Cancelar",
    sAuto: "Enviarlo por mí, así el chat queda en el historial de la cuenta nueva",
    sNote:
      "Cada chat se abre como una conversación nueva con todo el texto. Las imágenes, los archivos adjuntos, " +
      "la memoria y las instrucciones personalizadas no viajan. En chats muy largos se recortan los mensajes más antiguos.",
    sQuotaFree: "Guardar es gratis. Abrir un chat guardado usa una transferencia: te quedan {left} de {limit} este mes.",
    sQuotaFree_one: "Guardar es gratis. Abrir un chat guardado usa una transferencia: te queda 1 de {limit} este mes.",
    sQuotaPro: "Pro: transferencias ilimitadas.",
    sPro: "Ilimitadas por €19, pago único",
    sLimit: "Ya usaste las {limit} transferencias gratis de este mes.",
    sLimitKept: "Tus chats guardados siguen aquí.",
    sLimitPro: "Con Pro son ilimitadas: €19 una sola vez, o €2,99 al mes.",
    sSameAcct:
      "Sigues en la misma cuenta de la que salió este chat. Entra primero con la otra.",
    sAnyway: "Abrir aquí igual",
    sOpening: "Abriendo {ai}…",
    sArrived: "«{title}» ya está en la cuenta nueva.",
    sPasted: "«{title}» está listo en la pestaña nueva. Pulsa enviar allí para que quede en esa cuenta.",
    sNotArrived: "«{title}» no llegó. Comprueba que tienes la sesión iniciada en {ai} y ábrelo otra vez. No gastó ninguna transferencia."
  }
};

let tpLang = "en";

// A count of exactly one uses "<key>_one" where the language needs it.
function t(key, vars) {
  const table = TP_I18N[tpLang] || TP_I18N.en;
  const one = vars && (vars.n === 1 || vars.left === 1) && table[key + "_one"];
  const s = one || table[key] || TP_I18N.en[key] || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? String(vars[k]) : ""));
}

async function tpInitLang() {
  const { tp_lang } = await chrome.storage.sync.get("tp_lang");
  if (tp_lang && TP_I18N[tp_lang]) tpLang = tp_lang;
  else tpLang = (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en";
  return tpLang;
}

async function tpSetLang(lang) {
  if (!TP_I18N[lang]) return;
  tpLang = lang;
  await chrome.storage.sync.set({ tp_lang: lang });
}

// Fill every element carrying data-i18n / data-i18n-title. Strings are our
// own constants (never user or page content), so innerHTML is safe here.
function tpApplyStatic() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll(".lang button").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === tpLang);
  });
}
