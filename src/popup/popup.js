// Popup logic: detect conversation on the active tab, enforce the free-tier
// quota, and kick off transfers via the background worker.
"use strict";

// Quota and paid status live in common/quota.js, shared with the saved-chats
// page. Show the Pro hint once the user is this close to the limit.
const PRO_HINT_AT = 3;
const REPORT_URL = "https://github.com/megarampo/threadport/issues";
// One-time review ask, shown after this many successful transfers.
const REVIEW_AFTER = 3;
const REVIEW_URL = navigator.userAgent.includes("Edg/")
  ? "https://microsoftedge.microsoft.com/addons/detail/hfegopjfooabblaccgifjfomanedeapc"
  : "https://chromewebstore.google.com/detail/kclkpikpgnldnpnmojkcnoclcihmhhmd/reviews";
const extpay = ExtPay("threadport");

const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove("hidden");
const hideAll = () =>
  [
    "state-unsupported",
    "state-enable",
    "state-loading",
    "state-empty",
    "state-ready",
    "state-limit",
    "export",
    "shelf",
    "shelf-save",
    "shelf-sep"
  ].forEach((id) => $(id).classList.add("hidden"));

// Optional platforms (Mistral, Perplexity…) need their host permission
// granted once. The request must run inside a click handler (user gesture).
async function hasPlatformPermission(p) {
  if (!p.optional) return true;
  try {
    return await chrome.permissions.contains({ origins: p.origins });
  } catch (_) {
    return false;
  }
}

async function requestPlatformPermission(p) {
  if (!p.optional) return true;
  try {
    return await chrome.permissions.request({ origins: p.origins });
  } catch (_) {
    return false;
  }
}

// After a grant, tabs already open on that platform have no content script
// yet (dynamic registration only covers future loads) — inject it now.
async function injectContentScripts(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [
        "src/common/platforms.js",
        "src/common/transcript.js",
        "src/content/extractors.js",
        "src/content/injector.js",
        "src/content/review.js",
        "src/content/content.js"
      ]
    });
  } catch (_) {
    /* already injected or tab not scriptable */
  }
}

async function maybeShowReview() {
  const { tp_transfers = 0, tp_review = null } = await chrome.storage.sync.get([
    "tp_transfers",
    "tp_review"
  ]);
  if (tp_review || tp_transfers < REVIEW_AFTER) return;
  show("review");
  $("review-link").onclick = (e) => {
    e.preventDefault();
    chrome.storage.sync.set({ tp_review: "clicked" });
    chrome.tabs.create({ url: REVIEW_URL });
  };
  $("review-dismiss").onclick = () => {
    chrome.storage.sync.set({ tp_review: "dismissed" });
    $("review").classList.add("hidden");
  };
}

// Tab titles carry the site name ("ChatGPT - My chat", "My chat | Perplexity").
function cleanTitle(raw, label) {
  const site = "(ChatGPT|Claude|Gemini|Perplexity|Mistral AI|Mistral|Le Chat|Google Gemini)";
  const t = (raw || "")
    .replace(new RegExp("^" + site + "\\s*[-–—|:]\\s*", "i"), "")
    .replace(new RegExp("\\s*[-–—|:]\\s*" + site + "$", "i"), "")
    .trim();
  return t && !new RegExp("^" + site + "$", "i").test(t) ? t : `${label} conversation`;
}

function exportFileName(title, platformId) {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // drop accents: "rápidas" → "rapidas"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const date = new Date().toISOString().slice(0, 10);
  return `threadport-${platformId}-${date}${slug ? "-" + slug : ""}.md`;
}

function flash(id, msg) {
  const el = $(id);
  const old = el.textContent;
  el.textContent = msg;
  setTimeout(() => (el.textContent = old), 1500);
}

