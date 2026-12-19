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
const translatedText = document.querySelector("#translated-text");
const statusMessage = document.querySelector("#status-message");

const translationApi = "https://api.mymemory.translated.net/get";
const maxChunkBytes = 450;

const languageCodes = {
  en: "en",
  hi: "hi",
  mr: "mr",
  ja: "ja",
  es: "es",
  fr: "fr",
  de: "de",
  ko: "ko",
  zh: "zh-CN",
  ar: "ar"
};

function updateLanguageLabels() {
  sourceLabel.textContent = sourceLanguage.selectedOptions[0].textContent;
  targetLabel.textContent = targetLanguage.selectedOptions[0].textContent;
}

function updateInputState() {
  characterCount.textContent = `${sourceText.value.length.toLocaleString()} / 5,000`;
  translateButton.disabled = sourceText.value.trim().length === 0;
}

function splitIntoChunks(text) {
  const chunks = [];
  let chunk = "";
  let chunkBytes = 0;

  for (const character of text) {
    const characterBytes = new TextEncoder().encode(character).length;

    if (chunkBytes + characterBytes > maxChunkBytes && chunk) {
      chunks.push(chunk);
      chunk = "";
      chunkBytes = 0;
    }

    chunk += character;
    chunkBytes += characterBytes;
  }

  if (chunk) chunks.push(chunk);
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

  const response = await fetch(`${translationApi}?${parameters}`);

  if (!response.ok) {
    throw new Error("The translation service could not be reached. Please try again.");
  }

  const data = await response.json();

  if (data.quotaFinished) {
    throw new Error("The free daily translation limit has been reached. Please try again tomorrow.");
  }

  if (data.responseStatus !== 200) {
    throw new Error(data.responseDetails || "The translation service could not translate this text.");
  }

  const result = data.responseData?.translatedText;

  if (!result || result.toUpperCase().includes("MYMEMORY WARNING")) {
    throw new Error("No translation was returned for this text. Try a shorter or different phrase.");
  }

  return decodeTranslation(result);
}

async function translateText() {
  const text = sourceText.value.trim();
  if (!text) return;

  if (sourceLanguage.value === targetLanguage.value) {
    statusMessage.textContent = "Choose two different languages to translate.";
    return;
  }

  translateButton.disabled = true;
  translateButton.querySelector("span").textContent = "Translating...";
  statusMessage.textContent = "Connecting to the translation service...";
  copyButton.disabled = true;
  translatedText.textContent = "Translating...";
  translatedText.classList.remove("has-translation");

  try {
    const chunks = splitIntoChunks(text);
    const results = [];

    for (let index = 0; index < chunks.length; index++) {
      if (index > 0) {
        await new Promise(resolve => setTimeout(resolve, 350));
      }

      results.push(
        await translateChunk(
          chunks[index],
          languageCodes[sourceLanguage.value],
          languageCodes[targetLanguage.value]
        )
      );
    }

    translatedText.textContent = results.join("");
    translatedText.classList.add("has-translation");
    copyButton.disabled = false;
    statusMessage.textContent = "Translation complete. Powered by MyMemory.";
  } catch (error) {
    statusMessage.textContent = error.message || "Something went wrong. Please try again.";
  } finally {
    translateButton.querySelector("span").textContent = "Translate";
    updateInputState();
  }
}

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
  statusMessage.textContent = "Ready to translate.";
  updateInputState();
  sourceText.focus();
});

translateButton.addEventListener("click", translateText);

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

updateLanguageLabels();
updateInputState();
