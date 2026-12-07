# Windows Build & Release Guide

## Packaging Configuration

- **Version Source**: `package.json` (`"version": "2.4.0"`)
- **Builder Config**: `electron-builder.yml` (`appId: com.lifeos.desktop`, `target: nsis`, `perMachine: false`, output directory `release/`)
- **Post-Pack Windows Hook**: `scripts/afterPack.cjs` runs `rcedit-x64.exe` from electron-builder's cache to embed `assets/icon.ico` and `FileVersion`/`ProductVersion` metadata into `LifeOS.exe`.

## Release Steps

1. **Verify clean working tree & quality gate**:
   ```powershell
   npm run typecheck
   npm run build
   npm run test
   npm run test:ipc
   npm run test:e2e
   npm run test:perf
   ```
2. **Build Windows NSIS Installer**:
   ```powershell
   npm run dist:win
   ```
   Outputs:
   - `release/win-unpacked/LifeOS.exe`
   - `release/LifeOS-Setup-2.4.0.exe`
3. **Smoke-test the unpacked executable** against a disposable `%APPDATA%` directory before distributing `LifeOS-Setup-2.4.0.exe`.
4. **GitHub Actions CI**: `.github/workflows/ci.yml` runs automated `qa` on `windows-latest` for every push/PR to `main`, and runs `package-release` on `v*` version tags or manual `workflow_dispatch`.
