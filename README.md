# The Bar of Scrolling

A free, lightweight scrolling text ticker for **OBS Studio**, **Streamlabs Desktop**, and **XSplit**. 

Tired of OBS cutting off your scrolling text when it gets too long? **The Bar of Scrolling** lets you add as many messages as you want, customize your colors and fonts, drop in 7TV/BTTV emotes, and update your ticker live mid-stream—with no accounts, no logins, and no stuttering.

## What You Can Do
- **No Character Limits:** Add as many announcements, socials, and subathon goals as you want without anything getting cut off.
- **Smooth Mid-Stream Updates:** Edit your text or swap profiles while you're live. Whatever is currently on screen finishes scrolling cleanly before your new messages slide in—no awkward jumps or resets.
- **Saveable Profiles:** Keep separate setups for *General*, *Subathon*, *BRB*, or special events—preview changes safely and hit **Push Live** whenever you're ready.
- **Custom Emotes & Styling:** Search and insert **7TV** and **BTTV** channel emotes, paste direct image links, and style words with bold, italics, colors, and highlight badges.
- **Stream-Friendly:** Built to be ultra-lightweight so it won't eat up your CPU or GPU while you're gaming.

---

## How to Set It Up in OBS Studio

### Option 1: Live OBS Dock (Recommended)
*Best if you want a control panel right inside OBS to update your ticker live while streaming.*

1. **Add the Control Panel:**
   - In OBS Studio, click **Docks** in the top menu, then select **Custom Browser Docks...**
   - Give it a name (like `Ticker Controls`) and paste the hosted link (`https://muhcode.github.io/The_Bar_of_Scrolling/`).
   - Click **Apply**, then drag and dock the panel wherever you like in OBS.
2. **Add the Scrolling Bar to Your Scene:**
   - **1-Click Shortcut (Optional):** Inside the editor, click **Export & Links -> Download OBS Auto-Setup (`.lua`)**. In OBS, open **Tools -> Scripts**, click **+** to add `obs-ticker-setup.lua`, and click **Create / Update Ticker in Current Scene (`1920x80`)**!
   - **Or Add Manually:** In your Sources list, click **+** and choose **Browser**, paste the hosted link to `ticker.html` (available under **Export & Links**), set **Width** to `1920` and **Height** to `80`, and click **OK**.
3. **Go Live:**
   - Customize your messages, colors, and emotes inside your new OBS Dock and hit **Push Live** whenever you're ready. Your stream will update automatically!

### Option 2: Offline Mode (No Internet Needed)
*Best if you prefer keeping everything as local files on your PC—zero coding or Node.js required.*

1. Download **`The_Bar_of_Scrolling_Offline.zip`** from the **Releases** section on the right side of this GitHub page and unzip it anywhere.
2. Choose whichever workflow you prefer:
   - **Instant Push-Live Mode (Easiest):** Double-click **`Start-Offline-Live.bat`** inside the unzipped folder. It opens the editor in your browser and prints two local links to paste into OBS (`Docks -> Custom Browser Docks` and `Browser` source at `1920` × `80`). Whenever that window is open, clicking **Push Live** updates OBS immediately!
   - **Pure Static File Mode (No Background Window):**
     1. In OBS Studio, add a new **Browser** source, check **Local file**, and select `ticker.html` at `1920` × `80` *(or load `obs-ticker-setup.lua` via **Tools -> Scripts** to create it in one click)*.
     2. Double-click `editor.html` to edit your messages, click **OBS Links & Export -> Download `config.js`** into that same folder (replacing the old `config.js`), and click **Refresh cache of current page** in OBS.

---

## Formatting & Emote Cheat Sheet

You can use the toolbar buttons right inside the editor, or type these shortcuts directly into any message:

| What You Type | What Shows on Stream |
| :--- | :--- |
| `**text**` | **Bold** text |
| `*text*` | *Italic* text |
| `***text***` | ***Bold & Italic*** text |
| `[color:#38BDF8]text[/color]` | Custom colored text (any hex code) |
| `[bg:#18181B]text[/bg]` | Rounded highlight badge behind text |
| `[emote:ALT\|https://...]` | Inline 7TV, BTTV, or custom image emote |

---

## For Developers

### Architecture Overview
- **Ticker Overlay (`ticker.html`):** Zero-framework, GPU-accelerated Vanilla JS scrolling bar powered by a double-queue (`activeQueue` + `waitingQueue`) engine so mid-stream profile switches, font changes, and message updates transition seamlessly without visual jumps.
- **Editor & OBS Dock (`index.html`):** Responsive React + Vite control panel styled in OBS-Native Dark—usable both as a compact OBS Custom Browser Dock (`320px–400px`) and as a full two-column browser editor (`>= 900px`).
- **Zero-Backend Sync:** Live synchronization via `BroadcastChannel('obs-ticker-sync')`, `localStorage`, portable `#cfg=` LZ-compressed URL snapshots, and offline `config.js` fallback.

### Prerequisites
- **Node.js** `>= 20.x` (verified: `v24.20.0`)
- **npm** `>= 10.x` (verified: `12.2.0`)
- **OBS Studio** `28+` (or Streamlabs Desktop / XSplit) for Browser Source & Custom Browser Dock usage

*(Note: No Python runtime packages are required; see [`requirements.txt`](./requirements.txt).)*

### 1-Click Windows Quick Start
Double-click **[`start-dev.bat`](./start-dev.bat)** (or run `.\start-dev.bat`). It automatically checks/installs Node.js LTS via `winget`, refreshes your `PATH`, runs `npm install` if needed, and opens the local dev server.

### Development Commands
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

### Automated Deployment (GitHub Pages & Releases)
Pushing to `main` triggers [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), which runs the full test suite, deploys `dist/` to **GitHub Pages** *(set **Settings -> Pages -> Source** to **GitHub Actions** once)*, and attaches a fresh **`The_Bar_of_Scrolling_Offline.zip`** to **GitHub Releases**.
