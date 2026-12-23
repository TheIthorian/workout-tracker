import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { BodyFigure, type MuscleShades } from '@/components/muscles/BodyFigure';
import { CalloutBody } from '@/components/muscles/CalloutBody';
import { busiestView, engagementShades, muscleSentence, sessionShades } from '@/components/muscles/muscle-shades';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useRoutines } from '@/hooks/use-routines';
import { useActiveSession, useStartSession } from '@/hooks/use-sessions';
import type { MuscleGroup } from '@/models/muscle';
import { RoutineOrder, formatEstimatedDuration, formatLastDone, type RoutineListItem } from '@/models/routine';
import type { SessionDetail } from '@/models/session';

const EMPTY_WORKOUT = 'empty';

/**
 * Starts or resumes training. Opens on the best routine to do now, drawn as the muscles it works;
 * the others are one tap away, best pick first.
 */
export default function TodayPage(): JSX.Element {
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();
    const active = useActiveSession({ workspaceId });
    const routinesQuery = useRoutines({ workspaceId, sort: RoutineOrder.Recommended });
    const startSession = useStartSession({ workspaceId });
    const [chosen, setChosen] = useState<string | null>(null);
    const routines =
        routinesQuery.data?.pages.flatMap((page) => page.data).filter((routine) => !routine.archivedAt) ?? [];
    const recommended = routines.find((routine) => routine.recommendationScore !== null) ?? null;
    const selectedId = chosen ?? recommended?.id ?? EMPTY_WORKOUT;
    const selected = routines.find((routine) => routine.id === selectedId) ?? null;
    const session = active.data?.session ?? null;

    const start = (): void => {
        startSession.mutate(selected ? { routineId: selected.id } : {}, {
            onSuccess: (created) => navigate(`/sessions/${created.id}`),
            // Another tab or an MCP client can open a workout between this page's last read and the
            // tap. The shared HTTP client has already surfaced the problem detail, so all that is
            // left is to catch this page up so it offers to resume instead.
            onError: () => void active.refetch(),
        });
    };

    if (active.isLoading || routinesQuery.isLoading)
        return (
            <div className="page-shell">
                <LoadingState label="Loading workouts…" />
            </div>
        );

    if (active.isError || routinesQuery.isError)
        return (
            <div className="page-shell">
                <EmptyState
                    title="Couldn’t load workouts"
                    description="Check your connection and try again."
                    actionLabel="Try again"
                    onAction={() => {
                        void active.refetch();
                        void routinesQuery.refetch();
                    }}
                />
            </div>
        );

    const view = session ? describeSession(session) : describeRoutine({ routine: selected, recommended });
    const side = busiestView(view.shades);

    return (
        <div className="page-shell grid grid-cols-1 gap-x-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:grid-rows-[auto_1fr]">
            <div className="md:pt-8">
                <h1 className="break-words text-[2.75rem] font-bold leading-[0.98] md:text-[clamp(3rem,5vw,5rem)]">
                    {view.title}
                </h1>
                <p className="mt-3 max-w-md text-lg leading-snug text-muted-foreground">{view.detail}</p>
            </div>

            <div className="my-4 flex justify-center gap-6 md:row-span-2 md:my-0 md:items-start md:pt-6">
                <CalloutBody
                    key={side}
                    view={side}
                    shades={view.shades}
                    muscles={view.muscles}
                    label={view.bodyLabel}
                    className="max-h-[50dvh] md:max-h-[70dvh] md:max-w-xl"
                />
                <BodyFigure
                    view={side === 'front' ? 'back' : 'front'}
                    shades={view.shades}
                    className="hidden h-auto w-[36%] max-w-[18rem] shrink-0 xl:block"
                />
            </div>

            <div className="flex flex-col gap-3 md:mt-8">
                <Button
                    size="lg"
                    className="w-full md:max-w-xs"
                    disabled={startSession.isPending}
                    onClick={() => (session ? navigate(`/sessions/${session.id}`) : start())}
                >
                    {session ? <ArrowRight aria-hidden /> : <Play className="fill-current" aria-hidden />}
                    {startSession.isPending ? 'Starting…' : session ? 'Resume workout' : 'Start workout'}
                </Button>

                {!session && routines.length > 0 && (
                    <SegmentedControl<string>
                        label="Workout to start"
                        className="md:hidden"
                        value={selectedId}
                        onChange={setChosen}
                        options={[
                            ...routines.map((routine) => ({ value: routine.id, label: routine.name })),
                            { value: EMPTY_WORKOUT, label: 'Empty workout' },
                        ]}
                    />
                )}
                {!session && selected && (
                    <Link
                        to={`/routines/${selected.id}`}
                        className="flex min-h-11 items-center justify-center text-sm font-medium underline underline-offset-4 md:hidden"
                    >
                        See the exercises
                    </Link>
                )}
                {!session && routines.length > 0 && (
                    <RoutineRows routines={routines} selectedId={selectedId} onSelect={setChosen} />
                )}
                {!session && routines.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        Do this workout often?{' '}
                        <Link to="/routines" className="font-medium text-foreground underline underline-offset-4">
                            Create a routine
                        </Link>
                        .
                    </p>
                )}
            </div>
        </div>
    );
}

