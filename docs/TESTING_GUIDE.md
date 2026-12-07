# LifeOS Automated Testing Guide

## Test Architecture & Layers

LifeOS separates fast JSDOM/pure-TS suites from native Electron ABI / `BrowserWindow` suites so **`better-sqlite3` (compiled for Electron ABI 132)** and **React 19 JSDOM** both run cleanly without rebuilding `node_modules` between test runs:

| Suite | Command | Runtime | Scope |
| :--- | :--- | :--- | :--- |
| Unit Tests | `npm run test:unit` | Node + Vitest | Zod validators, Notion block/Markdown conversion, voice speech normalization |
| Component Tests | `npm run test:components` | JSDOM + Testing Library | `Button`, `Modal`, `WorkspaceDatabaseView` filtering, view switching, task toggles |
| Database Tests | `npm run test:database` | Electron (`ELECTRON_RUN_AS_NODE=1`) | Drizzle migrations `0000`–`0003`, v0 upgrade, FK cascades, rollbacks, backup/restore, attachments |
| Integration Tests | `npm run test:integration` | Electron (`ELECTRON_RUN_AS_NODE=1`) | Settings key isolation, SQLite mirroring, AI context snapshot, learned memories deduplication |
| IPC & Security | `npm run test:ipc` | Electron `BrowserWindow` | Sandbox boundary (`require`/`process` undefined), CRUD round-trips, negative security validation |
| End-to-End | `npm run test:e2e` | Electron `BrowserWindow` | Cold launch, Onboarding flow, all 8 routes render, zero console errors, restart persistence |
| Scale & Boot Perf | `npm run test:perf` | Electron Main + BrowserWindow | 500 notes / 2,000 blocks / 300 DB rows timing, SQL search, RSS/heap, cold boot timing |
| All Vitest | `npm run test` | Both | Runs `test:unit`, `test:components`, `test:database`, and `test:integration` |
| Full QA Pipeline | `npm run qa` | All | `typecheck` → `build` → `test` → `test:ipc` → `test:e2e` → `test:perf` |

## Directory Structure

```text
tests/
├── unit/           # Pure logic & Zod validation specs
├── components/     # React UI & accessibility tests (jsdom)
├── database/       # Real SQLite migrations, cascades, Notion blocks, backup/restore
├── integration/    # Service cross-module flows
├── ipc/            # Electron contextBridge / IPC security & CRUD harness
├── e2e/            # Multi-launch Electron UI journey & scale benchmarks
├── fixtures/       # Reusable Notion block & entity factories
├── helpers/        # Temp userData isolation (`electronMock.ts`)
└── setup.ts        # Shared Testing Library setup
```

## Why `scripts/run-electron-vitest.cjs` Exists

`electron-builder` builds `better-sqlite3` against Electron 34's Node ABI (`NODE_MODULE_VERSION 132`). `scripts/run-electron-vitest.cjs` runs Vitest under `ELECTRON_RUN_AS_NODE=1` for `tests/database` and `tests/integration` so SQLite tests execute against the exact native binary shipped inside LifeOS.

## Isolation Guarantee

Every automated test uses a fresh `os.tmpdir()` directory (`lifeos-*-`) for `userData` and cleans up afterward. No test ever reads or modifies your live `%APPDATA%\lifeos` database or settings.
