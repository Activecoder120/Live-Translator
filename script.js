const sourceLanguage = document.querySelector("#source-language");
const targetLanguage = document.querySelector("#target-language");
const sourceText = document.querySelector("#source-text");
const characterCount = document.querySelector("#character-count");
const sourceLabel = document.querySelector("#source-label");
const targetLabel = document.querySelector("#target-label");
const swapButton = document.querySelector("#swap-languages");
const clearButton = document.querySelector("#clear-text");
const translateButton = document.querySelector("#translate-button");
const copyButton = document.querySelector("#copy-translation");
const speakButton = document.querySelector("#speak-translation");
const translatedText = document.querySelector("#translated-text");
const statusMessage = document.querySelector("#status-message");
const dictateButton = document.querySelector("#dictate-button");
const detectLanguageButton = document.querySelector("#detect-language");
const showFavoritesButton = document.querySelector("#show-favorites");
const exportHistoryButton = document.querySelector("#export-history");
const textModeButton = document.querySelector("#text-mode-button");
const voiceModeButton = document.querySelector("#voice-mode-button");
const voiceModePanel = document.querySelector("#voice-mode-panel");
const conversationSourceLabel = document.querySelector("#conversation-source-label");
const conversationTargetLabel = document.querySelector("#conversation-target-label");
const switchSpeakerButton = document.querySelector("#switch-speaker");
const startConversationButton = document.querySelector("#start-conversation");
const stopConversationButton = document.querySelector("#stop-conversation");
const conversationStatus = document.querySelector("#conversation-status");
const conversationLog = document.querySelector("#conversation-log");
const conversationLiveCaption = document.querySelector("#conversation-live-caption");
const liveSessionBadge = document.querySelector("#live-session-badge");
const historyList = document.querySelector("#history-list");
const clearHistoryButton = document.querySelector("#clear-history");
const themeToggle = document.querySelector("#theme-toggle");
const themeStorageKey = "lingua-theme";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  document.documentElement.style.colorScheme = theme;
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    themeToggle.querySelector(".theme-toggle-icon").textContent = isDark ? "☀" : "☾";
    themeToggle.querySelector(".theme-toggle-label").textContent = isDark ? "Light mode" : "Dark mode";
  }
}

function initializeTheme() {
  let savedTheme = null;
  try { savedTheme = localStorage.getItem(themeStorageKey); } catch {}
  const preferredTheme = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  applyTheme(savedTheme === "dark" || savedTheme === "light" ? savedTheme : preferredTheme);
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try { localStorage.setItem(themeStorageKey, nextTheme); } catch {}
  });
}
initializeTheme();

const translationApi = "https://api.mymemory.translated.net/get";
const maxChunkBytes = 450;
const historyStorageKey = "lingua-translation-history";
const favoritesStorageKey = "lingua-favorite-translations";
let favoriteIds = loadFavorites();
let showingFavorites = false;
const maxHistoryItems = 30;

const languageCodes = {
  en: "en", hi: "hi", mr: "mr", ja: "ja", es: "es",
  fr: "fr", de: "de", ko: "ko", zh: "zh-CN", ar: "ar",
  bn: "bn", ta: "ta", te: "te", ur: "ur", pt: "pt",
  it: "it", ru: "ru", tr: "tr", id: "id", vi: "vi",
  th: "th", pa: "pa"
};

