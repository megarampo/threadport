// Review ask on the destination tab, shown right after a transfer lands in the
// composer: the one moment the extension has just visibly done its job.
// It shares the tp_review flag with the popup banner, so nobody is asked in
// both places, and it gives up for good after MAX_SHOWN showings.
"use strict";

(() => {
  // Ask from the 2nd transfer that lands: the first one could be a tryout,
  // the second means the user came back on their own.
  const ASK_FROM = 2;
  const MAX_SHOWN = 2;
  const HIDE_AFTER_MS = 25000;
  const HOST_ID = "threadport-review";
  const REVIEW_URL = navigator.userAgent.includes("Edg/")
    ? "https://microsoftedge.microsoft.com/addons/detail/hfegopjfooabblaccgifjfomanedeapc"
    : "https://chromewebstore.google.com/detail/kclkpikpgnldnpnmojkcnoclcihmhhmd/reviews";

  const TEXT = {
    en: {
      title: "Your chat made it over ✓",
      body: "A short review helps ThreadPort a lot.",
      cta: "Leave a review",
      close: "Don't ask again"
    },
    es: {
      title: "Tu chat llegó ✓",
      body: "Una reseña corta ayuda mucho a ThreadPort.",
      cta: "Dejar una reseña",
      close: "No volver a preguntar"
    }
  };

  const CSS = `
    .card {
      box-sizing: border-box;
      width: 280px;
      padding: 12px 14px;
      border-radius: 10px;
      background: #1f2030;
      color: #f3f4f6;
      font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28);
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity 0.25s ease, transform 0.25s ease;
    }
    .card.in { opacity: 1; transform: none; }
    .top { display: flex; align-items: flex-start; gap: 8px; }
    .title { flex: 1; font-weight: 650; }
    .body { margin-top: 2px; color: #c7c9d3; font-size: 12.5px; }
    .close {
      border: 0;
      background: none;
      color: #9ca3af;
      font-size: 16px;
      line-height: 1;
      padding: 0 2px;
      cursor: pointer;
    }
    .close:hover { color: #f3f4f6; }
    .cta {
      display: inline-block;
      margin-top: 10px;
      padding: 6px 12px;
      border-radius: 7px;
      background: #6366f1;
      color: #ffffff;
      font-weight: 650;
      font-size: 12.5px;
      text-decoration: none;
      cursor: pointer;
    }
    .cta:hover { background: #4f46e5; }
  `;

  function render(tx) {
    const old = document.getElementById(HOST_ID);
    if (old) old.remove();

    const host = document.createElement("div");
    host.id = HOST_ID;
    // CSSOM writes: allowed under the strict CSP these sites ship.
    host.style.setProperty("all", "initial");
    host.style.setProperty("position", "fixed");
    host.style.setProperty("top", "68px");
    host.style.setProperty("right", "16px");
    host.style.setProperty("z-index", "2147483647");

    const root = host.attachShadow({ mode: "closed" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];

    const card = document.createElement("div");
    card.className = "card";
    card.setAttribute("role", "status");

    const top = document.createElement("div");
    top.className = "top";
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = tx.title;
    const close = document.createElement("button");
    close.className = "close";
    close.type = "button";
    close.title = tx.close;
    close.setAttribute("aria-label", tx.close);
    close.textContent = "×";
    top.append(title, close);

    const body = document.createElement("div");
    body.className = "body";
    body.textContent = tx.body;

    const cta = document.createElement("a");
    cta.className = "cta";
    cta.href = REVIEW_URL;
    cta.target = "_blank";
    cta.rel = "noopener noreferrer";
    cta.textContent = tx.cta;

    card.append(top, body, cta);
    root.append(card);
    document.documentElement.append(host);
    requestAnimationFrame(() => card.classList.add("in"));

    const remove = () => host.remove();
    const timer = setTimeout(remove, HIDE_AFTER_MS);
    close.addEventListener("click", () => {
      clearTimeout(timer);
      chrome.storage.sync.set({ tp_review: "dismissed" });
      remove();
    });
    cta.addEventListener("click", () => {
      clearTimeout(timer);
      chrome.storage.sync.set({ tp_review: "clicked" });
      remove();
    });
  }

  // Called by content.js once a transfer has landed. Never throws: a review
  // ask must not be able to break a transfer.
  globalThis.tpAskReview = async function () {
    try {
      const s = await chrome.storage.sync.get([
        "tp_landed",
        "tp_transfers",
        "tp_review",
        "tp_review_shown",
        "tp_lang"
      ]);
      const landed = (s.tp_landed || 0) + 1;
      await chrome.storage.sync.set({ tp_landed: landed });
      // tp_transfers is the popup's older counter: it lets people who already
      // used ThreadPort before this version count from their real history.
      const count = Math.max(landed, s.tp_transfers || 0);
      if (s.tp_review || count < ASK_FROM) return false;

      const shown = (s.tp_review_shown || 0) + 1;
      const update = { tp_review_shown: shown };
      // Last showing: close the question for the popup banner too. A click on
      // the card still overwrites this with "clicked" or "dismissed".
      if (shown >= MAX_SHOWN) update.tp_review = "ignored";
      await chrome.storage.sync.set(update);

      const lang =
        s.tp_lang ||
        ((navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en");
      render(TEXT[lang] || TEXT.en);
      return true;
    } catch (_) {
      return false;
    }
  };
})();
