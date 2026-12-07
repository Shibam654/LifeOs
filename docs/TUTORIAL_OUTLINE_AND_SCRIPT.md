# LifeOS v2.4.0 — Tutorial Plan, Chapter Outline & Complete Narration Script

**Video Title:** *LifeOS v2.4.0 — Complete Beginner's Guide | How to Use LifeOS*  
**Target Duration:** ~25–30 minutes (`1920 × 1080`, `30 FPS`, `.mp4`, stereo narration + `.srt` captions)  
**Demo Profile:** Launch via `node scripts/launch-demo.cjs` (isolated temp `userData`, fictional workspace, zero API keys visible).

---

## Production Status Note

This file contains the verified **12-chapter storyboard, visual stage directions, and complete word-for-word narration script** ready for recording. Audio tracks can be synthesized offline via `scripts/generate-narration-wav.ps1` (Windows SAPI), while final `.mp4` screen recording and muxing require **OBS Studio** or **FFmpeg** (not currently installed on this workstation).

---

## Chapter Timing Plan

| Chapter | Title | Est. Duration | Demo Actions |
| :--- | :--- | :--- | :--- |
| 1 | Introduction | 01:45 | Overview of LifeOS local-first desktop OS |
| 2 | First Launch & Interface | 02:30 | Onboarding -> Home Dashboard, sidebar, Quick Add |
| 3 | Notes & Knowledge Management | 03:00 | Create page, sub-page, Favorites, breadcrumbs, backlinks, search |
| 4 | Mastering the Block Editor | 04:30 | All block types, `/`, Markdown triggers, `Ctrl+B/I/E`, drag-drop, attachment |
| 5 | Workspace Databases | 03:30 | Knowledge & Reading Tracker, properties, linked pages, all 5 views, filter |
| 6 | Tasks & Projects | 02:30 | Create project, link task, status updates, Goals & Habits tabs |
| 7 | Planner & Calendar | 02:00 | Weekly strip, create event with agenda, inspect side panel |
| 8 | Student Assignments | 02:00 | Courses/GPA, log attendance, add assignment, synced database view |
| 9 | AI Assistant & Live Voice | 03:00 | Context chips, offline vs Gemini/ElevenLabs distinction, Live Voice controls |
| 10 | Settings & Personalization | 02:00 | Profile, shortcut recorder, voice personas, privacy masking |
| 11 | Practical Daily Workflow | 02:15 | Realistic morning-to-evening end-to-end flow |
| 12 | Tips, Shortcuts & Conclusion | 01:30 | Verified shortcut recap, backup tips, wrap-up |

---

## Full Narration Script & Visual Cues

### Chapter 1 — Introduction `[00:00]`
> Welcome to **LifeOS version 2.4.0** — a complete beginner's guide to organizing your work, study, notes, and daily schedule inside one offline-first Windows desktop application.
>
> Instead of splitting your tasks, calendar, course deadlines, and Notion-style documents across five disconnected browser tabs, LifeOS stores everything locally in a fast SQLite database right on your machine. In this tutorial, we'll walk through every single screen inside the actual app using a clean demo workspace—starting from first launch, all the way to building nested pages, databases, projects, and optional AI voice workflows.

### Chapter 2 — First Launch and Interface `[01:45]`
> *[Visual: Launch isolated demo LifeOS window at 1920x1080. Show Onboarding screen, click Get Started -> land on Home Dashboard.]*
>
> When you open LifeOS for the first time, you're greeted by a brief onboarding welcome screen. Clicking into the workspace brings you to **Home**, your daily command center.
>
> On the left is the persistent navigation sidebar: **Home**, **Planner**, **Projects**, **AI Assistant**, **Live Voice**, **Student Center**, **Notes**, and **Profile**. In the top bar, you'll see today's date, quick notification alerts, and the **Quick Add** button—which you can also trigger anytime with **Control + Shift + Space** to capture a task, event, or note without losing your place.
>
> Notice how **Home** pulls live data from the rest of LifeOS: your top priority task, focus timer, upcoming schedule cards, and weekly habit progress update automatically as you work across modules.

