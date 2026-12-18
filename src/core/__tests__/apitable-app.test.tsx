import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NimiAppScope } from '@nimiplatform/app-shell';
import { NIMI_CONNECTION_REQUIRED_REASON_CODE } from '@nimiplatform/app-shell';
import { App } from '@/App';

function mountFakeNimiShell(): HTMLElement {
  const existing = document.querySelector('nimi-shell');
  if (existing) existing.remove();
  const shell = document.createElement('nimi-shell');
  shell.setAttribute('app-id', 'io.github.nimiplatform.apitable');
  document.body.appendChild(shell);
  return shell;
}

describe('APITable Multidimensional UI & Non-Intrusive Nimi v2 Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mountFakeNimiShell();
  });

  it('opens offline with 3 seeded datasheets, zero <nimi-model-pill> outside AI drawer, and supports Grid, Kanban, Gallery & SVG Gantt views', () => {
    render(<App />);

    // Required stable hooks
    expect(screen.getByTestId('api-view-grid')).toBeInTheDocument();
    expect(screen.getByTestId('api-view-kanban')).toBeInTheDocument();
    expect(screen.getByTestId('api-view-gallery')).toBeInTheDocument();
    expect(screen.getByTestId('api-view-gantt')).toBeInTheDocument();
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('7');
    expect(screen.getByTestId('api-open-ai-btn')).toBeInTheDocument();

    // Zero intrusion: no <nimi-model-pill> rendered outside the AI Architect drawer
    expect(document.querySelector('nimi-model-pill')).toBeNull();
    expect(screen.queryByTestId('api-ai-drawer')).toBeNull();

    // Switch to Kanban view and perform a 1-click stage transition
    fireEvent.click(screen.getByTestId('api-view-kanban'));
    const backlogColumn = document.querySelector('[data-kanban-stage="opt-backlog"]');
    expect(backlogColumn?.querySelectorAll('[data-kanban-card]').length).toBe(1);

    const moveRightBtn = backlogColumn?.querySelector('button[aria-label*="移至下一阶段"], button[aria-label*="Move to next stage"]');
    expect(moveRightBtn).not.toBeNull();
    fireEvent.click(moveRightBtn!);

    // Card moved out of Backlog into In Progress
    expect(document.querySelector('[data-kanban-stage="opt-backlog"]')?.querySelectorAll('[data-kanban-card]').length).toBe(0);
    expect(document.querySelector('[data-kanban-stage="opt-progress"]')?.querySelectorAll('[data-kanban-card]').length).toBe(3);

    // Switch to Gallery view
    fireEvent.click(screen.getByTestId('api-view-gallery'));
    expect(document.querySelectorAll('[data-gallery-card]').length).toBe(7);

    // Switch to SVG Gantt view
    fireEvent.click(screen.getByTestId('api-view-gantt'));
    const ganttSvg = screen.getByTestId('api-gantt-svg');
    expect(ganttSvg.querySelectorAll('[data-gantt-bar]').length).toBe(7);

    // Switch to Customer Voices datasheet
    fireEvent.click(screen.getByTestId('api-sheet-ds-feedback'));
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('6');
  });

  it('completes AI Datasheet Architect generation + 1-click Insert Records, incrementing api-record-count', async () => {
    const generatedPayload = JSON.stringify({
      summary: 'Generated 4 Q3 launch milestones for Product Roadmap.',
      records: [
        {
          Milestone: 'Q3 Formula Rollup Aggregator',
          Stage: 'Backlog',
          Priority: 'P0',
          Owner: 'Lin Xi',
          Done: 2,
          Total: 10,
          Budget: 28000,
          Impact: 5,
          Start: '2026-07-04',
          End: '2026-07-20',
        },
        {
          Milestone: 'Q3 Gantt Critical Path Highlighting',
          Stage: 'In Progress',
          Priority: 'P0',
          Owner: 'Su Qing',
          Done: 4,
          Total: 12,
          Budget: 31000,
          Impact: 5,
          Start: '2026-07-10',
          End: '2026-07-28',
        },
        {
          Milestone: 'Q3 Cross-Table Relation Lookup',
          Stage: 'Backlog',
          Priority: 'P1',
          Owner: 'Zhou Hang',
          Done: 0,
          Total: 9,
          Budget: 22000,
          Impact: 4,
          Start: '2026-07-18',
          End: '2026-08-05',
        },
        {
          Milestone: 'Q3 Batch CSV Schema Mapper',
          Stage: 'Backlog',
          Priority: 'P2',
          Owner: 'Lu Yao',
          Done: 0,
          Total: 6,
          Budget: 15000,
          Impact: 4,
          Start: '2026-07-25',
          End: '2026-08-10',
        },
      ],
    });

    const streamTurn = vi.fn(async () => {
      async function* gen() {
        yield {
          type: 'delta',
          text: `\`\`\`json\n${generatedPayload}\n\`\`\``,
          sequence: '1',
          itemIndex: 0,
        };
        yield { type: 'completed', sequence: '2' };
      }
      return Object.assign(gen(), { cancel: vi.fn(async () => {}) });
    });

    const mockRequireRuntime = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: new AbortController().signal,
        client: { ai: { text: { streamTurn } } },
      } as unknown as NimiAppScope,
    }));

    render(<App requireRuntimeFn={mockRequireRuntime} />);
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('7');

    // Open on-demand AI Architect drawer
    fireEvent.click(screen.getByTestId('api-open-ai-btn'));
    const drawer = screen.getByTestId('api-ai-drawer');
    expect(drawer).toBeInTheDocument();

    // <nimi-model-pill slot-id="schema_architect"> mounted ONLY inside drawer
    const pill = drawer.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('schema_architect');

    // Load sample brief and generate
    fireEvent.click(screen.getByTestId('api-ai-sample-btn'));
    const input = screen.getByTestId('api-ai-input') as HTMLTextAreaElement;
    expect(input.value.length).toBeGreaterThan(15);

    fireEvent.click(screen.getByTestId('api-ai-generate-btn'));

    const applyBtn = await screen.findByTestId('api-ai-apply-btn');
    expect(screen.getByText(/Q3 Formula Rollup Aggregator/)).toBeInTheDocument();

    // 1-click Insert Records into Datasheet increments api-record-count from 7 -> 11
    fireEvent.click(applyBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('api-ai-drawer')).toBeNull();
    });
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('11');
    expect(screen.getByText('Q3 Formula Rollup Aggregator')).toBeInTheDocument();
  });

  it('surfaces api-ai-error on invalid AI JSON and cancels cleanly on connection-required', async () => {
    const invalidRequire = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: async () => {
                async function* gen() {
                  yield { type: 'delta', text: 'Not valid JSON output', sequence: '1', itemIndex: 0 };
                  yield { type: 'completed', sequence: '2' };
                }
                return Object.assign(gen(), { cancel: async () => {} });
              },
            },
          },
        },
      } as unknown as NimiAppScope,
    }));

    const { unmount } = render(<App requireRuntimeFn={invalidRequire} />);
    fireEvent.click(screen.getByTestId('api-open-ai-btn'));
    fireEvent.click(screen.getByTestId('api-ai-sample-btn'));
    fireEvent.click(screen.getByTestId('api-ai-generate-btn'));

    expect(await screen.findByTestId('api-ai-error')).toBeInTheDocument();
    unmount();

    // Disconnected / connection-required cancels cleanly without api-ai-error
    const disconnectedRequire = vi.fn(async () => ({
      ok: false as const,
      reason: 'disconnected' as const,
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    }));

    render(<App requireRuntimeFn={disconnectedRequire} />);
    fireEvent.click(screen.getByTestId('api-open-ai-btn'));
    fireEvent.click(screen.getByTestId('api-ai-sample-btn'));
    fireEvent.click(screen.getByTestId('api-ai-generate-btn'));

    await waitFor(() => {
      expect(disconnectedRequire).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('api-ai-error')).toBeNull();
  });

  it('retains all local datasheets, records, and active view across transient disconnect (scope: null, retained: true)', () => {
    const shell = mountFakeNimiShell();
    render(<App />);

    // Add a new local record and switch to Gantt view
    const addButtons = screen.getAllByRole('button', { name: /新增记录|Add Record/i });
    fireEvent.click(addButtons[0]!);
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('8');

    fireEvent.click(screen.getByTestId('api-view-gantt'));
    expect(screen.getByTestId('api-gantt-svg')).toBeInTheDocument();

    // Dispatch transient disconnect from sibling <nimi-shell>
    act(() => {
      shell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );
    });

    // Local records, active datasheet, and active Gantt view remain completely intact
    expect(screen.getByTestId('api-record-count')).toHaveTextContent('8');
    expect(screen.getByTestId('api-gantt-svg')).toBeInTheDocument();
  });
});
