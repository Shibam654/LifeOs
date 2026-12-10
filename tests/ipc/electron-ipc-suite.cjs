const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-ipc-suite-'));
app.setPath('userData', tempDir);

function cleanup() {
  try {
    const { closeDatabase } = require(path.resolve(__dirname, '../../dist-main/main/database/client.js'));
    closeDatabase();
  } catch {
    // ignore
  }
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup locks on Windows
  }
}

async function run() {
  await app.whenReady();

  const { runMigrations } = require(path.resolve(__dirname, '../../dist-main/main/database/migrate.js'));
  const { seedDatabaseIfEmpty } = require(path.resolve(__dirname, '../../dist-main/main/database/seed.js'));
  const { registerIpcHandlers } = require(path.resolve(__dirname, '../../dist-main/main/ipc/index.js'));

  runMigrations();
  seedDatabaseIfEmpty();

  let currentShortcut = 'Ctrl + Shift + Space';
  let widgetPinned = true;
  let widgetWin = null;
  registerIpcHandlers({
    onShortcutChanged: (next) => {
      currentShortcut = next;
    },
    getShortcutStatus: () => ({
      shortcutRegistered: true,
      shortcutAccelerator: currentShortcut,
    }),
    triggerQuickAdd: () => {},
    onExpandWidget: (section) => {
      if (widgetWin && !widgetWin.isDestroyed()) {
        widgetWin.setSize(440, 650);
        widgetWin.webContents.send('widget:state', { expanded: true, section: section || 'overview' });
      }
    },
    onCollapseWidget: () => {
      if (widgetWin && !widgetWin.isDestroyed()) {
        widgetWin.setSize(120, 120);
        widgetWin.webContents.send('widget:state', { expanded: false, section: null });
      }
    },
    onToggleWidgetAlwaysOnTop: () => {
      widgetPinned = !widgetPinned;
      return widgetPinned;
    },
  });

  const win = new BrowserWindow({
    show: false,
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.resolve(__dirname, '../../dist-main/preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  widgetWin = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    width: 120,
    height: 120,
    minWidth: 120,
    minHeight: 120,
    webPreferences: {
      preload: path.resolve(__dirname, '../../dist-main/preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  widgetWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const consoleErrors = [];
  win.webContents.on('console-message', (_e, level, msg) => {
    if (level >= 3) consoleErrors.push(msg);
  });
  widgetWin.webContents.on('console-message', (_e, level, msg) => {
    if (level >= 3) consoleErrors.push(`widget: ${msg}`);
  });

  await win.loadFile(path.resolve(__dirname, '../../dist/index.html'));
  await widgetWin.loadFile(path.resolve(__dirname, '../../dist/index.html'), {
    query: { mode: 'widget' },
  });

  const results = await win.webContents.executeJavaScript(`
    (async () => {
      const checks = [];
      const ok = (name, cond, detail) => checks.push({ name, pass: Boolean(cond), detail });

      // 1. Sandbox / contextIsolation boundary
      ok('sandbox_no_require', typeof window.require === 'undefined', typeof window.require);
      ok('sandbox_no_process', typeof window.process === 'undefined', typeof window.process);
      ok('sandbox_no_buffer', typeof window.Buffer === 'undefined', typeof window.Buffer);
      ok('contextBridge_exposed', typeof window.lifeos === 'object' && typeof window.lifeos.bootstrap === 'function');

      // 2. Bootstrap full workspace payload
      const boot = await window.lifeos.bootstrap();
      ok('bootstrap_payload', Array.isArray(boot.notes) && Array.isArray(boot.tasks) && Array.isArray(boot.workspaceDatabases));

      // 3. Round-trip CRUD through IPC + Zod + SQLite
      const project = await window.lifeos.createProject({ category: 'QA', title: 'IPC Project', description: 'Verify CRUD' });
      ok('ipc_create_project', project.id > 0 && project.title === 'IPC Project');

      const task = await window.lifeos.createTask({ projectId: project.id, title: 'IPC Task', status: 'todo', priority: 'high_impact' });
      ok('ipc_create_task', task.id > 0 && task.projectId === project.id);

      const note = await window.lifeos.createNote({ title: 'IPC Linked Note', category: 'QA', content: '# Initial' });
      const savedNote = await window.lifeos.saveNoteBlocks({
        noteId: note.id,
        blocks: [
          { type: 'heading_1', richText: [{ text: 'IPC Verified' }], props: {} },
          { type: 'todo', richText: [{ text: 'Pass Zod check' }], props: { checked: true } }
        ]
      });
      ok('ipc_save_note_blocks', savedNote.blocks.length === 2 && savedNote.content.includes('IPC Verified'));

      const wsDb = await window.lifeos.createWorkspaceDatabase({ title: 'IPC Tracker', defaultView: 'board' });
      const wsWithRow = await window.lifeos.createWorkspaceDbRow({ databaseId: wsDb.id, title: 'Row Alpha', createLinkedNote: true });
      ok('ipc_workspace_db_row', wsWithRow.rows.length === 1 && typeof wsWithRow.rows[0].linkedNoteId === 'number');

      // 4. Settings secret isolation check
      const updatedSettings = await window.lifeos.updateSettings({
        geminiApiKey: 'AIzaTestSecretIPC12345',
        quickAddShortcut: 'Ctrl + Alt + Q'
      });
      ok('settings_secret_masked', updatedSettings.hasGeminiApiKey === true && !JSON.stringify(updatedSettings).includes('AIzaTestSecretIPC12345'));

      // 5. Negative security / validation tests
      const expectReject = async (name, fn) => {
        try {
          const res = await fn();
          if (res && typeof res === 'object' && res.ok === false) {
            ok(name, true, res.error);
          } else {
            ok(name, false, 'Expected rejection/failure, got success');
          }
        } catch (err) {
          ok(name, true, String(err));
        }
      };

      await expectReject('reject_empty_project_title', () => window.lifeos.createProject({ category: 'QA', title: '   ' }));
      await expectReject('reject_invalid_block_type', () => window.lifeos.saveNoteBlocks({ noteId: note.id, blocks: [{ type: 'script_tag', richText: [] }] }));
      await expectReject('reject_js_external_url', () => window.lifeos.openExternal('javascript:alert(1)'));
      await expectReject('reject_js_meeting_url', () => window.lifeos.createEvent({
        category: 'QA',
        title: 'Bad Link',
        dateIso: '2026-12-08',
        startTime: '10:00',
        endTime: '11:00',
        meetingUrl: 'javascript:alert(1)'
      }));
      await expectReject('reject_file_external_url', () => window.lifeos.openExternal('file:///C:/Windows/win.ini'));
      await expectReject('reject_negative_attachment_id', () => window.lifeos.readAttachmentDataUrl(-42));

      // 6. Popup / window.open denial
      const popup = window.open('https://example.com', '_blank');
      ok('deny_window_open', popup === null);

      // 7. Reject loading unsafe executable attachment paths via OS shell
      const blockedExec = await window.lifeos.openAttachmentInOs(999999);
      ok('reject_missing_open_attachment', blockedExec && blockedExec.ok === false);

      return checks;
    })()
  `);

  assert.equal(currentShortcut, 'Ctrl + Alt + Q', 'Shortcut change callback did not fire');

  // Dual-window real-time sync verification:
  // 1) Install dataChanged spy inside main window; 2) create & toggle task inside widget DOM; 3) confirm main receives desktop:dataChanged and DB updates!
  await win.webContents.executeJavaScript(`
    window.__mainSyncCount = 0;
    window.__unsubMainSync = window.lifeos.onDataChanged(() => { window.__mainSyncCount += 1; });
    true;
  `);

  const widgetChecks = await widgetWin.webContents.executeJavaScript(`
    (async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitForText = async (needle, ms = 4000) => {
        const end = Date.now() + ms;
        while (Date.now() < end) {
          if ((document.body.innerText || '').includes(needle)) return true;
          await sleep(40);
        }
        return false;
      };

      const sandboxOk = typeof window.require === 'undefined' && typeof window.lifeos === 'object';
      const compactRendered = await waitForText('Progress');
      const expandBtn = Array.from(document.querySelectorAll('button')).find((b) =>
        (b.getAttribute('aria-label') || '').includes('tasks')
      );
      if (expandBtn) expandBtn.click();

      const loaded = await waitForText("Today's Tasks");
      const input = document.querySelector('input[aria-label="New task title"]');
      const submitBtn = document.querySelector('button[aria-label="Submit new task"]');
      let createdOk = false;
      if (input && submitBtn) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, 'Widget Sync Task');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(30);
        submitBtn.click();
        createdOk = await waitForText('Widget Sync Task');
      }

      const togglePinRes = await window.lifeos.toggleWidgetAlwaysOnTop();
      return {
        sandboxOk,
        widgetModeAttr: document.documentElement.dataset.widget === 'true',
        compactRendered,
        loaded,
        createdOk,
        togglePinFalse: togglePinRes === false,
      };
    })()
  `);

  const expandedSize = widgetWin.getSize();
  await widgetWin.webContents.executeJavaScript(`window.lifeos.collapseWidget()`);
  const collapsedSize = widgetWin.getSize();

  const mainSyncState = await win.webContents.executeJavaScript(`
    (async () => {
      const boot = await window.lifeos.bootstrap();
      return {
        mainSyncCount: window.__mainSyncCount,
        hasWidgetTaskInDb: boot.tasks.some((t) => t.title === 'Widget Sync Task'),
      };
    })()
  `);

  results.push(
    { name: 'widget_sandbox_boundary', pass: widgetChecks.sandboxOk },
    { name: 'widget_mode_transparent_root', pass: widgetChecks.widgetModeAttr && widgetChecks.compactRendered },
    { name: 'widget_expand_440x650', pass: widgetChecks.loaded && Math.abs(expandedSize[0] - 440) <= 2 && Math.abs(expandedSize[1] - 650) <= 2, detail: JSON.stringify(expandedSize) },
    { name: 'widget_collapse_120x120', pass: Math.abs(collapsedSize[0] - 120) <= 2 && Math.abs(collapsedSize[1] - 120) <= 2, detail: JSON.stringify(collapsedSize) },
    { name: 'widget_ui_create_task', pass: widgetChecks.createdOk },
    { name: 'widget_toggle_pin_ipc', pass: widgetChecks.togglePinFalse },
    { name: 'dual_window_live_sync', pass: mainSyncState.mainSyncCount >= 1 && mainSyncState.hasWidgetTaskInDb }
  );

  assert.equal(consoleErrors.length, 0, `Unexpected renderer console errors: ${consoleErrors.join('; ')}`);

  let failures = 0;
  for (const item of results) {
    console.log(`${item.pass ? 'PASS' : 'FAIL'} [${item.name}]${item.pass ? '' : ' -> ' + item.detail}`);
    if (!item.pass) failures += 1;
  }

  widgetWin.destroy();
  win.destroy();
  cleanup();
  app.exit(failures > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('IPC Suite crashed:', err);
  cleanup();
  app.exit(1);
});
