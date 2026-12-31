// Free-tier quota and paid status, shared by the popup, the saved-chats page
// and the background worker. Each of them declares its own `extpay` instance
// (the background's must exist before anything else); this file only uses it.
"use strict";

// Free tier: 10 transfers a month through September 2026, 5 from October on
// (nobody gets cut off mid-month by the update). Markdown export stays free.
const FREE_LIMIT_CHANGE_MONTH = "2026-10";
const freeLimit = () => (monthKey() >= FREE_LIMIT_CHANGE_MONTH ? 5 : 10);

function monthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Paid status: ExtensionPay is the source of truth; tp_pro is the founder /
// manual override. If ExtensionPay can't be reached, fall back to its own
// locally cached status so paying users are never locked out offline.
async function isPaid() {
  const { tp_pro } = await chrome.storage.sync.get("tp_pro");
  if (tp_pro) return true;
  try {
    const user = await extpay.getUser();
    return !!user.paid;
  } catch (_) {
    const { extensionpay_user } = await chrome.storage.sync.get("extensionpay_user");
    return !!(extensionpay_user && extensionpay_user.paid);
  }
}

async function getQuota() {
  if (await isPaid()) return { pro: true, used: 0, left: Infinity };
  const { tp_quota } = await chrome.storage.sync.get("tp_quota");
  const q = tp_quota && tp_quota.month === monthKey() ? tp_quota : { month: monthKey(), used: 0 };
  return { pro: false, used: q.used, left: Math.max(0, freeLimit() - q.used) };
}

async function bumpQuota() {
  const q = await getQuota();
  if (q.pro) return;
  await chrome.storage.sync.set({
    tp_quota: { month: monthKey(), used: q.used + 1 }
  });
}

// Lifetime transfer count (Pro included), only used for the review ask.
async function bumpTransfers() {
  const { tp_transfers = 0 } = await chrome.storage.sync.get("tp_transfers");
  await chrome.storage.sync.set({ tp_transfers: tp_transfers + 1 });
}
