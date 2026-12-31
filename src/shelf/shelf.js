// Saved-chats page: pick chats in one account, open them in another.
// Reading happens in the AI's own tab (content script); this page only asks,
// stores the answers in chrome.storage.local and starts transfers through the
// background worker, exactly like the popup does.
"use strict";

const extpay = ExtPay("threadport");
const $ = (id) => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const params = new URLSearchParams(location.search);
const tabId = Number(params.get("tab")) || null;
const ai = ["chatgpt", "claude"].includes(params.get("ai")) ? params.get("ai") : null;

const picked = { items: [], next: 0, chosen: new Set(), busy: false };
let quota = null;
let opening = null; // {id, title, platform} while a chat is on its way

const ask = (id, msg) =>
  chrome.tabs
    .sendMessage(id, msg)
    .then((r) => (r && r.ok ? r.data : null))
    .catch(() => null);

const dateText = (ms) =>
  ms
    ? new Date(ms).toLocaleDateString(tpLang === "es" ? "es" : "en", {
        year: "numeric",
        month: "short",
        day: "numeric"
      })
    : "";

function say(id, text) {
  $(id).textContent = text;
  show(id, !!text);
}

// ---------- 1. Choose ----------
async function loadList() {
  const label = ai && TP_PLATFORMS[ai].label;
  show("pick-help", !ai || !tabId);
  if (!ai || !tabId) return;

  show("pick-retry", false);
  say("pick-state", t("sLoading"));
  const page = await ask(tabId, { type: "TP_LIST", offset: picked.next || 0 });
  if (!page) {
    say("pick-state", t("sListFail", { ai: label }));
    show("pick-retry");
    return;
  }
  const known = new Set(picked.items.map((x) => x.id));
  picked.items = picked.items.concat(page.items.filter((x) => !known.has(x.id)));
  picked.next = page.next;
  say("pick-state", picked.items.length ? "" : t("sNone"));
  await renderPick();
}

async function renderPick() {
  if (!ai) return;
  const saved = new Set(
    (await tpShelfList()).filter((x) => x.platform === ai && x.convId).map((x) => x.convId)
  );
  const list = $("pick-list");
  list.textContent = "";
  picked.items.forEach((item) => {
    const li = document.createElement("li");
    const row = document.createElement("label");
    row.className = "row";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = picked.chosen.has(item.id);
    box.disabled = picked.busy;
    box.addEventListener("change", () => {
      if (box.checked) picked.chosen.add(item.id);
      else picked.chosen.delete(item.id);
      renderPickActions();
    });
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = item.title || t("sUntitled");
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = [saved.has(item.id) ? t("sIn") : "", dateText(item.updated)]
      .filter(Boolean)
      .join(" · ");
    row.append(box, title, meta);
    li.append(row);
    list.append(li);
  });
  $("pick-from").textContent = t("sFrom", { ai: TP_PLATFORMS[ai].label });
  $("pick-missing").textContent = t("sMissing", { ai: TP_PLATFORMS[ai].label });
  show("pick", picked.items.length > 0);
  show("pick-more", picked.next != null);
  renderPickActions();
}

function renderPickActions() {
  const n = picked.chosen.size;
  $("pick-save").textContent = t("sSaveSel", { n });
  $("pick-save").disabled = picked.busy || n === 0;
  $("pick-more").disabled = picked.busy;
  $("pick-all").disabled = picked.busy;
  $("pick-all").checked = n > 0 && n === picked.items.length;
  $("pick-all").indeterminate = n > 0 && n < picked.items.length;
}

async function saveChosen() {
  const todo = picked.items.filter((x) => picked.chosen.has(x.id));
  if (!todo.length || picked.busy) return;
  picked.busy = true;
  await renderPick();
  const acct = await ask(tabId, { type: "TP_ACCOUNT" });
  let ok = 0;
  let failed = 0;
  let inARow = 0;
  let full = false;
  for (let i = 0; i < todo.length; i++) {
    say("pick-result", t("sSaving", { i: i + 1, n: todo.length }));
    const item = todo[i];
    const messages = await ask(tabId, { type: "TP_READ", id: item.id });
    const res = messages
      ? await tpShelfAdd({ platform: ai, convId: item.id, title: item.title, acct, messages })
      : { ok: false };
    if (res.ok) {
      ok++;
      inARow = 0;
      picked.chosen.delete(item.id);
    } else if (res.error === "full") {
      full = true;
      break;
    } else {
      failed++;
      // Three in a row usually means the site wants a pause: stop asking. What
      // is left stays selected, so saving again picks up from here.
      if (++inARow === 3) {
        failed = todo.length - ok;
        break;
      }
    }
    // One at a time and unhurried: these are requests to the user's own account.
    if (i < todo.length - 1) await wait(500);
  }
  picked.busy = false;
  await renderPick();
  say(
    "pick-result",
    [t("sSavedN", { n: ok }), failed ? t("sFailedN", { n: failed }) : "", full ? t("sFull") : ""]
      .filter(Boolean)
      .join(" ")
  );
}

