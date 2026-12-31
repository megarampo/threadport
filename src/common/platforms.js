// Platform registry shared by content scripts, popup and background.
// Everything DOM-specific lives in extractors.js / injector.js; this file
// only knows identity, URLs and display metadata.
"use strict";

const TP_PLATFORMS = {
  chatgpt: {
    id: "chatgpt",
    label: "ChatGPT",
    newChatUrl: "https://chatgpt.com/",
    hosts: ["chatgpt.com", "chat.openai.com"]
  },
  claude: {
    id: "claude",
    label: "Claude",
    newChatUrl: "https://claude.ai/new",
    hosts: ["claude.ai"]
  },
  gemini: {
    id: "gemini",
    label: "Gemini",
    newChatUrl: "https://gemini.google.com/app",
    hosts: ["gemini.google.com"]
  },
  // Optional platforms: their host permission is requested on first use
  // (optional_host_permissions in the manifest) so adding them never forces
  // existing users through Chrome's "extension disabled until re-approved"
  // flow. The background worker registers their content scripts dynamically
  // once the permission is granted.
  mistral: {
    id: "mistral",
    label: "Mistral",
    newChatUrl: "https://chat.mistral.ai/chat",
    hosts: ["chat.mistral.ai"],
    optional: true,
    origins: ["https://chat.mistral.ai/*"]
  },
  perplexity: {
    id: "perplexity",
    label: "Perplexity",
    newChatUrl: "https://www.perplexity.ai/",
    hosts: ["perplexity.ai"],
    optional: true,
    origins: ["https://www.perplexity.ai/*"]
  }
};

function tpDetectPlatform(hostname) {
  const host = (hostname || "").toLowerCase();
  for (const p of Object.values(TP_PLATFORMS)) {
    if (p.hosts.some((h) => host === h || host.endsWith("." + h))) return p.id;
  }
  return null;
}

// The conversation id in a chat URL, or null on a new / unknown page. Used to
// recognize a chat that was already saved, never to fetch by itself.
const TP_CONV_PATHS = {
  chatgpt: /\/c\/([0-9a-f-]{36})/i,
  claude: /\/chat\/([0-9a-f-]{36})/i,
  gemini: /\/app\/([0-9a-f]{8,})/i,
  mistral: /\/chat\/([0-9a-f-]{36})/i,
  perplexity: /\/search\/([^/?#]{8,120})/i
};

function tpConvId(platformId, url) {
  const re = TP_CONV_PATHS[platformId];
  if (!re) return null;
  try {
    const m = new URL(url).pathname.match(re);
    return m ? m[1] : null;
  } catch (_) {
    return null;
  }
}

// Expose for content scripts (classic scripts share the page's isolated world).
if (typeof globalThis !== "undefined") {
  globalThis.TP_PLATFORMS = TP_PLATFORMS;
  globalThis.tpDetectPlatform = tpDetectPlatform;
  globalThis.tpConvId = tpConvId;
}