const speechLocales = {
  en: "en-US", hi: "hi-IN", mr: "mr-IN", ja: "ja-JP",
  es: "es-ES", fr: "fr-FR", de: "de-DE", ko: "ko-KR",
  zh: "zh-CN", ar: "ar-SA", bn: "bn-IN", ta: "ta-IN",
  te: "te-IN", ur: "ur-PK", pt: "pt-BR", it: "it-IT",
  ru: "ru-RU", tr: "tr-TR", id: "id-ID", vi: "vi-VN",
  th: "th-TH", pa: "pa-IN"
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let dictationRecognition = null;
let conversationRecognition = null;
let conversationActive = false;
let conversationProcessing = false;
let conversationSpeaking = false;
let conversationTurn = "source";
let conversationSession = 0;
let translationInProgress = false;
let lastTranslationProvider = "MyMemory";
let currentHistory = loadHistory();

function updateLanguageLabels() {
  sourceLabel.textContent = sourceLanguage.selectedOptions[0].textContent;
  targetLabel.textContent = targetLanguage.selectedOptions[0].textContent;
  updateConversationLabels();
}

function updateConversationLabels() {
  const sourceName = sourceLanguage.selectedOptions[0].textContent;
  const targetName = targetLanguage.selectedOptions[0].textContent;
  conversationSourceLabel.textContent = conversationTurn === "source" ? sourceName : targetName;
  conversationTargetLabel.textContent = conversationTurn === "source" ? targetName : sourceName;
}

function updateInputState() {
  characterCount.textContent = `${sourceText.value.length.toLocaleString()} / 5,000`;
  translateButton.disabled = sourceText.value.trim().length === 0 || translationInProgress;
}

function splitIntoChunks(text) {
  const encoder = new TextEncoder();
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = start;
    let bytes = 0;
    let lastWhitespace = -1;

    while (end < text.length) {
      const character = String.fromCodePoint(text.codePointAt(end));
      const characterBytes = encoder.encode(character).length;
      if (bytes + characterBytes > maxChunkBytes && end > start) break;
      bytes += characterBytes;
      if (/\s/u.test(character)) lastWhitespace = end + character.length;
      end += character.length;
    }

    if (end < text.length && lastWhitespace > start) end = lastWhitespace;
    if (end <= start) end = start + String.fromCodePoint(text.codePointAt(start)).length;
    chunks.push(text.slice(start, end));
    start = end;
  }

  return chunks;
}

function decodeTranslation(text) {
  const decoder = document.createElement("textarea");
  decoder.innerHTML = text;
  return decoder.value;
}

async function translateChunk(text, source, target) {
  const parameters = new URLSearchParams({
    q: text,
    langpair: `${source}|${target}`,
    mt: "1"
  });
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`${translationApi}?${parameters}`, { signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("The translation service took too long to respond. Please try again.");
    }
    throw new Error("Could not connect to the translation service. Check your internet connection.");
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error("The translation service could not be reached. Check your connection and try again.");
  }

  const data = await response.json();
  if (data.quotaFinished) {
    throw new Error("The free daily translation limit has been reached. Try again tomorrow.");
  }
  if (data.responseStatus !== 200) {
    throw new Error(data.responseDetails || "The service could not translate this language pair.");
  }

  const result = data.responseData?.translatedText;
  if (!result || result.toUpperCase().includes("MYMEMORY WARNING")) {
    throw new Error("No translation was returned. Try a shorter phrase or another language pair.");
  }
  return decodeTranslation(result);
}

async function translateWithBrowserAI(text, sourceCode, targetCode) {
  if (!("Translator" in self) || typeof Translator.create !== "function") return null;

  const source = languageCodes[sourceCode];
  const target = languageCodes[targetCode];

  try {
    const availability = await Translator.availability({
      sourceLanguage: source,
      targetLanguage: target
    });
    if (availability === "unavailable") return null;

    const translator = await Translator.create({
      sourceLanguage: source,
      targetLanguage: target,
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", event => {
          const percent = Math.round(event.loaded * 100);
          statusMessage.textContent = `Downloading the on-device translation model… ${percent}%`;
        });
      }
    });

    try {
      const result = await translator.translate(text);
      if (typeof result === "string" && result.trim()) {
        lastTranslationProvider = "On-device AI";
        return result.trim();
      }
      return null;
    } finally {
      translator.destroy?.();
    }
  } catch (error) {
    // Unsupported pairs, unavailable model downloads, and browser API errors
    // fall through to the online provider rather than breaking translation.
    return null;
  }
}

