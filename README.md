# Lingua — Live Translator

Lingua is a browser-based text and voice translator. It includes typed translation, microphone dictation, spoken output, a two-person conversation mode, and local translation history.

## Features

- Translate between 22 languages: English, Hindi, Marathi, Japanese, Spanish, French, German, Korean, Simplified Chinese, Arabic, Bengali, Tamil, Telugu, Urdu, Portuguese, Italian, Russian, Turkish, Indonesian, Vietnamese, Thai, and Punjabi. Actual support depends on the selected translation provider and language pair.
- Use Chrome's built-in on-device Translator API automatically when the browser supports the requested language pair; otherwise fall back to MyMemory's free online translation API.
- Keep translation private on supported browsers by using the on-device model without sending translation text to a translation server.
- Swap source and target languages.
- Dictate text into the input field using browser speech recognition.
- Listen to translations using speech voices available on the device.
- Use a focused live conversation workspace with live speech captions, translated chat turns, a microphone status orb, spoken playback, and a speaker-direction switch for two-person conversations.
- Save up to 30 recent text translations in browser local storage. Restore or delete individual entries, mark favorites, filter favorites, or export history/favorites as a text file.
- Detect the source language locally in supported desktop Chrome versions using the built-in Language Detector API. Detection reports confidence and gracefully explains when the browser or language is unsupported.
- Responsive layout for desktop and mobile, including a dedicated voice-chat style conversation view.

## Run locally

Open `index.html` in a modern browser with an internet connection. Microphone access requires a secure context: use HTTPS or localhost. No build step is required.

Recent desktop versions of Firefox (160+), Chrome, and Edge support speech recognition, though language availability varies. Firefox 160+ performs recognition on-device for around 40 languages. Chrome desktop 138+ may also provide on-device text translation and source-language detection. These browser AI features download their models on demand and process text on-device. Speech recognition is not supported by every browser, and available spoken voices depend on the operating system and browser.

## Translation service and limits

Translation first checks the browser's built-in Translator API. Chrome supports this on desktop from version 138; model availability and supported language pairs are checked at runtime. The model may need to download the first time it is used. If the browser API or requested pair is unavailable, Lingua falls back to [MyMemory](https://mymemory.translated.net/doc/spec.php). MyMemory's anonymous tier is limited to 5,000 characters per day, and each request segment is limited to 500 bytes. The app keeps chunk boundaries on whitespace where possible. Quality and language-pair availability vary by provider.

## Privacy notes

- When Chrome's built-in Translator API supports the selected pair, text is translated on-device.
- Automatic language detection, when supported, uses Chrome's on-device Language Detector API; the app does not send text to a detection server.
- When the built-in API is unavailable, text is sent to MyMemory over HTTPS. MyMemory's free tier is an external service and has its own usage limits.
- Browser speech recognition may send audio to a browser or third-party recognition service; the browser determines how recognition is processed.
- Translation history is stored in this browser's local storage and is not synced to an account. Anyone with access to this browser profile may be able to view it.
- Do not submit confidential or sensitive information.

## Built with

- HTML
- CSS
- Vanilla JavaScript
- MyMemory Translation API
- Web Speech API (speech recognition and speech synthesis)
- Chrome built-in Language Detector API

## Project status

The planned core features are implemented. Actual speech recognition support, translation availability, and speech voices depend on the user's browser, device, network, and external services.
