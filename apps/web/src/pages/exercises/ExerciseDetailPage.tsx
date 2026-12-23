import { DEFAULT_REST_SECONDS } from '@app/domain';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, Pencil, RotateCcw, Timer } from 'lucide-react';
import { APP_NAME } from '@/constants';
import { formatDate } from '@/lib/date-format';
import { toast } from '@/hooks/use-toast';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { isAxiosError } from 'axios';
import { ExerciseGuide } from '@/components/exercises/ExerciseGuide';
import { MuscleTargets } from '@/components/muscles/MuscleTargets';
import { ExerciseGuideEditor } from '@/components/exercises/ExerciseGuideEditor';
import { ExerciseProgress } from '@/components/exercises/ExerciseProgress';
import { RestTimeSheet } from '@/components/exercises/RestTimeSheet';
import { LoadingState } from '@/components/common/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useExercise, useExerciseHistory, useSetExercisePreferences, useUpdateExercise } from '@/hooks/use-exercises';
import { TRACKING_TYPE_META } from '@/models/exercise';
import { EQUIPMENT_META, EQUIPMENT_ORDER } from '@/models/equipment';
import { formatSessionClock, type SessionSet } from '@/models/session';
import ForbiddenError from '@/pages/ForbiddenError';
import NotFoundError from '@/pages/NotFoundError';
import { useWorkspace } from '@/contexts/WorkspaceContext';

/** Enough completed workouts to draw a meaningful trend without a second request. */
const PROGRESS_HISTORY_LIMIT = 50;

/** The recent-workouts list stays skimmable; the progress tab is what the longer history is for. */
const RECENT_WORKOUTS_SHOWN = 10;

/**
 * One exercise's how-to guide: read it in a few seconds mid-rest, or switch to editing it.
 *
 * Loads the exercise once, here, and hands it down to `ExerciseGuide` and `ExerciseGuideEditor` as
 * a prop — neither of those components fetches anything itself, which is what lets `ExerciseGuide`
 * be reused inside a bottom sheet over the live workout screen without a second spinner.
 *
 * Catalog exercises are read-only here: the edit control is not rendered rather than disabled,
 * because there is nothing a member could do to make it work.
 */