// Markdown export is free and unlimited: it's the door people come in by
// (they search "export chat"), transfers are what Pro sells.
function setupExport(extraction, source) {
  const title = cleanTitle(extraction.title, source.label);
  const md = () => tpBuildMarkdown(source.label, title, extraction.messages);
  show("export");
  $("copy-md").onclick = async () => {
    try {
      await navigator.clipboard.writeText(md());
      flash("copy-md", t("copied"));
    } catch (_) {
      flash("copy-md", t("copyFailed"));
    }
  };
  $("download-md").onclick = () => {
    const blob = new Blob([md()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName(title, source.id);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    flash("download-md", t("saved"));
  };
}

// "Moving to another account?": save the open chat for later, or go to the
// page where several can be picked, opened, deleted or moved in a file.
// `resp` is null when there is no conversation on this tab.
async function setupShelf(tab, platformId, resp) {
  const count = (await tpShelfList()).length;
  const canPick = platformId === "chatgpt" || platformId === "claude";
  if (!resp && !count && !canPick) return;

  const openBtn = $("shelf-open");
  const label = (n) => (n ? t("shelfSaved", { n }) : t("shelfPick"));
  openBtn.textContent = label(count);
  openBtn.onclick = () => {
    const q = new URLSearchParams();
    if (tab && platformId) {
      q.set("tab", String(tab.id));
      q.set("ai", platformId);
    }
    chrome.tabs.create({ url: chrome.runtime.getURL("src/shelf/shelf.html") + "?" + q });
    window.close();
  };
  show("shelf");
  if (!resp) return;

  show("shelf-save");
  show("shelf-sep");
  $("shelf-save").onclick = async () => {
    const acct = await chrome.tabs
      .sendMessage(tab.id, { type: "TP_ACCOUNT" })
      .then((r) => (r && r.ok ? r.data : null))
      .catch(() => null);
    const source = TP_PLATFORMS[resp.platform];
    const res = await tpShelfAdd({
      platform: resp.platform,
      convId: tpConvId(resp.platform, tab.url),
      title: cleanTitle(resp.title, source.label),
      acct,
      messages: resp.messages
    });
    flash("shelf-save", res.ok ? t("saved") : t(res.error === "full" ? "shelfFull" : "copyFailed"));
    openBtn.textContent = label((await tpShelfList()).length);
  };
}

function renderQuota(q) {
  const chip = $("quota");
  chip.textContent = q.pro ? t("pro") : t("quota", { left: q.left, limit: freeLimit() });
  // Free users can always reach the Pro page from the counter chip.
  chip.classList.toggle("clickable", !q.pro);
  if (!q.pro) chip.title = t("quotaGoPro");
  chip.onclick = q.pro ? null : () => extpay.openPaymentPage();
}

async function init() {
  await tpInitLang();
  tpApplyStatic();
  const quota = await getQuota();
  renderQuota(quota);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const platformId = tab && tab.url ? tpDetectPlatform(new URL(tab.url).hostname) : null;

  hideAll();
  if (!platformId) {
    show("state-unsupported");
    setupShelf(tab, null, null);
    return;
  }

  const sourcePlatform = TP_PLATFORMS[platformId];
  if (sourcePlatform.optional && !(await hasPlatformPermission(sourcePlatform))) {
    show("state-enable");
    $("enable-text").innerHTML = t("enableQ", { ai: sourcePlatform.label });
    $("enable-btn").onclick = async () => {
      const ok = await requestPlatformPermission(sourcePlatform);
      if (!ok) return;
      await injectContentScripts(tab.id);
      init();
    };
    return;
  }

  show("state-loading");
  const extract = () => chrome.tabs.sendMessage(tab.id, { type: "TP_EXTRACT" });
  let resp = null;
  try {
    resp = await extract();
  } catch (_) {
    // No content script in this tab. On optional platforms that's expected
    // right after the permission grant (Chrome closes the popup during the
    // prompt): inject it now and retry instead of asking for a reload.
    if (sourcePlatform.optional) {
      await injectContentScripts(tab.id);
      try {
        resp = await extract();
      } catch (_) {
        /* fall through to the reload hint */
      }
    }
  }
  hideAll();

  if (!resp || !resp.messages || resp.messages.length === 0) {
    show("state-empty");
    $("report-link").href = REPORT_URL;
    if (!resp) {
      $("empty-text").textContent = t("reloadHint");
    }
    setupShelf(tab, platformId, null);
    return;
  }

  const source = TP_PLATFORMS[resp.platform];
  setupExport(resp, source);
  setupShelf(tab, platformId, resp);

  if (!quota.pro && quota.left <= 0) {
    show("state-limit");
    $("upgrade").onclick = () => extpay.openPaymentPage();
    return;
  }

  $("detected").innerHTML = t("detected", { ai: source.label, n: resp.messages.length });
  show("state-ready");
  maybeShowReview();
  const hint = $("pro-hint");
  if (!quota.pro && quota.left <= PRO_HINT_AT) {
    hint.innerHTML = t("proHint", { left: quota.left });
    hint.classList.remove("hidden");
    $("pro-link").onclick = (e) => {
      e.preventDefault();
      extpay.openPaymentPage();
    };
  } else {
    hint.classList.add("hidden");
  }

  const targetsEl = $("targets");
  targetsEl.innerHTML = "";
  Object.values(TP_PLATFORMS)
    .filter((p) => p.id !== resp.platform)
    .forEach((p) => {
      const btn = document.createElement("button");
      btn.textContent = "→ " + p.label;
      btn.addEventListener("click", async () => {
        if (!(await hasPlatformPermission(p))) {
          const ok = await requestPlatformPermission(p);
          if (!ok) return;
        }
        transfer(resp, p);
      });
      targetsEl.appendChild(btn);
    });
  // Same AI, fresh chat: the answer to "this thread got too long / slow".
  const same = document.createElement("button");
  same.className = "same";
  same.textContent = t("sameChat", { ai: source.label });
  same.addEventListener("click", () => transfer(resp, source));
  targetsEl.appendChild(same);

  async function transfer(extraction, target) {
    const { text, truncated } = tpBuildHandoff(
      source.label,
      target.label,
      extraction.messages
    );
    const status = $("status");
    status.classList.remove("hidden");
    status.textContent = t(truncated ? "openingTrimmed" : "opening", { ai: target.label });

    const res = await chrome.runtime.sendMessage({
      type: "TP_TRANSFER",
      target: target.id,
      text,
      autoSend: $("autosend").checked
    });
    if (res && res.ok) {
      await bumpQuota();
      await bumpTransfers();
      window.close();
    } else {
      status.textContent = t("error") + (res && res.error);
    }
  }
}

document.querySelectorAll(".lang button").forEach((b) => {
  b.addEventListener("click", async () => {
    if (b.dataset.lang === tpLang) return;
    await tpSetLang(b.dataset.lang);
    init();
  });
});

init();
