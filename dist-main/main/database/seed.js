"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDatabaseIfEmpty = seedDatabaseIfEmpty;
const drizzle_orm_1 = require("drizzle-orm");
const client_1 = require("./client");
const schema_1 = require("./schema");
function formatLocalIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function seedDatabaseIfEmpty() {
    const db = (0, client_1.getDb)();
    const projectCount = db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.projects).get()?.value ?? 0;
    const taskCount = db.select({ value: (0, drizzle_orm_1.count)() }).from(schema_1.tasks).get()?.value ?? 0;
    if (projectCount > 0 || taskCount > 0) {
        return;
    }
    const now = new Date();
    const nowIso = now.toISOString();
    const todayIso = formatLocalIsoDate(now);
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const tomorrowIso = formatLocalIsoDate(tomorrow);
    // 1. Projects
    const insertedProjects = db
        .insert(schema_1.projects)
        .values([
        {
            category: 'Active Sprint',
            title: 'Design System v2',
            description: 'Obsidian tokens & desktop components',
            progress: 75,
            isFeatured: true,
            createdAt: nowIso,
            updatedAt: nowIso,
        },
        {
            category: 'Client Work',
            title: 'Meridian Portal',
            description: 'Navigation audit & handoff',
            progress: 40,
            isFeatured: false,
            createdAt: nowIso,
            updatedAt: nowIso,
        },
        {
            category: 'Personal',
            title: 'Half-Marathon',
            description: '16-week strength & tempo plan',
            progress: 62,
            isFeatured: false,
            createdAt: nowIso,
            updatedAt: nowIso,
        },
    ])
        .returning()
        .all();
    const designSystemId = insertedProjects[0]?.id ?? null;
    const meridianId = insertedProjects[1]?.id ?? null;
    const marathonId = insertedProjects[2]?.id ?? null;
    // 2. Tasks
    db.insert(schema_1.tasks)
        .values([
        {
            projectId: designSystemId,
            title: 'Finalize Design System v2 dark surfaces',
            status: 'in_progress',
            priority: 'high_impact',
            tag: 'High Impact',
            dueLabel: 'Today',
            dueTime: '10:00',
            inDailyFocus: true,
            completedAt: null,
            createdAt: nowIso,
        },
        {
            projectId: meridianId,
            title: 'Prepare Meridian Portal architecture deck',
            status: 'in_progress',
            priority: 'high_impact',
            tag: 'Client',
            dueLabel: 'Today',
            dueTime: '14:00',
            inDailyFocus: false,
            completedAt: null,
            createdAt: nowIso,
        },
        {
            projectId: designSystemId,
            title: 'Update Windows keyboard shortcut map',
            status: 'todo',
            priority: 'normal',
            tag: 'Design',
            dueLabel: 'Tomorrow',
            dueTime: null,
            inDailyFocus: false,
            completedAt: null,
            createdAt: nowIso,
        },
        {
            projectId: marathonId,
            title: 'Morning strength & conditioning session',
            status: 'done',
            priority: 'normal',
            tag: 'Done',
            dueLabel: 'Today',
            dueTime: '08:30',
            inDailyFocus: false,
            completedAt: nowIso,
            createdAt: nowIso,
        },
        {
            projectId: designSystemId,
            title: 'Review PM sprint deck',
            status: 'todo',
            priority: 'normal',
            tag: 'Sprint',
            dueLabel: 'Today',
            dueTime: '10:30',
            inDailyFocus: true,
            completedAt: null,
            createdAt: nowIso,
        },
        {
            projectId: null,
            title: 'Deep work: CS 302 algorithms',
            status: 'in_progress',
            priority: 'high_impact',
            tag: 'Study',
            dueLabel: 'Today',
            dueTime: '15:00',
            inDailyFocus: true,
            completedAt: null,
            createdAt: nowIso,
        },
        {
            projectId: marathonId,
            title: 'Morning workout & hydration',
            status: 'done',
            priority: 'normal',
            tag: 'Health',
            dueLabel: 'Today',
            dueTime: '07:30',
            inDailyFocus: true,
            completedAt: nowIso,
            createdAt: nowIso,
        },
        {
            projectId: meridianId,
            title: 'Client call prep & agenda sync',
            status: 'in_progress',
            priority: 'normal',
            tag: 'Client',
            dueLabel: 'Today',
            dueTime: '14:00',
            inDailyFocus: false,
            completedAt: null,
            createdAt: nowIso,
        },
    ])
        .run();
    // 3. Goals
    db.insert(schema_1.goals)
        .values([
        {
            title: 'Ship LifeOS Desktop Beta',
            quarter: 'Q4',
            progress: 80,
            targetValue: 100,
            currentValue: 80,
            createdAt: nowIso,
        },
        {
            title: 'Maintain 3.85+ Semester GPA',
            quarter: 'Q4',
            progress: 92,
            targetValue: 100,
            currentValue: 92,
            createdAt: nowIso,
        },
    ])
        .run();
    // 4. Habits
    db.insert(schema_1.habits)
        .values([
        {
            title: '90m Deep Focus',
            streakDays: 12,
            weeklyTarget: 7,
            weeklyCompleted: 6,
            lastCompletedDate: todayIso,
            createdAt: nowIso,
        },
        {
            title: 'Strength Training',
            streakDays: 4,
            weeklyTarget: 5,
            weeklyCompleted: 4,
            lastCompletedDate: todayIso,
            createdAt: nowIso,
        },
        {
            title: 'Evening Shutdown',
            streakDays: 7,
            weeklyTarget: 7,
            weeklyCompleted: 5,
            lastCompletedDate: todayIso,
            createdAt: nowIso,
        },
    ])
        .run();
    // 5. Planner Events
    db.insert(schema_1.events)
        .values([
        {
            category: 'Home',
            title: 'Clean the kitchen',
            description: 'Reset workspace & kitchen counters before morning training.',
            agendaJson: JSON.stringify(['Clear dishes', 'Wipe counters', 'Prep coffee']),
            dateIso: todayIso,
            startTime: '07:00',
            endTime: '08:00',
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        },
        {
            category: 'Health',
            title: 'Gym workout',
            description: 'Strength & tempo conditioning session.',
            agendaJson: JSON.stringify(['10m warm-up mobility', 'Compound lifts', 'Zone 2 cooldown']),
            dateIso: todayIso,
            startTime: '08:30',
            endTime: '09:30',
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        },
        {
            category: 'Daily Meeting',
            title: 'Meeting with PM',
            description: 'Review Q4 desktop milestone, confirm Planner timeline interactions, and sign off on Student Center scope.',
            agendaJson: JSON.stringify([
                '1. Design system token freeze',
                '2. Windows sidebar navigation parity',
                '3. Beta release timeline',
            ]),
            dateIso: todayIso,
            startTime: '11:00',
            endTime: '12:00',
            meetingUrl: 'https://meet.google.com',
            isHighlighted: true,
            createdAt: nowIso,
        },
        {
            category: 'Deep Work',
            title: 'LifeOS Desktop Component Audit',
            description: 'Verify Obsidian Violet contrast pairs and desktop spacing across modules.',
            agendaJson: JSON.stringify(['Audit cards & tabs', 'Verify SQLite IPC latency']),
            dateIso: todayIso,
            startTime: '13:30',
            endTime: '15:30',
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        },
        {
            category: 'Home',
            title: 'Cook the dinner',
            description: 'High-protein meal prep and evening shutdown.',
            agendaJson: JSON.stringify(['Prep dinner', 'Evening shutdown review']),
            dateIso: todayIso,
            startTime: '16:00',
            endTime: '17:30',
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        },
        {
            category: 'Study',
            title: 'CS 302 Graph Traversal Review',
            description: 'Dynamic programming & graph theory exam prep block.',
            agendaJson: JSON.stringify(['Shortest paths', 'DP state transitions']),
            dateIso: tomorrowIso,
            startTime: '09:30',
            endTime: '11:00',
            meetingUrl: null,
            isHighlighted: false,
            createdAt: nowIso,
        },
    ])
        .run();
    // 6. Subjects
    const insertedSubjects = db
        .insert(schema_1.subjects)
        .values([
        {
            code: 'CS 302',
            name: 'Algorithms & Complexity',
            semester: 'Fall Semester 2026',
            gradePercent: 94,
            credits: 4,
            isFeatured: true,
            createdAt: nowIso,
        },
        {
            code: 'DES 210',
            name: 'Interaction Systems',
            semester: 'Fall Semester 2026',
            gradePercent: 91,
            credits: 3,
            isFeatured: false,
            createdAt: nowIso,
        },
        {
            code: 'MATH 240',
            name: 'Linear Algebra',
            semester: 'Fall Semester 2026',
            gradePercent: 88,
            credits: 4,
            isFeatured: false,
            createdAt: nowIso,
        },
        {
            code: 'PSY 115',
            name: 'Cognitive Ergonomics',
            semester: 'Fall Semester 2026',
            gradePercent: 96,
            credits: 3,
            isFeatured: false,
            createdAt: nowIso,
        },
    ])
        .returning()
        .all();
    const [cs302, des210, math240, psy115] = insertedSubjects;
    // 7. Attendance
    if (cs302 && des210 && math240 && psy115) {
        db.insert(schema_1.attendance)
            .values([
            { subjectId: cs302.id, dateIso: todayIso, status: 'present', notes: 'Dynamic programming lecture', createdAt: nowIso },
            { subjectId: des210.id, dateIso: todayIso, status: 'present', notes: 'Desktop shell critique', createdAt: nowIso },
            { subjectId: math240.id, dateIso: todayIso, status: 'present', notes: 'Eigenvalues seminar', createdAt: nowIso },
            { subjectId: psy115.id, dateIso: todayIso, status: 'present', notes: 'Cognitive load lab', createdAt: nowIso },
        ])
            .run();
        // 8. Assignments
        db.insert(schema_1.assignments)
            .values([
            {
                subjectId: cs302.id,
                title: 'Dynamic Programming Lab',
                submissionType: 'Submission portal',
                dueLabel: 'Fri 18:00',
                dueAt: tomorrowIso,
                status: 'pending',
                score: null,
                createdAt: nowIso,
            },
            {
                subjectId: math240.id,
                title: 'Eigenvalues Problem Set #6',
                submissionType: 'PDF upload',
                dueLabel: 'Mon 23:59',
                dueAt: tomorrowIso,
                status: 'pending',
                score: null,
                createdAt: nowIso,
            },
            {
                subjectId: des210.id,
                title: 'Desktop Prototype Critique',
                submissionType: 'In-class review',
                dueLabel: 'Mon 14:00',
                dueAt: tomorrowIso,
                status: 'pending',
                score: null,
                createdAt: nowIso,
            },
            {
                subjectId: psy115.id,
                title: 'Attention & Load Reading Summary',
                submissionType: 'Canvas upload',
                dueLabel: 'Wed 17:00',
                dueAt: tomorrowIso,
                status: 'pending',
                score: null,
                createdAt: nowIso,
            },
        ])
            .run();
    }
    // 9. Notes
    db.insert(schema_1.notes)
        .values([
        {
            title: 'Obsidian Violet Visual Spec',
            category: 'Design System',
            tagsJson: JSON.stringify(['Design System', 'Desktop']),
            content: 'LifeOS maintains strict visual fidelity to the obsidian-black mobile reference while adapting navigation and workspace density for 1440×900 Windows desktops.\n\n## Core Surface Rules\n- Primary canvas remains almost-black (#080809) with zero pure white surfaces.\n- Purple ambient glows are reserved for active navigation, AI summaries, and the live timeline bar.\n- Avoid blue accents, multi-color charts, and heavy backdrop blurs.',
            createdAt: nowIso,
            updatedAt: nowIso,
        },
        {
            title: 'Dynamic Programming Patterns',
            category: 'CS 302',
            tagsJson: JSON.stringify(['CS 302', 'Study']),
            content: 'Memoization vs tabulation, state transition tables.\n\n## Key Steps\n- Identify optimal substructure and overlapping subproblems.\n- Define DP state clearly with base cases.\n- Optimize space complexity with rolling arrays where possible.',
            createdAt: nowIso,
            updatedAt: nowIso,
        },
        {
            title: 'PM Weekly Sync Notes',
            category: 'Meeting',
            tagsJson: JSON.stringify(['Meeting', 'Desktop']),
            content: 'Desktop shell parity, Windows shortcut bindings.\n\n## Action Items\n- Finalize Ctrl + Shift + Space global quick capture.\n- Confirm SQLite persistence in AppData userData folder.',
            createdAt: nowIso,
            updatedAt: nowIso,
        },
    ])
        .run();
    // 10. AI Conversations & Messages
    const [conv] = db
        .insert(schema_1.aiConversations)
        .values({
        title: 'Daily Focus & Schedule Planning',
        contextModulesJson: JSON.stringify(['planner', 'projects', 'student-center']),
        createdAt: nowIso,
        updatedAt: nowIso,
    })
        .returning()
        .all();
    if (conv) {
        db.insert(schema_1.aiMessages)
            .values([
            {
                conversationId: conv.id,
                role: 'user',
                content: 'Reschedule my afternoon client call prep if the PM meeting runs over, and keep 16:00 free for dinner.',
                proposalJson: null,
                proposalStatus: null,
                createdAt: nowIso,
            },
            {
                conversationId: conv.id,
                role: 'assistant',
                content: "I've prepared a buffer from 12:00 to 12:30 after your PM meeting. Your Client Call prep moves to 13:30 - 14:30, leaving 16:00 - 17:30 untouched for dinner.",
                proposalJson: JSON.stringify({
                    label: 'Proposed Schedule Update',
                    summary: 'Buffer 12:00 - 12:30 + Client Call prep 13:30 - 14:30',
                    events: [
                        {
                            category: 'Client Work',
                            title: 'Client Call Prep',
                            description: 'Scheduled buffer after PM sync leaving 16:00 free for dinner.',
                            dateIso: todayIso,
                            startTime: '13:30',
                            endTime: '14:30',
                        },
                    ],
                }),
                proposalStatus: 'pending',
                createdAt: nowIso,
            },
        ])
            .run();
    }
    // 11. App Settings table row (mirrors core preferences in SQLite alongside electron-store)
    db.insert(schema_1.appSettings)
        .values({
        key: 'profile',
        valueJson: JSON.stringify({
            displayName: 'Christian Mercer',
            email: 'christian@lifeos.app',
            planLabel: 'Pro Plan',
        }),
        updatedAt: nowIso,
    })
        .onConflictDoNothing()
        .run();
}