async function translateTextValue(text, sourceCode, targetCode) {
  const browserResult = await translateWithBrowserAI(text, sourceCode, targetCode);
  if (browserResult) return browserResult;

  lastTranslationProvider = "MyMemory";
  const chunks = splitIntoChunks(text);
  const results = [];

  for (let index = 0; index < chunks.length; index++) {
    if (index > 0) await new Promise(resolve => setTimeout(resolve, 250));
    results.push(await translateChunk(
      chunks[index],
      languageCodes[sourceCode],
      languageCodes[targetCode]
    ));
  }
  return results.join("");
}

function setTranslationResult(result) {
  translatedText.textContent = result;
  translatedText.classList.add("has-translation");
  copyButton.disabled = !result;
  speakButton.disabled = !result;
}

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(historyStorageKey) || "[]");
    return Array.isArray(saved)
      ? saved.filter(item => item && typeof item.input === "string" && typeof item.output === "string").slice(0, maxHistoryItems)
      : [];
  } catch {
    return [];
  }
}

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoritesStorageKey) || "[]");
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function persistFavorites() {
  try {
    localStorage.setItem(favoritesStorageKey, JSON.stringify([...favoriteIds]));
  } catch {
    statusMessage.textContent = "Browser storage is unavailable.";
  }
}

function toggleFavorite(itemId) {
  if (favoriteIds.has(itemId)) favoriteIds.delete(itemId);
  else favoriteIds.add(itemId);
  persistFavorites();
  renderHistory();
}

function exportHistory() {
  const items = showingFavorites
    ? currentHistory.filter(item => favoriteIds.has(item.id))
    : currentHistory;
  if (!items.length) {
    statusMessage.textContent = showingFavorites
      ? "There are no favorite translations to export."
      : "There is no translation history to export.";
    return;
  }

  const content = items.map(item => [
    `${languageName(item.source)} → ${languageName(item.target)}`,
    `Date: ${item.createdAt ? new Date(item.createdAt).toLocaleString() : "Unknown"}`,
    `Original: ${item.input}`,
    `Translation: ${item.output}`
  ].join("\n")).join("\n\n------------------------------\n\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = showingFavorites ? "lingua-favorites.txt" : "lingua-translation-history.txt";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  statusMessage.textContent = "Your translations have been exported as a text file.";
}

async function detectSourceLanguage() {
  const text = sourceText.value.trim();
  if (text.length < 12) {
    statusMessage.textContent = "Enter a longer sentence for more reliable language detection.";
    return;
  }

  if (!window.isSecureContext) {
    statusMessage.textContent = "Language detection needs a secure page. Open Lingua through HTTPS or http://localhost.";
    return;
  }

  if (!("LanguageDetector" in self) || typeof LanguageDetector.create !== "function") {
    statusMessage.textContent = "This Chrome installation does not expose the Language Detector API. Update desktop Chrome and check chrome://on-device-internals.";
    return;
  }

  detectLanguageButton.disabled = true;
  const originalLabel = detectLanguageButton.textContent;
  detectLanguageButton.textContent = "Detecting…";
  statusMessage.textContent = "Starting on-device language detection…";
  let detector;

  try {
    // Call create immediately during the button's user-activation event.
    // Awaiting availability() first can consume that activation and make
    // Chrome reject create() with NotAllowedError.
    const detectorPromise = LanguageDetector.create({
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", event => {
          statusMessage.textContent = `Downloading language detection model… ${Math.round(event.loaded * 100)}%`;
        });
      }
    });

    detector = await detectorPromise;
    statusMessage.textContent = "Analyzing your text on this device…";
    const predictions = await detector.detect(text);
    const best = predictions?.[0];
    const rawCode = best?.detectedLanguage?.toLowerCase();
    const detectedCode = rawCode?.split("-")[0];
    const confidence = Number(best?.confidence || 0);
    const supportedCodes = new Set([...sourceLanguage.options].map(option => option.value));

    if (!detectedCode || !supportedCodes.has(detectedCode) || confidence < 0.5) {
      throw new Error("I couldn't identify a supported language confidently. Try a longer sentence written mostly in one language.");
    }

    sourceLanguage.value = detectedCode;
    updateLanguageLabels();

    if (sourceLanguage.value === targetLanguage.value) {
      statusMessage.textContent = `Detected ${languageName(detectedCode)} (${Math.round(confidence * 100)}% confidence). Choose a different target language.`;
    } else {
      statusMessage.textContent = `Detected ${languageName(detectedCode)} (${Math.round(confidence * 100)}% confidence). Detection happened on this device.`;
    }
  } catch (error) {
    if (error?.name === "NotAllowedError") {
      statusMessage.textContent = "Chrome blocked model startup because user activation was unavailable. Click Detect language again, directly from the Lingua page.";
    } else if (error?.name === "NotSupportedError") {
      statusMessage.textContent = "Chrome cannot run the language model on this device. Check available storage and chrome://on-device-internals.";
    } else if (error?.name === "QuotaExceededError") {
      statusMessage.textContent = "This text is too long for the on-device detector. Try a shorter passage.";
    } else {
      statusMessage.textContent = error?.message || "Language detection failed. Check chrome://on-device-internals and try again.";
    }
  } finally {
    detector?.destroy?.();
    detectLanguageButton.disabled = false;
    detectLanguageButton.textContent = originalLabel;
  }
}

