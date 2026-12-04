# The Bar of Scrolling (v1.0 Desktop)

A free, 100% offline scrolling text ticker desktop app for **OBS Studio**, **Streamlabs Desktop**, and **XSplit**.

Tired of OBS cutting off your scrolling text when it gets too long? **The Bar of Scrolling** runs completely locally on your Windows PC with zero accounts, zero internet required, and smooth mid-stream updates.

## What You Can Do
- **100% Offline Desktop App:** Runs natively on Windows with all 12 curated fonts bundled locally and zero external servers.
- **No Character Limits:** Add as many announcements, socials, and subathon goals as you want without anything getting cut off.
- **Fast Inline Editing:** Click any plain-text message in the main list to edit it inline, or click **Edit** for rich colors, highlights, cadence pinning, and local image/emote insertion.
- **Save Draft vs. Push Live:** Save drafts to disk anytime, and hit **Push Live** when you're ready for stream. OBS picks up your changes smoothly without refreshing or restarting the scroll.
- **1-Click OBS Setup:** Connect directly to **OBS Studio 28+** via OBS WebSocket to auto-create and size your `1920x80` local ticker source.

---

## Installation (Windows)

Download the latest release from **GitHub Releases**:
- **`.exe` Installer:** Run the setup wizard to install to Windows with Start Menu / Desktop shortcuts.
- **Portable `.zip`:** Unzip anywhere and launch `The Bar of Scrolling.exe` directly with no installation step.

Both builds store your profiles and OBS overlay files safely in `%APPDATA%\The Bar of Scrolling\`.

---

## Connecting to OBS Studio (1-Click)

1. In **OBS Studio 28+**, open **Tools -> WebSocket Server Settings** and check **Enable WebSocket server** (default port `4455`).
2. Inside **The Bar of Scrolling**, click **Add to OBS**, enter your port (and password if enabled), and click **Add / Update Ticker in OBS**.
3. Hit **Push Live** whenever you want your changes to slide into the stream overlay.

*(Manual fallback: You can also add a **Browser Source** in OBS -> check **Local file** -> select `%APPDATA%\The Bar of Scrolling\ticker.html` at `1920` x `80`.)*

---

## For Developers

### Prerequisites
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`

### Development Commands
```bash
# Install dependencies
npm install

# Run Vitest unit test suite
npm test

# Build Vite bundles (dist/)
npm run build

# Build standalone single-file ticker & editor (dist-offline/)
npm run build:offline

# Launch Electron desktop app locally (after npm run build && npm run build:offline)
npm run electron:start

# Package Windows .exe installer and portable .zip (output: release/)
npm run dist:win
```
