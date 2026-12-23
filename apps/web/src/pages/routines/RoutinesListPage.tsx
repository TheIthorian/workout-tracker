import { useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Plus, Search } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { BodyFigure } from '@/components/muscles/BodyFigure';
import { busiestView, engagementShades } from '@/components/muscles/muscle-shades';
import { StartWorkoutButton } from '@/components/sessions/StartWorkoutButton';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDebounce } from '@/hooks/use-debounce';
import { useCreateRoutine, useRoutines } from '@/hooks/use-routines';
import { useActiveSession, useStartSession } from '@/hooks/use-sessions';
import { getStartWorkoutBlockedReason, type StartWorkoutBlockedReason } from '@/lib/start-workout';
import { toast } from '@/hooks/use-toast';
import { formatEstimatedDuration, formatLastDone, type RoutineListItem } from '@/models/routine';
import { useWorkspace } from '@/contexts/WorkspaceContext';

/** The user's routines: a searchable grid of what each one works, with creation leading straight into the editor. */
export default function RoutinesListPage(): JSX.Element {
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();

    const [isCreateOpen, setCreateOpen] = useState(false);
    const [name, setName] = useState('');

    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const debouncedSetSearch = useDebounce((value: string) => setSearch(value.trim()), 300);

    const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useRoutines({ workspaceId, search });
    const createRoutine = useCreateRoutine({ workspaceId });
    const active = useActiveSession({ workspaceId });
    const startSession = useStartSession({ workspaceId });
    const startBlockedReason = getStartWorkoutBlockedReason({ hasActiveSession: Boolean(active.data?.session) });

    const routines = data?.pages.flatMap((page) => page.data) ?? [];
    const totalCount = data?.pages[0]?.totalCount ?? 0;
    const isSearching = search.length > 0;
    const hasNoRoutinesAtAll = !isLoading && routines.length === 0 && !isSearching;
    const hasNoSearchResults = !isLoading && routines.length === 0 && isSearching;

    const start = (routineId: string): void => {
        startSession.mutate(
            { routineId },
            {
                onSuccess: (created) => navigate(`/sessions/${created.id}`),
                // Something else opened a workout first; catch up so the buttons say why they are off.
                onError: () => void active.refetch(),
            },
        );
    };

    const handleSearchChange = (event: ChangeEvent<HTMLInputElement>): void => {
        setSearchInput(event.target.value);
        debouncedSetSearch(event.target.value);
    };

    const openCreateDialog = (): void => {
        setName('');
        setCreateOpen(true);
    };

    const handleCreate = (): void => {
        createRoutine.mutate(
            { name: name.trim() },
            {
                onSuccess: (created) => {
                    toast({ title: 'Routine created' });
                    setCreateOpen(false);
                    navigate(`/routines/${created.id}`);
                },
                onError: (error) =>
                    toast({ title: 'Could not create routine', description: error.message, variant: 'destructive' }),
            },
        );
    };

    return (
        <div className="page-shell">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="page-title">Routines</h1>
                <Button onClick={openCreateDialog}>
                    <Plus aria-hidden />
                    New routine
                </Button>
            </div>
            <div className="relative mb-6 mt-5 md:max-w-md">
                <Search
                    className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                />
                <Input
                    value={searchInput}
                    onChange={handleSearchChange}
                    placeholder="Search routines"
                    aria-label="Search routines"
                    className="pl-12"
                />
            </div>

            <div>
                {isLoading ? (
                    <LoadingState label="Loading routines…" />
                ) : hasNoRoutinesAtAll ? (
                    <EmptyState
                        title="Build your first routine"
                        description="Pick the exercises you do together and set targets for each. Starting a workout from a routine is one tap."
                        actionLabel="New routine"
                        onAction={openCreateDialog}
                    />
                ) : hasNoSearchResults ? (
                    <div className="surface p-8 text-center">
                        <h2 className="text-2xl">No routines match “{search}”</h2>
                        <Button
                            variant="ghost"
                            className="mt-4"
                            onClick={() => {
                                setSearchInput('');
                                setSearch('');
                            }}
                        >
                            Clear search
                        </Button>
                    </div>
                ) : (
                    <>
                        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
                            {routines.map((routine) => (
                                <RoutineTile
                                    key={routine.id}
                                    routine={routine}
                                    blockedReason={startBlockedReason}
                                    isStarting={startSession.isPending}
                                    onStart={() => start(routine.id)}
                                />
                            ))}
                        </ul>

                        {hasNextPage && (
                            <div className="mt-4 flex flex-col items-center gap-2">
                                <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                                    {isFetchingNextPage ? 'Loading…' : 'Load more'}
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                    Showing {routines.length} of {totalCount}
                                </p>
                            </div>
                        )}
                    </>
                )}
            </div>

            <Dialog open={isCreateOpen} onOpenChange={setCreateOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>New routine</DialogTitle>
                        <DialogDescription>You’ll add exercises next.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="routine-name">Name</Label>
                        <Input
                            id="routine-name"
                            value={name}
                            maxLength={200}
                            placeholder="e.g. Push day"
                            onChange={(event) => setName(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && name.trim().length > 0) handleCreate();
                            }}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreate} disabled={name.trim().length === 0 || createRoutine.isPending}>
                            {createRoutine.isPending ? 'Creating…' : 'Create'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

/** One routine as the muscles it works, opening on a tap anywhere but its start button. */
function RoutineTile({
    routine,
    blockedReason,
    isStarting,
    onStart,
}: {
    routine: RoutineListItem;
    blockedReason: StartWorkoutBlockedReason | null;
    isStarting: boolean;
    onStart: () => void;
}): JSX.Element {
    const shades = engagementShades(routine);
    const duration = formatEstimatedDuration(routine.estimatedDurationSeconds);
    const lastDone = formatLastDone(routine.lastCompletedAt);

    return (
        <li className="relative flex flex-col">
            <Link
                to={`/routines/${routine.id}`}
                className="press flex flex-1 flex-col rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <BodyFigure view={busiestView(shades)} shades={shades} className="mx-auto h-[14.375rem] w-auto" />
                <span className="mt-4 break-words pr-[3.75rem] text-xl font-bold leading-tight tracking-[-0.02em]">
                    {routine.name}
                </span>
                <span className="mt-1 pr-[3.75rem] text-sm text-muted-foreground">
                    {routine.exerciseCount === 1 ? '1 exercise' : `${routine.exerciseCount} exercises`}
                    {duration !== null && `, ${duration.replace('~', 'about ')}`}
                </span>
                {lastDone !== null && <span className="text-sm text-muted-foreground">{lastDone}</span>}
            </Link>
            <span className="absolute right-1 top-[15.375rem]">
                <StartWorkoutButton
                    size="icon"
                    variant="outline"
                    className="h-[3.125rem] w-[3.125rem]"
                    blockedReason={blockedReason}
                    disabled={isStarting}
                    onStart={onStart}
                    aria-label={`Start ${routine.name}`}
                >
                    <Play className="fill-current" aria-hidden />
                </StartWorkoutButton>
            </span>
        </li>
    );
}
