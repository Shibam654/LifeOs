# Git & Release Workflow Guide

## Repository Hygiene

- **`.gitignore`** excludes:
  - Build outputs: `dist/`, `dist-main/`, `dist-electron/`, `out/`, `release/`, `build/`, `*.tsbuildinfo`
  - Live SQLite databases & vault media: `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*`, `lifeos-settings.json`, `attachments/`, `userData/`
  - Secrets & environment files: `.env`, `.env.*` (except `!.env.example`), `*.pem`, `*.key`, `*.pfx`
  - Test artifacts & coverage: `coverage/`, `playwright-report/`, `test-results/`, `.vitest/`, `qa-output/`
- **Tracked schema & assets** intentionally preserved:
  - `drizzle/*.sql` and `drizzle/meta/` (schema migrations)
  - `assets/` (application icon & onboarding visual)
  - `stitch_lifeos_desktop_productivity_app/` (Obsidian Violet design specification)
- **`.gitattributes`** normalizes LF across TypeScript/Markdown sources and CRLF for `.ps1`/`.bat`/`.cmd` scripts while marking binaries (`*.png`, `*.jpg`, `*.ico`, `*.pdf`, `*.exe`, `*.node`) explicitly.

## Branch & Commit Strategy

- `main`: Protected integration branch; every commit should pass `npm run typecheck`, `npm run test`, and `npm run build`.
- `feature/<scope>`: New capabilities or UI modules.
- `fix/<scope>`: Bug fixes accompanied by regression tests.
- Use Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).

## Remote Push Instructions

If `origin` (`https://github.com/Shibam654/LifeOs.git`) does not yet exist on GitHub, create the repository on GitHub and push cleanly:

```powershell
git branch -M main
git push -u origin main
```
