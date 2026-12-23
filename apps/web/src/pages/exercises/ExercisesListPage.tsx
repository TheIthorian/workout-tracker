import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Plus, Search, X } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { EquipmentFilterChip } from '@/components/equipment/EquipmentFilterChip';
import { EquipmentTileGrid } from '@/components/equipment/EquipmentTileGrid';
import { BodyDiagram } from '@/components/muscles/BodyDiagram';
import { MuscleTagPicker } from '@/components/muscles/MuscleTagPicker';
import { TrackingTypeIcon } from '@/components/exercises/TrackingTypeIcon';
import { Badge } from '@/components/ui/badge';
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
import { Switch } from '@/components/ui/switch';
import { useCreateExercise, useExercises } from '@/hooks/use-exercises';
import { toast } from '@/hooks/use-toast';
import { TRACKING_TYPE_META, TrackingType, type Exercise } from '@/models/exercise';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useActiveEquipmentPreset } from '@/hooks/use-equipment-presets';
import { summarizeEquipment, type Equipment } from '@/models/equipment';
import {
    MUSCLE_META,
    MUSCLE_ORDER,
    summarizeMuscles,
    type MuscleEngagementValue,
    type MuscleGroup,
} from '@/models/muscle';

/** The exercise library, narrowed by name, by muscle on the body itself, or by the equipment to hand. */
export default function ExercisesListPage(): JSX.Element {
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();
    const [isCreateOpen, setCreateOpen] = useState(false);
    const [name, setName] = useState('');
    const [trackingType, setTrackingType] = useState(TrackingType.WeightReps);
    const [equipment, setEquipment] = useState<Equipment[]>([]);
    const [muscles, setMuscles] = useState<MuscleEngagementValue>({ primaryMuscles: [], secondaryMuscles: [] });
    const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [includeArchived, setIncludeArchived] = useState(false);
    const active = useActiveEquipmentPreset({ workspaceId });
    useEffect(() => {
        const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 180);
        return () => window.clearTimeout(timeout);
    }, [searchInput]);
    const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useExercises({
        workspaceId,
        search,
        includeArchived,
        equipment: active.preset?.equipment,
        muscle: muscle ?? undefined,
    });
    const createExercise = useCreateExercise({ workspaceId });
    const exercises = data?.pages.flatMap((page) => page.data) ?? [];
    const totalCount = data?.pages[0]?.totalCount ?? 0;
    const clearSearch = (): void => {
        setSearchInput('');
        setSearch('');
    };
    const openCreate = (): void => {
        setName('');
        setTrackingType(TrackingType.WeightReps);
        setEquipment([]);
        setMuscles({ primaryMuscles: [], secondaryMuscles: [] });
        setCreateOpen(true);
    };
    const handleCreate = (event: React.FormEvent): void => {
        event.preventDefault();
        if (!name.trim() || createExercise.isPending) return;
        createExercise.mutate(
            { name: name.trim(), trackingType, equipment, ...muscles },
            {
                onSuccess: (created) => {
                    toast({ title: 'Exercise added' });
                    setCreateOpen(false);
                    navigate(`/exercises/${created.id}`);
                },
            },
        );
    };
    return (
        <div className="page-shell">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="page-title">Exercises</h1>
                <Button onClick={openCreate}>
                    <Plus aria-hidden />
                    New exercise
                </Button>
            </div>
            <div className="mt-5 grid grid-cols-1 items-start gap-x-10 lg:grid-cols-[22rem_minmax(0,1fr)]">
                <div className="lg:sticky lg:top-28">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                            aria-hidden
                        />
                        <Input
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Search exercises"
                            aria-label="Search exercises"
                            className="px-12"
                        />
                        {searchInput && (
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={clearSearch}
                                aria-label="Clear search"
                                className="absolute right-1 top-1"
                            >
                                <X />
                            </Button>
                        )}
                    </div>
                    <BodyDiagram
                        shades={muscle === null ? {} : { [muscle]: 1 }}
                        onSelectPart={(sharing) => setMuscle(nextMuscle({ sharing, current: muscle }))}
                        className="mx-auto mt-5 max-w-[17rem] lg:max-w-none"
                    />
                    <div
                        role="group"
                        aria-label="Filter by muscle"
                        className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0"
                    >
                        {MUSCLE_ORDER.map((item) => (
                            <button
                                key={item}
                                type="button"
                                aria-pressed={muscle === item}
                                onClick={() => setMuscle(muscle === item ? null : item)}
                                className="press min-h-11 shrink-0 rounded-full bg-track px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                            >
                                {MUSCLE_META[item].label}
                            </button>
                        ))}
                    </div>
                </div>
                <section aria-label="Exercise library" className="mt-5 min-w-0 lg:mt-0">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <EquipmentFilterChip
                            preset={active.preset}
                            presets={active.presets}
                            onSelect={active.setActive}
                            showManageLink
                        />
                        <div className="flex items-center gap-3">
                            <Label htmlFor="include-archived" className="cursor-pointer py-3 text-sm">
                                Show archived
                            </Label>
                            <Switch
                                id="include-archived"
                                checked={includeArchived}
                                onCheckedChange={setIncludeArchived}
                            />
                        </div>
                    </div>
                    {isLoading ? (
                        <LoadingState label="Loading exercises…" />
                    ) : isError ? (
                        <EmptyState
                            title="Your library couldn’t load"
                            description="Check your connection and try again. Your exercises are still safe."
                            actionLabel="Try again"
                            onAction={() => void refetch()}
                        />
                    ) : exercises.length === 0 && muscle !== null ? (
                        <EmptyState
                            title={`No ${MUSCLE_META[muscle].label.toLowerCase()} exercises here`}
                            description="Nothing fits this muscle along with your search and equipment."
                            actionLabel="Show all muscles"
                            onAction={() => setMuscle(null)}
                        />
                    ) : exercises.length === 0 && active.preset && !search ? (
                        <EmptyState
                            title={`Nothing matches your ${active.preset.name} equipment`}
                            description="Every exercise in your library needs something this setup doesn’t have."
                            actionLabel="Show all equipment"
                            onAction={() => active.setActive(null)}
                        />
                    ) : exercises.length === 0 ? (
                        <EmptyState
                            title={search ? 'No matching exercises' : 'No exercises yet'}
                            description={
                                search
                                    ? `Nothing matches “${search}”. Try another name or clear your search.`
                                    : 'Add one, choose how to track it, and keep your technique notes with it.'
                            }
                            actionLabel={search ? 'Clear search' : 'Add your first exercise'}
                            onAction={search ? clearSearch : openCreate}
                        />
                    ) : (
                        <>
                            <ul className="surface p-3">
                                {exercises.map((exercise) => (
                                    <ExerciseRow key={exercise.id} exercise={exercise} />
                                ))}
                            </ul>
                            <div className="mt-5 flex items-center justify-between gap-3">
                                <p className="text-sm text-muted-foreground" role="status">
                                    Showing {exercises.length} of {totalCount} exercises
                                </p>
                                {hasNextPage && (
                                    <Button
                                        variant="outline"
                                        onClick={() => void fetchNextPage()}
                                        disabled={isFetchingNextPage}
                                    >
                                        {isFetchingNextPage ? 'Loading…' : 'Load more'}
                                    </Button>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </div>
            <Dialog open={isCreateOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>New exercise</DialogTitle>
                        <DialogDescription>A name and a way to track it is all it needs.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreate} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="exercise-name">Exercise name</Label>
                            <Input
                                id="exercise-name"
                                value={name}
                                maxLength={200}
                                required
                                placeholder="e.g. Barbell back squat"
                                onChange={(event) => setName(event.target.value)}
                            />
                        </div>
                        <fieldset>
                            <legend className="mb-3 text-lg font-semibold">How will you track it?</legend>
                            <div className="space-y-2">
                                {Object.values(TrackingType).map((type) => {
                                    const { icon: Icon, label } = TRACKING_TYPE_META[type];
                                    return (
                                        <label
                                            key={type}
                                            className={`flex cursor-pointer items-center gap-3 rounded-full py-2 pl-2 pr-5 transition-colors ${trackingType === type ? 'bg-secondary' : 'hover:bg-secondary/60'}`}
                                        >
                                            <input
                                                className="sr-only peer"
                                                type="radio"
                                                name="tracking-type"
                                                value={type}
                                                checked={trackingType === type}
                                                onChange={() => setTrackingType(type)}
                                            />
                                            <span className="grid h-11 w-11 place-items-center rounded-full bg-segment peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                                                <Icon className="h-5 w-5" aria-hidden />
                                            </span>
                                            <span className="flex-1 font-medium">{label}</span>
                                            {trackingType === type && (
                                                <Check className="h-5 w-5 text-primary" aria-hidden />
                                            )}
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>
                        <fieldset>
                            <legend className="mb-3 text-lg font-semibold">What does it need?</legend>
                            <EquipmentTileGrid
                                value={equipment}
                                onChange={setEquipment}
                                aria-label="Required equipment"
                            />
                            <p className="mt-2 text-sm text-muted-foreground">Leave empty for bodyweight.</p>
                        </fieldset>
                        <fieldset>
                            <legend className="mb-3 text-lg font-semibold">Muscles worked</legend>
                            <MuscleTagPicker value={muscles} onChange={setMuscles} />
                        </fieldset>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={!name.trim() || createExercise.isPending}>
                                {createExercise.isPending ? 'Adding…' : 'Add exercise'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

/**
 * Tapping the body steps through the muscles drawn as one shape, then clears: a shoulder is three
 * muscles, and picking one for the user would leave the other two out of reach from the picture.
 */
function nextMuscle({ sharing, current }: { sharing: MuscleGroup[]; current: MuscleGroup | null }): MuscleGroup | null {
    const index = current === null ? -1 : sharing.indexOf(current);

    return sharing[index + 1] ?? null;
}

function ExerciseRow({ exercise }: { exercise: Exercise }): JSX.Element {
    const detail = [
        summarizeMuscles({ muscles: exercise.primaryMuscles }),
        exercise.equipment.length > 0 ? summarizeEquipment(exercise.equipment) : 'Bodyweight',
    ].filter(Boolean);

    return (
        <li>
            <Link
                to={`/exercises/${exercise.id}`}
                className="press flex min-h-[4.25rem] items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <span className="min-w-0 flex-1">
                    <span className="block break-words text-lg font-semibold leading-tight">{exercise.name}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{detail.join(', ')}</span>
                </span>
                {exercise.archivedAt && <Badge variant="secondary">Archived</Badge>}
                <TrackingTypeIcon type={exercise.trackingType} className="h-10 w-10 shrink-0" iconClassName="h-5 w-5" />
            </Link>
        </li>
    );
}