function persistHistory() {
  try {
    localStorage.setItem(historyStorageKey, JSON.stringify(currentHistory));
  } catch {
    statusMessage.textContent = "Browser storage is unavailable.";
  }
}

function saveHistory(source, target, input, output) {
  currentHistory.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    source,
    target,
    input,
    output,
    createdAt: Date.now()
  });
  currentHistory = currentHistory.slice(0, maxHistoryItems);
  persistHistory();
  renderHistory();
}

function languageName(code) {
  const option = [...sourceLanguage.options].find(item => item.value === code);
  return option ? option.textContent : code;
}

function renderHistory() {
  historyList.replaceChildren();

  if (currentHistory.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Your completed translations will be saved on this device.";
    historyList.append(empty);
    return;
  }

  const visibleHistory = showingFavorites
    ? currentHistory.filter(item => favoriteIds.has(item.id))
    : currentHistory;

  if (visibleHistory.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = showingFavorites ? "You haven't saved any favorite translations yet." : "Your completed translations will be saved on this device.";
    historyList.append(empty);
    return;
  }

  visibleHistory.forEach(item => {
    const row = document.createElement("article");
    row.className = "history-item";

    const main = document.createElement("div");
    main.className = "history-item-main";
    main.tabIndex = 0;
    main.setAttribute("role", "button");
    main.setAttribute("aria-label", "Restore this translation");

    const languages = document.createElement("span");
    languages.className = "history-languages";
    languages.textContent = `${languageName(item.source)} → ${languageName(item.target)}`;

    const input = document.createElement("span");
    input.className = "history-source";
    input.textContent = item.input;

    const output = document.createElement("span");
    output.className = "history-result";
    output.textContent = item.output;

    const restore = () => {
      sourceLanguage.value = item.source;
      targetLanguage.value = item.target;
      sourceText.value = item.input;
      updateLanguageLabels();
      updateInputState();
      setTranslationResult(item.output);
      statusMessage.textContent = "Restored from translation history.";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    main.addEventListener("click", restore);
    main.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        restore();
      }
    });
    main.append(languages, input, output);

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "history-favorite";
    favoriteButton.type = "button";
    favoriteButton.textContent = favoriteIds.has(item.id) ? "★" : "☆";
    favoriteButton.setAttribute("aria-label", favoriteIds.has(item.id) ? "Remove from favorites" : "Add to favorites");
    favoriteButton.setAttribute("aria-pressed", String(favoriteIds.has(item.id)));
    favoriteButton.addEventListener("click", () => toggleFavorite(item.id));

    const details = document.createElement("div");
    const time = document.createElement("span");
    time.className = "history-time";
    time.textContent = item.createdAt ? new Date(item.createdAt).toLocaleString() : "";

    const deleteButton = document.createElement("button");
    deleteButton.className = "history-delete";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", "Delete this history item");
    deleteButton.addEventListener("click", () => {
      currentHistory = currentHistory.filter(entry => entry.id !== item.id);
      persistHistory();
      renderHistory();
    });

    details.append(favoriteButton, time, deleteButton);
    row.append(main, details);
    historyList.append(row);
  });
}