// ---------- 2. File ----------
async function downloadFile() {
  const data = await tpShelfExport();
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `threadport-saved-chats-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function loadFile(file) {
  if (!file) return;
  const res = await tpShelfImport(await file.text());
  if (res.ok) say("file-result", t("sLoaded", { n: res.added }));
  else say("file-result", t(res.error === "full" ? "sFull" : "sBadFile"));
}

// ---------- 3. Open ----------
const outOfFree = () => !!quota && !quota.pro && quota.left <= 0;

async function renderQuotaLine() {
  quota = await getQuota();
  const out = outOfFree();
  $("quota-line").textContent = quota.pro
    ? t("sQuotaPro")
    : t("sQuotaFree", { left: quota.left, limit: freeLimit() });
  $("limit-text").textContent = t("sLimit", { limit: freeLimit() });
  show("quota-line", !out);
  show("go-pro", !quota.pro && !out);
  show("limit", out);
}

// The buttons stay alive at the limit: a dead one says nothing. A click
// points at the notice that explains it and how to go on.
function pointAtLimit() {
  const box = $("limit");
  box.classList.remove("nudge");
  void box.offsetWidth; // restart the animation
  box.classList.add("nudge");
  box.scrollIntoView({ block: "nearest" });
  $("limit-pro").focus();
}

async function renderSaved() {
  const list = await tpShelfList();
  const ul = $("saved-list");
  ul.textContent = "";
  list.forEach((item) => {
    const label = TP_PLATFORMS[item.platform].label;
    const li = document.createElement("li");
    li.className = "saved";

    const info = document.createElement("div");
    info.className = "info";
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = item.title;
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = [
      label,
      t("sMsgs", { n: item.n }),
      dateText(item.savedAt),
      item.openedAt ? t("sOpened") + " ✓" : ""
    ]
      .filter(Boolean)
      .join(" · ");
    info.append(title, meta);

    const buttons = document.createElement("div");
    buttons.className = "buttons";
    const open = document.createElement("button");
    open.type = "button";
    open.className = item.openedAt ? "btn" : "btn main";
    open.textContent = item.openedAt ? t("sAgain") : t("sOpen", { ai: label });
    open.disabled = !!opening;
    open.addEventListener("click", () => openChat(item));
    const del = document.createElement("button");
    del.type = "button";
    del.className = "link-btn danger";
    del.textContent = t("sDelete");
    del.setAttribute("aria-label", `${t("sDelete")}: ${item.title}`);
    del.addEventListener("click", () => tpShelfRemove(item.id));
    buttons.append(open, del);

    li.append(info, buttons);
    ul.append(li);
  });
  show("saved-empty", list.length === 0);
  show("delete-all", list.length > 0);
  $("file-save").disabled = list.length === 0;
  if (!list.length) show("delete-sure", false);
}

// Which account is signed in right now, asked to the most recent tab of that
// AI. Null when there is no such tab or it can't tell: then we don't warn.
async function currentAccount(platformId) {
  const p = TP_PLATFORMS[platformId];
  const tabs = await chrome.tabs
    .query({ url: p.hosts.map((h) => `https://${h}/*`) })
    .catch(() => []);
  tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return tabs.length ? ask(tabs[0].id, { type: "TP_ACCOUNT" }) : null;
}

