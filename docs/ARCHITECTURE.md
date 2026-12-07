# LifeOS Architecture Overview

LifeOS v2.4.0 is an offline-first **Windows desktop** productivity operating system built with **Electron 34**, **React 19**, **TypeScript**, **Tailwind CSS**, **Vite 6**, **SQLite (`better-sqlite3` + Drizzle ORM)**, **`electron-store`**, and optional **Google Gemini** + **ElevenLabs** integrations.

## Process & Trust Boundaries

```text
React Renderer (src/renderer/) [sandbox: true, nodeIntegration: false]
  │  calls window.lifeos.*
  ▼
Preload Bridge (src/preload/preload.ts) [contextBridge.exposeInMainWorld]
  │  ipcRenderer.invoke / ipcRenderer.on
  ▼
Electron Main Process (src/main/)
  ├── ipc/index.ts + security/validators.ts (Zod validation)
  ├── database/ (client.ts, migrate.ts, schema.ts, seed.ts) -> SQLite (WAL + FK ON)
  └── services/
       ├── settingsService.ts (electron-store + safeStorage DPAPI secrets)
       ├── notionWorkspaceService.ts (Notion blocks, backlinks, attachments vault, DB views)
       ├── geminiService.ts (context snapshots, AI chat, learned memory)
       ├── liveVoiceService.ts (multi-turn low-latency voice turns & action tools)
       └── elevenLabsService.ts / notificationService.ts
```

## Storage Layout (`%APPDATA%\lifeos`)

- **Database**: `lifeos.db` (`journal_mode = WAL`, `foreign_keys = ON`) + `lifeos.db-wal` / `lifeos.db-shm`
- **Desktop Preferences & DPAPI Encrypted Keys**: `lifeos-settings.json` (`encryptedGeminiApiKey`, `encryptedElevenLabsApiKey`)
- **Vault Attachments**: `attachments/` (sanitized basename files served via `readAttachmentDataUrl` or `shell.openPath`)
- **Main Process Log**: `main.log`

## Module Summary

- **Shared (`src/shared/`)**: `types.ts` (DTOs across all modules) and `ipc.ts` (`LifeOSApi` preload contract).
- **Renderer (`src/renderer/`)**: `LifeOSProvider` store (`hooks/useLifeOSStore.tsx`), `DesktopShell` navigation, and 9 routes (`Onboarding`, `Home/Dashboard`, `Planner`, `Projects`, `AI Assistant`, `Live Voice`, `Student Center`, `Notes`, `Profile`).
- **Migrations (`drizzle/`)**: 4 SQL migrations (`0000_large_lake.sql` through `0003_last_thor.sql`) defining 21 tables.
