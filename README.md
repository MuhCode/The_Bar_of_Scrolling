# The Bar of Scrolling

A free, offline scrolling text bar app for **OBS Studio**, **Streamlabs Desktop**, and **XSplit**.

If OBS keeps cutting off your scrolling text when it gets too long, **The Bar of Scrolling** gives you an easy desktop editor that runs right on your PC. No accounts, no browser tabs, and no internet needed.

## What You Can Do
- **Works Completely Offline:** Runs as a normal Windows app with all 12 fonts built in.
- **No Text Limits:** Add as many announcements, socials, or subathon goals as you want without anything getting cut off.
- **Quick Inline Editing:** Click any plain message in the list to type right away, or click **Edit** to add colors, highlight badges, weights, or local images/emotes.
- **Save & Push Live:** Save your drafts anytime, and hit **Push Live** when you're ready to update your stream. OBS picks up the new messages smoothly without restarting the scroll.
- **1-Click OBS Setup:** Connect to **OBS Studio 28+** and add your scroll bar to your current scene in one click.

---

## How to Install (Windows)

1. Download **`The Bar of Scrolling Setup 1.0.0.exe`** from **Releases**.
2. Double-click the `.exe` and follow the quick setup. It adds Desktop and Start Menu shortcuts and keeps your saved profiles safe if you ever repair or update later.

Your profiles and OBS overlay files are stored in `%APPDATA%\The Bar of Scrolling\`.

---

## How to Add It to OBS Studio

### Easiest Way (1-Click)
1. Open **OBS Studio** and go to **Tools -> WebSocket Server Settings**.
2. Turn on **Enable WebSocket server** (the app will automatically detect your port and password).
3. In **The Bar of Scrolling**, click **Add to OBS**, then click **Add / Update Scroll Bar in OBS**.
4. Whenever you change your messages, hit **Push Live**. OBS updates automatically within a couple of seconds.

### Manual Way (If You Prefer Not to Use WebSocket)
1. In OBS, add a new **Browser** source.
2. Check **Local file** and pick `%APPDATA%\The Bar of Scrolling\scrollbar.html`.
3. Set your size (see below) and click **OK**.

---

## Choosing the Right Size in OBS

The default size is **1920 x 80**, which fits a full-width 1080p stream nicely, but you can resize the Browser source to whatever fits your layout:

| Your Setup | Recommended Size | Notes |
| :--- | :--- | :--- |
| **1080p Full-Width (Default)** | `1920 x 80` | Works great for normal text sizes (`24px - 44px`). |
| **720p Full-Width** | `1280 x 60` | Better fit if your OBS canvas is 720p. |
| **1440p Full-Width** | `2560 x 100` | Matches a 1440p canvas. |
| **Large / Chunky Text (`60px - 120px`)** | `1920 x 160` (or `200`) | Give the box extra height so tall letters, borders, and emotes don't get clipped at the top or bottom. |
| **Compact Corner / Box Bar** | `800 x 60` | Good if you only want the bar in part of your screen. |

You can change the width and height anytime by right-clicking the source in OBS and opening **Properties**.

---

## For Developers

### Prerequisites
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`

### Commands
```bash
npm install          # Install dependencies
npm test             # Run Vitest unit tests
npm run build        # Build Vite bundles (dist/)
npm run build:offline # Build single-file scrollbar.html & editor.html (dist-offline/)
npm run electron:start # Launch Electron app locally
npm run dist:win     # Build Windows installer (release/)
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for full module, schema, and IPC documentation.
