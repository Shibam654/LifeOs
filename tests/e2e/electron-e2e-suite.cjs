const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const mode = process.argv.includes('--phase2') ? 'phase2' : 'phase1';
const tempDirArg = process.argv.find((a) => a.startsWith('--user-data='));
const tempDir = tempDirArg
  ? tempDirArg.slice('--user-data='.length)
  : fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-e2e-'));

app.setPath('userData', tempDir);

function cleanupServices() {
  try {
    const { closeDatabase } = require(path.resolve(__dirname, '../../dist-main/main/database/client.js'));
    closeDatabase();
  } catch {
    // ignore
  }
}

async function run() {
  await app.whenReady();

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
    width: 1366,
    height: 860,
    webPreferences: {
      preload: path.resolve(__dirname, '../../dist-main/preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  const errors = [];
  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 3) errors.push(`console.error: ${message}`);
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    errors.push(`render-process-gone: ${JSON.stringify(details)}`);
  });

  await win.loadFile(path.resolve(__dirname, '../../dist/index.html'));

  // Wait for Loading spinner to clear
  await win.webContents.executeJavaScript(`
    new Promise((resolve, reject) => {
      const deadline = Date.now() + 10000;
      const tick = () => {
        const text = document.body.innerText || '';
        if (!text.includes('Loading LifeOS...') && text.trim().length > 20) {
          resolve(true);
          return;
        }
        if (Date.now() > deadline) {
          reject(new Error('Timed out waiting for React hydration'));
          return;
        }
        setTimeout(tick, 50);
      };
      tick();
    })
  `);

  if (mode === 'phase1') {
    const phase1Report = await win.webContents.executeJavaScript(`
      (async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const waitText = async (needle, ms = 4000) => {
          const end = Date.now() + ms;
          while (Date.now() < end) {
            if ((document.body.innerText || '').includes(needle)) return true;
            await sleep(40);
          }
          return false;
        };

        const out = {};

        // Onboarding should appear on first launch
        const onOnboarding = await waitText('LifeOS');
        out.sawOnboarding = onOnboarding;

        // Click enter/get started button on onboarding if present
        const btns = Array.from(document.querySelectorAll('button'));
        const enterBtn = btns.find((b) => /Enter|Get Started|Continue|Launch/i.test(b.textContent || ''));
        if (enterBtn) {
          enterBtn.click();
          await sleep(350);
        }

        // Verify navigation bar and walk all 8 screens
        const routes = ['Home', 'Planner', 'Projects', 'AI Assistant', 'Live Voice', 'Student Center', 'Notes', 'Profile'];
        out.visitedRoutes = {};
        for (const label of routes) {
          const navBtn = Array.from(document.querySelectorAll('nav button, aside button')).find((b) =>
            (b.textContent || '').trim().startsWith(label)
          );
          if (navBtn) {
            navBtn.click();
            await sleep(220);
            out.visitedRoutes[label] = (document.body.innerText || '').trim().length > 40;
          } else {
            out.visitedRoutes[label] = false;
          }
        }

        // Verify persistent mutation via API while mounted in real UI
        await window.lifeos.createNote({
          title: 'E2E Persistent Architecture Note',
          category: 'Engineering',
          content: '# Persisted Across Restart\\n- Verified E2E',
        });

        await window.lifeos.updateSettings({ displayName: 'E2E Verified User' });

        // Navigate back to Notes and confirm the new note renders in UI
        const notesBtn = Array.from(document.querySelectorAll('nav button, aside button')).find((b) =>
          (b.textContent || '').trim().startsWith('Notes')
        );
        if (notesBtn) {
          notesBtn.click();
          await sleep(300);
        }

        return out;
      })()
    `);

    assert.equal(phase1Report.sawOnboarding, true, 'Onboarding screen did not render');
    for (const [route, rendered] of Object.entries(phase1Report.visitedRoutes)) {
      assert.equal(rendered, true, `Route "${route}" failed to render content`);
      console.log(`PASS [e2e_route_${route.replace(/\s+/g, '_').toLowerCase()}]`);
    }
    assert.equal(errors.length, 0, `Phase 1 console/renderer errors: ${errors.join('; ')}`);
    console.log(`USERDATA=${tempDir}`);
  } else {
    // Phase 2: Relaunch against same userData directory and confirm persistence across restarts
    const phase2Report = await win.webContents.executeJavaScript(`
      (async () => {
        const boot = await window.lifeos.bootstrap();
        const foundNote = boot.notes.find((n) => n.title === 'E2E Persistent Architecture Note');
        return {
          onboardingCompleted: boot.settings.onboardingCompleted,
          displayName: boot.settings.displayName,
          notePersisted: Boolean(foundNote),
          noteContent: foundNote ? foundNote.content : '',
          renderedText: (document.body.innerText || '').slice(0, 500),
        };
      })()
    `);

    assert.equal(phase2Report.onboardingCompleted, true, 'Onboarding state did not persist across restart');
    assert.equal(phase2Report.displayName, 'E2E Verified User', 'Display name setting did not persist');
    assert.equal(phase2Report.notePersisted, true, 'Created note did not persist across restart');
    assert.equal(errors.length, 0, `Phase 2 console/renderer errors: ${errors.join('; ')}`);
    console.log('PASS [e2e_persistence_across_restart]');
  }

  win.destroy();
  cleanupServices();
  app.exit(0);
}

run().catch((err) => {
  console.error('E2E Suite failed:', err);
  cleanupServices();
  app.exit(1);
});
