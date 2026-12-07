# LifeOS v2.4.0 — Complete Beginner User Manual

LifeOS is an offline-first **Windows desktop** productivity, knowledge management, academic tracking, and optional AI voice workspace built with local SQLite persistence (`%APPDATA%\lifeos\lifeos.db`).

---

## 1. Navigation & Workspace Layout

The left navigation sidebar (`DesktopShell`) gives single-click access to all workspace views:

- **Home** (`DashboardPage`): Daily summary, focus timer, next scheduled events, active habit progress, priority #1 task, and quick access to the **AI Daily Focus Brief**.
- **Planner** (`PlannerPage`): Day-by-day weekly strip, event timeline, detailed agenda panel, create/edit/delete event modal, and optional AI **Auto-Schedule**.
- **Projects** (`ProjectsPage`): Four tabs — **Projects**, **Tasks**, **Goals**, and **Habits** — with progress tracking, project-to-task linking, and AI task breakdown.
- **AI Assistant** (`AiAssistantPage`): Multi-thread chat and voice-note assistant with selective context scopes (`Planner · Today`, `Projects & Tasks`, `Student Center`, `Notes`), inline action proposals, and **Learned Memories**.
- **Live Voice** (`LiveVoicePage`): Real-time conversational voice mode with Voice Activity Detection (VAD), interruption/barge-in, pause/resume, text fallback input, and transcript history drawer.
- **Student Center** (`StudentCenterPage`): GPA calculation, course management, attendance logging (`present`, `absent`, `excused`), assignment deadline tracking, and study focus timer.
- **Notes** (`NotesPage`): Notion-style block workspace with nested sub-pages, favorites, breadcrumbs, backlinks, full-text filtering, AI bullet summary, file/media vault attachments, and connected **Workspace Databases**.
- **Profile** (`ProfileSettingsPage`): Profile details, custom **Global Quick-Add Shortcut**, Gemini API key & model selection, ElevenLabs voice persona/tuning, Windows System Voice fallback, microphone selection, and AI memory controls.

### Global Quick Add

- Click the floating **+** button (`Quick add`) or press **`Ctrl + Shift + Space`** (customizable in **Profile**) to create a **Task**, **Event**, or **Note** from anywhere in LifeOS.

---

## 2. Notes & Knowledge Management (`Notes`)

- **Create Pages & Sub-Pages**: Click **+ New Page** in the left sidebar or add nested sub-pages under any existing page.
- **Organize & Favorite**: Pin important pages under **Favorites**, assign categories and icons (`📄`, `🧠`, `📚`, `🚀`, etc.), and jump up parent hierarchies via top **breadcrumbs**.
- **Backlinks**: Typing or inserting an internal link to another LifeOS page automatically updates the target page's bottom **Backlinks** section so related notes stay connected.
- **Search**: Use **Filter pages & blocks...** in the Notes sidebar to filter immediately across titles and block content.
- **AI Note Summary**: Click **Summarize** in a note's header (requires configured Gemini API key) to generate a concise bulleted summary panel.

---

## 3. Mastering the Block Editor (`NotionBlockEditor`)

Type directly inside any block. Every block can be reordered via **drag-and-drop** handles.

### Supported Block Types (16)

