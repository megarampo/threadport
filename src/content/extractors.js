// Per-platform conversation extraction via DOM scraping.
// Each platform has an ordered list of strategies; the first one that yields
// messages wins. When a site ships a redesign, add a new strategy at the top
// instead of editing the old one — old strategies keep working as fallbacks
// for users on staged rollouts of the previous UI.
"use strict";

(() => {
  // Elements that pollute innerText: interactive widgets (ChatGPT renders
  // weather/stocks/sports cards inside the message), buttons, icons,
  // screen-reader-only text and citation chips.
  const NOISE_SELECTORS = [
    '[data-testid="dil-widget-shell"]', // ChatGPT inline widgets (weather etc.)
    "button",
    "svg",
    '[class*="sr-only"]',
    '[class*="cdk-visually-hidden"]', // Gemini a11y labels ("Has dicho" / "You said")
    '[class*="screen-reader"]',
    '[data-testid*="citation"]',
    '[class*="citation"]', // Perplexity inline source chips
    // Gemini in-message components that aren't message text:
    "old-weather-card",
    "sources-list",
    "message-actions",
    "thinking-overlay",
    "election-info-disclaimer",
    "sensitive-memories-banner",
    "freemium-rag-disclaimer",
    "audio",
    "video"
  ].join(", ");

  // Filenames as chat UIs show them on attachment chips.
  // Any filename Windows/macOS would accept (accents included — "Política.pdf"),
  // on a single line, with a known document / image / code extension.
  const FILE_RE =
    /^[^\\/:*?"<>|\n\r]{1,120}\.(pdf|docx?|xlsx?|pptx?|csv|tsv|txt|md|rtf|odt|json|xml|ya?ml|zip|png|jpe?g|gif|webp|svg|heic|py|js|ts|tsx|jsx|java|c|cpp|h|cs|go|rs|rb|php|html|css|sql|ipynb|log)$/i;

  // User turns render attachments as chips (filename + type/size label) next
  // to the text. Remove the whole chip so only the note we add remains.
  const CHIP_EXTRA_RE =
    /^(?:\s*(?:pdf|docx?|xlsx?|pptx?|csv|tsv|txt|md|json|xml|zip|png|jpe?g|gif|webp|svg|file|archivo|document|documento|image|imagen|spreadsheet|presentation|presentaci\u00f3n|hoja de c\u00e1lculo|\d+(?:[.,]\d+)?\s?(?:b|kb|mb|gb|bytes)))*\s*$/i;
  const stripFileChips = (root) => {
    root.querySelectorAll("span, div, a, p").forEach((el) => {
      if (!root.contains(el)) return; // already removed as part of an earlier chip
      const t = (el.textContent || "").trim();
      if (t.length > 130 || !FILE_RE.test(t)) return;
      // Climb only while everything around the filename is chip chrome
      // (type label, size) — never the user's own text, however short.
      let node = el;
      while (node.parentElement && node.parentElement !== root) {
        const pt = (node.parentElement.textContent || "").trim();
        const at = pt.indexOf(t);
        if (at < 0) break;
        const extra = (pt.slice(0, at) + " " + pt.slice(at + t.length)).trim();
        if (extra && !CHIP_EXTRA_RE.test(extra)) break;
        node = node.parentElement;
      }
      if (node !== root) node.remove();
    });
  };

  const clean = (el, opts) => {
    if (!el) return "";
    const clone = el.cloneNode(true);
    clone.querySelectorAll(NOISE_SELECTORS).forEach((n) => n.remove());
    if (opts && opts.user) stripFileChips(clone);
    fenceCodeBlocks(clone);
    markLists(clone);
    // innerText only computes line breaks for rendered nodes, so the clone
    // must briefly live in the DOM (off-screen).
    clone.style.position = "absolute";
    clone.style.left = "-99999px";
    document.body.appendChild(clone);
    const text = clone.innerText
      .replace(/ /g, " ")
      .replace(/\n[ \t]+\n/g, "\n\n") // whitespace-only lines (gaps between inline chips)
      .replace(/\n{3,}/g, "\n\n") // collapse blank-line explosions from nested blocks
      // A list item whose text sits in a <p> (Gemini) renders as "- \n\nText":
      // pull the text back up next to its marker.
      .replace(/^([-*]|\d+\.)[ \t]*\n+(?=\S)/gm, "$1 ")
      .trim();
    clone.remove();
    return text;
  };

  // Language labels that chat UIs render around a code block ("python",
  // "bash"…). ChatGPT and Claude put them inside <pre>, Gemini / Perplexity /
  // Mistral in a header row next to it. Either way they are chrome, not text.
  const LANG_LABELS = new Set(
    (
      "python javascript js typescript ts bash sh shell zsh html css json yaml yml " +
      "sql java c cpp c++ csharp c# go golang rust ruby php swift kotlin r markdown " +
      "md text plaintext plain txt xml toml ini dockerfile docker powershell ps1 jsx " +
      "tsx scss sass lua perl dart scala haskell matlab objective-c objc diff " +
      "makefile nginx http graphql regex code"
    ).split(" ")
  );
  const isLangLabel = (s) => LANG_LABELS.has((s || "").trim().toLowerCase());

  // innerText drops list markers, so "1. 2. 3." steps arrive as loose lines.
  // Put the markers back as text before reading the clone.
  const markLists = (root) => {
    root.querySelectorAll("ol").forEach((ol) => {
      let n = parseInt(ol.getAttribute("start") || "1", 10) || 1;
      Array.from(ol.children).forEach((li) => {
        if (li.tagName !== "LI") return;
        li.insertBefore(document.createTextNode(n + ". "), li.firstChild);
        n++;
      });
    });
    root.querySelectorAll("ul > li").forEach((li) => {
      li.insertBefore(document.createTextNode("- "), li.firstChild);
    });
  };

  // Rewrite every <pre> as a fenced Markdown block so the destination AI sees
  // real code (and the Markdown export is valid), dropping the label / copy
  // chrome around it. Runs on the detached clone, before innerText.
  const fenceCodeBlocks = (root) => {
    root.querySelectorAll("pre").forEach((pre) => {
      const code = pre.querySelector("code");
      let lang = "";
      const m = /language-([\w+#-]+)/.exec((code && code.className) || "");
      if (m) lang = m[1].toLowerCase();
      if (!lang) {
        // No language class (ChatGPT sometimes skips it): use the visible
        // header label inside <pre>, ignoring the code itself and its wrappers.
        const label = Array.from(pre.querySelectorAll("div, span")).find(
          (e) => !(code && (e.contains(code) || code.contains(e))) && isLangLabel(e.textContent)
        );
        if (label) lang = label.textContent.trim().toLowerCase();
      }
      const lines = ((code || pre).textContent || "").replace(/\r/g, "").split("\n");
      while (lines.length && !lines[0].trim()) lines.shift();
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (!code && lines.length && isLangLabel(lines[0])) {
        lang = lang || lines[0].trim().toLowerCase();
        lines.shift();
      }
      // The label can sit next to <pre> or a couple of wrappers up (Claude
      // puts it two levels above). Only elements whose whole text is a
      // language name are removed, so prose is never touched.
      let branch = pre;
      for (let up = 0; up < 3 && branch.parentElement && branch.parentElement !== root; up++) {
        const parent = branch.parentElement;
        Array.from(parent.children).forEach((sib) => {
          if (sib !== branch && isLangLabel(sib.textContent)) {
            lang = lang || sib.textContent.trim().toLowerCase();
            sib.remove();
          }
        });
        branch = parent;
      }
      const fenced = document.createElement("div");
      fenced.style.whiteSpace = "pre-wrap";
      fenced.textContent = "```" + lang + "\n" + lines.join("\n") + "\n```";
      pre.replaceWith(fenced);
    });
  };

  // Attachments never travel (we move text), but the destination AI should
  // know they existed. Detect file chips (an element whose whole text is a
  // filename) and real images (not avatars / icons) inside a user turn.
  const attachmentNotes = (scope) => {
    const notes = [];
    const seen = new Set();
    if (!scope) return notes;
    scope.querySelectorAll("span, div, a, p, button").forEach((el) => {
      const t = (el.textContent || "").trim();
      if (t.length > 130 || !FILE_RE.test(t) || seen.has(t)) return;
      seen.add(t);
      notes.push("[user attached: " + t + "]");
    });
    scope.querySelectorAll("img").forEach((img) => {
      const r = img.getBoundingClientRect();
      if (r.width < 48 || r.height < 48) return;
      const alt = (img.getAttribute("alt") || "").trim();
      const hint = alt + " " + (img.className || "") + " " + (img.currentSrc || img.src || "");
      if (/avatar|emoji|icon|logo|profile/i.test(hint)) return;
      const named = alt && !/^(uploaded image|image|imagen|img)$/i.test(alt);
      const key = "img:" + (named ? alt : "");
      if (seen.has(key)) return;
      seen.add(key);
      notes.push(named ? "[user attached image: " + alt + "]" : "[user attached an image]");
    });
    return notes;
  };
  const withAttachments = (node, text) => {
    const scope = node.closest("article, [data-test-render-count]") || node;
    const notes = attachmentNotes(scope);
    if (!notes.length) return text;
    // A file chip's name often shows up in the text too — keep it once.
    const names = new Set(notes.map((x) => x.replace(/^\[user attached: (.*)\]$/, "$1")));
    const body = (text || "")
      .split("\n")
      .filter((l) => !names.has(l.trim()))
      .join("\n")
      .trim();
    return notes.join("\n") + (body ? "\n" + body : "");
  };

  // ChatGPT turn → {role, text, key}. Shared by the quick extractor and the
  // virtualization sweep so both see the same text and dedupe on the same key.
  // Two ChatGPT layouts coexist (staged rollout):
  //  - classic: <div data-message-author-role data-message-id> with .markdown
  //  - October 2026: <div data-chatgpt-search-unit-key="…:user|assistant"
  //    data-chatgpt-search-message-ids="id …">, user text inside
  //    [data-user-message-bubble], assistant text inside
  //    [data-chatgpt-selection-message-id]. The "ChatGPT said:" label is an
  //    sr-only <h4>, already removed by NOISE.
  const CHATGPT_TURN_SELECTOR =
    "[data-message-author-role], [data-chatgpt-search-unit-key]";
  const chatgptTurnNodes = () => document.querySelectorAll(CHATGPT_TURN_SELECTOR);

  const readChatGPTNode = (n) => {
    let role, body, id;
    if (n.hasAttribute("data-message-author-role")) {
      role = n.getAttribute("data-message-author-role") === "user" ? "user" : "assistant";
      // Prefer the rendered markdown container when present (skips buttons etc).
      body = n.querySelector(".markdown") || n;
      id = n.getAttribute("data-message-id");
    } else {
      const bubble = n.querySelector("[data-user-message-bubble]");
      const unitKey = n.getAttribute("data-chatgpt-search-unit-key") || "";
      role = bubble || /:user$/.test(unitKey) ? "user" : "assistant";
      body =
        role === "user"
          ? (bubble && bubble.querySelector(".whitespace-pre-wrap")) || bubble || n
          : n.querySelector("[data-chatgpt-selection-message-id]") || n;
      id = (n.getAttribute("data-chatgpt-search-message-ids") || "").split(/[\s,]+/)[0] || null;
    }
    let text = clean(body, { user: role === "user" });
    if (role === "user") text = withAttachments(n, text);
    if (!text) return null;
    const key = id || role + "|" + text.slice(0, 200);
    return { role, text, key };
  };

  // Some UIs (Mistral, Perplexity) render a timestamp under each user bubble
  // that innerText picks up as a trailing line: "22:15", "2:10 p.m.",
  // "30 ago,", "Aug 30", "ayer"… Drop the last line when it looks like one.
  const STAMP_MONTH =
    "(?:ene(?:ro)?|feb(?:rero|ruary)?|mar(?:zo|ch)?|abr(?:il)?|apr(?:il)?|may(?:o)?|jun(?:io|e)?|jul(?:io|y)?|ago(?:sto)?|aug(?:ust)?|sept?(?:iembre|ember)?|oct(?:ubre|ober)?|nov(?:iembre|ember)?|dic(?:iembre)?|dec(?:ember)?)\.?";
  const STAMP_RE = new RegExp(
    "^(\\d{1,2}:\\d{2}(\\s*[ap]\\.?\\s?m\\.?)?|\\d{1,2}\\s+" +
      STAMP_MONTH +
      ",?|" +
      STAMP_MONTH +
      "\\s+\\d{1,2},?|ayer|yesterday|hoy|today)$",
    "i"
  );
  const stripTrailingStamp = (text) => {
    const lines = text.split("\n");
    while (lines.length > 1 && STAMP_RE.test(lines[lines.length - 1].trim())) {
      lines.pop();
    }
    return lines.join("\n").trim();
  };

  // ---------- ChatGPT ----------
  // data-message-author-role has been stable across redesigns for years.
  function extractChatGPT() {
    const nodes = chatgptTurnNodes();
    const messages = [];
    nodes.forEach((n) => {
      const m = readChatGPTNode(n);
      if (m) messages.push({ role: m.role, text: m.text });
    });
    return messages;
  }

  // ---------- Claude ----------
  function extractClaude() {
    // Strategy 1: explicit testids / message classes. Since late November
    // 2026 answers are [data-testid="assistant-message"]; the font-claude-*
    // classes are the previous layout. The list is windowed now, so this only
    // sees the turns on screen: fetchClaudeConversation() is the main path.
    const sel =
      '[data-testid="user-message"], [data-testid="assistant-message"], .font-claude-message, .font-claude-response';
    let nodes = Array.from(document.querySelectorAll(sel));
    let messages = nodes
      .map((n) => {
        const isUser = n.getAttribute("data-testid") === "user-message";
        const text = clean(n, { user: isUser });
        return { role: isUser ? "user" : "assistant", text: isUser ? withAttachments(n, text) : text };
      })
      .filter((m) => m.text);
    if (messages.length) return messages;

    // Strategy 2: alternating render-count groups (older layout).
    nodes = Array.from(document.querySelectorAll("[data-test-render-count]"));
    messages = nodes
      .map((n) => {
        const isUser = !!n.querySelector('[data-testid="user-message"]');
        return { role: isUser ? "user" : "assistant", text: clean(n) };
      })
      .filter((m) => m.text);
    return messages;
  }

  // ---------- Gemini ----------
  // Angular custom elements <user-query> / <model-response> appear in DOM order.
  function extractGemini() {
    const nodes = Array.from(
      document.querySelectorAll("user-query, model-response")
    );
    const messages = [];
    nodes.forEach((n) => {
      if (n.tagName.toLowerCase() === "user-query") {
        const q = n.querySelector(".query-text");
        const text = withAttachments(n, clean(q || n, { user: true }));
        if (text) messages.push({ role: "user", text });
      } else {
        const c = n.querySelector("message-content, .markdown");
        const text = clean(c || n);
        if (text) messages.push({ role: "assistant", text });
      }
    });
    return messages;
  }

  // ---------- ChatGPT full capture (August 2026 virtualization) ----------
  // ChatGPT now loads long conversations in windowed sections: the DOM only
  // holds ~10-30 messages around the viewport, and scrolling loads one end
  // while UNLOADING the other. A plain querySelectorAll therefore sees only
  // the current window. Fix: sweep the scroll container top→bottom, harvesting
  // messages by data-message-id as each section renders, then restore scroll.
  async function sweepChatGPT() {
    const quick = extractChatGPT();
    const probe = document.querySelector(CHATGPT_TURN_SELECTOR);
    if (!probe) return quick;

    let sc = probe.parentElement;
    while (sc && sc !== document.body) {
      const st = getComputedStyle(sc);
      if (
        (st.overflowY === "auto" || st.overflowY === "scroll") &&
        sc.scrollHeight > sc.clientHeight
      )
        break;
      sc = sc.parentElement;
    }
    // No scrollable container, or the whole thread fits on screen: the quick
    // extraction already saw everything.
    if (!sc || sc === document.body) return quick;
    if (sc.scrollHeight <= sc.clientHeight * 1.2) return quick;

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const seen = new Map();
    const harvest = () => {
      let added = 0;
      chatgptTurnNodes().forEach((n) => {
        const m = readChatGPTNode(n);
        if (!m) return;
        if (!seen.has(m.key)) {
          seen.set(m.key, { role: m.role, text: m.text });
          added++;
        }
      });
      return added;
    };

    // The page opens pinned to the newest messages, and the bottom section can
    // be slow to re-render after the sweep. Snapshot that starting window
    // first; anything the sweep misses gets stitched back at the end.
    const tailSnapshot = new Map();
    chatgptTurnNodes().forEach((n) => {
      const m = readChatGPTNode(n);
      if (m) tailSnapshot.set(m.key, { role: m.role, text: m.text });
    });

    const originalTop = sc.scrollTop;
    try {
      // Climb to the very top. Older sections prepend and push scrollTop down,
      // so keep re-pinning until it stays at 0 across two checks.
      for (let i = 0; i < 40; i++) {
        sc.scrollTo(0, 0);
        await wait(600);
        if (sc.scrollTop === 0) {
          await wait(600);
          if (sc.scrollTop === 0) break;
        }
      }
      harvest();
      // Walk down harvesting each window. Sections near the bottom can take
      // over a second to render, so only count a round as "dry" when we are
      // pinned at the bottom and still found nothing new.
      let dry = 0;
      for (let guard = 0; guard < 120 && dry < 5; guard++) {
        const atBottom =
          sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 5;
        sc.scrollTo(
          0,
          atBottom ? sc.scrollHeight : sc.scrollTop + sc.clientHeight * 0.7
        );
        await wait(atBottom ? 1200 : 500);
        const added = harvest();
        if (added === 0 && atBottom) dry++;
        else if (added > 0) dry = 0;
      }
    } finally {
      sc.scrollTo(0, originalTop);
    }
    // Stitch: sweep result in conversation order, plus any newest-window
    // messages the sweep didn't reach, appended in their original order.
    tailSnapshot.forEach((m, key) => {
      if (!seen.has(key)) seen.set(key, m);
    });
    const swept = Array.from(seen.values());
    return swept.length >= quick.length ? swept : quick;
  }

  // ---------- Mistral (Vibe, ex Le Chat) ----------
  // Same semantic attributes as ChatGPT. Assistant text lives in a
  // markdown-container (buttons stay outside); user bubbles carry a trailing
  // timestamp ("22:15") that must be stripped.
  function extractMistral() {
    const nodes = document.querySelectorAll("[data-message-author-role]");
    const messages = [];
    nodes.forEach((n) => {
      const role =
        n.getAttribute("data-message-author-role") === "user"
          ? "user"
          : "assistant";
      // Assistant text lives in the markdown container; user text in a
      // whitespace-pre-wrap span (the hover row next to it holds a
      // timestamp like "30 ago, 22:46" that must not leak in).
      const body =
        role === "user"
          ? n.querySelector(".whitespace-pre-wrap")
          : n.querySelector('[class*="markdown-container"]');
      let text = clean(body || n, { user: role === "user" });
      if (role === "user") text = withAttachments(n, stripTrailingStamp(text));
      if (text) messages.push({ role, text });
    });
    return messages;
  }

  // ---------- Perplexity ----------
  // Queries render as `group/user-bubble` blocks (with a trailing timestamp
  // like "2:10 p.m."); answers render as `.prose` blocks. Both appear in
  // document order, so one combined query yields the interleaved thread.
  function extractPerplexity() {
    const nodes = document.querySelectorAll(
      '[class~="group/user-bubble"], .prose'
    );
    const messages = [];
    nodes.forEach((n) => {
      const isUser = n.classList.contains("group/user-bubble");
      // User text lives in a whitespace-pre-line span; a sibling span holds
      // the timestamp ("2:10 p.m.") and must not leak in.
      const body = isUser ? n.querySelector(".whitespace-pre-line") : null;
      let text = clean(body || n, { user: isUser });
      if (isUser) text = withAttachments(n, stripTrailingStamp(text));
      if (text) messages.push({ role: isUser ? "user" : "assistant", text });
    });
    return messages;
  }

  const extractors = {
    chatgpt: extractChatGPT,
    claude: extractClaude,
    gemini: extractGemini,
    mistral: extractMistral,
    perplexity: extractPerplexity
  };

  globalThis.tpExtract = function (platformId) {
    const fn = extractors[platformId];
    if (!fn) return [];
    try {
      return fn();
    } catch (e) {
      console.warn("[ThreadPort] extraction failed:", e);
      return [];
    }
  };

  // Async variant: on ChatGPT it sweeps the virtualized list to capture the
  // full thread; elsewhere it's the plain synchronous extraction.
  // ---------- ChatGPT "Intelligent UI" answers (GPT-6, October 2026) ----------
  // Widget answers come out of the conversation endpoint as a template, not as
  // text: script blocks ({@body …}), loops ({#each}), interpolations ({expr})
  // and layout tags (<box>, <table-cell>, <slider>…). The numbers the user sees
  // only exist once the page has rendered it, so we prefer the rendered turn
  // when it is on screen and otherwise reduce the template to readable text.
  const WIDGET_RE = /\{@body\b|\{#each\b|<(?:box|table-cell|segmented-control|grid-item)\b/;

  // Replace every balanced "{…}" block, honouring nested braces and quoted
  // strings: template blocks ({@body …}, {#each …}, {/each}, {:else}) vanish,
  // interpolations ({p.name}) become an ellipsis.
  const foldBraces = (text) => {
    let out = "";
    let i = 0;
    while (i < text.length) {
      const at = text.indexOf("{", i);
      if (at < 0) {
        out += text.slice(i);
        break;
      }
      out += text.slice(i, at);
      let depth = 0;
      let quote = null;
      let j = at;
      for (; j < text.length; j++) {
        const ch = text[j];
        if (quote) {
          if (ch === "\\") j++;
          else if (ch === quote) quote = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") quote = ch;
        else if (ch === "{") depth++;
        else if (ch === "}") {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
      }
      out += /^\{[@#/:]/.test(text.slice(at, at + 2)) ? "" : "…";
      i = j;
    }
    return out;
  };

  const widgetToText = (text) => {
    let t = foldBraces(text);
    t = t.replace(/<Cite\b[^>]*\/?>/g, "").replace(/<\/Cite>/g, "");
    t = t.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/g, (m, inner) => {
      const rows = [];
      inner.replace(/<table-row\b[^>]*>([\s\S]*?)<\/table-row>/g, (mr, r) => {
        const cells = [];
        r.replace(/<table-cell\b[^>]*>([\s\S]*?)<\/table-cell>/g, (mc, c) => {
          cells.push(c.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
          return "";
        });
        if (cells.some((x) => x && !/^[€$£…\s]*$/.test(x))) rows.push(cells);
        return "";
      });
      if (!rows.length) return "";
      const line = (cells) => "| " + cells.join(" | ") + " |";
      const md = [line(rows[0]), "| " + rows[0].map(() => "---").join(" | ") + " |"].concat(
        rows.slice(1).map(line)
      );
      return "\n" + md.join("\n") + "\n";
    });
    t = t.replace(/<divider\b[^>]*\/?>/g, "\n---\n");
    t = t.replace(
      /<title\b[^>]*>([\s\S]*?)<\/title>/g,
      (m, s) => "\n**" + s.replace(/<[^>]+>/g, "").trim() + "**\n"
    );
    t = t.replace(/<\/(?:text|row|grid-item|box|grid|button|badge)>/g, "\n");
    t = t.replace(/<[^>]+>/g, "");
    t = t
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/^[…\s]*$/gm, "") // lines left with nothing but placeholders
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return t;
  };

  // What two copies of the same widget answer have in common: its words.
  const proseSignature = (text) =>
    widgetToText(text)
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .toLowerCase();

  // The rendered turn, when the page currently shows it.
  const renderedChatGPTText = (id) => {
    if (!id) return "";
    const el = document.querySelector('[data-chatgpt-selection-message-id="' + id + '"]');
    return el ? clean(el) : "";
  };

  // ---------- ChatGPT via its own conversation endpoint ----------
  // Since October 2026 chatgpt.com renders the thread in a column-reverse,
  // windowed list that only loads older turns on trusted scroll events, so a
  // DOM sweep can no longer reach the whole conversation. The page itself
  // fetches /backend-api/conversation/<id>; we read the same endpoint, from
  // the user's own tab, with the session token the page already holds. The
  // request goes only to chatgpt.com (no third party) and nothing is stored.
  const chatgptSession = () =>
    fetch("/api/auth/session", { credentials: "include" }).then((r) => (r.ok ? r.json() : null));

  // The workspace the page is showing (personal, team…). The site keeps it in
  // a cookie and sends it as a header; without it the backend answers for the
  // default workspace.
  const chatgptWorkspace = () =>
    (document.cookie.match(/(?:^|;\s*)_account=([0-9a-f-]{36})(?:;|$)/i) || [])[1] || null;

  // GET one backend path as the signed-in user. Tries the active workspace
  // first and, if that is refused, the plain request ThreadPort always made.
  async function chatgptGet(path) {
    const sess = await chatgptSession();
    const token = sess && sess.accessToken;
    if (!token) return null;
    const get = (extra) =>
      fetch("/backend-api/" + path, {
        credentials: "include",
        headers: Object.assign({ Authorization: "Bearer " + token }, extra)
      });
    const ws = chatgptWorkspace();
    let res = ws ? await get({ "ChatGPT-Account-Id": ws }).catch(() => null) : null;
    if (!res || !res.ok) res = await get({});
    return res.ok ? res.json() : null;
  }

  // `convId` reads a chat picked from the list; without it, the one on screen.
  async function fetchChatGPTConversation(convId) {
    const m = convId ? [null, convId] : location.pathname.match(/\/c\/([0-9a-f-]{36})/i);
    if (!m) return null;
    const conv = await chatgptGet("conversation/" + m[1]);
    const mapping = conv && conv.mapping;
    if (!mapping || !conv.current_node) return null;

    // Walk the active branch from the current node back to the root, so
    // regenerated or edited turns only contribute the version on screen.
    const chain = [];
    let cursor = mapping[conv.current_node];
    let guard = 0;
    while (cursor && guard++ < 5000) {
      chain.push(cursor);
      cursor = cursor.parent ? mapping[cursor.parent] : null;
    }
    chain.reverse();

    const messages = [];
    let prevSig = null;
    let prevRendered = false;
    chain.forEach((node) => {
      const msg = node.message;
      if (!msg || !msg.author) return;
      const role = msg.author.role;
      if (role !== "user" && role !== "assistant") return;
      const c = msg.content || {};
      if (c.content_type !== "text" && c.content_type !== "multimodal_text") return;
      const notes = [];
      let text = (c.parts || [])
        .map((part) => {
          if (typeof part === "string") return part;
          if (part && /image/.test(part.content_type || "")) {
            notes.push("[user attached an image]");
          }
          return "";
        })
        .join("")
        .trim();
      let sig = null;
      let rendered = false;
      if (role === "assistant" && WIDGET_RE.test(text)) {
        sig = proseSignature(text);
        const onScreen = renderedChatGPTText(msg.id);
        rendered = !!onScreen;
        text = onScreen || widgetToText(text);
      }
      const files = (msg.metadata && msg.metadata.attachments) || [];
      files.forEach((f) => {
        if (f && f.name) notes.push("[user attached: " + f.name + "]");
      });
      const body = (role === "user" ? notes.join("\n") : "") + (text ? (notes.length && role === "user" ? "\n" : "") + text : "");
      if (!body.trim()) return;
      // A widget turn arrives as two chained assistant messages carrying the
      // same template (the second adds the script that drives it). Keep one.
      if (sig !== null && prevSig !== null && messages.length) {
        if (prevSig.includes(sig)) return;
        if (sig.includes(prevSig) && !prevRendered) messages.pop();
      }
      prevSig = role === "assistant" ? sig : null;
      prevRendered = rendered;
      messages.push({ role, text: body.trim() });
    });
    return messages.length ? messages : null;
  }

  // ---------- Claude via its own conversation endpoint ----------
  // Since late November 2026 claude.ai renders the thread in a windowed list
  // (a 254-message chat keeps about 5 rows in the DOM), so scraping the page
  // only sees what is on screen. The page itself loads the thread from
  // /api/organizations/<org>/chat_conversations/<id>; we read the same
  // endpoint, from the user's own tab, with the session cookie the browser
  // already sends. The request goes only to claude.ai and nothing is stored.
  const CLAUDE_UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

  const claudeOrg = () =>
    (document.cookie.match(new RegExp("(?:^|;\\s*)lastActiveOrg=(" + CLAUDE_UUID + ")", "i")) ||
      [])[1] || null;

  // A Claude Doc written inside the chat arrives as a tool call that carries
  // the whole text in Markdown. It is part of the answer, so it travels; the
  // editor's own placeholders (date, mentions…) do not.
  function claudeDocText(block) {
    const create = block && block.input && block.input.container && block.input.container.create;
    const md = create && create.doc && create.doc.markdown;
    if (typeof md !== "string" || !md.trim()) return "";
    const body = md
      .replace(/<\?claude\b[^>]*\?>/g, "")
      .replace(/^[ \t]*[·•|,-]?[ \t]*$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!body) return "";
    const name = typeof create.name === "string" ? create.name.replace(/\s+/g, " ").trim() : "";
    return "[Document" + (name ? ": " + name : "") + "]\n\n" + body;
  }

  async function fetchClaudeConversation(convId) {
    const m = convId
      ? [null, convId]
      : location.pathname.match(new RegExp("/chat/(" + CLAUDE_UUID + ")", "i"));
    if (!m) return null;
    const load = async (org) => {
      const res = await fetch(
        "/api/organizations/" + org + "/chat_conversations/" + m[1] +
          "?tree=True&rendering_mode=messages&render_all_tools=true",
        { credentials: "include" }
      );
      if (!res.ok) return null;
      const conv = await res.json();
      return conv && Array.isArray(conv.chat_messages) ? conv : null;
    };

    // An account can belong to several organizations (personal, team, API
    // console). The page keeps the active one in a cookie; if that is missing
    // or wrong, try every organization the account has.
    let conv = null;
    const tried = new Set();
    const active = claudeOrg();
    if (active) {
      tried.add(active);
      conv = await load(active).catch(() => null);
    }
    if (!conv) {
      const orgs = await fetch("/api/organizations", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
      const chatFirst = (Array.isArray(orgs) ? orgs : []).slice().sort((a, b) => {
        const has = (o) => (Array.isArray(o.capabilities) && o.capabilities.includes("chat") ? 0 : 1);
        return has(a) - has(b);
      });
      for (const o of chatFirst) {
        if (!o || !o.uuid || tried.has(o.uuid)) continue;
        tried.add(o.uuid);
        conv = await load(o.uuid).catch(() => null);
        if (conv) break;
      }
    }
    if (!conv) return null;

    // Walk the active branch from the current leaf back to the root, so
    // edited or regenerated turns only contribute the version on screen.
    const byId = new Map(conv.chat_messages.map((x) => [x.uuid, x]));
    let chain = [];
    let cursor = byId.get(conv.current_leaf_message_uuid);
    let guard = 0;
    while (cursor && guard++ < 10000) {
      chain.push(cursor);
      cursor = byId.get(cursor.parent_message_uuid);
    }
    chain.reverse();
    if (!chain.length) {
      chain = conv.chat_messages.slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    }

    const messages = [];
    chain.forEach((msg) => {
      const role = msg.sender === "human" ? "user" : msg.sender === "assistant" ? "assistant" : null;
      if (!role) return;
      // Only the written answer travels, plus the text of any Claude Doc it
      // created: reasoning ("thinking") and every other tool call or result
      // are dropped, as the DOM extraction always did.
      const blocks = Array.isArray(msg.content) ? msg.content : [];
      let text = blocks
        .map((b) => {
          if (!b) return "";
          if (b.type === "text" && typeof b.text === "string") return b.text.trim();
          return b.type === "tool_use" && role === "assistant" ? claudeDocText(b) : "";
        })
        .filter(Boolean)
        .join("\n\n");
      if (!text && typeof msg.text === "string") text = msg.text.trim();
      const notes = [];
      if (role === "user") {
        const seen = new Set();
        (msg.attachments || []).concat(msg.files || []).forEach((f) => {
          if (!f) return;
          const name = (f.file_name || "").trim();
          const isImage = f.file_kind === "image";
          const note = name
            ? (isImage ? "[user attached image: " : "[user attached: ") + name + "]"
            : isImage
              ? "[user attached an image]"
              : "";
          if (!note || seen.has(note)) return;
          seen.add(note);
          notes.push(note);
        });
      }
      const body = (notes.length ? notes.join("\n") + (text ? "\n" : "") : "") + text;
      if (!body.trim()) return;
      // A turn interrupted by tools can be stored as consecutive assistant
      // messages; the page shows them as one answer.
      const last = messages[messages.length - 1];
      if (role === "assistant" && last && last.role === "assistant") {
        last.text += "\n\n" + body.trim();
        return;
      }
      messages.push({ role, text: body.trim() });
    });
    return messages.length ? messages : null;
  }

  // ---------- Saved chats: list, read by id, account tag ----------
  // Only ChatGPT and Claude have a list we can read; elsewhere the user saves
  // the chat that is open.
  const LIST_PAGE = 50;

  const toItem = (id, title, when) => ({
    id,
    title: String(title || "").replace(/\s+/g, " ").trim().slice(0, 200),
    // ChatGPT has sent both ISO dates and seconds over time.
    updated: (typeof when === "number" ? when * 1000 : Date.parse(when)) || 0
  });

  globalThis.tpListChats = async function (platformId, offset) {
    const from = Math.max(0, offset | 0);
    if (platformId === "chatgpt") {
      const r = await chatgptGet(
        "conversations?offset=" + from + "&limit=" + LIST_PAGE + "&order=updated"
      );
      if (!r || !Array.isArray(r.items)) return null;
      const items = r.items
        .filter((x) => x && x.id && !x.is_temporary_chat)
        .map((x) => toItem(x.id, x.title, x.update_time || x.create_time));
      const seen = from + r.items.length;
      const more = r.items.length > 0 && (r.total ? seen < r.total : r.items.length === LIST_PAGE);
      return { items, next: more ? seen : null };
    }
    if (platformId === "claude") {
      const org = claudeOrg();
      if (!org) return null;
      const page = async (limit, at) => {
        const res = await fetch(
          "/api/organizations/" + org + "/chat_conversations?limit=" + limit + "&offset=" + at,
          { credentials: "include" }
        );
        const rows = res.ok ? await res.json() : null;
        return Array.isArray(rows) ? rows : null;
      };
      const all = await page(LIST_PAGE, from);
      if (!all) return null;
      const items = all
        .filter((x) => x && x.uuid && !x.is_temporary)
        .map((x) => toItem(x.uuid, x.name, x.updated_at || x.created_at));
      // The answer doesn't say whether there are more. A short page can be the
      // end or the server's own cap, so ask whether anything comes after it.
      const seen = from + all.length;
      const after = all.length && all.length < LIST_PAGE ? await page(1, seen).catch(() => null) : null;
      const more = all.length === LIST_PAGE || !!(after && after.length);
      return { items, next: more ? seen : null };
    }
    return null;
  };

  globalThis.tpReadChat = async function (platformId, convId) {
    if (!/^[0-9a-f-]{36}$/i.test(convId || "")) return null;
    if (platformId === "chatgpt") return fetchChatGPTConversation(convId);
    if (platformId === "claude") return fetchClaudeConversation(convId);
    return null;
  };

  // A short one-way tag of the signed-in account. It lets ThreadPort warn
  // "you are still in the account this chat came from"; the account itself
  // (name, email, id) is never stored.
  globalThis.tpAccountTag = async function (platformId) {
    let raw = null;
    if (platformId === "chatgpt") {
      const s = await chatgptSession();
      const user = s && s.user && s.user.id;
      if (user) raw = user + ":" + (chatgptWorkspace() || (s.account && s.account.id) || "");
    } else if (platformId === "claude") {
      raw = claudeOrg();
    }
    if (!raw) return null;
    const bytes = new TextEncoder().encode("threadport:" + platformId + ":" + raw);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash).slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
  };

  globalThis.tpExtractAsync = async function (platformId) {
    if (platformId === "claude") {
      try {
        const viaApi = await fetchClaudeConversation();
        if (viaApi) return viaApi;
      } catch (e) {
        console.warn("[ThreadPort] Claude conversation endpoint failed, reading the page:", e);
      }
    }
    if (platformId === "chatgpt") {
      try {
        const viaApi = await fetchChatGPTConversation();
        if (viaApi) return viaApi;
      } catch (e) {
        console.warn("[ThreadPort] conversation endpoint failed, sweeping DOM:", e);
      }
      try {
        return await sweepChatGPT();
      } catch (e) {
        console.warn("[ThreadPort] sweep failed, using quick extraction:", e);
      }
    }
    return globalThis.tpExtract(platformId);
  };
})();
