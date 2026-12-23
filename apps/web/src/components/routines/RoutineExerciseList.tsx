import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Reorder, useDragControls } from 'framer-motion';
import { ArrowUpRight, GripVertical } from 'lucide-react';
import { EquipmentChips } from '@/components/equipment/EquipmentChips';
import { TrackingTypeIcon } from '@/components/exercises/TrackingTypeIcon';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { RoutineExercise } from '@/models/routine';

type RoutineExerciseListProps = {
    slots: RoutineExercise[];
    selectedId: string | null;
    onSelect: (slot: RoutineExercise) => void;
    /** Fired once per drop with the complete new order; a rejection means the save failed. */
    onReorder: (orderedIds: string[]) => Promise<void>;
};

/**
 * The routine's slots, drag-reorderable by the handle. Order is held locally while dragging and
 * committed once on drop, so a slow save does not fight the gesture.
 */
export function RoutineExerciseList({ slots, selectedId, onSelect, onReorder }: RoutineExerciseListProps): JSX.Element {
    const [order, setOrder] = useState<RoutineExercise[]>(slots);

    useEffect(() => {
        setOrder(slots);
    }, [slots]);

    // `commit` is recreated every render, so `SlotRow`'s `onDragEnd` always closes over the
    // current `order` state — framer-motion reads the prop fresh on each drop, no ref needed.
    const commit = (): void => {
        const ids = order.map((slot) => slot.id);
        if (ids.some((id, index) => id !== slots[index]?.id)) {
            // A failed save must not leave the dragged arrangement on screen: snap back to the
            // last-known-good `slots` from the server.
            onReorder(ids).catch(() => setOrder(slots));
        }
    };

    return (
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-2">
            {order.map((slot) => (
                <SlotRow
                    key={slot.id}
                    slot={slot}
                    isSelected={slot.id === selectedId}
                    onSelect={() => onSelect(slot)}
                    onDrop={commit}
                />
            ))}
        </Reorder.Group>
    );
}

type SlotRowProps = {
    slot: RoutineExercise;
    isSelected: boolean;
    onSelect: () => void;
    onDrop: () => void;
};

function SlotRow({ slot, isSelected, onSelect, onDrop }: SlotRowProps): JSX.Element {
    const controls = useDragControls();

    return (
        <Reorder.Item
            value={slot}
            dragListener={false}
            dragControls={controls}
            onDragEnd={onDrop}
            className={cn(
                'flex items-center gap-1 rounded-xl bg-card pr-2 transition-shadow',
                isSelected && 'ring-2 ring-primary',
            )}
        >
            <button
                type="button"
                aria-label="Drag to reorder"
                onPointerDown={(event) => controls.start(event)}
                className="flex h-16 w-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing"
            >
                <GripVertical className="h-5 w-5" aria-hidden />
            </button>
            <button
                type="button"
                onClick={onSelect}
                className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 text-left"
            >
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                    <span className="flex items-center gap-2">
                        <span className="min-w-0 break-words text-lg font-semibold leading-tight">
                            {slot.exercise.name}
                        </span>
                        {slot.exercise.archivedAt && (
                            <Badge variant="destructive" className="shrink-0">
                                Archived
                            </Badge>
                        )}
                    </span>
                    <EquipmentChips equipment={slot.exercise.equipment} max={2} />
                </span>
                <TrackingTypeIcon
                    type={slot.exercise.trackingType}
                    className="h-10 w-10 shrink-0"
                    iconClassName="h-5 w-5"
                />
            </button>
            <Link
                to={`/exercises/${slot.exercise.id}`}
                aria-label={`View ${slot.exercise.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
                <ArrowUpRight className="h-5 w-5" aria-hidden />
            </Link>
        </Reorder.Item>
    );
}