async function handleTranslation() {
  const input = sourceText.value.trim();
  const source = sourceLanguage.value;
  const target = targetLanguage.value;
  if (!input) return;

  if (source === target) {
    statusMessage.textContent = "Choose two different languages to translate.";
    return;
  }

  translationInProgress = true;
  updateInputState();
  translateButton.querySelector("span").textContent = "Translating...";
  statusMessage.textContent = "Translating your text...";
  copyButton.disabled = true;
  speakButton.disabled = true;
  translatedText.textContent = "Translating...";
  translatedText.classList.remove("has-translation");

  try {
    const result = await translateTextValue(input, source, target);
    setTranslationResult(result);
    saveHistory(source, target, input, result);
    statusMessage.textContent = `Translation complete · ${lastTranslationProvider}.`;
  } catch (error) {
    translatedText.textContent = "Your translation will appear here";
    statusMessage.textContent = error.message || "Something went wrong. Please try again.";
  } finally {
    translateButton.querySelector("span").textContent = "Translate";
    translationInProgress = false;
    updateInputState();
  }
}

function getSpeechVoice(languageCode) {
  const voices = window.speechSynthesis.getVoices();
  const locale = speechLocales[languageCode].toLowerCase();
  return voices.find(voice => voice.lang.toLowerCase() === locale)
    || voices.find(voice => voice.lang.toLowerCase().startsWith(locale.split("-")[0]))
    || null;
}

function speakText(text, languageCode, onEnd = () => {}) {
  if (!("speechSynthesis" in window)) {
    statusMessage.textContent = "Speech output is not supported in this browser.";
    onEnd();
    return;
  }

  window.speechSynthesis.cancel();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onEnd();
  };
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = speechLocales[languageCode] || languageCode;
  utterance.rate = 0.95;
  const voice = getSpeechVoice(languageCode);
  if (voice) utterance.voice = voice;

  utterance.onend = finish;
  utterance.onerror = () => {
    statusMessage.textContent = "The device could not speak this language.";
    finish();
  };
  window.speechSynthesis.speak(utterance);
}

function showMode(mode) {
  const isVoice = mode === "voice";
  voiceModePanel.hidden = !isVoice;
  document.querySelector(".translation-panels").hidden = isVoice;
  document.querySelector(".language-row").hidden = isVoice;
  document.querySelector(".translate-row").hidden = isVoice;
  statusMessage.hidden = isVoice;
  textModeButton.classList.toggle("active", !isVoice);
  voiceModeButton.classList.toggle("active", isVoice);
  textModeButton.setAttribute("aria-pressed", String(!isVoice));
  voiceModeButton.setAttribute("aria-pressed", String(isVoice));
  if (isVoice) updateConversationLabels();
  else if (conversationActive) stopConversation();
}

function speechErrorMessage(error) {
  const messages = {
    "not-allowed": "Microphone permission was denied. Allow microphone access in your browser settings.",
    "service-not-allowed": "The browser's speech recognition service is unavailable.",
    "no-speech": "No speech was detected. Try speaking closer to the microphone.",
    "audio-capture": "No microphone was found. Check your microphone connection.",
    "network": "Speech recognition needs an internet connection in this browser.",
    "language-not-supported": "Speech recognition does not support this language in your browser."
  };
  return messages[error] || "Speech recognition stopped unexpectedly. Try again.";
}

