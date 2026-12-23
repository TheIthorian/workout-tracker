import { useState, type ChangeEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { LoadingState } from '@/components/common/LoadingState';
import { EmptyState } from '@/components/common/EmptyState';
import { EquipmentFilterChip } from '@/components/equipment/EquipmentFilterChip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useDebounce } from '@/hooks/use-debounce';
import { useCreateExercise, useExercises } from '@/hooks/use-exercises';
import { useActiveEquipmentPreset } from '@/hooks/use-equipment-presets';
import { TRACKING_TYPE_META, TrackingType, type Exercise } from '@/models/exercise';

type ExercisePickerSheetProps = {
    workspaceId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Called with the chosen (or just-created) exercise; the sheet stays open so several can be added in a row. */
    onPick: (exercise: Exercise) => void;
    /** True while a pick is being added to the routine; disables rows and the create button so a double-tap can't add twice. */
    isAdding: boolean;
};

/**
 * Searches the library (catalog + custom) from inside the editor, with an inline "create" row when
 * the movement is missing — leaving the routine to go make an exercise and coming back is exactly
 * the trip this avoids.
 */
export function ExercisePickerSheet({
    workspaceId,
    open,
    onOpenChange,
    onPick,
    isAdding,
}: ExercisePickerSheetProps): JSX.Element {
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [newTrackingType, setNewTrackingType] = useState<TrackingType>(TrackingType.WeightReps);
    const debouncedSetSearch = useDebounce((value: string) => setSearch(value.trim()), 250);
    const active = useActiveEquipmentPreset({ workspaceId });

    const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useExercises({
        workspaceId,
        search,
        equipment: active.preset?.equipment,
    });
    const createExercise = useCreateExercise({ workspaceId });

    const exercises = data?.pages.flatMap((page) => page.data) ?? [];
    const trimmed = searchInput.trim();
    const hasExactMatch = exercises.some((exercise) => exercise.name.toLowerCase() === trimmed.toLowerCase());

    const handleSearchChange = (event: ChangeEvent<HTMLInputElement>): void => {
        setSearchInput(event.target.value);
        debouncedSetSearch(event.target.value);
    };

    const handleCreate = (): void => {
        createExercise.mutate(
            { name: trimmed, trackingType: newTrackingType },
            {
                onSuccess: (created) => {
                    onPick(created);
                    setSearchInput('');
                    setSearch('');
                },
            },
        );
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="bottom" className="flex h-[85dvh] flex-col p-0 md:mx-auto md:max-w-2xl">
                <SheetHeader className="px-6 pt-6 text-left">
                    <SheetTitle>Add exercise</SheetTitle>
                    <SheetDescription>Choose an exercise, search for one or create one here.</SheetDescription>
                </SheetHeader>
                <div className="relative px-6 pt-3">
                    <Search
                        className="pointer-events-none absolute left-11 top-[2.4375rem] h-5 w-5 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                    />
                    <Input
                        autoFocus
                        value={searchInput}
                        onChange={handleSearchChange}
                        placeholder="Search exercises"
                        aria-label="Search exercises"
                        className="pl-12"
                    />
                </div>
                <div className="px-6 pt-2">
                    <EquipmentFilterChip preset={active.preset} presets={active.presets} onSelect={active.setActive} />
                </div>
                <div className="flex-1 overflow-y-auto px-3 pb-6 pt-3">
                    {isLoading ? (
                        <LoadingState label="Loading exercises…" />
                    ) : exercises.length === 0 && trimmed.length === 0 && active.preset ? (
                        <EmptyState
                            title={`Nothing matches your ${active.preset.name} equipment`}
                            description="Change equipment setup or show all equipment to add an exercise."
                            actionLabel="Show all equipment"
                            onAction={() => active.setActive(null)}
                        />
                    ) : (
                        <ul>
                            {trimmed.length > 0 && !hasExactMatch && (
                                <li className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary p-4">
                                    <span className="min-w-0 flex-1">
                                        Create <span className="font-medium">“{trimmed}”</span>
                                    </span>
                                    <Select
                                        value={newTrackingType}
                                        onValueChange={(value) => setNewTrackingType(value as TrackingType)}
                                    >
                                        <SelectTrigger className="h-11 w-[11rem]" aria-label="Tracked by">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Object.values(TrackingType).map((type) => (
                                                <SelectItem key={type} value={type}>
                                                    {TRACKING_TYPE_META[type].label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        size="sm"
                                        onClick={handleCreate}
                                        disabled={createExercise.isPending || isAdding}
                                    >
                                        <Plus aria-hidden />
                                        {createExercise.isPending ? 'Creating…' : 'Create & add'}
                                    </Button>
                                </li>
                            )}
                            {exercises.map((exercise) => {
                                const { label, icon: Icon } = TRACKING_TYPE_META[exercise.trackingType];
                                return (
                                    <li key={exercise.id}>
                                        <button
                                            type="button"
                                            onClick={() => onPick(exercise)}
                                            disabled={isAdding}
                                            className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                                        >
                                            <span className="min-w-0 flex-1 truncate text-lg font-medium">
                                                {exercise.name}
                                            </span>
                                            {exercise.isCatalog && (
                                                <Badge variant="outline" className="shrink-0">
                                                    Catalog
                                                </Badge>
                                            )}
                                            <Badge variant="secondary" className="shrink-0 gap-1 whitespace-nowrap">
                                                <Icon className="h-3 w-3" aria-hidden />
                                                {label}
                                            </Badge>
                                        </button>
                                    </li>
                                );
                            })}
                            {hasNextPage && (
                                <li className="pt-2 text-center">
                                    <Button
                                        variant="outline"
                                        onClick={() => fetchNextPage()}
                                        disabled={isFetchingNextPage}
                                    >
                                        {isFetchingNextPage ? 'Loading…' : 'Load more'}
                                    </Button>
                                </li>
                            )}
                        </ul>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
}
