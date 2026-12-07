# LifeOS v2.4.0 — Manual Windows Acceptance Checklist

Before marking `LifeOS-Setup-2.4.0.exe` ready for end-user distribution, perform these manual verification checks on a clean Windows user session.

## Part A — Offline Installer, Upgrade & Data Safety Checks

- [ ] **1. Fresh Installation**
  - Close any running LifeOS instances (verify System Tray is clear).
  - Run `release/LifeOS-Setup-2.4.0.exe` and complete the NSIS installer wizard (`perMachine: false`, per-user install).
  - Confirm installation completes without SmartScreen/file-lock errors and offers launch option.
- [ ] **2. Application Startup**
  - Launch LifeOS from the installer finish prompt or Desktop icon.
  - Confirm the main Electron window renders cleanly in Obsidian Violet theme with no blank screen or startup error dialog.
- [ ] **3. Database Initialization**
  - Verify `%APPDATA%\lifeos\lifeos.db`, `lifeos.db-wal`, `lifeos.db-shm`, and `lifeos-settings.json` are created cleanly.
  - Verify starter seeded Projects, Tasks, Planner Events, Student Subjects, and Notion Workspace Notes appear.
- [ ] **4. Start Menu Shortcuts**
  - Open Windows Start Menu and search **LifeOS**.
  - Confirm shortcut opens the installed `LifeOS.exe` cleanly and displays the embedded application icon (`assets/icon.ico`).
- [ ] **5. Creating & Saving a Note**
  - Complete Onboarding if prompted, open **Notes**, create a new page, add Notion blocks (heading, to-do item, code block, workspace row), and verify edits appear immediately.
- [ ] **6. Restarting & Verifying Persistence**
  - Right-click the System Tray icon → **Quit LifeOS** (confirm full process exit).
  - Reopen LifeOS via Start Menu shortcut and verify Onboarding does not repeat and the newly created Note + blocks persist completely.
- [ ] **7. Upgrade Over an Existing Installation**
  - Run `LifeOS-Setup-2.4.0.exe` over the existing installation without uninstalling first.
  - Confirm NSIS upgrades cleanly over installed binaries and launches normally.
- [ ] **8. Existing Database & Attachment Preservation**
  - Attach a test image/PDF to a Note before upgrading, complete the upgrade step above, and confirm both the Note content and file inside `%APPDATA%\lifeos\attachments\` remain intact and readable.
- [ ] **9. Uninstallation**
  - Quit LifeOS completely and uninstall via **Windows Settings → Installed Apps → LifeOS** (or `Uninstall LifeOS`).
  - Confirm Start Menu / Desktop shortcuts and application installation folder are removed cleanly, and check whether `%APPDATA%\lifeos` database files remain safely untouched.
- [ ] **10. Reinstallation**
  - Re-run `release/LifeOS-Setup-2.4.0.exe`, launch LifeOS, and confirm previously saved Notes/tasks/databases load cleanly from preserved `%APPDATA%\lifeos\lifeos.db`.

---

## Part B — External Cloud Integration Checks (Separate — Requires Live API Keys & Network)

- [ ] **Google Gemini Live Check**
  - Enter a valid Gemini API key in **Profile & Settings**, click **Test Gemini**, confirm key saves cleanly (never shown raw after save), and verify **AI Assistant** / **Notes Summary** / **Quick Schedule** return real responses.
- [ ] **ElevenLabs & Live Voice Check**
  - Enter a valid ElevenLabs API key in **Profile & Settings**, click **Load Voices**, preview **Sarah** and **Adam** voices, and run a microphone turn + interruption in **Live Voice** (plus Windows System Voice fallback check when disabled).