function startDictation() {
  if (!SpeechRecognition) {
    statusMessage.textContent = "Speech recognition is not available in this browser. Try a recent desktop version of Firefox, Chrome, or Edge.";
    return;
  }
  if (dictationRecognition) {
    dictationRecognition.onend = null;
    dictationRecognition.onerror = null;
    try { dictationRecognition.abort(); } catch {}
    dictationRecognition = null;
  }

  const recognition = new SpeechRecognition();
  dictationRecognition = recognition;
  recognition.lang = speechLocales[sourceLanguage.value];
  recognition.continuous = false;
  recognition.interimResults = true;

  dictateButton.disabled = true;
  dictateButton.textContent = "Listening...";
  statusMessage.textContent = "Listening. Speak now.";

  recognition.onresult = event => {
    let finalText = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      if (event.results[index].isFinal) finalText += event.results[index][0].transcript;
    }
    if (finalText) {
      sourceText.value = [sourceText.value.trim(), finalText.trim()].filter(Boolean).join(" ");
      updateInputState();
    }
  };
  recognition.onerror = event => {
    statusMessage.textContent = speechErrorMessage(event.error);
  };
  recognition.onend = () => {
    dictateButton.disabled = false;
    dictateButton.textContent = "🎙 Dictate";
    dictationRecognition = null;
    if (statusMessage.textContent === "Listening. Speak now.") statusMessage.textContent = "Dictation finished.";
  };

  try {
    recognition.start();
  } catch {
    dictateButton.disabled = false;
    dictateButton.textContent = "🎙 Dictate";
    dictationRecognition = null;
    statusMessage.textContent = "Could not start the microphone. Try again.";
  }
}

function setConversationState(state, message) {
  voiceModePanel.classList.remove("is-listening", "is-speaking", "is-translating");
  if (state) voiceModePanel.classList.add(`is-${state}`);
  if (liveSessionBadge) {
    const labels = { listening: "LISTENING", speaking: "SPEAKING", translating: "TRANSLATING" };
    liveSessionBadge.lastChild.textContent = labels[state] || (conversationActive ? "CONNECTED" : "READY");
  }
  if (message) conversationStatus.textContent = message;
}

function appendConversationEntry(sourceName, targetName, spoken, translated) {
  const empty = conversationLog.querySelector(".conversation-welcome, .conversation-empty");
  if (empty) empty.remove();

  const entry = document.createElement("article");
  entry.className = "conversation-entry";
  const meta = document.createElement("span");
  meta.className = "entry-meta";
  meta.textContent = `${sourceName} → ${targetName}`;
  const original = document.createElement("p");
  original.textContent = spoken;
  const translation = document.createElement("p");
  translation.className = "entry-translation";
  translation.textContent = translated;
  entry.append(meta, original, translation);
  conversationLog.append(entry);
  conversationLog.scrollTop = conversationLog.scrollHeight;
  if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Translation added to the conversation.";
}

