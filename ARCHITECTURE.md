# The Bar of Scrolling — Architecture & Developer Reference (v1.0)

> Central reference for **The Bar of Scrolling**: architecture, data contracts, modules, exported functions, Electron IPC channels, packaging, and test suites.

---

## 1. High-Level Architecture

**The Bar of Scrolling** is a 100% offline, zero-server Windows desktop application built with **Electron**, **React 19**, and **Vite 8**.

```text
+-----------------------------------+        Writes config.js on Push Live         +----------------------------------+
|  Electron Desktop App             |  ----------------------------------------->  |  %APPDATA%\The Bar of Scrolling\ |
|  - electron/main.js               |                                              |  - profiles.json (saved drafts)  |
|  - React Editor UI (maximized)    |                                              |  - scrollbar.html (self-contained)
|  - Save Draft -> profiles.json    |                                              |  - config.js (live payload)      |
|  - Push Live -> config.js         |                                              |  - obs-settings.json (WS config) |
|  - OBS WebSocket v5 Auto-Add      |                                              +----------------------------------+
|  - electron-updater (GitHub)      |                                                             | file:// Local File
+-----------------------------------+                                                             v
                  |                                                                +----------------------------------+
                  +=========================> OBS Studio WebSocket v5 ===========> |  OBS Browser Source (1920x80)    |
                                              Creates/updates Local File source    |  - Loads file:///.../scrollbar.html
                                                                                   |  - Polls config.js every ~1.5s   |
                                                                                   |  - Smooth waitingQueue handoff   |
                                                                                   +----------------------------------+
```

