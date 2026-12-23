// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SessionDetailPage from './SessionDetailPage';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TrackingType } from '@/models/exercise';
import type { SessionDetail, SessionExercise } from '@/models/session';

type LogOptions = { onSuccess: (session: SessionDetail) => void };

const mocks = vi.hoisted(() => ({ session: {} as unknown, logSet: vi.fn() }));

vi.mock('@/contexts/WorkspaceContext', () => ({ useWorkspace: () => ({ workspaceId: 'workspace-1' }) }));
vi.mock('@/components/routines/ExercisePickerSheet', () => ({ ExercisePickerSheet: () => null }));
vi.mock('@/hooks/use-exercises', () => {
    const idle = (): unknown => ({ data: undefined, isLoading: false, mutate: vi.fn(), isPending: false });
    return {
        useExercise: idle,
        useExerciseHistory: idle,
        useExerciseSuggestion: idle,
        useSetExercisePreferences: idle,
    };
});
vi.mock('@/hooks/use-sessions', () => {
    const mutation = (): unknown => ({ mutate: vi.fn(), isPending: false });
    return {
        useSession: () => ({ data: mocks.session, isLoading: false, isError: false }),
        useLogSet: () => ({ mutate: mocks.logSet, isPending: false }),
        useAddSessionExercise: mutation,
        useAbandonSession: mutation,
        useCompleteSession: mutation,
        useRemoveSessionSet: mutation,
        useReorderSessionExercises: mutation,
        useUpdateSessionExercise: mutation,
        useUpdateSessionSet: mutation,
    };
});

describe('SessionDetailPage', () => {
    beforeEach(() => {
        mocks.logSet.mockReset();
        mocks.session = buildSession({ completedAt: null });
    });
    afterEach(cleanup);

    it('opens the current exercise and folds the rest', () => {
        renderPage();

        expect(isOpen('Bench press')).toBe('true');
        expect(isOpen('Row')).toBe('false');
        expect(screen.getAllByRole('button', { name: 'Log set' })).toHaveLength(1);
    });

    it('lets an exercise be done out of order, then returns to the workout’s own order', () => {
        renderPage();
        fireEvent.click(row('Row'));

        expect(isOpen('Row')).toBe('true');
        expect(isOpen('Bench press')).toBe('false');

        fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
        const [variables, options] = mocks.logSet.mock.calls[0] as [unknown, LogOptions];
        expect(variables).toMatchObject({ variables: { sessionExerciseId: 'Row' } });

        const updated = buildSession({ completedAt: null });
        updated.exercises[1] = { ...updated.exercises[1], targetSets: 0 };
        mocks.session = updated;
        options.onSuccess(updated);

        return screen.findByRole('button', { name: /^Bench press/, expanded: true });
    });

    it('shows every exercise of a finished workout, with nothing left to log', () => {
        mocks.session = buildSession({ completedAt: '2026-01-01T11:00:00.000Z' });
        renderPage();

        expect(isOpen('Bench press')).toBe('true');
        expect(isOpen('Row')).toBe('true');
        expect(screen.queryByRole('button', { name: 'Log set' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    });
});

function renderPage(): void {
    render(
        <MemoryRouter>
            <TooltipProvider>
                <SessionDetailPage />
            </TooltipProvider>
        </MemoryRouter>,
    );
}

function row(name: string): HTMLElement {
    return screen.getByRole('button', { name: new RegExp(`^${name}`) });
}

function isOpen(name: string): string | null {
    return row(name).getAttribute('aria-expanded');
}

function buildSession({ completedAt }: { completedAt: string | null }): SessionDetail {
    return {
        id: 'session-1',
        name: 'Push day',
        routineId: null,
        startedAt: '2026-01-01T10:00:00.000Z',
        completedAt,
        notes: null,
        exerciseCount: 2,
        setCount: 0,
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
        exercises: [buildExercise({ name: 'Bench press', position: 1 }), buildExercise({ name: 'Row', position: 2 })],
        state: {
            currentSessionExerciseId: completedAt === null ? 'Bench press' : null,
            nextSetIndex: 1,
            progress: { totalExercises: 2, completedExercises: 0, skippedExercises: 0, targetSets: 6, loggedSets: 0 },
            canComplete: false,
        },
    };
}

function buildExercise({ name, position }: { name: string; position: number }): SessionExercise {
    return {
        id: name,
        position,
        source: 'from_routine',
        trackingType: TrackingType.WeightReps,
        targetSets: 3,
        restSeconds: 90,
        notes: null,
        skippedAt: null,
        targetReps: 8,
        targetWeightKg: 60,
        targetDurationSeconds: null,
        targetDistanceM: null,
        exercise: {
            id: name,
            name,
            isCatalog: true,
            equipment: [],
            primaryMuscles: [],
            secondaryMuscles: [],
            archivedAt: null,
        },
        sets: [],
    };
}