export default function ExerciseDetailPage(): JSX.Element {
    const { exerciseId = '' } = useParams<{ exerciseId: string }>();
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();

    const [isEditing, setEditing] = useState(false);
    const [archiveOpen, setArchiveOpen] = useState(false);
    const updateExercise = useUpdateExercise({ workspaceId });
    const [isRestOpen, setRestOpen] = useState(false);
    const [tab, setTab] = useState('guide');

    const { data: exercise, isLoading, isError, error, refetch } = useExercise({ workspaceId, exerciseId });
    const { data: history, isLoading: isHistoryLoading } = useExerciseHistory({
        workspaceId,
        exerciseId,
        limit: PROGRESS_HISTORY_LIMIT,
    });
    const setPreferences = useSetExercisePreferences({ workspaceId });

    if (isLoading) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
                <LoadingState label="Loading exercise…" />
            </div>
        );
    }

    if (isAxiosError(error) && error.response?.status === 403) return <ForbiddenError />;
    if (isError && (!isAxiosError(error) || error.response?.status !== 404))
        return (
            <div className="page-shell">
                <EmptyState
                    title="Couldn’t load exercise"
                    description="Check your connection and try again."
                    actionLabel="Try again"
                    onAction={() => void refetch()}
                />
            </div>
        );

    if (isError || !exercise) {
        return <NotFoundError />;
    }

    const { label, icon: Icon } = TRACKING_TYPE_META[exercise.trackingType];
    // Catalog exercises nobody here can tag, and that carry no tags, have nothing to show.
    const showMusclesTab =
        !exercise.isCatalog || exercise.primaryMuscles.length > 0 || exercise.secondaryMuscles.length > 0;
    const restSeconds = exercise.restSeconds ?? DEFAULT_REST_SECONDS;
    const handleSaveRest = (seconds: number): void => {
        setPreferences.mutate(
            { exerciseId, data: { restSeconds: seconds } },
            {
                onSuccess: () => {
                    setRestOpen(false);
                    toast({ title: seconds > 0 ? `Rest set to ${formatSessionClock(seconds)}` : 'Rest timer off' });
                },
                onError: (error) =>
                    toast({ title: 'Could not save rest time', description: error.message, variant: 'destructive' }),
            },
        );
    };

    return (
        <div className="page-shell">
            <Button variant="ghost" className="-ml-4 mb-3" onClick={() => navigate('/exercises')}>
                <ArrowLeft aria-hidden />
                Exercises
            </Button>

            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                    <h1 className="page-title break-words">{exercise.name}</h1>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Badge variant="outline" className="gap-1.5">
                            <Icon className="h-4 w-4" aria-hidden />
                            {label}
                        </Badge>
                        {exercise.equipment.length === 0 ? (
                            <Badge variant="outline">Bodyweight</Badge>
                        ) : (
                            EQUIPMENT_ORDER.filter((item) => exercise.equipment.includes(item)).map((item) => (
                                <Badge key={item} variant="outline">
                                    {EQUIPMENT_META[item].label}
                                </Badge>
                            ))
                        )}
                        {exercise.isCatalog && <Badge variant="outline">{APP_NAME} guide</Badge>}
                        {exercise.archivedAt && <Badge variant="secondary">Archived</Badge>}
                    </div>
                    <button
                        type="button"
                        className="press mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-quiet px-5 text-sm hover:bg-track focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => setRestOpen(true)}
                    >
                        <Timer className="h-5 w-5" aria-hidden />
                        <span className="text-muted-foreground">Rest between sets</span>
                        <span className="font-medium tabular-nums">
                            {restSeconds > 0 ? formatSessionClock(restSeconds) : 'Off'}
                        </span>
                        {exercise.restSeconds === null && (
                            <span className="text-sm text-muted-foreground">(default)</span>
                        )}
                    </button>
                </div>
                {/* While editing, ExerciseGuideEditor renders its own close control: it alone knows
                    whether there's unsaved guide text or an open link draft a close might
                    otherwise silently discard, so it alone can decide whether closing is safe. */}
                {!isEditing && !exercise.isCatalog && (
                    <Button variant="outline" onClick={() => setEditing(true)}>
                        <Pencil aria-hidden />
                        Edit guide
                    </Button>
                )}
            </div>

            {isEditing ? (
                <div className="mt-8">
                    <ExerciseGuideEditor
                        key={exercise.id}
                        workspaceId={workspaceId}
                        exercise={exercise}
                        onDone={() => setEditing(false)}
                    />
                </div>
            ) : (
                // Held here rather than inside Tabs' own state so the chosen tab survives a trip
                // through the editor and back.
                <Tabs value={tab} onValueChange={setTab} className="mt-8">
                    <TabsList aria-label="Exercise sections" className="w-full max-w-md">
                        <TabsTrigger value="guide" className="flex-1">
                            Guide
                        </TabsTrigger>
                        {showMusclesTab && (
                            <TabsTrigger value="muscles" className="flex-1">
                                Muscles
                            </TabsTrigger>
                        )}
                        <TabsTrigger value="progress" className="flex-1">
                            Progress
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="guide" className="mt-6 focus-visible:outline-none">
                        <ExerciseGuide exercise={exercise} />
                    </TabsContent>
                    {showMusclesTab && (
                        <TabsContent value="muscles" className="mt-6 focus-visible:outline-none">
                            <MuscleTargets
                                muscles={{
                                    primaryMuscles: exercise.primaryMuscles,
                                    secondaryMuscles: exercise.secondaryMuscles,
                                }}
                                onEdit={exercise.isCatalog ? undefined : () => setEditing(true)}
                            />
                        </TabsContent>
                    )}
                    <TabsContent value="progress" className="mt-6 focus-visible:outline-none">
                        <ExerciseProgress
                            trackingType={exercise.trackingType}
                            history={history?.data ?? []}
                            isLoading={isHistoryLoading}
                        />
                    </TabsContent>
                </Tabs>
            )}

            {!exercise.isCatalog && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                        {exercise.archivedAt
                            ? 'This exercise is archived. Its guide and workout history are unchanged.'
                            : 'Archive exercises you’re not using. Their guides and workout history stay available.'}
                    </p>
                    <Button variant="ghost" className="text-muted-foreground" onClick={() => setArchiveOpen(true)}>
                        {exercise.archivedAt ? <RotateCcw /> : <Archive />}
                        {exercise.archivedAt ? 'Restore exercise' : 'Archive exercise'}
                    </Button>
                </div>
            )}
            <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {exercise.archivedAt ? 'Restore this exercise?' : 'Archive this exercise?'}
                        </DialogTitle>
                        <DialogDescription>
                            {exercise.archivedAt
                                ? 'It will appear in your library again.'
                                : 'It will be hidden from your active library. Its guide and workout history stay available, and you can restore it at any time.'}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setArchiveOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            disabled={updateExercise.isPending}
                            onClick={() =>
                                updateExercise.mutate(
                                    { exerciseId: exercise.id, data: { archived: !exercise.archivedAt } },
                                    {
                                        onSuccess: () => {
                                            setArchiveOpen(false);
                                            toast({
                                                title: exercise.archivedAt ? 'Exercise restored' : 'Exercise archived',
                                            });
                                        },
                                    },
                                )
                            }
                        >
                            {updateExercise.isPending
                                ? 'Saving…'
                                : exercise.archivedAt
                                  ? 'Restore exercise'
                                  : 'Archive exercise'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <RestTimeSheet
                open={isRestOpen}
                exerciseName={exercise.name}
                restSeconds={restSeconds}
                isSaving={setPreferences.isPending}
                onOpenChange={setRestOpen}
                onSave={handleSaveRest}
            />

            <section className="mt-10" aria-labelledby="exercise-history-heading">
                <h2 id="exercise-history-heading" className="text-[1.75rem] leading-none">
                    Recent workouts
                </h2>
                {isHistoryLoading ? (
                    <p className="mt-3 text-sm text-muted-foreground">Loading workout history…</p>
                ) : (history?.data.length ?? 0) === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                        Finish a workout with this exercise to see it here.
                    </p>
                ) : (
                    <ul className="surface mt-4 p-3">
                        {history?.data.slice(0, RECENT_WORKOUTS_SHOWN).map((appearance) => (
                            <li key={appearance.sessionExerciseId} className="p-3">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                    <Link
                                        className="text-lg font-semibold hover:underline"
                                        to={`/sessions/${appearance.sessionId}`}
                                    >
                                        {appearance.sessionName}
                                    </Link>
                                    <time className="text-sm text-muted-foreground" dateTime={appearance.completedAt}>
                                        {formatDate(appearance.completedAt)}
                                    </time>
                                </div>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {appearance.sets.length === 0
                                        ? 'No sets recorded'
                                        : appearance.sets
                                              .map((set) => describeSet({ trackingType: appearance.trackingType, set }))
                                              .join(', ')}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

/** Formats a historical set according to the measurements its tracking type records. */
function describeSet({
    trackingType,
    set,
}: {
    trackingType: keyof typeof TRACKING_TYPE_META;
    set: SessionSet;
}): string {
    const warmup = set.isWarmup ? 'Warm-up ' : '';
    if (trackingType === 'weight_reps') return `${warmup}${set.weightKg ?? '—'} kg × ${set.reps ?? '—'}`;
    if (trackingType === 'duration') return `${warmup}${set.durationSeconds ?? '—'} sec`;
    return `${warmup}${set.distanceM ?? '—'} m in ${set.durationSeconds ?? '—'} sec`;
}
