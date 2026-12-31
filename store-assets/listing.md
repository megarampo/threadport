# Store listing, v0.4.0

The text used on the Chrome Web Store and Microsoft Edge Add-ons. Pictures are in `screenshots/en` and `screenshots/es`.

## English

ThreadPort exports the conversation you have open on one AI, or moves it to another, in one click. Not a summary: the full transcript, with your messages and the assistant's replies clearly labeled. When you move it, it arrives wrapped in a handoff prompt so the destination AI simply picks up where you left off.

Supported: ChatGPT, Claude, Gemini, Perplexity and Mistral, in every direction.

What's inside
• Export any conversation as Markdown: copy it or download a .md file. Free, no limit.
• Move the chat to another AI and keep going, with the full context.
• New: move chats to another account of the same AI. Pick several from a list, sign in to the other account and open them there with the full text.
• Works on your old Custom GPT chats too. Custom GPTs were retired on December 11, 2026, but the conversations are still in your history: export them, or continue them in Claude or Gemini.
• Reads ChatGPT's new interactive answers (tables, calculators, decks) as clean text.
• "New chat with this context": start a fresh chat on the same AI without losing the thread.
• Brings along the text of the documents Claude writes inside a chat.
• Attachments are noted in the transcript ([user attached: report.pdf]) so the next AI knows what it can't see. Code blocks travel as real fenced code.
• Popup in English and Spanish.

Why people use it:
• Rather continue on another AI? Move the chat and keep going without explaining everything again.
• Want a second opinion? Ask Claude to review what ChatGPT wrote, with full context.
• Prefer one AI for research and another for writing? Carry the thread across.
• Want a copy of your chats? Export them to Markdown in one click.
• Changing accounts? Take the conversations you still need.

Privacy by design: no servers, no accounts, no tracking. The conversation moves between your browser tabs. Chats you save to change accounts stay in your browser until you delete them.

Free for 5 transfers a month, Markdown export and saving chats unlimited. Pro (unlimited transfers) is a one-time €19, or €2.99 a month.

Source code: github.com/megarampo/threadport

## Español

ThreadPort exporta la conversación que tienes abierta en una IA, o la mueve a otra, en un clic. No es un resumen: es el transcripto completo, con tus mensajes y las respuestas del asistente bien etiquetados. Al moverla, llega envuelta en un prompt de traspaso para que la IA de destino continúe exactamente donde lo dejaste.

Compatible con ChatGPT, Claude, Gemini, Perplexity y Mistral, en todas las direcciones.

Qué incluye
• Exporta cualquier conversación a Markdown: cópiala o descarga un archivo .md. Gratis y sin límite.
• Mueve el chat a otra IA y sigue trabajando con todo el contexto.
• Nuevo: pasa chats a otra cuenta de la misma IA. Elige varios de una lista, entra con la otra cuenta y ábrelos allí con todo el texto.
• Funciona también en tus chats viejos con GPT personalizados. Los GPT se retiraron el 11 de diciembre de 2026, pero las conversaciones siguen en tu historial: expórtalas o continúalas en Claude o Gemini.
• Lee las nuevas respuestas interactivas de ChatGPT (tablas, calculadoras, presentaciones) como texto limpio.
• "Nuevo chat con este contexto": empieza un chat nuevo en la misma IA sin perder el hilo.
• Incluye el texto de los documentos que Claude escribe dentro del chat.
• Los adjuntos quedan anotados en el transcripto ([user attached: informe.pdf]) para que la siguiente IA sepa qué no puede ver. Los bloques de código viajan como código real.
• Interfaz en español e inglés.

Para qué se usa:
• ¿Prefieres seguir en otra IA? Mueve el chat y continúa sin volver a explicarlo todo.
• ¿Quieres una segunda opinión? Pídele a Claude que revise lo que escribió ChatGPT, con todo el contexto.
• ¿Una IA para investigar y otra para escribir? Lleva el hilo de una a otra.
• ¿Quieres una copia de tus chats? Expórtalos a Markdown en un clic.
• ¿Cambias de cuenta? Llévate las conversaciones que todavía necesitas.

Privacidad por diseño: sin servidores, sin cuentas, sin rastreo. La conversación se mueve entre las pestañas de tu navegador. Los chats que guardas para cambiar de cuenta se quedan en tu navegador hasta que los borres.

Gratis para 5 transferencias al mes; exportar a Markdown y guardar chats es ilimitado. Pro (transferencias ilimitadas) cuesta €19 en un único pago, o €2,99 al mes.

Código fuente: github.com/megarampo/threadport

## Privacy tab

**Data declared:** personal communications, website content.

**Single purpose.** ThreadPort has one purpose: transferring the user's AI conversations so they can continue them somewhere else, on another AI chat site (between chatgpt.com, claude.ai, gemini.google.com, perplexity.ai and chat.mistral.ai) or in another account of the same site. It reads the conversation visible in the active tab, or the ChatGPT or Claude chats the user selects from a list, and inserts the text into the message box of the destination chosen by the user. The text can also be copied or downloaded as a Markdown file.

**storage.** Keeps the user's settings (language, auto-send preference), the monthly counter of free transfers and the Pro status. It also holds the text of a conversation for the moment it takes to pass it to the tab the user chose. If the user presses "Save this chat", or saves a selection to move chats to another account, it keeps those chats (text, title, date and a one-way code of the source account, used only to warn the user when a chat is opened in that same account) in chrome.storage.local until the user deletes them. ThreadPort has no servers: the chats only go to the AI site the user chooses.

**Host permissions.** The extension needs access to the ChatGPT, Claude and Gemini sites to read the conversation the user wants to transfer (source site) and to insert it into the chat input box (destination site). When the user opens the page to move several chats to another account, it also reads the list of their ChatGPT or Claude chats (titles and dates) and the text of the ones they select. It runs only on these domains and does not access any other site. extensionpay.com is used exclusively by the bundled ExtensionPay payments library to open the checkout page and verify the user's paid status for the Pro plan; no conversation or browsing data is ever sent to it. www.perplexity.ai and chat.mistral.ai are optional host permissions, requested only when the user first transfers from or to Perplexity or Mistral, to read the conversation there and insert a transferred conversation into the composer.
