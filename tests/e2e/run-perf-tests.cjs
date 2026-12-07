const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const electronBinary = require('electron');

if (process.argv.includes('--child-bench')) {
  const { app } = require('electron');
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-perf-'));
  app.setPath('userData', tempDir);

  app.whenReady().then(() => {
    const { closeDatabase, getDb, getRawSqlite } = require(path.resolve(__dirname, '../../dist-main/main/database/client.js'));
    const { runMigrations } = require(path.resolve(__dirname, '../../dist-main/main/database/migrate.js'));
    const { notes, noteBlocks, tasks, workspaceDatabases, workspaceDbProperties, workspaceDbRows } = require(
      path.resolve(__dirname, '../../dist-main/main/database/schema.js')
    );
    const {
      listAllNotesDtos,
      getWorkspaceDatabaseDto,
    } = require(path.resolve(__dirname, '../../dist-main/main/services/notionWorkspaceService.js'));

    runMigrations();
    const db = getDb();
    const raw = getRawSqlite();
    const now = new Date().toISOString();

    // Seed 500 notes, 2000 blocks, 300 workspace DB rows, and 150 tasks inside transactions
    const seedStart = performance.now();
    const tx = raw.transaction(() => {
      for (let i = 1; i <= 500; i++) {
        const note = db
          .insert(notes)
          .values({
            title: `Performance Note ${i}`,
            category: i % 2 === 0 ? 'Engineering' : 'Study',
            tagsJson: '["perf","benchmark"]',
            content: `# Heading ${i}\nBenchmark body content for search query latency.`,
            createdAt: now,
            updatedAt: now,
          })
          .returning()
          .get();

        for (let b = 0; b < 4; b++) {
          db.insert(noteBlocks)
            .values({
              noteId: note.id,
              type: b === 0 ? 'heading_1' : 'paragraph',
              sortOrder: b,
              richTextJson: JSON.stringify([{ text: `Block ${b} of note ${i}` }]),
              propsJson: '{}',
              createdAt: now,
              updatedAt: now,
            })
            .run();
        }
      }

      const ws = db
        .insert(workspaceDatabases)
        .values({ title: 'Scale Tracker', icon: '⚡', defaultView: 'table', createdAt: now, updatedAt: now })
        .returning()
        .get();
      const prop = db
        .insert(workspaceDbProperties)
        .values({ databaseId: ws.id, name: 'Status', propType: 'status', optionsJson: '["Open","Done"]', sortOrder: 0, createdAt: now })
        .returning()
        .get();

      for (let r = 1; r <= 300; r++) {
        db.insert(workspaceDbRows)
          .values({
            databaseId: ws.id,
            title: `Tracker Row ${r}`,
            valuesJson: JSON.stringify({ [String(prop.id)]: r % 2 === 0 ? 'Done' : 'Open' }),
            sortOrder: r,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }

      for (let t = 1; t <= 150; t++) {
        db.insert(tasks)
          .values({ title: `Task ${t}`, status: t % 3 === 0 ? 'done' : 'todo', createdAt: now })
          .run();
      }
      return ws.id;
    });

    const wsId = tx();
    const seedMs = Math.round(performance.now() - seedStart);

    const tListStart = performance.now();
    const allNotes = listAllNotesDtos();
    const listNotesMs = Number((performance.now() - tListStart).toFixed(2));
    assert.equal(allNotes.length, 500);

    const tSearchStart = performance.now();
    const searchRows = raw
      .prepare(`SELECT id, title FROM notes WHERE title LIKE ? OR content LIKE ? LIMIT 50`)
      .all('%Note 42%', '%Note 42%');
    const searchMs = Number((performance.now() - tSearchStart).toFixed(2));
    assert.ok(searchRows.length >= 1);

    const tWsStart = performance.now();
    const wsDto = getWorkspaceDatabaseDto(wsId);
    const wsReadMs = Number((performance.now() - tWsStart).toFixed(2));
    assert.equal(wsDto.rows.length, 300);

    const mem = process.memoryUsage();
    const rssMb = Number((mem.rss / 1024 / 1024).toFixed(1));
    const heapMb = Number((mem.heapUsed / 1024 / 1024).toFixed(1));

    console.log(
      JSON.stringify({
        seed_500notes_2000blocks_300rows_ms: seedMs,
        hydrate_500_notes_dtos_ms: listNotesMs,
        sql_search_500_notes_ms: searchMs,
        hydrate_300_workspace_rows_ms: wsReadMs,
        rss_mb: rssMb,
        heap_used_mb: heapMb,
      })
    );

    assert.ok(listNotesMs < 2000, `Hydrating 500 notes took too long: ${listNotesMs}ms`);
    assert.ok(wsReadMs < 500, `Hydrating 300 DB rows took too long: ${wsReadMs}ms`);

    closeDatabase();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup locks
    }
    app.exit(0);
  }).catch((err) => {
    console.error('Perf bench failed:', err);
    app.exit(1);
  });
} else if (process.argv.includes('--child-boot')) {
  const { app, BrowserWindow } = require('electron');
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-boot-'));
  app.setPath('userData', tempDir);
  const start = performance.now();

  app.whenReady().then(async () => {
    const { closeDatabase } = require(path.resolve(__dirname, '../../dist-main/main/database/client.js'));
    const { runMigrations } = require(path.resolve(__dirname, '../../dist-main/main/database/migrate.js'));
    const { seedDatabaseIfEmpty } = require(path.resolve(__dirname, '../../dist-main/main/database/seed.js'));
    const { registerIpcHandlers } = require(path.resolve(__dirname, '../../dist-main/main/ipc/index.js'));

    runMigrations();
    seedDatabaseIfEmpty();
    registerIpcHandlers({
      onShortcutChanged: () => {},
      getShortcutStatus: () => ({ shortcutRegistered: true, shortcutAccelerator: 'CommandOrControl+Shift+Space' }),
      triggerQuickAdd: () => {},
    });

    const win = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: path.resolve(__dirname, '../../dist-main/preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });
    await win.loadFile(path.resolve(__dirname, '../../dist/index.html'));
    const bootMs = Number((performance.now() - start).toFixed(1));
    console.log(JSON.stringify({ cold_boot_ready_ms: bootMs }));
    assert.ok(bootMs < 15000, `Cold boot exceeded threshold: ${bootMs}ms`);

    win.destroy();
    closeDatabase();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
    app.exit(0);
  }).catch((err) => {
    console.error('Boot bench failed:', err);
    app.exit(1);
  });
} else {
  console.log('--- Running SQLite & Service Scale Benchmark (500 notes / 2000 blocks / 300 rows) ---');
  const r1 = cp.spawnSync(electronBinary, [__filename, '--child-bench'], {
    stdio: 'inherit',
    env: process.env,
  });
  if (r1.status !== 0) process.exit(r1.status ?? 1);

  console.log('--- Running Electron Cold Boot Benchmark ---');
  const r2 = cp.spawnSync(electronBinary, [__filename, '--child-boot'], {
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(r2.status ?? 1);
}
