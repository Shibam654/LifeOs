# Electron Security Architecture & Controls

## Renderer Isolation (`src/main/main.ts`)

| BrowserWindow Option / Handler | Setting | Purpose |
| :--- | :--- | :--- |
| `contextIsolation` | `true` | Prevents renderer JavaScript from mutating preload/Node globals |
| `nodeIntegration` | `false` | Eliminates direct Node.js APIs (`fs`, `child_process`) inside UI |
| `sandbox` | `true` | Enables OS-level Chromium renderer sandboxing |
| `webSecurity` | `true` | Enforces same-origin & standard browser protections |
| `setWindowOpenHandler` | `{ action: 'deny' }` | Blocks `window.open()` and popup escapes |
| `will-navigate` listener | Verified via `isAllowedNavigationTarget` | Strictly allows `http://localhost:5173` exact origin (dev) or exact local `dist/index.html` path (prod); blocks `http://localhost:5173.evil.com` and UNC/arbitrary `file://` targets |
| `setPermissionRequestHandler` | Permits only `'media'` | Allows Live Voice microphone access while denying geolocation/notifications/other permissions |

## Preload & IPC Validation

- `src/preload/preload.ts` exposes a typed `window.lifeos` API via `contextBridge.exposeInMainWorld('lifeos', api)`.
- Sensitive OS/settings IPC channels (`attachments:*`, `settings:update`, `desktop:openExternal`) call `assertTrustedSender` (`isTrustedIpcSenderUrl`) to confirm calls originate from the trusted local renderer frame.
- All mutable IPC payloads validate cleanly under **Zod `4.6.7`** in `src/main/security/validators.ts`, enforcing `http://`/`https://` protocols on `externalUrlSchema` and `meetingUrl`.

## Secret Storage & Attachment Vault Containment

- Gemini and ElevenLabs API keys are encrypted via Windows DPAPI-backed `safeStorage.encryptString(...)` inside `src/main/services/settingsService.ts`.
- `getSettings()` exposes only `hasGeminiApiKey` and `hasElevenLabsApiKey` booleans.
- File attachments (`src/main/services/notionWorkspaceService.ts`) enforce `path.basename` + `candidate.startsWith(baseDir + path.sep)` containment and block direct OS launch (`shell.openPath`) of dangerous executable/script extensions (`.exe`, `.msi`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.lnk`, `.scr`, `.hta`, etc.).

## Dependency Security Posture (`npm audit`)

- `npm audit --omit=dev`: **0 vulnerabilities** (after upgrading `drizzle-orm` `0.41.0 -> 0.45.4` and `zod` `3.25.76 -> 4.6.7`).
- Full workspace (`npm audit`): **28 dev/build-only advisories** (`15 moderate`, `12 high`, `1 critical`) isolated to `electron@34.5.8`, `electron-builder@25.1.8` (`tar`, `node-gyp`, `glob`, `minimatch`, `builder-util-runtime`), and `drizzle-kit@0.30.6` (`esbuild`). None ship inside production dependencies except Electron runtime binary itself; upgrading Electron `34 -> 45` or `electron-builder` `25 -> 26` is intentionally deferred for a dedicated major platform upgrade cycle.
