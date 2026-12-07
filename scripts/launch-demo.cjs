/**
 * Launches LifeOS in a completely isolated temporary demo directory (`os.tmpdir()`)
 * populated with realistic fictional projects, tasks, events, student courses,
 * nested Notion notes, backlinks, a sample attachment, and Workspace Databases.
 *
 * Usage: node scripts/launch-demo.cjs
 */
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const electronBinary = require('electron');

if (process.argv.includes('--electron-demo-host')) {
  const { app, BrowserWindow } = require('electron');
  const demoDirArg = process.argv.find((a) => a.startsWith('--demo-dir='));
  const demoDir = demoDirArg.slice('--demo-dir='.length);
  app.setPath('userData', demoDir);

  app.whenReady().then(async () => {
    const { closeDatabase, getDb } = require(path.resolve(__dirname, '../dist-main/main/database/client.js'));
    const { runMigrations } = require(path.resolve(__dirname, '../dist-main/main/database/migrate.js'));
    const { seedDatabaseIfEmpty } = require(path.resolve(__dirname, '../dist-main/main/database/seed.js'));
    const { registerIpcHandlers } = require(path.resolve(__dirname, '../dist-main/main/ipc/index.js'));
    const schema = require(path.resolve(__dirname, '../dist-main/main/database/schema.js'));
    const { saveNoteBlocks, getAttachmentsDir } = require(
      path.resolve(__dirname, '../dist-main/main/services/notionWorkspaceService.js')
    );
    const { updateSettings } = require(
      path.resolve(__dirname, '../dist-main/main/services/settingsService.js')
    );

    runMigrations();
    seedDatabaseIfEmpty();

    const db = getDb();
    const now = new Date().toISOString();

    // Configure clean fictional persona with zero real credentials
    updateSettings({
      displayName: 'Alex Rivera',
      email: 'alex.demo@lifeos.local',
      onboardingCompleted: true,
      quickAddShortcut: 'Ctrl + Shift + Space',
      geminiApiKey: null,
      elevenLabsApiKey: null,
    });

    // Copy sample image asset into demo attachments vault
    const attachDir = getAttachmentsDir();
    const iconSrc = path.resolve(__dirname, '../assets/onboarding-ribbon-silver.jpg');
    let demoAttId = null;
    if (fs.existsSync(iconSrc)) {
      const storedName = 'demo-architecture-banner.jpg';
      fs.copyFileSync(iconSrc, path.join(attachDir, storedName));
      const att = db
        .insert(schema.attachments)
        .values({
          noteId: null,
          fileName: 'Architecture-Banner.jpg',
          storedFileName: storedName,
          mimeType: 'image/jpeg',
          byteSize: fs.statSync(iconSrc).size,
          kind: 'image',
          createdAt: now,
        })
        .returning()
        .get();
      demoAttId = att.id;
    }

    // Add connected parent & nested child demo pages with rich Notion blocks & backlinks
    const hubNote = db
      .insert(schema.notes)
      .values({
        title: 'Semester Command Hub (Demo)',
        icon: '🚀',
        category: 'Tutorial Demo',
        tagsJson: '["demo","overview"]',
        isFavorite: true,
        content: '',
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    const childNote = db
      .insert(schema.notes)
      .values({
        parentId: hubNote.id,
        title: 'Algorithms Study Plan',
        icon: '🧠',
        category: 'Study',
        tagsJson: '["cs","algorithms"]',
        isFavorite: false,
        content: '',
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    saveNoteBlocks(childNote.id, [
      { type: 'heading_1', richText: [{ text: 'Dynamic Programming & Graph Review' }], props: {} },
      {
        type: 'paragraph',
        richText: [
          { text: 'Linked back to ' },
          { text: 'Semester Command Hub', bold: true, pageLinkId: hubNote.id },
          { text: ' for sprint tracking.' },
        ],
        props: {},
      },
      { type: 'todo', richText: [{ text: 'Implement Dijkstra shortest path benchmark' }], props: { checked: true } },
      { type: 'todo', richText: [{ text: 'Review memoization recurrence proofs' }], props: { checked: false } },
      { type: 'code', richText: [{ text: 'function fib(n: number, memo = new Map<number, number>()) {\n  if (n <= 1) return n;\n  return memo.get(n) ?? memo.set(n, fib(n - 1, memo) + fib(n - 2, memo)).get(n)!;\n}' }], props: { language: 'typescript' } },
    ]);

    const hubBlocks = [
      { type: 'heading_1', richText: [{ text: 'Welcome to the LifeOS Demo Workspace' }], props: {} },
      {
        type: 'callout',
        richText: [{ text: 'This workspace runs inside an isolated temp directory with fictional data.' }],
        props: { icon: '💡' },
      },
      {
        type: 'paragraph',
        richText: [
          { text: 'Explore connected study notes in ' },
          { text: 'Algorithms Study Plan', bold: true, pageLinkId: childNote.id },
          { text: '.' },
        ],
        props: {},
      },
      {
        type: 'toggle',
        richText: [{ text: 'Verified Block Editor Shortcuts' }],
        props: { expanded: true, details: [{ text: 'Use /, # , ## , - , [] , > , --- , ``` and Ctrl+B/I/U/E' }] },
      },
      {
        type: 'table',
        richText: [],
        props: {
          rows: [
            ['Module', 'Primary Purpose', 'Offline Ready'],
            ['Notes', 'Blocks, sub-pages & databases', 'Yes'],
            ['Planner', 'Day strip & agenda blocks', 'Yes'],
            ['Student Center', 'GPA, attendance & deadlines', 'Yes'],
          ],
        },
      },
      ...(demoAttId
        ? [{ type: 'media', richText: [], props: { attachmentId: demoAttId, mediaType: 'image', caption: 'Obsidian Violet Visual', widthPercent: 80 } }]
        : []),
      { type: 'database_view', richText: [], props: { sourceType: 'custom', viewType: 'board' } },
    ];
    saveNoteBlocks(hubNote.id, hubBlocks);

    registerIpcHandlers({
      onShortcutChanged: () => {},
      getShortcutStatus: () => ({
        shortcutRegistered: false,
        shortcutAccelerator: 'CommandOrControl+Shift+Space',
      }),
      triggerQuickAdd: () => {},
    });

    const smoke = process.argv.includes('--smoke-verify');
    const win = new BrowserWindow({
      show: !smoke,
      width: 1920,
      height: 1080,
      backgroundColor: '#080809',
      title: 'LifeOS v2.4.0 — Tutorial Demo (1920x1080)',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.resolve(__dirname, '../dist-main/preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await win.loadFile(path.resolve(__dirname, '../dist/index.html'));

    if (smoke) {
      const check = await win.webContents.executeJavaScript(`
        (async () => {
          const boot = await window.lifeos.bootstrap();
          const hub = boot.notes.find((n) => n.title === 'Semester Command Hub (Demo)');
          return {
            displayName: boot.settings.displayName,
            notesCount: boot.notes.length,
            hasHub: Boolean(hub),
            hubBlocks: hub ? hub.blocks.length : 0,
            hubBacklinks: hub ? hub.backlinks.length : 0,
            attachmentsCount: boot.attachments.length,
          };
        })()
      `);
      console.log('DEMO_SMOKE_OK:', JSON.stringify(check));
      win.destroy();
      closeDatabase();
      try {
        fs.rmSync(demoDir, { recursive: true, force: true });
      } catch {}
      app.exit(0);
    }

    win.on('closed', () => {
      closeDatabase();
      try {
        fs.rmSync(demoDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup delay on exit
      }
      app.exit(0);
    });
  });
} else {
  const demoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-demo-'));
  const extraFlags = process.argv.includes('--smoke-verify') ? ['--smoke-verify'] : [];
  console.log('Launching isolated 1920x1080 LifeOS Demo Workspace at:', demoDir);
  const res = cp.spawnSync(electronBinary, [__filename, '--electron-demo-host', `--demo-dir=${demoDir}`, ...extraFlags], {
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(res.status ?? 1);
}