async function openChat(item, anyway) {
  if (opening) return;
  const p = TP_PLATFORMS[item.platform];
  if (p.optional) {
    // Must run before any await: Chrome only grants it inside the click.
    const granted = await chrome.permissions.request({ origins: p.origins }).catch(() => false);
    if (!granted) return;
  }
  opening = { id: item.id, title: item.title, platform: item.platform };
  say("open-state", ""); // drop the previous chat's message right away
  await renderSaved();

  // Asked again on every click: a payment or a new month may have changed it
  // since the page was opened.
  await renderQuotaLine();
  if (outOfFree()) {
    opening = null;
    await renderSaved();
    pointAtLimit();
    return;
  }

  if (!anyway && item.acct && item.acct === (await currentAccount(item.platform))) {
    opening = null;
    await renderSaved();
    say("open-state", t("sSameAcct"));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = t("sAnyway");
    btn.addEventListener("click", () => openChat(item, true));
    const line = document.createElement("div");
    line.append(btn);
    $("open-state").append(line);
    return;
  }

  const body = await tpShelfGet(item.id);
  if (!body) {
    opening = null;
    await renderSaved();
    return;
  }
  say("open-state", t("sOpening", { ai: p.label }));
  const { text } = tpBuildHandoff(p.label, p.label, body.messages, null, { title: item.title });
  const res = await chrome.runtime
    .sendMessage({
      type: "TP_TRANSFER",
      target: item.platform,
      text,
      autoSend: $("auto").checked,
      shelfId: item.id
    })
    .catch(() => null);
  if (!res || !res.ok) {
    opening = null;
    await renderSaved();
    say("open-state", t("error") + ((res && res.error) || ""));
    return;
  }
  // The new tab reports back within its own 30 s limit. If it never does
  // (closed, signed out), free the buttons anyway.
  const mine = opening;
  setTimeout(() => {
    if (opening === mine) finishOpening("sNotArrived");
  }, 45000);
}

async function finishOpening(outcome) {
  const o = opening;
  if (!o) return;
  opening = null;
  say("open-state", t(outcome, { title: o.title, ai: TP_PLATFORMS[o.platform].label }));
  await renderQuotaLine();
  await renderSaved();
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "TP_TRANSFER_RESULT" && opening && msg.shelfId === opening.id) {
    const r = msg.result;
    const arrived = r && r.ok && r.landed;
    // The background counts it at the same moment; give it time to write.
    setTimeout(
      () => finishOpening(arrived ? (r.sent ? "sArrived" : "sPasted") : "sNotArrived"),
      400
    );
  }
  return false;
});

// Saved or deleted here, in the popup or in another copy of this page.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.tp_shelf) {
    renderSaved();
    if (!picked.busy) renderPick();
  }
  if (area === "sync" && (changes.tp_quota || changes.extensionpay_user || changes.tp_pro)) {
    renderQuotaLine().then(renderSaved);
  }
});

// ---------- Wiring ----------
$("pick-retry").onclick = loadList;
$("pick-more").onclick = loadList;
$("pick-save").onclick = saveChosen;
$("pick-all").onchange = (e) => {
  picked.chosen = new Set(e.target.checked ? picked.items.map((x) => x.id) : []);
  renderPick();
};
$("file-save").onclick = downloadFile;
$("file-load").onclick = () => $("file-input").click();
$("file-input").onchange = async (e) => {
  await loadFile(e.target.files[0]);
  e.target.value = "";
};
$("go-pro").onclick = () => extpay.openPaymentPage();
$("limit-pro").onclick = () => extpay.openPaymentPage();
$("auto").onchange = (e) => chrome.storage.local.set({ tp_shelf_auto: e.target.checked });
$("delete-all").onclick = async () => {
  $("delete-text").textContent = t("sDeleteSure", { n: (await tpShelfList()).length });
  show("delete-sure");
};
$("delete-no").onclick = () => show("delete-sure", false);
$("delete-yes").onclick = async () => {
  await tpShelfRemove((await tpShelfList()).map((x) => x.id));
  show("delete-sure", false);
};

async function render() {
  tpApplyStatic();
  document.documentElement.lang = tpLang;
  document.title = t("sTitle") + " · ThreadPort";
  await renderQuotaLine();
  await renderSaved();
  await renderPick();
}

document.querySelectorAll(".lang button").forEach((b) => {
  b.addEventListener("click", async () => {
    await tpSetLang(b.dataset.lang);
    ["pick-result", "file-result", "open-state"].forEach((id) => say(id, ""));
    render();
  });
});

(async () => {
  await tpInitLang();
  const { tp_shelf_auto = true } = await chrome.storage.local.get("tp_shelf_auto");
  $("auto").checked = tp_shelf_auto;
  await render();
  loadList();
})();
