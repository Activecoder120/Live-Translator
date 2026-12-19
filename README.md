# Lingua — Live Translator

A web-based language translator focused on making text and spoken conversations easier across languages.

## Current progress

**Stage 1 — Interface foundation**
- Responsive translator layout
- Source and target language selectors
- Swap languages, clear input, and character counter
- Translation output panel and copy control

**Stage 2 — Text translation**
- Connected the MyMemory translation API (no API key required)
- Supports the language pairs exposed by the current selectors
- Splits longer input into API-sized requests
- Handles network errors and daily quota limits
- Copies completed translations to the clipboard

## Roadmap

1. Build the interface and responsive layout. **Complete**
2. Add text translation. **Complete**
3. Add speech recognition for microphone input.
4. Add spoken output with speech synthesis.
5. Build a two-way, continuous voice conversation mode.
6. Add translation history, polish, and deployment.

## Translation service

Lingua currently uses the [MyMemory Translation API](https://mymemory.translated.net/doc/spec.php). Anonymous use is limited to 5,000 characters per day, and each API request accepts up to 500 bytes. The app splits longer input into smaller requests. Translation quality and language availability depend on the service.

Text is sent to MyMemory to be translated. Do not submit sensitive or confidential information.

## Built with

- HTML
- CSS
- Vanilla JavaScript
- MyMemory Translation API

## Run locally

Open `index.html` in a browser. No build tools are required. Use a browser with internet access so the translation API can be reached.

## Project status

Text translation is connected. Speech recognition and spoken translation are still in development.
