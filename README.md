# LifeOS — Windows Desktop Productivity OS

LifeOS is an **exclusively Windows desktop** productivity application built with **Electron**, **React**, **TypeScript**, **Tailwind CSS**, **SQLite + Drizzle ORM**, **electron-store**, and the **Google Gemini API**.

It transforms the Google Stitch **Obsidian Violet** desktop UI designs into a standalone, offline-capable Windows application with local SQLite persistence and secure main-process AI integration.

## Architecture

- **Main Process (`src/main/`)**: Application lifecycle, single-instance lock, system tray, configurable global Quick-Add shortcut (`Ctrl + Shift + Space`), native Windows notifications, Drizzle ORM + `better-sqlite3` database stored in `app.getPath('userData')`, `electron-store` preferences, `safeStorage`-encrypted Gemini API key, and Zod-validated IPC handlers.
- **Preload Layer (`src/preload/preload.ts`)**: Exposes a strictly typed `window.lifeos` API via `contextBridge` with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- **Renderer Process (`src/renderer/`)**: React + Vite + Tailwind CSS + Lucide React implementing all 8 Obsidian Violet screens (`Onboarding`, `Dashboard`, `Planner`, `Projects & Tasks`, `AI Assistant`, `Student Center`, `Notes`, `Profile & Settings`).
- **Original Designs (`stitch_lifeos_desktop_productivity_app/`)**: Preserved untouched as the definitive visual reference.

## Scripts

```powershell
# Run in development (Vite + Electron)
npm run dev

# Typecheck main, preload, and renderer
npm run typecheck

# Generate Drizzle SQL migrations
npm run db:generate

# Build main, preload, and renderer bundles
npm run build

# Package Windows NSIS installer (.exe) into release/
npm run dist:win
```

## Storage Locations

- **SQLite Database**: `%APPDATA%\lifeos\lifeos.db`
- **Desktop Preferences & Encrypted Key**: `%APPDATA%\lifeos\lifeos-settings.json`