function startConversationRecognition(session) {
  if (!conversationActive || conversationProcessing || conversationSpeaking || session !== conversationSession) return;
  if (!SpeechRecognition) {
    conversationStatus.textContent = "Speech recognition is not available. Try a recent desktop version of Firefox, Chrome, or Edge.";
    stopConversation();
    return;
  }

  const sourceCode = conversationTurn === "source" ? sourceLanguage.value : targetLanguage.value;
  const targetCode = conversationTurn === "source" ? targetLanguage.value : sourceLanguage.value;
  const recognition = new SpeechRecognition();
  conversationRecognition = recognition;
  recognition.lang = speechLocales[sourceCode];
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.onstart = () => {
    setConversationState("listening", `Listening in ${languageName(sourceCode)}. Speak naturally.`);
    if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = `Listening in ${languageName(sourceCode)}…`;
  };
  recognition.onresult = event => {
    let finalText = "";
    let interimText = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const transcript = event.results[index][0].transcript;
      if (event.results[index].isFinal) finalText += transcript;
      else interimText += transcript;
    }
    if (conversationLiveCaption && interimText.trim()) {
      conversationLiveCaption.lastChild.textContent = interimText.trim();
    }
    if (finalText.trim()) {
      if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Got it. Translating…";
      processConversationTurn(finalText.trim(), sourceCode, targetCode, session);
    }
  };
  recognition.onerror = event => {
    conversationStatus.textContent = speechErrorMessage(event.error);
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      conversationActive = false;
      conversationSession++;
      setConversationState(null, speechErrorMessage(event.error));
      updateConversationControls();
    }
  };
  recognition.onend = () => {
    if (conversationRecognition === recognition) conversationRecognition = null;
    if (conversationActive && !conversationProcessing && !conversationSpeaking && session === conversationSession) {
      window.setTimeout(() => startConversationRecognition(session), 350);
    }
  };

  try {
    recognition.start();
  } catch {
    conversationStatus.textContent = "Could not start listening. Please try again.";
    conversationActive = false;
    conversationSession++;
    setConversationState(null, "Could not start listening. Please try again.");
    updateConversationControls();
  }
}

async function processConversationTurn(spoken, sourceCode, targetCode, session) {
  if (conversationProcessing || session !== conversationSession) return;
  conversationProcessing = true;
  setConversationState("translating", "Translating what you said…");
  if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Preparing your translation…";

  try {
    const translated = await translateTextValue(spoken, sourceCode, targetCode);
    if (!conversationActive || session !== conversationSession) return;
    appendConversationEntry(languageName(sourceCode), languageName(targetCode), spoken, translated);
    saveHistory(sourceCode, targetCode, spoken, translated);
    conversationSpeaking = true;
    setConversationState("speaking", `Speaking in ${languageName(targetCode)}. Switch speakers when the other person is ready.`);
    if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = `Playing the ${languageName(targetCode)} translation…`;
    speakText(translated, targetCode, () => {
      if (session !== conversationSession) return;
      conversationSpeaking = false;
      conversationProcessing = false;
      if (conversationActive) {
        setConversationState("listening", "Translation finished. Ready for the next speaker.");
        if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Listening for the next turn…";
        startConversationRecognition(session);
      }
    });
  } catch (error) {
    if (session !== conversationSession) return;
    conversationStatus.textContent = error.message || "Could not translate that turn.";
    conversationProcessing = false;
    if (conversationActive) startConversationRecognition(session);
  }
}

function updateConversationControls() {
  startConversationButton.disabled = conversationActive;
  startConversationButton.setAttribute("aria-label", conversationActive ? "Conversation active" : "Start voice conversation");
  stopConversationButton.disabled = !conversationActive;
  switchSpeakerButton.disabled = !conversationActive;
}

function startConversation() {
  if (sourceLanguage.value === targetLanguage.value) {
    conversationStatus.textContent = "Choose two different languages before starting.";
    return;
  }
  if (!SpeechRecognition) {
    conversationStatus.textContent = "Your browser does not support speech recognition. Try a recent desktop version of Firefox, Chrome, or Edge.";
    return;
  }
  conversationSession++;
  conversationActive = true;
  conversationProcessing = false;
  conversationSpeaking = false;
  conversationTurn = "source";
  conversationLog.replaceChildren();
  const welcome = document.createElement("div");
  welcome.className = "conversation-welcome";
  welcome.innerHTML = "<span class='welcome-icon'>✳</span><strong>You're connected</strong><p>Speak naturally. Your words and their translation will appear here.</p>";
  conversationLog.append(welcome);
  if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Connecting to your microphone…";
  setConversationState("listening", "Starting your conversation…");
  updateConversationLabels();
  updateConversationControls();
  startConversationRecognition(conversationSession);
}

