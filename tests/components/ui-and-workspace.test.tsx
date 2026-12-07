// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

function createBaseData() {
  return {
    settings: null,
    projects: [
      {
        id: 1,
        category: 'Engineering',
        title: 'QA Architecture',
        description: 'End to end reliability',
        progress: 60,
        isFeatured: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
      {
        id: 2,
        category: 'Docs',
        title: 'Release Guide',
        description: 'Windows signing & NSIS',
        progress: 100,
        isFeatured: false,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    tasks: [
      {
        id: 10,
        projectId: 1,
        title: 'Run SQLite checks',
        status: 'in_progress' as const,
        priority: 'high_impact' as const,
        tag: 'DB',
        dueLabel: 'Today',
        dueTime: '14:00',
        inDailyFocus: true,
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
      {
        id: 11,
        projectId: 1,
        title: 'Build NSIS installer',
        status: 'done' as const,
        priority: 'normal' as const,
        tag: 'Release',
        dueLabel: 'Tomorrow',
        dueTime: null,
        inDailyFocus: false,
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    goals: [],
    habits: [],
    events: [
      {
        id: 30,
        category: 'Review',
        title: 'Security Sign-Off',
        description: 'Inspect IPC & Zod checks',
        agenda: [],
        dateIso: '2026-12-08',
        startTime: '09:30',
        endTime: '10:30',
        meetingUrl: 'https://meet.example.com/qa',
        isHighlighted: true,
        createdAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    subjects: [
      {
        id: 40,
        code: 'CS401',
        name: 'Distributed Systems',
        semester: 'Fall 2026',
        gradePercent: 94,
        credits: 4,
        isFeatured: true,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    attendance: [],
    assignments: [
      {
        id: 50,
        subjectId: 40,
        title: 'Consensus Protocol Lab',
        submissionType: 'GitHub Repo',
        dueLabel: 'Fri',
        dueAt: '2026-12-11',
        status: 'pending' as const,
        score: null,
        createdAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    notes: [],
    attachments: [],
    workspaceDatabases: [
      {
        id: 1,
        title: 'Knowledge Vault',
        description: 'Notes tracker',
        icon: '📚',
        defaultView: 'table' as const,
        properties: [
          {
            id: 101,
            databaseId: 1,
            name: 'Status',
            propType: 'status' as const,
            options: ['Backlog', 'In Progress', 'Done'],
            sortOrder: 0,
          },
          {
            id: 102,
            databaseId: 1,
            name: 'Reviewed',
            propType: 'checkbox' as const,
            options: [],
            sortOrder: 1,
          },
          {
            id: 103,
            databaseId: 1,
            name: 'Due',
            propType: 'date' as const,
            options: [],
            sortOrder: 2,
          },
          {
            id: 104,
            databaseId: 1,
            name: 'Points',
            propType: 'number' as const,
            options: [],
            sortOrder: 3,
          },
          {
            id: 105,
            databaseId: 1,
            name: 'Owner',
            propType: 'text' as const,
            options: [],
            sortOrder: 4,
          },
        ],
        rows: [
          {
            id: 201,
            databaseId: 1,
            title: 'SQLite WAL Architecture',
            values: { '101': 'In Progress', '102': false, '103': '2026-12-08', '104': 5, '105': 'Shibam' },
            linkedNoteId: 99,
            sortOrder: 0,
            createdAt: '2026-12-07T00:00:00.000Z',
            updatedAt: '2026-12-07T00:00:00.000Z',
          },
          {
            id: 202,
            databaseId: 1,
            title: 'Preload ContextBridge Security',
            values: { '101': 'Done', '102': true, '103': '', '104': null, '105': '' },
            linkedNoteId: null,
            sortOrder: 1,
            createdAt: '2026-12-07T00:00:00.000Z',
            updatedAt: '2026-12-07T00:00:00.000Z',
          },
        ],
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    conversations: [],
    aiMemories: [],
    liveVoiceSessions: [],
  };
}

let mockLifeOSContext: {
  data: ReturnType<typeof createBaseData> | null;
  setRoute: ReturnType<typeof vi.fn>;
  updateTask: ReturnType<typeof vi.fn>;
  createTask: ReturnType<typeof vi.fn>;
  updateAssignment: ReturnType<typeof vi.fn>;
  createWorkspaceDbRow: ReturnType<typeof vi.fn>;
  updateWorkspaceDbRow: ReturnType<typeof vi.fn>;
  deleteWorkspaceDbRow: ReturnType<typeof vi.fn>;
  addWorkspaceDbProperty: ReturnType<typeof vi.fn>;
  deleteWorkspaceDbProperty: ReturnType<typeof vi.fn>;
};

function resetMockContext() {
  mockLifeOSContext = {
    data: createBaseData(),
    setRoute: vi.fn(),
    updateTask: vi.fn().mockResolvedValue(undefined),
    createTask: vi.fn().mockResolvedValue(undefined),
    updateAssignment: vi.fn().mockResolvedValue(undefined),
    createWorkspaceDbRow: vi.fn().mockResolvedValue(undefined),
    updateWorkspaceDbRow: vi.fn().mockResolvedValue(undefined),
    deleteWorkspaceDbRow: vi.fn().mockResolvedValue(undefined),
    addWorkspaceDbProperty: vi.fn().mockResolvedValue(undefined),
    deleteWorkspaceDbProperty: vi.fn().mockResolvedValue(undefined),
  };
}

resetMockContext();

vi.mock('../../src/renderer/hooks/useLifeOSStore', () => ({
  useLifeOS: () => mockLifeOSContext,
}));

import { Button } from '../../src/renderer/components/Button';
import { Modal } from '../../src/renderer/components/Modal';
import { WorkspaceDatabaseView } from '../../src/renderer/components/WorkspaceDatabaseView';

describe('Renderer UI Components & WorkspaceDatabaseView', () => {
  beforeEach(() => {
    resetMockContext();
  });

  it('renders Button variants and respects disabled state', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <div>
        <Button variant="primary" onClick={onClick}>
          Save Changes
        </Button>
        <Button variant="secondary" disabled onClick={onClick}>
          Disabled Action
        </Button>
      </div>
    );

    const saveBtn = screen.getByRole('button', { name: 'Save Changes' });
    expect(saveBtn).toHaveAttribute('data-component-variant', 'primary');
    await user.click(saveBtn);
    expect(onClick).toHaveBeenCalledTimes(1);

    const disabledBtn = screen.getByRole('button', { name: 'Disabled Action' });
    expect(disabledBtn).toBeDisabled();
    await user.click(disabledBtn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders accessible Modal dialog and closes on Escape or close button', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Modal open={true} title="Edit Task" subtitle="Update priority" onClose={onClose}>
        <p>Modal Body</p>
      </Modal>
    );

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Edit Task')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText('Close dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('filters custom rows, handles inline edits, adds/deletes columns & rows, and opens linked notes', async () => {
    const onChangeView = vi.fn();
    const onOpenNote = vi.fn();
    const user = userEvent.setup();
    render(
      <WorkspaceDatabaseView
        sourceType="custom"
        databaseId={1}
        viewType="table"
        onChangeView={onChangeView}
        onOpenNote={onOpenNote}
      />
    );

    // Preserves sort order of rows
    const rowInputs = screen.getAllByDisplayValue(/SQLite WAL|Preload ContextBridge/);
    expect(rowInputs[0]).toHaveValue('SQLite WAL Architecture');
    expect(rowInputs[1]).toHaveValue('Preload ContextBridge Security');

    // Filter down & back
    const search = screen.getByPlaceholderText('Filter rows...');
    await user.type(search, 'WAL');
    expect(screen.getByDisplayValue('SQLite WAL Architecture')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Preload ContextBridge Security')).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'NO_MATCH_TERM');
    expect(screen.queryByDisplayValue('SQLite WAL Architecture')).not.toBeInTheDocument();
    await user.clear(search);

    // Inline title edit on blur + ignore blank / unchanged
    const titleInput = screen.getByDisplayValue('SQLite WAL Architecture');
    await user.clear(titleInput);
    fireEvent.blur(titleInput);
    expect(mockLifeOSContext.updateWorkspaceDbRow).not.toHaveBeenCalled();

    await user.type(titleInput, 'SQLite WAL Revised');
    fireEvent.blur(titleInput);
    expect(mockLifeOSContext.updateWorkspaceDbRow).toHaveBeenCalledWith({
      databaseId: 1,
      rowId: 201,
      title: 'SQLite WAL Revised',
    });

    // Number coercion on blur
    const numberInput = screen.getByDisplayValue('5');
    await user.clear(numberInput);
    await user.type(numberInput, '8');
    fireEvent.blur(numberInput);
    expect(mockLifeOSContext.updateWorkspaceDbRow).toHaveBeenCalledWith(
      expect.objectContaining({
        databaseId: 1,
        rowId: 201,
        values: expect.objectContaining({ '104': 8 }),
      })
    );

    // Open linked note relationship
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(onOpenNote).toHaveBeenCalledWith(99);

    // Add property form: ignore empty, submit valid select property
    await user.click(screen.getByRole('button', { name: '+ Column' }));
    await user.click(screen.getByRole('button', { name: 'Add Property' }));
    expect(mockLifeOSContext.addWorkspaceDbProperty).not.toHaveBeenCalled();

    await user.type(
      screen.getByPlaceholderText('Column name (e.g. Priority, Rating, Link)'),
      'Priority'
    );
    await user.selectOptions(screen.getAllByRole('combobox').find((el) => el.innerHTML.includes('Checkbox'))!, 'select');
    await user.click(screen.getByRole('button', { name: 'Add Property' }));
    expect(mockLifeOSContext.addWorkspaceDbProperty).toHaveBeenCalledWith({
      databaseId: 1,
      name: 'Priority',
      propType: 'select',
      options: ['To Do', 'In Progress', 'Done'],
    });

    // Delete property & delete row
    await user.click(screen.getByTitle('Delete Owner column'));
    expect(mockLifeOSContext.deleteWorkspaceDbProperty).toHaveBeenCalledWith(1, 105);

    const deleteRowButtons = screen.getAllByLabelText('Delete row');
    await user.click(deleteRowButtons[0]);
    expect(mockLifeOSContext.deleteWorkspaceDbRow).toHaveBeenCalledWith(1, 201);

    // Quick add row with status + today's date default
    const newRowInput = screen.getByPlaceholderText('+ New database item (creates linked sub-page)...');
    const addBtn = screen.getByRole('button', { name: '+ New' });
    expect(addBtn).toBeDisabled();
    await user.type(newRowInput, 'Verify IPC security');
    expect(addBtn).toBeEnabled();
    await user.click(addBtn);
    expect(mockLifeOSContext.createWorkspaceDbRow).toHaveBeenCalledWith({
      databaseId: 1,
      title: 'Verify IPC security',
      values: {
        '101': 'Backlog',
        '103': expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      },
      createLinkedNote: true,
    });

    await user.click(screen.getByRole('button', { name: 'Board' }));
    expect(onChangeView).toHaveBeenCalledWith('board');
  });

  it('supports Board status moves, Calendar grouping, Gallery module routing, and source switching', async () => {
    const onChangeSource = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <WorkspaceDatabaseView
        sourceType="custom"
        databaseId={1}
        viewType="board"
        onChangeSource={onChangeSource}
      />
    );

    // Board shows Backlog (Empty), In Progress, Done columns
    expect(screen.getByText('Empty')).toBeInTheDocument();
    const moveSelect = screen.getByLabelText('Move SQLite WAL Architecture');
    await user.selectOptions(moveSelect, 'Done');
    expect(mockLifeOSContext.updateWorkspaceDbRow).toHaveBeenCalledWith(
      expect.objectContaining({
        databaseId: 1,
        rowId: 201,
        values: expect.objectContaining({ '101': 'Done' }),
      })
    );

    // Switch source selector to Planner Events
    await user.selectOptions(screen.getByLabelText('Database Source'), 'events');
    expect(onChangeSource).toHaveBeenCalledWith('events');

    // Calendar grouping includes date and Unscheduled bucket
    rerender(<WorkspaceDatabaseView sourceType="custom" databaseId={1} viewType="calendar" />);
    expect(screen.getByText('2026-12-08')).toBeInTheDocument();
    expect(screen.getByText('Unscheduled')).toBeInTheDocument();

    // Linked tasks board move + quick add task
    rerender(<WorkspaceDatabaseView sourceType="tasks" viewType="board" />);
    await user.selectOptions(screen.getByLabelText('Move Run SQLite checks'), 'Done');
    expect(mockLifeOSContext.updateTask).toHaveBeenCalledWith({ id: 10, status: 'done' });

    const taskInput = screen.getByPlaceholderText('+ New task synced directly to Projects & Tasks...');
    await user.type(taskInput, 'Draft test checklist');
    await user.click(screen.getByRole('button', { name: '+ New' }));
    expect(mockLifeOSContext.createTask).toHaveBeenCalledWith({
      title: 'Draft test checklist',
      tag: 'Note Task',
      priority: 'normal',
      dueLabel: 'Today',
      status: 'todo',
    });

    // Linked assignments toggle & gallery module routing
    rerender(<WorkspaceDatabaseView sourceType="assignments" viewType="list" />);
    await user.click(screen.getByRole('checkbox'));
    expect(mockLifeOSContext.updateAssignment).toHaveBeenCalledWith({
      id: 50,
      status: 'submitted',
    });

    rerender(<WorkspaceDatabaseView sourceType="events" viewType="gallery" />);
    await user.click(screen.getByRole('button', { name: 'Open Module →' }));
    expect(mockLifeOSContext.setRoute).toHaveBeenCalledWith('planner');
  });

  it('handles loading/null data state and empty custom rows gracefully without crashing', () => {
    mockLifeOSContext.data = null;
    const { rerender } = render(
      <WorkspaceDatabaseView sourceType="tasks" viewType="list" />
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    const emptyData = createBaseData();
    emptyData.workspaceDatabases[0].rows = [];
    mockLifeOSContext.data = emptyData;

    rerender(<WorkspaceDatabaseView sourceType="custom" databaseId={1} viewType="table" />);
    expect(screen.getByPlaceholderText('+ New database item (creates linked sub-page)...')).toBeInTheDocument();
  });

  it('preserves input and displays an inline alert when quick-add fails or rejects', async () => {
    const rejected = vi.fn().mockRejectedValue(new Error('SQLITE_BUSY'));
    mockLifeOSContext.createWorkspaceDbRow = rejected;
    const user = userEvent.setup();

    render(<WorkspaceDatabaseView sourceType="custom" databaseId={1} viewType="table" />);
    const input = screen.getByPlaceholderText('+ New database item (creates linked sub-page)...');
    await user.type(input, 'Failing Row');
    await user.click(screen.getByRole('button', { name: '+ New' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('SQLITE_BUSY'));
    expect(input).toHaveValue('Failing Row');

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
