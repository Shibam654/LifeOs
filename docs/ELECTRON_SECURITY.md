# Electron Security Architecture & Controls

## Renderer Isolation (`src/main/main.ts`)

| BrowserWindow Option / Handler | Setting | Purpose |
| :--- | :--- | :--- |
| `contextIsolation` | `true` | Prevents renderer JavaScript from mutating preload/Node globals |
| `nodeIntegration` | `false` | Eliminates direct Node.js APIs (`fs`, `child_process`) inside UI |
| `sandbox` | `true` | Enables OS-level Chromium renderer sandboxing |
| `webSecurity` | `true` | Enforces same-origin & standard browser protections |
| `setWindowOpenHandler` | `{ action: 'deny' }` | Blocks `window.open()` and popup escapes |
| `will-navigate` listener | Allows only `http://localhost:5173` (dev) or `file://` (prod) | Blocks unexpected in-window remote redirects |
| `setPermissionRequestHandler` | Permits only `'media'` | Allows Live Voice microphone access while denying geolocation/notifications/other permissions |

## Preload & IPC Validation

- `src/preload/preload.ts` exposes a frozen, typed `window.lifeos` interface using `contextBridge.exposeInMainWorld('lifeos', api)`.
- Raw `ipcRenderer` is never returned to the renderer.
- Every mutable IPC channel in `src/main/ipc/index.ts` parses untrusted payloads with strict **Zod** schemas in `src/main/security/validators.ts`, including HTTP/HTTPS protocol enforcement on both `externalUrlSchema` and `meetingUrl`.

## Secret Storage & Attachment Vault Containment

- Gemini and ElevenLabs API keys are encrypted via Electron's Windows DPAPI-backed `safeStorage.encryptString(...)` inside `src/main/services/settingsService.ts`.
- `getSettings()` DTO returns only boolean indicators (`hasGeminiApiKey`, `hasElevenLabsApiKey`); raw keys stay exclusively in the main process.
- File attachments (`src/main/services/notionWorkspaceService.ts`) normalize filenames (`path.basename`) and verify `candidate.startsWith(baseDir + path.sep)` before reading or opening via `shell.openPath`.

## Dependency Security Findings (`npm audit`)

- Production dependency scan (`npm audit --omit=dev`): 2 upstream high advisories reported against locked ranges (`drizzle-orm` SQL identifier escaping advisory; `zod` constrained-collection memory exhaustion advisory). LifeOS mitigates these at runtime by using parameterized Drizzle queries exclusively and enforcing bounded string/array `max()` caps in `validators.ts`.
- Avoid blind `npm audit fix --force` major-version upgrades without re-verifying native ABI and Drizzle migration compatibility.