function stopConversation() {
  conversationSession++;
  conversationActive = false;
  conversationProcessing = false;
  conversationSpeaking = false;
  if (conversationRecognition) {
    conversationRecognition.onend = null;
    try { conversationRecognition.stop(); } catch {}
    conversationRecognition = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  setConversationState(null, "Conversation ended. Start again whenever you’re ready.");
  if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Session ended.";
  updateConversationControls();
}

function switchConversationSpeaker() {
  if (!conversationActive) return;
  const previousRecognition = conversationRecognition;
  conversationRecognition = null;
  conversationSession++;
  const session = conversationSession;

  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  conversationProcessing = false;
  conversationSpeaking = false;
  conversationTurn = conversationTurn === "source" ? "target" : "source";
  updateConversationLabels();
  setConversationState("listening", `Switched. Listening in ${conversationTurn === "source" ? languageName(sourceLanguage.value) : languageName(targetLanguage.value)}.`);
  if (conversationLiveCaption) conversationLiveCaption.lastChild.textContent = "Speaker changed. Listening…";

  if (previousRecognition) {
    previousRecognition.onresult = null;
    previousRecognition.onerror = null;
    previousRecognition.onend = () => startConversationRecognition(session);
    try {
      previousRecognition.stop();
    } catch {
      startConversationRecognition(session);
    }
  } else {
    startConversationRecognition(session);
  }
}

detectLanguageButton.addEventListener("click", detectSourceLanguage);
showFavoritesButton.addEventListener("click", () => {
  showingFavorites = !showingFavorites;
  showFavoritesButton.setAttribute("aria-pressed", String(showingFavorites));
  showFavoritesButton.textContent = showingFavorites ? "★ All translations" : "☆ Favorites";
  renderHistory();
});
exportHistoryButton.addEventListener("click", exportHistory);

sourceLanguage.addEventListener("change", updateLanguageLabels);
targetLanguage.addEventListener("change", updateLanguageLabels);
swapButton.addEventListener("click", () => {
  const previousSource = sourceLanguage.value;
  sourceLanguage.value = targetLanguage.value;
  targetLanguage.value = previousSource;
  updateLanguageLabels();
});
sourceText.addEventListener("input", updateInputState);

clearButton.addEventListener("click", () => {
  sourceText.value = "";
  translatedText.textContent = "Your translation will appear here";
  translatedText.classList.remove("has-translation");
  copyButton.disabled = true;
  speakButton.disabled = true;
  statusMessage.textContent = "Ready to translate.";
  updateInputState();
  sourceText.focus();
});

translateButton.addEventListener("click", handleTranslation);
dictateButton.addEventListener("click", startDictation);
textModeButton.addEventListener("click", () => showMode("text"));
voiceModeButton.addEventListener("click", () => showMode("voice"));
startConversationButton.addEventListener("click", startConversation);
stopConversationButton.addEventListener("click", stopConversation);
switchSpeakerButton.addEventListener("click", switchConversationSpeaker);

copyButton.addEventListener("click", async () => {
  const text = translatedText.textContent.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    statusMessage.textContent = "Translation copied to clipboard.";
  } catch {
    statusMessage.textContent = "Clipboard access is unavailable in this browser.";
  }
});

speakButton.addEventListener("click", () => {
  const text = translatedText.textContent.trim();
  if (!text) return;
  if (!("speechSynthesis" in window)) {
    statusMessage.textContent = "Speech output is not supported in this browser.";
    return;
  }
  speakText(text, targetLanguage.value);
});

clearHistoryButton.addEventListener("click", () => {
  currentHistory = [];
  persistHistory();
  renderHistory();
});

if (!SpeechRecognition) {
  dictateButton.title = "Speech recognition is not supported in this browser.";
}
if (!("speechSynthesis" in window)) {
  speakButton.title = "Speech output is not supported in this browser.";
}

updateLanguageLabels();
updateInputState();
updateConversationControls();
renderHistory();
