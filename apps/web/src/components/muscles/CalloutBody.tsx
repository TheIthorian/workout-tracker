import { cn } from '@/lib/utils';
import { orderMuscles, type MuscleGroup } from '@/models/muscle';
import { BodyFigure, type MuscleShades } from './BodyFigure';
import { BODY_VIEWS, type BodyViewName } from './body-paths';
import { bodyPartLabel, MUSCLE_BODY_PARTS } from './muscle-body-parts';

/** Where a line to each shape should land, in the artwork's own coordinates. */
const ANCHORS: Record<BodyViewName, Record<string, [x: number, y: number]>> = {
    front: {
        trapezius: [305, 296],
        deltoids: [237, 353],
        chest: [309, 390],
        biceps: [203, 449],
        triceps: [227, 450],
        abs: [335, 520],
        forearm: [155, 591],
        obliques: [288, 609],
        adductors: [310, 779],
        quadriceps: [260, 830],
        calves: [267, 1120],
    },
    back: {
        deltoids: [948, 354],
        trapezius: [1041, 385],
        triceps: [937, 417],
        'upper-back': [1015, 493],
        'lower-back': [1049, 563],
        forearm: [855, 617],
        gluteal: [1029, 708],
        adductors: [1056, 824],
        hamstring: [998, 878],
        calves: [988, 1061],
    },
};

const GUTTER = 330;
const LABEL_SIZE = 54;
const LABEL_GAP = 104;
const MAX_CALLOUTS = 4;

/** One muscle to name beside the body: its label's height, and the point its line runs to. */
export type Callout = { part: string; label: string; y: number; anchor: [x: number, y: number] };

/** The body with its main muscles named beside it, each joined to what it names by a line. */
export function CalloutBody({
    view,
    shades,
    muscles,
    label,
    className,
}: {
    view: BodyViewName;
    shades: MuscleShades;
    /** The muscles to name. Those not drawn on this side are left out. */
    muscles: MuscleGroup[];
    label: string;
    className?: string;
}): JSX.Element {
    const [x = 0, y = 0, width = 0, height = 0] = BODY_VIEWS[view].viewBox.split(' ').map(Number);
    const left = x - GUTTER;

    return (
        <BodyFigure
            view={view}
            shades={shades}
            label={label}
            viewBox={`${left} ${y} ${width + GUTTER} ${height}`}
            className={cn('w-full', className)}
        >
            {calloutsFor({ view, muscles }).map((callout) => {
                const start = left + callout.label.length * LABEL_SIZE * 0.53 + 24;
                const lineY = callout.y - LABEL_SIZE * 0.33;
                const [toX, toY] = callout.anchor;

                return (
                    <g key={callout.part}>
                        <text x={left} y={callout.y} fontSize={LABEL_SIZE} fontWeight={700} className="fill-foreground">
                            {callout.label}
                        </text>
                        <path
                            d={`M${start} ${lineY}C${start + (toX - start) * 0.6} ${lineY} ${start + (toX - start) * 0.5} ${toY} ${toX} ${toY}`}
                            className="fill-none stroke-foreground"
                            strokeWidth={5}
                            strokeLinecap="round"
                        />
                        <circle
                            cx={toX}
                            cy={toY}
                            r={16}
                            className="fill-foreground stroke-[hsl(var(--skin))]"
                            strokeWidth={8}
                        />
                    </g>
                );
            })}
        </BodyFigure>
    );
}

/** Names at most four shapes, top to bottom, spread so no two labels touch. */
export function calloutsFor({ view, muscles }: { view: BodyViewName; muscles: MuscleGroup[] }): Callout[] {
    const parts = [...new Set(orderMuscles(muscles).flatMap((muscle) => MUSCLE_BODY_PARTS[muscle]))]
        .flatMap((part) => {
            const anchor = ANCHORS[view][part];
            return anchor === undefined ? [] : [{ part, anchor }];
        })
        .slice(0, MAX_CALLOUTS)
        .sort((a, b) => a.anchor[1] - b.anchor[1]);

    let previousY = Number.NEGATIVE_INFINITY;

    return parts.map(({ part, anchor }) => {
        const y = Math.max(anchor[1], previousY + LABEL_GAP);
        previousY = y;

        return { part, label: bodyPartLabel(part), y, anchor };
    });
}
