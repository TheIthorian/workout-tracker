import type { MouseEventHandler, PointerEventHandler, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { MuscleGroup } from '@/models/muscle';
import { BODY_VIEWS, type BodyViewName } from './body-paths';
import { INERT_BODY_PARTS, musclesOfBodyPart } from './muscle-body-parts';

/** How strongly each muscle is shaded, 0 (untouched) to 1 (the hardest-worked muscle shown). */
export type MuscleShades = Partial<Record<MuscleGroup, number>>;

type BodyFigureProps = {
    view: BodyViewName;
    shades: MuscleShades;
    /** What the picture shows. Omit only where the same information is written out beside it. */
    label?: string;
    /** Overrides the artwork's own box, to leave room for drawing around the body. */
    viewBox?: string;
    className?: string;
    children?: ReactNode;
    onPointerMove?: PointerEventHandler<SVGSVGElement>;
    onPointerDown?: PointerEventHandler<SVGSVGElement>;
    onPointerLeave?: PointerEventHandler<SVGSVGElement>;
    onClick?: MouseEventHandler<SVGSVGElement>;
};

/**
 * One side of the body: a soft silhouette with the resting muscles on it, and the worked ones in
 * pink over the top. Each muscle is a `data-part` group, which is how a caller tells them apart.
 */
export function BodyFigure({
    view,
    shades,
    label,
    viewBox,
    className,
    children,
    ...handlers
}: BodyFigureProps): JSX.Element {
    const art = ARTWORK[view];

    return (
        <svg
            viewBox={viewBox ?? BODY_VIEWS[view].viewBox}
            className={cn('block overflow-visible', className)}
            {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
            {...handlers}
        >
            <path
                d={art.silhouette}
                className="fill-[hsl(var(--skin))] stroke-[hsl(var(--skin))]"
                strokeWidth={18}
                strokeLinejoin="round"
            />
            <g className="stroke-[hsl(var(--skin))]" strokeWidth={3} strokeLinejoin="round">
                <path d={art.muscles} className="fill-muscle-rest" />
                {art.parts.map(({ slug, d }) => (
                    <g key={slug} data-part={slug}>
                        <path
                            d={d}
                            className="transition-[fill] duration-500"
                            style={{ fill: fillFor({ slug, shades }) }}
                        />
                    </g>
                ))}
            </g>
            {children}
        </svg>
    );
}

type Artwork = { silhouette: string; muscles: string; parts: { slug: string; d: string }[] };

const ARTWORK: Record<BodyViewName, Artwork> = { front: joinPaths('front'), back: joinPaths('back') };

/** A list of routines draws many bodies at once, so each muscle is one path rather than one per fibre. */
function joinPaths(view: BodyViewName): Artwork {
    const parts = Object.entries(BODY_VIEWS[view].parts).map(([slug, paths]) => ({ slug, d: paths.join(' ') }));
    const join = (list: typeof parts): string => list.map((part) => part.d).join(' ');

    return { silhouette: join(parts), muscles: join(parts.filter((part) => !INERT_BODY_PARTS.has(part.slug))), parts };
}

/**
 * A shape takes the warmest shade of the muscles sharing it. A shaded muscle starts well above zero,
 * so the least trained muscle on the map is still visibly different from an untrained one. Pink is
 * mixed with the skin because laid over the resting blue it turns mauve.
 */
function fillFor({ slug, shades }: { slug: string; shades: MuscleShades }): string {
    const intensity = Math.max(0, ...musclesOfBodyPart(slug).map((muscle) => shades[muscle] ?? 0));

    if (intensity <= 0) return 'transparent';

    const percent = Math.round(25 + 75 * Math.min(1, intensity));
    return `color-mix(in srgb, hsl(var(--muscle)) ${percent}%, hsl(var(--skin)))`;
}
