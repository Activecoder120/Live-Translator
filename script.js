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
const statusMessage = document.querySelector("#status-message");

function updateLanguageLabels() {
  sourceLabel.textContent = sourceLanguage.selectedOptions[0].textContent;
  targetLabel.textContent = targetLanguage.selectedOptions[0].textContent;
}

function updateInputState() {
  characterCount.textContent = `${sourceText.value.length.toLocaleString()} / 5,000`;
  translateButton.disabled = sourceText.value.trim().length === 0;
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
  updateInputState();
  sourceText.focus();
});

translateButton.addEventListener("click", () => {
  statusMessage.textContent = "The translation engine is not connected yet — that is our next development stage.";
});

copyButton.addEventListener("click", async () => {
  const translatedText = document.querySelector("#translated-text").textContent.trim();
  if (!translatedText) return;

  try {
    await navigator.clipboard.writeText(translatedText);
    statusMessage.textContent = "Translation copied to clipboard.";
  } catch {
    statusMessage.textContent = "Clipboard access is unavailable in this browser.";
  }
});

updateLanguageLabels();
updateInputState();
