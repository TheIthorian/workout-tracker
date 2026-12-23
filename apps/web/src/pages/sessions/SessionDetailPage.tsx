import {
    estimateRemainingSessionSeconds,
    sessionExerciseStatus,
    SessionExerciseStatus,
    workingSetCount,
} from '@app/domain';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ClipboardCopy, Plus } from 'lucide-react';
import { ExerciseGuide } from '@/components/exercises/ExerciseGuide';
import { LoadingState } from '@/components/common/LoadingState';
import { BodyFigure } from '@/components/muscles/BodyFigure';
import { sessionShades } from '@/components/muscles/muscle-shades';
import { ExercisePickerSheet } from '@/components/routines/ExercisePickerSheet';
import { RestTimer } from '@/components/sessions/RestTimer';
import { SessionExerciseCard } from '@/components/sessions/SessionExerciseCard';
import { SetEditDialog } from '@/components/sessions/SetEditDialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useExercise } from '@/hooks/use-exercises';
import {
    useAddSessionExercise,
    useAbandonSession,
    useCompleteSession,
    useLogSet,
    useRemoveSessionSet,
    useReorderSessionExercises,
    useSession,
    useUpdateSessionExercise,
    useUpdateSessionSet,
} from '@/hooks/use-sessions';
import { toast } from '@/hooks/use-toast';
import { formatDate } from '@/lib/date-format';
import { buildSessionSummary } from '@/lib/session-summary';
import { formatEstimatedDuration } from '@/models/routine';
import type { PatchSetRequest, SessionExercise, SessionSet } from '@/models/session';
import NotFoundError from '@/pages/NotFoundError';
import { useWorkspace } from '@/contexts/WorkspaceContext';