### Chapter 3 — Notes and Knowledge Management `[04:15]`
> *[Visual: Click Notes in sidebar -> highlight Favorites, Pages tree, search box -> click + New Page -> create sub-page -> click Favorite star -> click breadcrumb -> highlight Backlinks.]*
>
> Let's click **Notes** to explore the knowledge workspace.
>
> On the left panel, you have instant filtering via **Filter pages & blocks...**, a pinned **Favorites** list, your nested **Pages** tree, and custom **Workspace Databases**.
>
> Let's create a new page, give it a clear title and icon, and mark it as a **Favorite** so it stays pinned at the top. You can also nest pages inside other pages to build structured project hubs or course notebooks. Notice the **breadcrumb trail** at the top of the editor—clicking any parent page jumps straight back up the hierarchy.
>
> At the bottom of linked pages, LifeOS automatically tracks **Backlinks** whenever another note links to the current page, turning isolated notes into a connected knowledge graph.

### Chapter 4 — Mastering the Block Editor `[07:15]`
> *[Visual: Inside Demo Note, type `# ` -> Heading 1, `- ` -> bullet, `[] ` -> todo, `/` -> slash menu, insert Callout, Code Block, Table, Divider, Toggle, drag handle reorder, select text -> Ctrl+B & Ctrl+Shift+H, insert File/Media block.]*
>
> Every note in LifeOS is powered by a 16-type block editor. You don't need to reach for toolbar buttons constantly—just type `/` anywhere to open the slash menu, or use Markdown shortcuts followed by Space:
> - `# `, `## `, or `### ` for Headings
> - `- ` for bulleted lists and `1. ` for numbered lists
> - `[] ` for interactive to-do checkboxes
> - `> ` for quotes, `---` for dividers, and triple backticks for syntax-tagged code blocks.
>
> Let's add a **Callout** to highlight key decisions, a **Toggle List** to keep long reference notes tidy, and an editable **Table**. Select any text and press **Control + B** for bold, **Control + I** for italic, **Control + E** for inline code, or **Control + Shift + H** to highlight.
>
> Need to reorganize? Grab the drag handle on the left of any block and drag it into place, or press **Tab** and **Shift + Tab** to indent and outdent blocks. You can also embed **Image & Media** or **File Attachments**, which LifeOS stores safely inside your local app vault.

### Chapter 5 — Workspace Databases `[11:45]`
> *[Visual: Open Knowledge & Reading Tracker database -> inspect properties -> add row with linked sub-page -> switch views: Table, Board, List, Calendar, Gallery -> type in Filter rows... -> switch Source dropdown to Linked: LifeOS Tasks.]*
>
> Now let's look at **Workspace Databases**, including the built-in **Knowledge & Reading Tracker**.
>
> Unlike a flat spreadsheet, each database combines typed **properties**—such as Status, Select, Date, Number, Checkbox, and URL—with structured records. Notice the **+ New database item** bar at the bottom: adding a row here creates the record **and** generates a linked LifeOS sub-page you can open with one click.
>
> Above the table, switch freely between **Table**, **Board** (where you can move cards across status columns), **List**, **Calendar** (grouped by date), and **Gallery**. Use **Filter rows...** to find matching records immediately, or change the **Database Source** selector to inspect live **LifeOS Tasks**, **Projects**, **Planner Events**, or **Student Assignments** right inside any note!

### Chapter 6 — Tasks and Projects `[15:15]`
> *[Visual: Click Projects -> create Project -> switch to Tasks tab -> create High Impact task linked to Project -> toggle task done -> show Goals & Habits tabs.]*
>
> Let's open **Projects**, which brings together four coordinated tabs: **Projects**, **Tasks**, **Goals**, and **Habits**.
>
> We'll create a new project card, set its category and progress slider, and associate new tasks directly with it. Tasks support priority levels, tags, optional due times, and an **In Daily Focus** flag that pins them straight to your **Home** dashboard. Switch over to **Goals** and **Habits** to track quarterly milestones and daily check-in streaks.

