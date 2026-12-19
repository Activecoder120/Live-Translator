# Lingua — Live Translator

Lingua is a browser-based text and voice translator. It includes typed translation, microphone dictation, spoken output, a two-person conversation mode, and local translation history.

## Features

- Translate between English, Hindi, Marathi, Japanese, Spanish, French, German, Korean, Simplified Chinese, and Arabic (availability depends on the translation service).
- Swap source and target languages.
- Dictate text into the input field using browser speech recognition.
- Listen to translations using speech voices available on the device.
- Use a focused live conversation workspace with live speech captions, translated chat turns, a microphone status orb, spoken playback, and a speaker-direction switch for two-person conversations.
- Save up to 30 recent text translations in browser local storage. Restore or delete individual entries, or clear all history.
- Responsive layout for desktop and mobile, including a dedicated voice-chat style conversation view.

## Run locally

Open `index.html` in a modern browser with an internet connection. Microphone access requires a secure context: use HTTPS or localhost. No build step is required.

Chrome or Edge is recommended for speech recognition. Speech recognition is not supported by every browser, and available spoken voices depend on the operating system and browser.

## Translation service and limits

Text translation uses the [MyMemory Translation API](https://mymemory.translated.net/doc/spec.php). Anonymous usage is limited to 5,000 characters per day, and each translation segment is limited to 500 bytes. Lingua splits longer text into smaller segments, but the daily quota still applies. Translation quality and supported language pairs are determined by the service.

## Privacy notes

- Text submitted for translation is sent to MyMemory.
- Browser speech recognition may send audio to a browser or third-party recognition service; the browser determines how recognition is processed.
- Translation history is stored in this browser's local storage and is not synced to an account. Anyone with access to this browser profile may be able to view it.
- Do not submit confidential or sensitive information.

## Built with

- HTML
- CSS
- Vanilla JavaScript
- MyMemory Translation API
- Web Speech API (speech recognition and speech synthesis)

## Project status

The planned core features are implemented. Actual speech recognition support, translation availability, and speech voices depend on the user's browser, device, network, and external services.
