# The_Bar_of_Scrolling

A zero-backend, hybrid (hosted web + offline single-file bundle) scrolling ticker overlay built for **OBS Studio**, **Streamlabs Desktop**, and **XSplit**.

## Architecture Overview

- **Ticker Overlay (`ticker.html`)**: Zero-framework, GPU-accelerated Vanilla JS scrolling bar powered by a double-queue (`activeQueue` + `waitingQueue`) engine so mid-stream profile switches, font changes, and message updates transition seamlessly without visual jumps.
- **Editor & OBS Dock (`index.html`)**: Responsive React + Vite control panel styled in OBS-Native Dark—usable both as a compact OBS Custom Browser Dock (`320px–400px`) and as a full two-column browser editor (`>= 900px`).
- **Zero-Backend Sync**: Live synchronization via `BroadcastChannel('obs-ticker-sync')`, `localStorage`, portable `#cfg=` LZ-compressed URL snapshots, and offline `config.js` fallback.

---

## Prerequisites

- **Node.js** `>= 20.x` (verified: `v24.20.0`)
- **npm** `>= 10.x` (verified: `12.2.0`)
- **OBS Studio** `28+` (or Streamlabs Desktop / XSplit) for Browser Source & Custom Browser Dock usage

*(Note: No Python runtime packages are required; see [`requirements.txt`](./requirements.txt).)*

---

## Development Commands

```bash
# Install dependencies
npm install

# Start local Vite dev server
npm run dev

# Run Vitest unit test suite
npm test

# Build hosted multi-page bundle (dist/)
npm run build

# Build standalone offline bundle (dist-offline/)
npm run build:offline
```

---

## OBS Studio Setup

### Option 1: Hosted OBS Dock Mode (Recommended — Instant Live Updates)
1. In OBS Studio, open **Docks -> Custom Browser Docks**, add `index.html`, and dock the panel into your OBS workspace.
2. Add a **Browser Source** pointing to `ticker.html` (`Width: 1920`, `Height: 80`).
3. Edit styles, profiles, or emotes in the Dock and click **Push Live** to update the stream seamlessly.

### Option 2: Offline Local Mode (`file:///`)
1. Extract `dist-offline/` (`editor.html`, `ticker.html`, and `config.js`).
2. Add an OBS **Browser Source** with **Local file** checked, pointing to `dist-offline/ticker.html`.
3. Customize profiles in `dist-offline/editor.html`, export `config.js` into the same folder, and click **Refresh cache of current page** in OBS.

---

## Inline Rich-Text & Emote Syntax

| Syntax | Output |
| :--- | :--- |
| `**text**` | **Bold** text |
| `*text*` | *Italic* text |
| `[color:#38BDF8]text[/color]` | Inline hex text color |
| `[bg:#18181B]text[/bg]` | Rounded inline highlight badge |
| `[emote:ALT\|https://...]` | Inline 7TV / BTTV / custom image emote |
