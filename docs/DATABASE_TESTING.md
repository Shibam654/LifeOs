# Database Testing & Reliability Guide

## Schema & Migrations

- **ORM / Driver**: `drizzle-orm` + `better-sqlite3`
- **Migrations**: `drizzle/0000_large_lake.sql`, `0001_ambitious_komodo.sql`, `0002_daffy_network.sql`, `0003_last_thor.sql`
- **Runtime Pragmas** (`src/main/database/client.ts`):
  - `PRAGMA journal_mode = WAL`
  - `PRAGMA foreign_keys = ON`

## What Automated DB Tests Verify

1. **Clean Bootstrap (`tests/database/migrations-and-integrity.test.ts`)**:
   - All **21 application tables** exist (`app_settings`, `projects`, `tasks`, `goals`, `habits`, `events`, `subjects`, `attendance`, `assignments`, `notes`, `note_blocks`, `note_links`, `attachments`, `workspace_databases`, `workspace_db_properties`, `workspace_db_rows`, `ai_conversations`, `ai_messages`, `ai_memories`, `live_voice_sessions`, `live_voice_turns`).
   - `PRAGMA integrity_check` returns `'ok'` and `PRAGMA foreign_key_check` returns empty (`[]`).
2. **Legacy v0 Upgrade Compatibility**:
   - Initializes a database with `0000_large_lake.sql` + legacy `notes` rows, then runs `runMigrations()` and `seedDatabaseIfEmpty()` to confirm zero data loss across schema upgrades `0001`–`0003`.
3. **Referential Integrity**:
   - Deleting a `project` sets `tasks.project_id` to `NULL` (`ON DELETE SET NULL`).
   - Deleting a `subject` cascades deletes to `attendance` and `assignments`.
   - Deleting a `workspace_database` cascades deletes to `workspace_db_properties` and `workspace_db_rows`.
4. **Transaction Atomicity**:
   - Errors thrown inside `raw.transaction(...)` roll back partial `note_blocks` writes cleanly.
5. **Backup & Restore Integrity**:
   - Uses `raw.backup(...)`, mutates live records, closes DB connections cleanly, restores snapshot over target `lifeos.db`, and verifies row count restoration + `PRAGMA integrity_check === 'ok'`.
6. **Scale Benchmark (`tests/e2e/run-perf-tests.cjs`)**:
   - Measures transactional seeding (`500` notes, `2,000` blocks, `300` workspace rows, `150` tasks), full DTO hydration, and SQL `LIKE` query timing.