/** The desktop routine picker, where there is room for more than a name. */
function RoutineRows({
    routines,
    selectedId,
    onSelect,
}: {
    routines: RoutineListItem[];
    selectedId: string;
    onSelect: (id: string) => void;
}): JSX.Element {
    const rows = [
        ...routines.map((routine) => ({ id: routine.id, name: routine.name, detail: routineSize(routine) })),
        { id: EMPTY_WORKOUT, name: 'Empty workout', detail: 'Add exercises as you train' },
    ];

    return (
        <section className="mt-6 hidden max-w-md md:block">
            <h2 className="mb-3 text-2xl">Your routines</h2>
            <ul className="space-y-2">
                {rows.map((row) => (
                    <li key={row.id}>
                        <button
                            type="button"
                            aria-pressed={row.id === selectedId}
                            onClick={() => onSelect(row.id)}
                            className="press flex min-h-14 w-full items-center justify-between gap-4 rounded-full px-6 py-2 text-left hover:bg-track focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-segment"
                        >
                            <span className="min-w-0 truncate text-lg font-semibold">{row.name}</span>
                            <span className="shrink-0 text-sm text-muted-foreground">{row.detail}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

type TodayView = {
    title: string;
    detail: string;
    shades: MuscleShades;
    muscles: MuscleGroup[];
    bodyLabel: string;
};

function describeSession(session: SessionDetail): TodayView {
    const { loggedSets, targetSets } = session.state.progress;

    return {
        title: session.name,
        detail: `${loggedSets} of ${targetSets} working sets logged.`,
        shades: sessionShades(session.exercises),
        muscles: [],
        bodyLabel: 'The body, with the muscles you have worked so far shaded',
    };
}

function describeRoutine({
    routine,
    recommended,
}: {
    routine: RoutineListItem | null;
    recommended: RoutineListItem | null;
}): TodayView {
    if (routine === null)
        return {
            title: 'Empty workout',
            detail: 'Start with nothing planned and add exercises as you train.',
            shades: {},
            muscles: [],
            bodyLabel: 'The body, with no muscles shaded yet',
        };

    const muscles = routine.primaryMuscles ?? [];
    const names = muscleSentence(muscles);
    const lastDone = formatLastDone(routine.lastCompletedAt);
    const isBestPick = routine.id === recommended?.id;

    return {
        title: routine.name,
        detail: [
            `${routineSize(routine)}.`,
            isBestPick && 'Works your most rested muscles.',
            lastDone && `${lastDone}.`,
        ]
            .filter(Boolean)
            .join(' '),
        shades: engagementShades(routine),
        muscles,
        bodyLabel: names ? `${routine.name} works ${names}` : `${routine.name} has no muscles tagged yet`,
    };
}

function routineSize(routine: RoutineListItem): string {
    const count = `${routine.exerciseCount} ${routine.exerciseCount === 1 ? 'exercise' : 'exercises'}`;
    const duration = formatEstimatedDuration(routine.estimatedDurationSeconds);

    return duration === null ? count : `${count}, ${duration.replace('~', 'about ')}`;
}
