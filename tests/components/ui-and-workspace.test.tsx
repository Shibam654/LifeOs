// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockLifeOSContext = {
  data: {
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
    events: [],
    subjects: [],
    attendance: [],
    assignments: [],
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
        ],
        rows: [
          {
            id: 201,
            databaseId: 1,
            title: 'SQLite WAL Architecture',
            values: { '101': 'In Progress', '102': false },
            linkedNoteId: null,
            sortOrder: 0,
            createdAt: '2026-12-07T00:00:00.000Z',
            updatedAt: '2026-12-07T00:00:00.000Z',
          },
          {
            id: 202,
            databaseId: 1,
            title: 'Preload ContextBridge Security',
            values: { '101': 'Done', '102': true },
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
  },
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

vi.mock('../../src/renderer/hooks/useLifeOSStore', () => ({
  useLifeOS: () => mockLifeOSContext,
}));

import { Button } from '../../src/renderer/components/Button';
import { Modal } from '../../src/renderer/components/Modal';
import { WorkspaceDatabaseView } from '../../src/renderer/components/WorkspaceDatabaseView';

describe('Renderer UI Components & WorkspaceDatabaseView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('renders WorkspaceDatabaseView rows, filters by search query, and switches view types', async () => {
    const onChangeView = vi.fn();
    const user = userEvent.setup();
    render(
      <WorkspaceDatabaseView
        sourceType="custom"
        databaseId={1}
        viewType="table"
        onChangeView={onChangeView}
      />
    );

    expect(screen.getByDisplayValue('SQLite WAL Architecture')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Preload ContextBridge Security')).toBeInTheDocument();

    const search = screen.getByPlaceholderText('Filter rows...');
    await user.type(search, 'WAL');
    expect(screen.getByDisplayValue('SQLite WAL Architecture')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Preload ContextBridge Security')).not.toBeInTheDocument();

    await user.clear(search);
    const newRowInput = screen.getByPlaceholderText('+ New database item (creates linked sub-page)...');
    await user.type(newRowInput, 'Verify IPC security');
    await user.click(screen.getByRole('button', { name: '+ New' }));
    expect(mockLifeOSContext.createWorkspaceDbRow).toHaveBeenCalledWith({
      databaseId: 1,
      title: 'Verify IPC security',
      values: { '101': 'Backlog' },
      createLinkedNote: true,
    });

    await user.click(screen.getByRole('button', { name: 'Board' }));
    expect(onChangeView).toHaveBeenCalledWith('board');
  });

  it('renders linked tasks source inside WorkspaceDatabaseView and toggles completion', async () => {
    const user = userEvent.setup();
    render(<WorkspaceDatabaseView sourceType="tasks" viewType="list" />);

    expect(screen.getByText('Run SQLite checks')).toBeInTheDocument();
    expect(screen.getByText('Build NSIS installer')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(mockLifeOSContext.updateTask).toHaveBeenCalledWith({
      id: 10,
      status: 'done',
    });
  });
});