### Chapter 7 — Planner and Calendar `[17:45]`
> *[Visual: Click Planner -> switch day pill -> click + New Event -> fill time window & agenda -> save -> click event to inspect right detail drawer.]*
>
> In **Planner**, you see a weekly day strip alongside your chronological timeline. Let's click **+ New Event**, pick a time range, enter bulleted agenda items, and optionally attach an `https://` meeting link. Selecting any scheduled block displays its full agenda and controls in the right-hand inspector panel.

### Chapter 8 — Student Assignments `[19:45]`
> *[Visual: Click Student Center -> view weighted GPA -> open course modal -> log Present attendance -> add pending Assignment -> switch briefly back to Notes DB view Linked: Student Assignments.]*
>
> Students can manage academic coursework inside **Student Center**. Each course tracks credits and grade percentage, rolling up automatically into your weighted GPA. Opening a course lets you log attendance (`present`, `absent`, or `excused`), while the **Assignments** section tracks pending, submitted, and graded deadlines—and stays synchronized automatically with **Linked: Student Assignments** views in Notes.

### Chapter 9 — AI Assistant and Live Voice `[21:45]`
> *[Visual: Click AI Assistant -> show Context chips -> explain offline vs Gemini API -> click Live Voice -> show mute, pause/resume, text fallback, and transcript drawer.]*
>
> Let's explore **AI Assistant** and **Live Voice**. It's important to understand what works completely offline versus what requires cloud credentials:
> - Every note, database, task, planner event, project, assignment, and Windows System Voice fallback runs **100% locally offline**.
> - Cloud AI features—such as **AI Assistant** chat, **Summarize** on notes, **Auto-Schedule**, and extracting **Learned Memories**—use your own **Google Gemini API key**.
> - Neural text-to-speech voices (like Sarah and Adam) use an optional **ElevenLabs API key**, falling back automatically to Windows System Voices when ElevenLabs is disabled or offline.
>
> Inside **Live Voice**, you can start a hands-free session, pause or resume, interrupt responses, inspect live transcripts, or switch seamlessly to typed input anytime.

### Chapter 10 — Settings and Personalization `[24:45]`
> *[Visual: Open Profile -> show display name, Global Quick-Add Shortcut recorder, masked API key inputs, Voice Persona dropdown, Retention days -> save.]*
>
> Open **Profile** to personalize LifeOS. Here you can update your profile name, record a custom **Global Quick-Add Shortcut**, choose your preferred Gemini model and ElevenLabs or Windows voice, tune speech speed and microphone VAD sensitivity, and configure Live Voice transcript retention.
>
> For security, API keys are encrypted locally using Windows DPAPI (`safeStorage`) and are never exposed back in plain text once saved.

### Chapter 11 — Practical Daily Workflow `[26:45]`
> *[Visual: Home (start focus timer) -> Planner (check event) -> Quick Add (capture task) -> Notes (log daily note & update Tracker status) -> Projects (mark task done).]*
>
> Here is how everything fits together in a realistic 2-minute daily routine: start on **Home** to review your Priority #1 task and start a focus block, check upcoming meetings in **Planner**, capture a sudden action item with **Control + Shift + Space**, jot meeting notes in **Notes** using `/callout` and `/todo`, update progress in your **Knowledge & Reading Tracker**, and check off completed work in **Projects**.

### Chapter 12 — Tips and Conclusion `[29:00]`
> *[Visual: Quick recap overlay / clean Dashboard view.]*
>
> To get the most out of LifeOS: keep related notes connected with internal page links and Workspace Databases, use `/` and Markdown prefixes so your hands stay on the keyboard, avoid storing sensitive secrets inside plain notes, and periodically back up your `%APPDATA%\lifeos` folder while LifeOS is closed from the System Tray.
>
> Thanks for watching this complete beginner's guide to **LifeOS v2.4.0**!