/** The focused, interruption-tolerant workout screen for an active session. */
export default function SessionDetailPage(): JSX.Element {
    const { sessionId = '' } = useParams<{ sessionId: string }>();
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();
    // Undefined follows the workout's own order; null is everything folded away.
    const [opened, setOpened] = useState<string | null | undefined>(undefined);
    const [isPickerOpen, setPickerOpen] = useState(false);
    const [guideExerciseId, setGuideExerciseId] = useState<string | null>(null);
    const [isCompleteOpen, setCompleteOpen] = useState(false);
    const [isAbandonOpen, setAbandonOpen] = useState(false);
    const [setToEdit, setSetToEdit] = useState<SetSelection | null>(null);
    const [setToDelete, setSetToDelete] = useState<SetSelection | null>(null);
    const { data: session, isLoading, isError } = useSession({ workspaceId, sessionId });
    const { data: guideExercise, isLoading: isGuideLoading } = useExercise({
        workspaceId,
        exerciseId: guideExerciseId ?? '',
    });
    const addExercise = useAddSessionExercise({ workspaceId });
    const updateExercise = useUpdateSessionExercise({ workspaceId });
    const reorderExercises = useReorderSessionExercises({ workspaceId });
    const logSet = useLogSet({ workspaceId });
    const complete = useCompleteSession({ workspaceId });
    const abandon = useAbandonSession({ workspaceId });
    const updateSet = useUpdateSessionSet({ workspaceId });
    const removeSet = useRemoveSessionSet({ workspaceId });

    if (isLoading) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
                <LoadingState label="Loading workout…" />
            </div>
        );
    }
    if (isError || !session) return <NotFoundError />;

    const isComplete = session.completedAt !== null;
    const remainingDuration = isComplete
        ? null
        : formatEstimatedDuration(
              estimateRemainingSessionSeconds(
                  session.exercises.map((exercise) => ({
                      trackingType: exercise.trackingType,
                      targetSets: exercise.targetSets,
                      targetReps: exercise.targetReps,
                      targetDurationSeconds: exercise.targetDurationSeconds,
                      restSeconds: exercise.restSeconds,
                      skippedAt: exercise.skippedAt,
                      loggedWorkingSets: workingSetCount(exercise),
                  })),
              ),
          );
    const handleAdd = (exercise: { id: string; name: string }): void => {
        if (addExercise.isPending || isComplete) return;
        addExercise.mutate(
            { sessionId, variables: { exerciseId: exercise.id, targetSets: 3 } },
            {
                onSuccess: () => toast({ title: `Added ${exercise.name}` }),
                onError: (error) =>
                    toast({ title: 'Could not add exercise', description: error.message, variant: 'destructive' }),
            },
        );
    };
    const handleMove = (exercise: SessionExercise, direction: 'up' | 'down'): void => {
        const orderedIds = session.exercises.map((item) => item.id);
        const index = orderedIds.indexOf(exercise.id);
        const otherIndex = direction === 'up' ? index - 1 : index + 1;
        if (otherIndex < 0 || otherIndex >= orderedIds.length) return;
        [orderedIds[index], orderedIds[otherIndex]] = [orderedIds[otherIndex], orderedIds[index]];
        reorderExercises.mutate(
            { sessionId, variables: orderedIds },
            {
                onError: (error) =>
                    toast({ title: 'Could not reorder exercises', description: error.message, variant: 'destructive' }),
            },
        );
    };
    const handleComplete = (): void => {
        complete.mutate(
            { sessionId, variables: undefined },
            {
                onSuccess: () => {
                    setCompleteOpen(false);
                    toast({ title: 'Workout finished' });
                    navigate('/history');
                },
                onError: (error) =>
                    toast({ title: 'Could not complete workout', description: error.message, variant: 'destructive' }),
            },
        );
    };
    const handleAbandon = (): void => {
        abandon.mutate(sessionId, {
            onSuccess: () => {
                setAbandonOpen(false);
                toast({ title: 'Workout abandoned' });
                navigate('/');
            },
            onError: (error) =>
                toast({ title: 'Could not abandon workout', description: error.message, variant: 'destructive' }),
        });
    };
    const handleCopySummary = async (): Promise<void> => {
        try {
            await navigator.clipboard.writeText(buildSessionSummary(session));

            toast({ title: 'Summary copied', description: 'Paste it into your assistant chat.' });
        } catch {
            toast({
                title: 'Could not copy summary',
                description: 'Your browser blocked clipboard access.',
                variant: 'destructive',
            });
        }
    };
    const handleUpdateSet = (data: PatchSetRequest): void => {
        if (!setToEdit) return;
        updateSet.mutate(
            {
                sessionId,
                variables: { sessionExerciseId: setToEdit.exercise.id, setId: setToEdit.set.id, data },
            },
            {
                onSuccess: () => setSetToEdit(null),
                onError: (error) =>
                    toast({ title: 'Could not update set', description: error.message, variant: 'destructive' }),
            },
        );
    };
    const handleRemoveSet = (): void => {
        if (!setToDelete) return;
        removeSet.mutate(
            {
                sessionId,
                variables: { sessionExerciseId: setToDelete.exercise.id, setId: setToDelete.set.id },
            },
            {
                onSuccess: () => setSetToDelete(null),
                onError: (error) =>
                    toast({ title: 'Could not delete set', description: error.message, variant: 'destructive' }),
            },
        );
    };

    const { loggedSets, targetSets } = session.state.progress;
    const expandedId = opened === undefined ? session.state.currentSessionExerciseId : opened;
    const shades = sessionShades(session.exercises);

    return (
        <div className="mx-auto -mb-28 flex w-full max-w-5xl flex-1 flex-col md:mb-0 md:px-8 md:pb-24 md:pt-6">
            <header className="flex items-center gap-3 px-5 py-4 md:px-0">
                <div className="min-w-0 flex-1">
                    <h1 className="break-words text-[1.875rem] leading-none md:text-5xl">{session.name}</h1>
                    <p className="mt-1.5 text-sm text-muted-foreground md:text-base">
                        {isComplete ? formatDate(session.startedAt) : `${loggedSets} of ${targetSets} sets`}
                        {remainingDuration !== null && `, ${remainingDuration.replace('~', 'about ')} left`}
                    </p>
                </div>
                {isComplete ? (
                    <Button variant="outline" className="shrink-0" onClick={handleCopySummary}>
                        <ClipboardCopy aria-hidden />
                        Copy summary
                    </Button>
                ) : (
                    <Button
                        className="shrink-0"
                        onClick={() => setCompleteOpen(true)}
                        disabled={!session.state.canComplete}
                    >
                        Finish
                    </Button>
                )}
            </header>

            <div className="flex flex-1 items-stretch md:gap-10">
                <aside className="w-[5.75rem] shrink-0 px-3 md:w-60 md:px-0">
                    <div className="sticky top-4 flex flex-col items-center gap-4 md:top-28">
                        <BodyFigure view="front" shades={shades} className="h-auto w-full md:max-w-[10rem]" />
                        <BodyFigure view="back" shades={shades} className="h-auto w-full md:max-w-[10rem]" />
                        <p className="text-center text-sm font-medium leading-tight">
                            {loggedSets} {loggedSets === 1 ? 'set' : 'sets'} done
                        </p>
                    </div>
                </aside>

                <div className="min-w-0 flex-1 rounded-tl-2xl bg-card px-5 pb-48 pt-4 text-card-foreground md:rounded-2xl md:px-8 md:pb-6">
                    {session.exercises.length === 0 && !isComplete && (
                        <div className="py-6">
                            <h2 className="text-2xl">Add your first exercise</h2>
                            <p className="mt-2 text-muted-foreground">
                                You can add more exercises during your workout.
                            </p>
                        </div>
                    )}
                    {session.exercises.map((exercise, index) => (
                        <SessionExerciseCard
                            key={exercise.id}
                            workspaceId={workspaceId}
                            exercise={exercise}
                            isExpanded={isComplete || exercise.id === expandedId}
                            onToggle={() => setOpened(exercise.id === expandedId ? null : exercise.id)}
                            isReadOnly={isComplete}
                            isLogging={
                                logSet.isPending && logSet.variables?.variables.sessionExerciseId === exercise.id
                            }
                            isUpdating={updateExercise.isPending || reorderExercises.isPending || isComplete}
                            canMoveUp={index > 0}
                            canMoveDown={index < session.exercises.length - 1}
                            onLog={(data) =>
                                logSet.mutate(
                                    { sessionId, variables: { sessionExerciseId: exercise.id, data } },
                                    {
                                        // An exercise picked out of order hands back to the list's own
                                        // order once it has all its sets.
                                        onSuccess: (updated) => {
                                            const logged = updated.exercises.find((item) => item.id === exercise.id);
                                            if (logged && sessionExerciseStatus(logged) === SessionExerciseStatus.Done)
                                                setOpened(undefined);
                                        },
                                        onError: (error) =>
                                            toast({
                                                title: 'Could not log set',
                                                description: error.message,
                                                variant: 'destructive',
                                            }),
                                    },
                                )
                            }
                            onSkip={() =>
                                updateExercise.mutate(
                                    {
                                        sessionId,
                                        variables: {
                                            sessionExerciseId: exercise.id,
                                            data: { skipped: exercise.skippedAt === null },
                                        },
                                    },
                                    {
                                        onSuccess: () => setOpened(undefined),
                                        onError: (error) =>
                                            toast({
                                                title: 'Could not update exercise',
                                                description: error.message,
                                                variant: 'destructive',
                                            }),
                                    },
                                )
                            }
                            onMove={(direction) => handleMove(exercise, direction)}
                            onOpenGuide={() => setGuideExerciseId(exercise.exercise.id)}
                            onEditSet={(set) => setSetToEdit({ exercise, set })}
                            onRemoveSet={(set) => setSetToDelete({ exercise, set })}
                            isSetMutating={updateSet.isPending || removeSet.isPending}
                        />
                    ))}
                    {!isComplete && (
                        <div className="mt-4 space-y-2">
                            <Button
                                variant={session.exercises.length === 0 ? 'default' : 'outline'}
                                className="w-full"
                                onClick={() => setPickerOpen(true)}
                            >
                                <Plus aria-hidden />
                                Add exercise
                            </Button>
                            <Button
                                variant="ghost"
                                className="w-full text-destructive"
                                onClick={() => setAbandonOpen(true)}
                                disabled={abandon.isPending}
                            >
                                Abandon workout
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {!isComplete && <RestTimer session={session} />}

            <ExercisePickerSheet
                workspaceId={workspaceId}
                open={isPickerOpen}
                onOpenChange={setPickerOpen}
                onPick={handleAdd}
                isAdding={addExercise.isPending}
            />
            <Sheet open={guideExerciseId !== null} onOpenChange={(open) => !open && setGuideExerciseId(null)}>
                <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto md:mx-auto md:max-w-2xl">
                    <SheetHeader>
                        <SheetTitle>{guideExercise?.name ?? 'Exercise guide'}</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6">
                        {isGuideLoading ? (
                            <LoadingState label="Loading guide…" />
                        ) : (
                            guideExercise && <ExerciseGuide exercise={guideExercise} />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
            <AlertDialog open={isCompleteOpen} onOpenChange={setCompleteOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Finish workout?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Your logged sets will go to history. You can still edit them later.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep training</AlertDialogCancel>
                        <AlertDialogAction onClick={handleComplete} disabled={complete.isPending}>
                            {complete.isPending ? 'Finishing…' : 'Finish workout'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog open={isAbandonOpen} onOpenChange={setAbandonOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Abandon this workout?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This deletes this workout and its logged sets. Finished workouts stay in history.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep workout</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleAbandon}
                            disabled={abandon.isPending}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {abandon.isPending ? 'Abandoning…' : 'Abandon workout'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog open={setToDelete !== null} onOpenChange={(open) => !open && setSetToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this set?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The remaining sets will be renumbered automatically.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep set</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleRemoveSet}
                            disabled={removeSet.isPending}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {removeSet.isPending ? 'Deleting…' : 'Delete set'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <SetEditDialog
                exercise={setToEdit?.exercise ?? null}
                set={setToEdit?.set ?? null}
                isSaving={updateSet.isPending}
                onOpenChange={(open) => !open && setSetToEdit(null)}
                onSave={handleUpdateSet}
            />
        </div>
    );
}

type SetSelection = { exercise: SessionExercise; set: SessionSet };
