# LifeOS — Windows Desktop Productivity OS

LifeOS is an **exclusively Windows desktop** productivity application built with **Electron 34**, **React 19**, **TypeScript**, **Tailwind CSS**, **SQLite (`better-sqlite3` + Drizzle ORM)**, **`electron-store`**, and optional **Google Gemini** + **ElevenLabs** voice integrations.

## Architecture Overview

- **Main Process (`src/main/`)**: Single-instance lock, system tray, configurable global Quick-Add shortcut (`Ctrl + Shift + Space`), Drizzle ORM + SQLite (`WAL` + `foreign_keys = ON`) stored in `%APPDATA%\lifeos`, DPAPI `safeStorage` API-key encryption, Notion block/backlink/attachment vault services, Live Voice orchestrator, and Zod-validated IPC handlers.
- **Preload Bridge (`src/preload/preload.ts`)**: Strictly typed `window.lifeos` API via `contextBridge` with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and `webSecurity: true`.
- **Renderer Process (`src/renderer/`)**: React 19 + Vite + Tailwind CSS implementing Onboarding, Dashboard, Planner, Projects & Tasks, AI Assistant, Live Voice, Student Center, Notion-style Notes & Workspace Databases, and Profile & Settings.
- **Original Designs (`stitch_lifeos_desktop_productivity_app/`)**: Preserved as the Obsidian Violet visual reference.

## Scripts

```powershell
# Development
npm run dev

# Typecheck & Production Build
npm run typecheck
npm run build

# Automated Testing & QA
npm run test              # Unit, React component, SQLite database & integration suites
npm run test:unit         # Pure TypeScript / Zod / Markdown block / voice helpers
npm run test:components   # React Testing Library UI & WorkspaceDatabaseView tests
npm run test:database     # Migrations, cascades, transaction rollback & backup/restore (Electron ABI)
npm run test:integration  # Settings isolation, AI context snapshot & learned memories
npm run test:ipc          # Real Electron sandbox & IPC round-trip security checks
npm run test:e2e          # Real Electron cold boot, all 8 routes & restart persistence
npm run test:perf         # Scale benchmark (500 notes / 2,000 blocks / 300 DB rows) & cold boot
npm run test:coverage     # Unit & component V8 coverage report
npm run qa                # Full end-to-end verification pipeline

# Windows Packaging
npm run dist:win
```

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Git Workflow](docs/GIT_WORKFLOW.md)
- [Automated Testing Guide](docs/TESTING_GUIDE.md)
- [Database Testing & Integrity](docs/DATABASE_TESTING.md)
- [Electron Security Architecture](docs/ELECTRON_SECURITY.md)
- [Windows Release Guide](docs/RELEASE_GUIDE.md)
- [Backup & Recovery](docs/BACKUP_AND_RECOVERY.md)
- [QA Verification Report](docs/QA_REPORT.md)
