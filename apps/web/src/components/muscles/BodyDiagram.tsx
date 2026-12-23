import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { MUSCLE_META, MuscleGroup } from '@/models/muscle';
import { BodyFigure, type MuscleShades } from './BodyFigure';
import { BODY_VIEWS, type BodyViewName } from './body-paths';
import { musclesOfBodyPart } from './muscle-body-parts';

/** Where the pointer is over a figure, and what it is over. */
type Hover = { label: string; x: number; y: number };

const VIEW_LABELS: Record<BodyViewName, string> = { front: 'Front', back: 'Back' };

/**
 * A front and back view of the body with the given muscles shaded, naming each muscle on hover.
 *
 * The shading and the tooltip are both pointer affordances, and neither is the only way to the
 * information: callers pair this with the labelled list naming the same muscles, which is what a
 * screen reader and a colour-blind reader actually get. Regions are deliberately not focusable —
 * nineteen tab stops to read a picture that is already written out alongside it is a worse deal
 * than none.
 */
export function BodyDiagram({
    shades,
    labelForPart,
    onSelectPart,
    className,
}: {
    shades: MuscleShades;
    /** Names one shape, given the muscles sharing it — e.g. "Chest — 12 sets". */
    labelForPart?: (muscles: MuscleGroup[]) => string;
    /** Makes the shapes tappable. Always a shortcut to a labelled control, never the only way. */
    onSelectPart?: (muscles: MuscleGroup[]) => void;
    className?: string;
}): JSX.Element {
    return (
        <div className={cn('flex items-start justify-center gap-2 sm:gap-4', className)}>
            {(Object.keys(BODY_VIEWS) as BodyViewName[]).map((name) => (
                <InteractiveFigure
                    key={name}
                    name={name}
                    shades={shades}
                    onSelectPart={onSelectPart}
                    labelForPart={labelForPart ?? defaultLabel}
                />
            ))}
        </div>
    );
}

function InteractiveFigure({
    name,
    shades,
    labelForPart,
    onSelectPart,
}: {
    name: BodyViewName;
    shades: MuscleShades;
    labelForPart: (muscles: MuscleGroup[]) => string;
    onSelectPart?: (muscles: MuscleGroup[]) => void;
}): JSX.Element {
    const [hover, setHover] = useState<Hover | null>(null);

    // One handler on the figure rather than one per shape: the event's target is the path, and its
    // owning group carries the slug. A touch tap raises pointerdown and pointermove alike, so the
    // same path serves both without a separate touch branch.
    const track = (event: ReactPointerEvent<SVGSVGElement>): void => {
        const muscles = musclesUnder(event.target as Element);

        if (muscles.length === 0) {
            setHover(null);
            return;
        }

        const bounds = event.currentTarget.getBoundingClientRect();

        setHover({
            label: labelForPart(muscles),
            x: clamp({ value: event.clientX - bounds.left, max: bounds.width }),
            y: event.clientY - bounds.top,
        });
    };

    return (
        <figure className="relative m-0 min-w-0 flex-1">
            <BodyFigure
                view={name}
                shades={shades}
                label={`${VIEW_LABELS[name]} view of the body with worked muscles shaded`}
                className={cn(
                    'mx-auto h-auto w-full max-w-[260px] touch-manipulation',
                    onSelectPart && 'cursor-pointer',
                )}
                onPointerMove={track}
                onPointerDown={track}
                onPointerLeave={() => setHover(null)}
                onClick={
                    onSelectPart &&
                    ((event) => {
                        const muscles = musclesUnder(event.target as Element);
                        if (muscles.length > 0) onSelectPart(muscles);
                    })
                }
            />
            {hover && (
                <span
                    role="status"
                    style={{ left: hover.x, top: hover.y }}
                    className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+0.75rem)] whitespace-nowrap rounded-full bg-foreground px-3.5 py-1.5 text-xs font-medium text-background"
                >
                    {hover.label}
                </span>
            )}
            <figcaption className="sr-only">{VIEW_LABELS[name]}</figcaption>
        </figure>
    );
}

/** The muscles sharing the shape an event landed on; none for the scenery around them. */
function musclesUnder(target: Element): MuscleGroup[] {
    const slug = target.closest<SVGGElement>('[data-part]')?.dataset['part'];

    return slug === undefined ? [] : musclesOfBodyPart(slug);
}

function defaultLabel(muscles: MuscleGroup[]): string {
    return muscles.map((muscle) => MUSCLE_META[muscle].label).join(' / ');
}

function clamp({ value, max }: { value: number; max: number }): number {
    return Math.min(Math.max(value, 0), max);
}
