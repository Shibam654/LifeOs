// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LifeOSBootstrapData, TaskDTO, WidgetWindowState } from '../../src/shared/types';

let mockBootstrapState: LifeOSBootstrapData;

function makeMockBootstrap(): LifeOSBootstrapData {
  return {
    settings: {
      displayName: 'Shibam Giri',
      email: 'shibam@lifeos.app',
      planLabel: 'Pro Plan',
      quickAddShortcut: 'Ctrl + Shift + Space',
      aiDailyFocusBrief: true,
      launchAtStartup: false,
      obsidianDarkModeLock: true,
      onboardingCompleted: true,
      geminiModel: 'gemini-3.5-flash-lite',
      hasGeminiApiKey: false,
      hasElevenLabsApiKey: false,
      elevenLabsEnabled: true,
      preferredVoiceEngine: 'elevenlabs',
      voiceFallbackEnabled: true,
      elevenLabsVoiceId: '21m00Tcm4TlvDq8ikWAM',
      elevenLabsModel: 'eleven_flash_v2_5',
      voiceStability: 0.45,
      voiceSimilarityBoost: 0.78,
      voiceStyle: 0.25,
      voiceSpeed: 1.0,
      vadSensitivity: 0.5,
      preferredMicDeviceId: '',
      liveVoiceRetentionDays: 30,
      windowsVoiceName: '',
      voiceAutoSpeak: true,
      weeklyStudyMinutes: 600,
      focusSessionMinutes: 90,
      widgetEnabled: true,
      widgetAlwaysOnTop: true,
      widgetStartWithApp: true,
      widgetRememberPosition: true,
      widgetX: null,
      widgetY: null,
    },
    projects: [],
    tasks: [
      {
        id: 1,
        projectId: null,
        title: 'Finish DSA revision',
        status: 'todo',
        priority: 'high_impact',
        tag: 'Study',
        dueLabel: 'Today',
        dueTime: null,
        inDailyFocus: true,
        completedAt: null,
        createdAt: '2026-12-07T08:00:00.000Z',
      },
      {
        id: 2,
        projectId: null,
        title: 'Ship LifeOS Widget',
        status: 'done',
        priority: 'normal',
        tag: 'Project',
        dueLabel: 'Today',
        dueTime: null,
        inDailyFocus: true,
        completedAt: '2026-12-07T09:00:00.000Z',
        createdAt: '2026-12-07T08:00:00.000Z',
      },
    ],
    goals: [],
    habits: [],
    events: [
      {
        id: 10,
        category: 'Sync',
        title: 'Engineering Demo',
        description: '',
        agenda: [],
        dateIso: '2099-12-08',
        startTime: '11:00',
        endTime: '12:00',
        meetingUrl: null,
        isHighlighted: false,
        createdAt: '2026-12-07T08:00:00.000Z',
      },
    ],
    subjects: [],
    attendance: [],
    assignments: [],
    notes: [],
    workspaceDatabases: [],
    attachments: [],
    conversations: [],
    aiMemories: [],
    liveVoiceSessions: [],
  };
}

const { mockApi, getDataChangedListener, getWidgetStateListener } = vi.hoisted(() => {
  let dataListener: (() => void) | null = null;
  let stateListener: ((state: WidgetWindowState) => void) | null = null;
  const api = {
    bootstrap: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    hideWidget: vi.fn().mockResolvedValue(undefined),
    minimizeWidget: vi.fn().mockResolvedValue(undefined),
    expandWidget: vi.fn().mockResolvedValue(undefined),
    collapseWidget: vi.fn().mockResolvedValue(undefined),
    toggleWidgetAlwaysOnTop: vi.fn().mockResolvedValue(false),
    openMainApp: vi.fn().mockResolvedValue(undefined),
    onWidgetState: vi.fn((cb: (state: WidgetWindowState) => void) => {
      stateListener = cb;
      return () => {
        stateListener = null;
      };
    }),
    onDataChanged: vi.fn((cb: () => void) => {
      dataListener = cb;
      return () => {
        dataListener = null;
      };
    }),
  };
  return {
    mockApi: api,
    getDataChangedListener: () => dataListener,
    getWidgetStateListener: () => stateListener,
  };
});

vi.mock('../../src/renderer/services/api', () => ({
  lifeosApi: mockApi,
}));

import { DesktopWidget } from '../../src/renderer/components/DesktopWidget';

