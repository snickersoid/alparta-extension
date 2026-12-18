# ALPARTA browser extension

Manifest V3 browser extension "ALPARTA: auto-part analogs and cross references". For a part number it shows analogs and applicability on the pages of auto-parts stores, marks part numbers on the page with a small badge, and includes an AI assistant (side panel / popup). Part of the ALPARTA service (https://alparta.ru).

Product page: https://alparta.ru/extension

## Contents

- `ext/` - extension sources shared by all browsers: `manifest.json`, `background.js` (service worker), `card.js`, `panel.js`, `highlight.js` (content scripts), `popup.*`, `sidepanel.*`, icons, `_locales/ru`. The UI language is Russian.
- `make_zips.py` - packages: `alparta-extension-<version>.zip` (Chrome, Edge, Yandex Browser) and `alparta-extension-opera-<version>.zip` (Opera, without the Chrome side panel).
- `make_firefox.py` - Firefox build: background script instead of a service worker, `sidebar_action`, add-on id, `data_collection_permissions` block. Output in `dist/firefox/` plus a zip.
- `make_icons.py` - rebuilds icons from `brand/mark.png` (needs Pillow).
- `make_store.py` - generates store promo images; needs screenshots that are not in this repository (for reference only).

## Build

Python 3 is required. Run from the repository root.

```
python make_zips.py       # Chrome / Edge / Yandex (+ Opera)
python make_firefox.py    # Firefox
```

Install without a store:
- Chrome / Edge / Yandex: open `chrome://extensions`, enable developer mode, "Load unpacked" and pick the `ext/` folder.
- Firefox: `about:debugging` -> "Load Temporary Add-on" -> `dist/firefox/manifest.json`.

## Backend

The extension calls the public ALPARTA API at `https://alparta.ru/ext/v1` (a client key is issued automatically; an alparta.ru account key can optionally be used). The server side is not part of this repository.

## Privacy

Only part-number candidates found on the page (not the page text), search queries and assistant questions are sent to alparta.ru. The repository contains no keys or tokens (check with `gitleaks detect`).

## License

All rights reserved, see [LICENSE](LICENSE).
