// Saved chats ("the shelf"): conversations the user parks in this browser to
// open them later from another account of the same AI. Everything stays in
// chrome.storage.local until the user deletes it; nothing is sent anywhere.
//
// Layout: one small index (tp_shelf) with what the list needs, and one entry
// per chat (tp_chat_<id>) with its messages, so the popup can show a count
// without loading every conversation.
"use strict";

const TP_SHELF_KEY = "tp_shelf";
const TP_SHELF_FILE_KIND = "threadport-saved-chats";
const TP_SHELF_FILE_VERSION = 1;

const tpShelfChatKey = (id) => "tp_chat_" + id;
const tpShelfKnown = (platform) => Object.prototype.hasOwnProperty.call(TP_PLATFORMS, platform);

function tpShelfNewId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

const tpShelfTitle = (raw, platform) => {
  const clean = String(raw || "").replace(/\s+/g, " ").trim().slice(0, 200);
  const label = tpShelfKnown(platform) ? TP_PLATFORMS[platform].label : "AI";
  return clean || `${label} conversation`;
};

// Only what a transcript needs, whatever the source handed us.
function tpShelfMessages(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach((m) => {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return;
    if (typeof m.text !== "string" || !m.text.trim()) return;
    const msg = { role: m.role, text: m.text };
    if (typeof m.platform === "string" && m.platform) msg.platform = m.platform.slice(0, 40);
    out.push(msg);
  });
  return out;
}

async function tpShelfList() {
  const data = await chrome.storage.local.get(TP_SHELF_KEY);
  const list = Array.isArray(data[TP_SHELF_KEY]) ? data[TP_SHELF_KEY] : [];
  return list.slice().sort((a, b) => b.savedAt - a.savedAt);
}

async function tpShelfGet(id) {
  const key = tpShelfChatKey(id);
  const data = await chrome.storage.local.get(key);
  return data[key] || null;
}

// Saving the same conversation again refreshes it instead of duplicating it.
// Returns {ok, id, replaced} or {ok:false, error: "empty" | "full" | text}.
async function tpShelfAdd(chat) {
  const messages = tpShelfMessages(chat && chat.messages);
  if (!chat || !tpShelfKnown(chat.platform) || !messages.length) {
    return { ok: false, error: "empty" };
  }
  const list = await tpShelfList();
  const convId = chat.convId ? String(chat.convId).slice(0, 120) : null;
  const old = convId
    ? list.find((x) => x.platform === chat.platform && x.convId === convId)
    : null;
  const id = old ? old.id : tpShelfNewId();
  const entry = {
    id,
    platform: chat.platform,
    convId,
    title: tpShelfTitle(chat.title, chat.platform),
    n: messages.length,
    acct: chat.acct || null,
    savedAt: chat.savedAt || Date.now(),
    openedAt: null
  };
  const next = list.filter((x) => x.id !== id).concat([entry]);
  try {
    // One write for both, so the index can never point at a missing chat.
    await chrome.storage.local.set({
      [tpShelfChatKey(id)]: { messages },
      [TP_SHELF_KEY]: next
    });
  } catch (e) {
    const full = /quota/i.test(String(e && e.message ? e.message : e));
    return { ok: false, error: full ? "full" : String(e) };
  }
  return { ok: true, id, replaced: !!old };
}

async function tpShelfRemove(ids) {
  const gone = new Set([].concat(ids));
  const list = await tpShelfList();
  await chrome.storage.local.set({ [TP_SHELF_KEY]: list.filter((x) => !gone.has(x.id)) });
  await chrome.storage.local.remove([...gone].map(tpShelfChatKey));
}

async function tpShelfMarkOpened(id) {
  const list = await tpShelfList();
  const item = list.find((x) => x.id === id);
  if (!item) return false;
  item.openedAt = Date.now();
  await chrome.storage.local.set({ [TP_SHELF_KEY]: list });
  return true;
}

// ---------- File, for a different browser, profile or computer ----------
async function tpShelfExport() {
  const list = await tpShelfList();
  const chats = [];
  for (const item of list) {
    const body = await tpShelfGet(item.id);
    if (!body) continue;
    chats.push({
      platform: item.platform,
      convId: item.convId,
      title: item.title,
      acct: item.acct,
      savedAt: item.savedAt,
      messages: body.messages
    });
  }
  return {
    kind: TP_SHELF_FILE_KIND,
    version: TP_SHELF_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    chats
  };
}

// The file comes from the user's disk: treat it as untrusted. Anything that
// isn't a known platform with real messages is skipped.
async function tpShelfImport(text) {
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (_) {
    return { ok: false, error: "not-a-file" };
  }
  if (!data || data.kind !== TP_SHELF_FILE_KIND || !Array.isArray(data.chats)) {
    return { ok: false, error: "not-a-file" };
  }
  let added = 0;
  let skipped = 0;
  for (const c of data.chats) {
    const res =
      c && typeof c === "object"
        ? await tpShelfAdd({
            platform: String(c.platform || ""),
            convId: c.convId ? String(c.convId) : null,
            title: c.title,
            acct: /^[0-9a-f]{16}$/.test(c.acct || "") ? c.acct : null,
            savedAt: Number.isFinite(c.savedAt) ? c.savedAt : Date.now(),
            messages: c.messages
          })
        : { ok: false, error: "empty" };
    if (res.ok) added++;
    else if (res.error === "full") return { ok: false, error: "full", added, skipped };
    else skipped++;
  }
  return { ok: true, added, skipped };
}

if (typeof globalThis !== "undefined") {
  Object.assign(globalThis, {
    tpShelfList,
    tpShelfGet,
    tpShelfAdd,
    tpShelfRemove,
    tpShelfMarkOpened,
    tpShelfExport,
    tpShelfImport
  });
}
