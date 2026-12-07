# Backup & Disaster Recovery Guide

## User Data Files on Windows

All persistent LifeOS state resides in `%APPDATA%\lifeos`:

- `lifeos.db` — Primary SQLite database (WAL mode)
- `lifeos.db-wal` / `lifeos.db-shm` — Write-Ahead Log & shared-memory index (may exist while running or after ungraceful exit)
- `lifeos-settings.json` — Preferences + DPAPI-encrypted Gemini/ElevenLabs keys (tied to the current Windows user account)
- `attachments/` — Local vault files linked in Notion blocks

## Safe Backup Procedure

1. **Close LifeOS completely** (including the System Tray icon → **Quit LifeOS**) so SQLite flushes `lifeos.db-wal` into `lifeos.db`.
2. Copy the entire `%APPDATA%\lifeos` directory (or specifically `lifeos.db`, `lifeos-settings.json`, and `attachments/`) to your backup location.
3. For live SQLite snapshots without copying stale WAL files, `better-sqlite3` supports `db.backup(destinationPath)` cleanly (verified by automated tests in `tests/database/migrations-and-integrity.test.ts`).

## Restore Procedure

1. Quit LifeOS completely so no process locks `lifeos.db`.
2. Remove any leftover `lifeos.db-wal` and `lifeos.db-shm` files before replacing `lifeos.db`.
3. Copy your verified `lifeos.db`, `attachments/`, and (on the same Windows user account) `lifeos-settings.json` into `%APPDATA%\lifeos`.
4. Relaunch LifeOS; startup runs `runMigrations()` automatically to upgrade older schema backups safely if needed.