### Key Design Invariants
- **Zero local servers:** No HTTP or WebSocket server runs inside the app. OBS loads `scrollbar.html` via `file://` and polls `./config.js?t=<timestamp>` via `<script>` tag every `1500ms`.
- **User data isolation:** App binaries install to `%LOCALAPPDATA%\Programs\`, while all user data lives in `%APPDATA%\The Bar of Scrolling\`. Installer repairs, updates, and `electron-updater` upgrades never delete user profiles or OBS configuration.
- **100% offline assets:** All 12 curated fonts are bundled locally via `@fontsource` / `@fontsource-variable` in `src/shared/fonts.css`, and images/emotes support embedded base64 `data:image/*` files.

---

## 2. Data Schemas (`src/shared/`)

### `src/shared/schema.js`
- **Constants:** `SCHEMA_VERSION` (`1`), `CURATED_GOOGLE_FONTS` (12 bundled font families).
- **`createDefaultMessage(text, fillHex)`**: Creates a message `{ id, text, enabled, cadenceEvery: 0, weight: 1, fill, outline }`.
- **`createDefaultProfile(name)`**: Creates a profile `{ id, name, updatedAt, speedPxPerSec, direction, randomizeMessages, font, readability, background, barBorder, separator, messages }`.
- **`createDefaultAppState()`**: Creates `{ version: 1, activeProfileId, profiles }`.
- **`validateProfile(raw)` / `validateAppState(raw)`**: Strict boundary validators clamping numeric bounds (`speedPxPerSec: 10..400`, `font.sizePx: 12..120`, `font.weight: 300..900`, `cadenceEvery: 0 | 2..50`, `weight: 1..10`) and sanitizing colors/strings.
- **`sanitizeHexColor(val, fallback)`**: Normalizes `#RGB` / `#RRGGBB` hex strings.

### `src/shared/colorSchema.js`
- **`cleanHex(val, fallback)`**: Validates and uppercases hex color strings.
- **`createDefaultPaint(primaryHex, secondaryHex)` / `validatePaint(raw, fallbackPrimary, fallbackSecondary)`**: Paint config `{ mode: 'solid' | 'gradient' | 'animated-gradient' | 'rainbow' | 'shift', colors: [hex, hex], speedSec }`.
- **`createDefaultOutline(color, secondaryColor)` / `validateOutline(raw, legacyEnabled, legacyHex)`**: Per-message letter outline `{ enabled, paint }`.
- **`createDefaultBarBorder()` / `validateBarBorder(raw)`**: Whole-bar border `{ enabled, placement: 'top-bottom' | 'all' | 'top' | 'bottom', widthPx: 1..12, paint }`.

### `src/shared/parser.js`
- **`sanitizeEmoteAlt(alt)`**: Strips brackets, pipes, and newlines from emote alt labels.
- **`isSafeHttpUrl(url)`**: Accepts `http://` and `https://` URLs only.
- **`isSafeEmoteSource(src)`**: Accepts `isSafeHttpUrl(src)` or `data:image/(png|jpeg|jpg|gif|webp|svg+xml);base64,...` (rejects `javascript:`, `data:text/html`, etc.).
- **`parseMessageTokens(input)`**: Tokenizes `**bold**`, `*italic*`, `***bold+italic***`, `[color:#HEX]...[/color]`, `[bg:#HEX]...[/bg]`, and `[emote:ALT|SRC]` into a nested AST.
- **`renderTokensToFragment(tokens, doc)`**: Renders AST tokens into safe DOM nodes (no `innerHTML`, zero XSS).

### `src/shared/storage.js`
- **Keys:** `STORAGE_KEY_STATE`, `STORAGE_KEY_LIVE`, `MAX_SAFE_URL_LENGTH`.
- **`encodeProfileToHash(profile)` / `decodeProfileFromHash(hash)`**: LZ-String `#cfg=` serialization (kept for compatibility/testing).
- **`loadAppState()` / `saveAppState(state)`**: `localStorage` persistence with schema validation.
- **`readStoredLiveProfile()` / `loadLiveProfile()` / `saveLiveProfile(profile)`**: Live overlay state persistence (`window.OBS_TICKER_CONFIG` + `localStorage`).
- **`generateConfigJsContent(profile)`**: Generates `window.OBS_TICKER_CONFIG = ...;` JS payload for `config.js`.

---

## 3. Electron Main Process & Preload (`electron/`)

### `electron/main.js`
- Creates maximized `BrowserWindow` (`backgroundColor: '#18181d'`, `Menu.setApplicationMenu(null)`).
- Handles `will-prevent-unload` with a native confirmation dialog when drafts are unsaved.
- Provisions `%APPDATA%\The Bar of Scrolling\` on startup and wires all IPC handlers:
  - `desktop:get-paths` -> Returns `{ dir, profilesPath, scrollbarHtmlPath, configJsPath, obsSettingsPath }`.
  - `desktop:load-state` -> Reads `profiles.json` and `config.js`.
  - `desktop:save-state` -> Atomically writes `profiles.json`.
  - `desktop:push-live` -> Atomically writes `config.js`.
  - `desktop:save-file-dialog` -> Native Windows Save As dialog for `.json` / `.js` exports.
  - `desktop:get-obs-config` -> Merges saved `obs-settings.json` with auto-detected OBS WebSocket config.
  - `desktop:add-to-obs` -> Calls `upsertScrollBarSourceInObs` and persists settings on success.
  - `desktop:check-updates`, `desktop:download-update`, `desktop:install-update` -> Handled by `electron/updater.js`.

### `electron/preload.cjs`
- Exposes `window.desktopApi` via `contextBridge.exposeInMainWorld`.

### `electron/desktopStorage.js`
- **`resolveAppDataPaths(userDataDir)`**
- **`writeProfilesFileAtomic(profilesPath, appState)`** / **`readProfilesFile(profilesPath)`**
- **`writeConfigJsAtomic(configJsPath, profile)`** / **`readLiveConfigFile(configJsPath)`**
- **`writeObsSettingsAtomic(obsSettingsPath, settings)`** / **`readObsSettings(obsSettingsPath)`**
- **`ensureProvisioned(paths, bundledScrollbarHtmlPath)`**

### `electron/obsConnector.js`
- **Constants:** `DEFAULT_OBS_PORT` (`4455`), `OBS_SOURCE_NAME` (`'The Bar of Scrolling'`), `OBS_SOURCE_WIDTH` (`1920`), `OBS_SOURCE_HEIGHT` (`80`).
- **`detectObsWebSocketConfig(appDataRoot)`**: Reads `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json`.
- **`buildObsBrowserSourceSettings(scrollbarHtmlPath)`**: Builds OBS `browser_source` settings (`is_local_file: true`, `1920x80`).
- **`upsertScrollBarSourceInObs({ port, password, scrollbarHtmlPath, obsClient })`**: Connects via `obs-websocket-js`, creates or updates the `The Bar of Scrolling` source in the active program scene, and disconnects cleanly.

### `electron/updater.js`
- **`setupAutoUpdater({ app, ipcMain, getMainWindow })`**: Configures `electron-updater` (`autoDownload: false`, `autoInstallOnAppQuit: true`), suppresses background startup `404`/offline errors, and formats manual update check results.

---

## 4. Scroll Bar Overlay Engine (`src/ticker/` & `scrollbar.html`)

- **`src/ticker/main.js`**:
  - `startConfigPolling(engine, doc, win, intervalMs)` — Polls `./config.js?t=...` every `1500ms` in live mode and calls `engine.updateProfile(...)` when `updatedAt` advances.
  - `bootTicker(doc)` — Initializes `TickerEngine` and attaches preview/storage/polling listeners.
- **`src/ticker/TickerEngine.js`**:
  - `TickerEngine` — Double-queue (`activeQueue` + `waitingQueue`) GPU-accelerated (`translate3d`) scroll loop so mid-stream updates transition seamlessly without visual jumps.
- **`src/ticker/messageScheduler.js`**:
  - `createShuffleBag(items, lastPickedId, rng)` — Expands each message by `weight` (`1..10`), Fisher-Yates shuffles, and reduces adjacent identical IDs.
  - `MessageScheduler` — Alternates scheduled `cadenceEvery` items and shuffled/sequential pool items.
- **`src/ticker/paintCss.js`** & **`src/ticker/tickerStyles.js`**:
  - `applyPaintToTextElement`, `applyOutlineToTextElement`, `syncBarBorderElement`, `applyProfileStylesToViewport`, `ensureLocalFontsReady`, `createSeparatorNode`.

---

## 5. Editor UI (`src/editor/`)

- **`src/editor/hooks/useProfileManager.js`**: Manages `appState`, `draftProfile`, `lastPushed`, `isDirty`, `hasUnsavedChanges`, `handleSaveDraft`, `handlePushLive`, CRUD handlers, and Electron disk hydration.
- **`src/editor/profileActions.js`**: Pure helpers `areProfilesEqual`, `upsertProfileInState`, `createProfileEntry`, `duplicateProfileEntry`, `deleteProfileEntry`.
- **`src/editor/richTextModel.js`** & **`richTextCommands.js`**: Visual `contentEditable` <-> markup AST conversion (`stripMarkupToPlainText`, serialization, selection formatting).
- **`src/editor/colorMath.js`**: HSV/RGB/Hex math for the inline color drawer.
- **Components (`src/editor/components/`):**
  - `App.jsx` — Root layout, `ObsSetupHintCard`, `UpdateStatusRow`, `ActionFooter` (**Save Draft** + **Push Live**).
  - `ProfileBar.jsx` — Profile switcher, CRUD actions, `LIVE` / `UNPUSHED` status pill.
  - `MessageList.jsx` — Base message list with drag/arrow reorder, **Add New Message** (stays on list + auto-focuses inline input), inline plain-text editing, `Formatted` lock badge, `Every N` / `Weight Nx` badges, and **Edit** button.
  - `MessageEditorView.jsx` — Drill-down editor for rich text, Repeat Timing, Shuffle Weight (`1x–10x`), Letter Color, and Letter Outline.
  - `RichTextEditor.jsx`, `ColorPicker.jsx`, `PaintControls.jsx`, `StylePanel.jsx`, `Accordion.jsx`.
  - `PreviewBar.jsx` & `MessageSampleBox.jsx` — Live iframe previews (`./scrollbar.html?preview=1`).
  - `EmotePicker.jsx` — Offline-first Local Image File (`data:image/*`) + Direct Image URL modal.
  - `ExportModal.jsx` — Native PC Save As / JSON backup & restore + `config.js` export.
  - `ObsConnectModal.jsx` — 1-click OBS WebSocket auto-add modal with auto-detected settings.

---

## 6. Build, Installer & Test Suite

- **Scripts (`package.json`):**
  - `npm test` — Runs all 12 Vitest suites (`tests/*.test.js(x)`).
  - `npm run build` — Vite multi-page production build (`dist/`).
  - `npm run build:offline` — Single-file `dist-offline/scrollbar.html` & `editor.html` via `scripts/build-offline.js`.
  - `npm run dist:win` — Builds `dist/`, `dist-offline/`, and Windows NSIS installer (`release/The Bar of Scrolling Setup <version>.exe`) using `build/installer.nsh` (detects existing install and offers **Repair / Update**, **Uninstall**, or **Cancel**).
- **Test Suites (`tests/`):**
  - `schema.test.js`, `scheduler.test.js`, `parser.test.js`, `storage.test.js`, `desktopStorage.test.js`, `tickerPolling.test.js`, `tickerEngine.test.js`, `richText.test.js`, `emotePicker.test.jsx`, `exportModal.test.jsx`, `obsConnector.test.jsx`, `editor.test.jsx`.
