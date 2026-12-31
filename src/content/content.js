// Content script entry point. Three jobs:
// 1) Answer popup requests to extract the current conversation.
// 2) Answer the saved-chats page: list the user's chats, read one of them,
//    tell which account is signed in (as a one-way tag).
// 3) On page load, check for a pending transfer addressed to this platform
//    and inject it into the composer.
"use strict";

(() => {
  const platformId = tpDetectPlatform(location.hostname);
  if (!platformId) return;

  const PENDING_KEY = "tp_pending";
  const PENDING_TTL_MS = 3 * 60 * 1000;

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "TP_EXTRACT") {
      // Async: ChatGPT may need a scroll sweep to defeat list virtualization.
      Promise.resolve(tpExtractAsync(platformId))
        .catch(() => tpExtract(platformId))
        .then((messages) =>
          sendResponse({
            platform: platformId,
            title: document.title,
            messages
          })
        );
      return true;
    }
    const asks = {
      TP_LIST: () => tpListChats(platformId, msg.offset),
      TP_READ: () => tpReadChat(platformId, msg.id),
      TP_ACCOUNT: () => tpAccountTag(platformId)
    };
    if (msg && Object.prototype.hasOwnProperty.call(asks, msg.type)) {
      Promise.resolve()
        .then(asks[msg.type])
        .then((data) => sendResponse({ ok: data != null, data }))
        .catch((e) => sendResponse({ ok: false, error: String(e) }));
      return true;
    }
    return false;
  });

  async function checkPendingTransfer() {
    const data = await chrome.storage.local.get(PENDING_KEY);
    const pending = data[PENDING_KEY];
    if (!pending) return;
    if (pending.target !== platformId) return;
    if (Date.now() - pending.created > PENDING_TTL_MS) {
      await chrome.storage.local.remove(PENDING_KEY);
      return;
    }
    // Claim it before injecting so a second tab doesn't double-inject.
    await chrome.storage.local.remove(PENDING_KEY);

    const result = await tpInject(platformId, pending.text, !!pending.autoSend);
    chrome.runtime
      .sendMessage({
        type: "TP_TRANSFER_RESULT",
        platform: platformId,
        result,
        shelfId: pending.shelfId || null
      })
      .catch(() => {});

    // The chat is in the composer: the best moment to ask for a review.
    if (result && result.ok && result.landed && typeof tpAskReview === "function") {
      setTimeout(tpAskReview, 1500);
    }
  }

  checkPendingTransfer();
})();
