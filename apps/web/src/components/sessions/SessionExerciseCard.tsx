import { sessionExerciseStatus, SessionExerciseStatus, workingSetCount } from '@app/domain';
import { useState } from 'react';
import { ArrowUpDown, Check, Pencil, Timer, Trash2 } from 'lucide-react';
import { EquipmentChips } from '@/components/equipment/EquipmentChips';
import { RestTimeSheet } from '@/components/exercises/RestTimeSheet';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SetLogForm } from '@/components/sessions/SetLogForm';
import { useExerciseHistory, useExerciseSuggestion, useSetExercisePreferences } from '@/hooks/use-exercises';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { NextEffortSource } from '@/models/exercise';
import {
    formatSessionClock,
    formatSessionNumber,
    type LogSetRequest,
    type SessionExercise,
    type SessionSet,
} from '@/models/session';

type SessionExerciseCardProps = SessionExerciseBodyProps & {
    isExpanded: boolean;
    onToggle: () => void;
};

/** One exercise in the workout list: a single row until it is the one being done, then everything for its next set. */
export function SessionExerciseCard({ isExpanded, onToggle, ...body }: SessionExerciseCardProps): JSX.Element {
    const { exercise } = body;
    const status = sessionExerciseStatus(exercise);
    const bodyId = `session-exercise-${exercise.id}`;

    return (
        <article>
            <h2>
                <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={bodyId}
                    onClick={onToggle}
                    className={cn(
                        'flex min-h-14 w-full items-center gap-3 rounded-xl py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        status === SessionExerciseStatus.Skipped && 'text-muted-foreground',
                    )}
                >
                    <span
                        className={cn(
                            'min-w-0 flex-1 break-words font-bold tracking-[-0.02em]',
                            isExpanded ? 'text-[1.75rem] leading-none' : 'text-lg leading-tight',
                        )}
                    >
                        {exercise.exercise.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium tabular-nums text-muted-foreground">
                        {status === SessionExerciseStatus.Done && <Check className="h-5 w-5" aria-hidden />}
                        {status === SessionExerciseStatus.Skipped ? (
                            <span>Skipped</span>
                        ) : (
                            <span>
                                {workingSetCount(exercise)}
                                <span className="sr-only"> of </span>
                                <span aria-hidden>/</span>
                                {exercise.targetSets}
                                <span className="sr-only"> sets done</span>
                            </span>
                        )}
                    </span>
                </button>
            </h2>
            <div id={bodyId} hidden={!isExpanded}>
                {isExpanded && <SessionExerciseBody {...body} />}
            </div>
        </article>
    );
}

type SessionExerciseBodyProps = {
    workspaceId: string;
    exercise: SessionExercise;
    isReadOnly: boolean;
    isLogging: boolean;
    isUpdating: boolean;
    canMoveUp: boolean;
    canMoveDown: boolean;
    onLog: (data: LogSetRequest) => void;
    onSkip: () => void;
    onMove: (direction: 'up' | 'down') => void;
    onOpenGuide: () => void;
    onEditSet: (set: SessionSet) => void;
    onRemoveSet: (set: SessionSet) => void;
    isSetMutating: boolean;
};

/** The next set to log first, so its button stays in reach and holds still as recorded sets build up below it. */
function SessionExerciseBody({
    workspaceId,
    exercise,
    isReadOnly,
    isLogging,
    isUpdating,
    canMoveUp,
    canMoveDown,
    onLog,
    onSkip,
    onMove,
    onOpenGuide,
    onEditSet,
    onRemoveSet,
    isSetMutating,
}: SessionExerciseBodyProps): JSX.Element {
    const { data: history } = useExerciseHistory({ workspaceId, exerciseId: exercise.exercise.id });
    const { data: suggestion } = useExerciseSuggestion({
        workspaceId,
        exerciseId: exercise.exercise.id,
        enabled: !isReadOnly,
    });
    const setPreferences = useSetExercisePreferences({ workspaceId });
    const [isRestOpen, setRestOpen] = useState(false);
    const lastWorkoutSet = latestWorkingSet(history?.data ?? []);
    // The set just logged is the best guess for the next one; last workout only seeds the first.
    const previousSet = latestWorkingSet([exercise]) ?? lastWorkoutSet;
    const restSeconds = exercise.restSeconds ?? 0;
    const status = sessionExerciseStatus(exercise);
    const isSkipped = status === SessionExerciseStatus.Skipped;
    const canLog = !isReadOnly && !isSkipped && status !== SessionExerciseStatus.Done;
    // Only a baseline answer has nothing to offer but advice. Until it arrives, show nothing:
    // telling someone who has trained this for months to find their baseline is worse than late.
    const needsBaseline = suggestion?.source === NextEffortSource.Baseline && exercise.sets.length === 0;

    return (
        <div className="space-y-4 pb-5">
            {!isReadOnly && lastWorkoutSet && (
                <p className="text-muted-foreground">Last time {describeSet({ exercise, set: lastWorkoutSet })}</p>
            )}

            {needsBaseline && canLog && <p className="rounded-xl bg-secondary px-5 py-4">{suggestion.message}</p>}

            {exercise.notes && <p className="whitespace-pre-line text-muted-foreground">{exercise.notes}</p>}

            {canLog && (
                <SetLogForm
                    exercise={exercise}
                    previousSet={previousSet}
                    suggestion={suggestion ?? null}
                    isPending={isLogging}
                    onLog={onLog}
                    onApplySuggestion={(applied) =>
                        toast({ title: 'Suggestion applied', description: applied.message })
                    }
                />
            )}

            {exercise.sets.length > 0 && (
                <ol>
                    {exercise.sets.map((set) => (
                        <li key={set.id} className="flex min-h-12 items-center gap-3">
                            <span className="shrink-0 text-sm text-muted-foreground">
                                {set.isWarmup ? 'Warm-up' : `Set ${set.setIndex}`}
                            </span>
                            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                                <span className="font-semibold tabular-nums">{describeSet({ exercise, set })}</span>
                                {set.rpe !== null && (
                                    <span className="text-sm text-muted-foreground">RPE {set.rpe}</span>
                                )}
                            </span>
                            <span className="-mr-2 flex shrink-0">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-11 w-11 text-muted-foreground"
                                    aria-label={`Edit set ${set.setIndex}`}
                                    disabled={isSetMutating}
                                    onClick={() => onEditSet(set)}
                                >
                                    <Pencil aria-hidden />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-11 w-11 text-muted-foreground"
                                    aria-label={`Delete set ${set.setIndex}`}
                                    disabled={isSetMutating}
                                    onClick={() => onRemoveSet(set)}
                                >
                                    <Trash2 aria-hidden />
                                </Button>
                            </span>
                        </li>
                    ))}
                </ol>
            )}
            {isReadOnly && exercise.sets.length === 0 && <p className="text-muted-foreground">No sets logged</p>}

            <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={onOpenGuide}>
                    Guide<span className="sr-only"> for {exercise.exercise.name}</span>
                </Button>
                {!isReadOnly && (
                    <>
                        <Button variant="outline" size="sm" disabled={isUpdating} onClick={onSkip}>
                            {isSkipped ? 'Restore' : 'Skip'}
                            <span className="sr-only"> {exercise.exercise.name}</span>
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setRestOpen(true)}>
                            <Timer aria-hidden />
                            {restSeconds > 0 ? `${formatSessionClock(restSeconds)} rest` : 'Rest timer off'}
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-11 px-0"
                                    aria-label={`Move ${exercise.exercise.name}`}
                                >
                                    <ArrowUpDown aria-hidden />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem disabled={!canMoveUp || isUpdating} onSelect={() => onMove('up')}>
                                    Move up
                                </DropdownMenuItem>
                                <DropdownMenuItem disabled={!canMoveDown || isUpdating} onSelect={() => onMove('down')}>
                                    Move down
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </>
                )}
            </div>

            <EquipmentChips equipment={exercise.exercise.equipment} />

            <RestTimeSheet
                open={isRestOpen}
                exerciseName={exercise.exercise.name}
                restSeconds={restSeconds}
                isSaving={setPreferences.isPending}
                onOpenChange={setRestOpen}
                onSave={(seconds) =>
                    setPreferences.mutate(
                        { exerciseId: exercise.exercise.id, data: { restSeconds: seconds } },
                        {
                            onSuccess: () => {
                                setRestOpen(false);
                                toast({
                                    title:
                                        seconds > 0 ? `Rest set to ${formatSessionClock(seconds)}` : 'Rest timer off',
                                });
                            },
                            onError: (error) =>
                                toast({
                                    title: 'Could not save rest time',
                                    description: error.message,
                                    variant: 'destructive',
                                }),
                        },
                    )
                }
            />
        </div>
    );
}

/** Finds the latest non-warm-up set from a newest-first list of completed workout appearances. */
function latestWorkingSet(history: ReadonlyArray<{ sets: SessionSet[] }>): SessionSet | null {
    for (const appearance of history) {
        const set = [...appearance.sets].reverse().find((candidate) => !candidate.isWarmup);
        if (set) return set;
    }
    return null;
}

/** Formats a stored set using the fields that its tracking type allows. */
function describeSet({ exercise, set }: { exercise: SessionExercise; set: SessionSet }): string {
    switch (exercise.trackingType) {
        case 'weight_reps':
            return set.weightKg === null
                ? `${set.reps ?? 0} reps`
                : `${formatSessionNumber(set.weightKg)} kg × ${set.reps ?? 0}`;
        case 'duration':
            return formatSessionClock(set.durationSeconds ?? 0);
        case 'distance_time':
            return `${formatSessionNumber(set.distanceM ?? 0)} m in ${formatSessionClock(set.durationSeconds ?? 0)}`;
    }
}