describe('DesktopWidget Compact 3x3 cm, Expand/Blur & Live Sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBootstrapState = makeMockBootstrap();
    mockApi.bootstrap.mockImplementation(async () => JSON.parse(JSON.stringify(mockBootstrapState)));
    mockApi.updateTask.mockImplementation(async (input: { id: number; status: TaskDTO['status'] }) => {
      const target = mockBootstrapState.tasks.find((t) => t.id === input.id)!;
      target.status = input.status;
      target.completedAt = input.status === 'done' ? new Date().toISOString() : null;
      return { ...target };
    });
    mockApi.createTask.mockImplementation(async (input: { title: string; tag?: string }) => {
      const created: TaskDTO = {
        id: 99,
        projectId: null,
        title: input.title,
        status: 'todo',
        priority: 'normal',
        tag: input.tag ?? 'Desktop',
        dueLabel: 'Today',
        dueTime: null,
        inDailyFocus: true,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      mockBootstrapState.tasks.push(created);
      return created;
    });
  });

  it('starts in compact 3x3 cm black mode, expands on clicking any property, and collapses back on blur', async () => {
    const user = userEvent.setup();
    const { container } = render(<DesktopWidget />);

    await waitFor(() => expect(screen.getByText('50%')).toBeInTheDocument());
    expect(container.querySelector('[data-widget-mode="compact"]')).not.toBeNull();
    expect(container.innerHTML).toContain('bg-[#050507]');

    // Click Tasks property -> expands widget to tasks view
    await user.click(screen.getByLabelText("Expand today's tasks"));
    expect(mockApi.expandWidget).toHaveBeenCalledWith('tasks');
    await waitFor(() => expect(screen.getByText("Today's Tasks")).toBeInTheDocument());
    expect(container.querySelector('[data-widget-mode="expanded"]')).not.toBeNull();

    // Selecting another portion of screen (blur) collapses back to compact 3x3 mode
    fireEvent.blur(window);
    await waitFor(() => expect(container.querySelector('[data-widget-mode="compact"]')).not.toBeNull());

    // Clicking Quick Add property expands with input focused, and IPC widget:state collapses cleanly
    await user.click(screen.getByLabelText('Expand quick add task'));
    expect(mockApi.expandWidget).toHaveBeenCalledWith('add');
    await waitFor(() => expect(screen.getByLabelText('New task title')).toBeInTheDocument());

    getWidgetStateListener()?.({ expanded: false, section: null });
    await waitFor(() => expect(container.querySelector('[data-widget-mode="compact"]')).not.toBeNull());
  });

  it('renders expanded view, completes/reopens tasks, creates new tasks, and syncs live via desktop:dataChanged', async () => {
    const user = userEvent.setup();
    render(<DesktopWidget defaultExpanded={true} />);

    await waitFor(() => expect(screen.getByText(/Shibam!/)).toBeInTheDocument());
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Engineering Demo')).toBeInTheDocument();

    // Complete & reopen task
    const togglePending = screen.getByLabelText('Toggle task Finish DSA revision');
    await user.click(togglePending);
    expect(mockApi.updateTask).toHaveBeenCalledWith({ id: 1, status: 'done' });
    await waitFor(() => expect(screen.getByText('100%')).toBeInTheDocument());

    await user.click(togglePending);
    expect(mockApi.updateTask).toHaveBeenCalledWith({ id: 1, status: 'todo' });
    await waitFor(() => expect(screen.getByText('50%')).toBeInTheDocument());

    // Create task
    const input = screen.getByLabelText('New task title');
    await user.type(input, 'Review architecture doc');
    await user.click(screen.getByLabelText('Submit new task'));
    await waitFor(() => expect(screen.getByText('Review architecture doc')).toBeInTheDocument());
    expect(screen.getByText('33%')).toBeInTheDocument();

    // Sync from main app
    mockBootstrapState.tasks.push({
      id: 77,
      projectId: null,
      title: 'Created in Main App',
      status: 'todo',
      priority: 'high_impact',
      tag: 'Sync',
      dueLabel: 'Today',
      dueTime: null,
      inDailyFocus: true,
      completedAt: null,
      createdAt: new Date().toISOString(),
    });
    getDataChangedListener()?.();
    await waitFor(() => expect(screen.getByText('Created in Main App')).toBeInTheDocument());
  });

  it('handles empty task state, desktop window controls, and error recovery', async () => {
    mockBootstrapState.tasks = [];
    mockBootstrapState.events = [];
    const user = userEvent.setup();
    render(<DesktopWidget defaultExpanded={true} />);

    await waitFor(() =>
      expect(screen.getByText('No tasks yet — add your first priority below.')).toBeInTheDocument()
    );
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('No upcoming events scheduled')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Collapse widget'));
    expect(mockApi.collapseWidget).toHaveBeenCalledTimes(1);

    // Reopen expanded via property tile
    await user.click(screen.getByLabelText('Expand daily progress'));
    await waitFor(() => expect(screen.getByLabelText('Toggle always on top')).toBeInTheDocument());

    await user.click(screen.getByLabelText('Toggle always on top'));
    expect(mockApi.toggleWidgetAlwaysOnTop).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText('Open widget settings'));
    expect(mockApi.openMainApp).toHaveBeenCalledWith('profile');

    await user.click(screen.getByRole('button', { name: /Open LifeOS/i }));
    expect(mockApi.openMainApp).toHaveBeenCalledWith('dashboard');

    await user.click(screen.getByLabelText('Minimize widget'));
    expect(mockApi.minimizeWidget).toHaveBeenCalledTimes(1);

    await user.click(screen.getByLabelText('Close widget'));
    expect(mockApi.hideWidget).toHaveBeenCalledTimes(1);

    mockApi.createTask.mockRejectedValueOnce(new Error('DB write failed'));
    const input = screen.getByLabelText('New task title');
    await user.type(input, 'Offline Test Task');
    await user.click(screen.getByLabelText('Submit new task'));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('DB write failed'));
    expect(input).toHaveValue('Offline Test Task');
  });
});