1. `Text` (`paragraph`) — Plain rich-text paragraph
2. `Heading 1`, `Heading 2`, `Heading 3`
3. `Bulleted List` (`bulleted_list`)
4. `Numbered List` (`numbered_list`)
5. `To-do List` (`todo`) — Checkable interactive task checkbox
6. `Toggle List` (`toggle`) — Collapsible summary + expandable details
7. `Quote` (`quote`) — Styled blockquote
8. `Callout` (`callout`) — Highlighted card with icon
9. `Code Block` (`code`) — Language tag + monospace snippet
10. `Divider` (`divider`) — Horizontal rule
11. `Table` (`table`) — Editable multi-column grid
12. `Image & Media` (`media`) — Vault file picker or HTTP/HTTPS media URL with width slider
13. `File Attachment` (`file`) — Attach PDFs/docs safely to `%APPDATA%\lifeos\attachments\`
14. `Database View` (`database_view`) — Embed an interactive **Workspace Database** or linked LifeOS module inline inside any note

### Verified Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Open block menu | Type `/` |
| Heading 1 / 2 / 3 | Type `# `, `## `, or `### ` then Space |
| Bulleted / Numbered List | Type `- `, `* `, or `1. ` then Space |
| To-do Checkbox | Type `[] ` then Space |
| Quote / Divider / Code | Type `> `, `---`, or ```` ``` ```` then Space |
| Bold / Italic / Underline | `Ctrl+B` / `Ctrl+I` / `Ctrl+U` |
| Inline Code / Highlight | `Ctrl+E` / `Ctrl+Shift+H` |
| Indent / Outdent Block | `Tab` / `Shift+Tab` |
| Split / Remove Empty Block | `Enter` (use `Shift+Enter` for newline) / `Backspace` on empty block |

---

## 4. Workspace Databases

Workspace Databases let you structure custom tables or view live LifeOS data inside **Notes**:

- **Create & Manage**: Create a custom database from the Notes sidebar (`+`) or inspect the pre-seeded **Knowledge & Reading Tracker**.
- **Properties**: Add typed columns (`Text`, `Number`, `Select`, `Status`, `Date`, `Checkbox`, `URL`) with **+ Column**, or remove columns.
- **Linked Sub-Pages**: Adding an item via `+ New database item (creates linked sub-page)...` creates a database row **and** a linked LifeOS sub-page (`Open` button).
- **5 Views**: Switch between **Table**, **Board** (Kanban grouped by status), **List**, **Calendar** (grouped by date), and **Gallery**.
- **Cross-Module Sources**: Switch the database source dropdown to inspect live **Linked: LifeOS Tasks**, **Projects**, **Planner Events**, or **Student Assignments** directly inside a note.
- **Filtering**: Use **Filter rows...** to narrow records across titles, status, and secondary labels.

---

## 5. Tasks, Projects, Goals & Habits (`Projects`)

- **Projects Tab**: Create categorized sprints/projects, set progress (`0–100%`), toggle featured status, and filter tasks belonging to a selected project.
- **Tasks Tab**: Create tasks with priority (`high_impact`, `normal`, `low`), tags, optional due labels/times, and `In Daily Focus` flagging; update status (`todo`, `in_progress`, `done`).
- **Goals & Habits Tabs**: Track quarterly targets and log daily habit streaks (`Log Today`) synced directly to **Home** dashboard progress meters.

---

## 6. Planner & Calendar (`Planner`)

- Select any day on the 7-day strip, click **+ New Event** to set category, title, time window (`HH:MM`), agenda items, and optional HTTP/HTTPS `meetingUrl`.
- Click an event block to inspect its full description and agenda in the side panel, edit, or delete it.
- Click **Auto-Schedule** (requires Gemini API key) to let AI suggest time blocks around unscheduled tasks.

---

## 7. Student Center (`Student Center`)

- Track weighted **GPA** across courses with credit hours and grade percentages.
- Open any course card to log **Attendance** (`present`, `absent`, `excused`).
- Manage pending, submitted, and graded **Assignments** with deadlines, synced automatically into Workspace Database `Linked: Student Assignments` views.
- Use the built-in **Study Focus Timer** synced with the Dashboard timer state.

---

## 8. AI Assistant, Live Voice & Settings (`AI Assistant`, `Live Voice`, `Profile`)

### Offline vs Cloud Behavior

| Feature | Works Offline? | Requires Key? |
| :--- | :--- | :--- |
| Notes, Blocks, Backlinks, Workspace DBs, Projects, Tasks, Planner, Student Center | **Yes** | No |
| Windows System Voice (`SpeechSynthesis`) playback & fallback | **Yes** | No (uses Windows voices e.g. David/Zira) |
| AI Assistant Chat, Note Summary, Task Breakdown, Daily Brief, Auto-Schedule, Learned Memory extraction | No | **Google Gemini API Key** |
| ElevenLabs Neural Voices (Rachel, Sarah, Adam, Aria, Antoni, Josh, Elli, Sam) | No | **ElevenLabs API Key** |

### API Key Privacy & Security

- API keys entered in **Profile** are encrypted at rest using Windows DPAPI (`safeStorage`) inside `%APPDATA%\lifeos\lifeos-settings.json` and are never returned raw to the UI after saving.
- Voice transcripts stay local in SQLite (`live_voice_sessions` & `live_voice_turns`) with configurable retention days in **Profile**.
