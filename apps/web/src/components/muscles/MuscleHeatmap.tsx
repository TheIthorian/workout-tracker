import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { BodyDiagram } from '@/components/muscles/BodyDiagram';
import type { MuscleShades } from '@/components/muscles/BodyFigure';
import { useMuscleVolume } from '@/hooks/use-muscle-volume';
import { MUSCLE_META, type MuscleGroup, type MuscleVolumeEntry, type MuscleVolumeExercise } from '@/models/muscle';

/** The windows the heatmap offers, shortest first. */
const WINDOWS: { value: number; label: string }[] = [
    { value: 7, label: '7 days' },
    { value: 30, label: '30 days' },
    { value: 90, label: '90 days' },
];

/**
 * Completed workouts as sets per muscle: a shaded body, then the same muscles ranked.
 *
 * Shading is relative to the hardest-worked muscle in the window rather than to an absolute set
 * count, so a light week and a heavy one are read the same way — the question being asked is which
 * muscles are behind the others, not how much was lifted.
 */
export function MuscleHeatmap({ workspaceId, className }: { workspaceId: string; className?: string }): JSX.Element {
    const [days, setDays] = useState(30);
    const { data, isLoading, isError, refetch } = useMuscleVolume({ workspaceId, days });

    return (
        <section aria-labelledby="muscle-heatmap-heading" className={className}>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <h1 id="muscle-heatmap-heading" className="page-title">
                    What you’ve trained
                </h1>
                <SegmentedControl<number>
                    label="Time period"
                    options={WINDOWS}
                    value={days}
                    onChange={setDays}
                    className="md:w-80"
                />
            </div>

            {isLoading ? (
                <LoadingState label="Loading…" />
            ) : isError ? (
                <EmptyState
                    title="Couldn’t load muscle history"
                    description="Check your connection and try again."
                    actionLabel="Try again"
                    onAction={() => void refetch()}
                />
            ) : data === undefined || data.muscles.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                    {data && data.totalSets > 0
                        ? 'The exercises in your workouts have no muscle tags yet. Add them on each exercise page to see them here.'
                        : 'No finished workouts in this period yet.'}
                </p>
            ) : (
                <>
                    {/* Map and ranking side by side on a wide screen: they are two readings of one
                        set of numbers, and comparing a shape to its row is the point. */}
                    <div className="mt-6 grid grid-cols-1 items-center gap-8 md:grid-cols-2">
                        <div>
                            <BodyDiagram
                                shades={shadesFrom(data.muscles)}
                                labelForPart={(parts) => describePart({ parts, muscles: data.muscles })}
                            />
                            <p className="mt-4 text-center text-sm text-muted-foreground">
                                {data.sessionCount} {data.sessionCount === 1 ? 'workout' : 'workouts'}, {data.totalSets}{' '}
                                working
                                {data.totalSets === 1 ? ' set' : ' sets'}
                                {data.untaggedSets > 0 && `, ${data.untaggedSets} from untagged exercises`}
                            </p>
                        </div>
                        <MuscleRanking muscles={data.muscles} />
                    </div>
                    <ExerciseBreakdown exercises={data.exercises} />
                </>
            )}
        </section>
    );
}

function MuscleRanking({ muscles }: { muscles: MuscleVolumeEntry[] }): JSX.Element {
    return (
        <ul className="space-y-3">
            {muscles.map((entry) => (
                <li key={entry.muscle} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 font-medium">{MUSCLE_META[entry.muscle].label}</span>
                    <span className="h-3 flex-1 overflow-hidden rounded-full bg-track">
                        <span
                            className="block h-full rounded-full bg-muscle"
                            style={{ width: `${Math.max(3, entry.intensity * 100)}%` }}
                        />
                    </span>
                    <span className="w-16 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                        {formatSets(entry.weightedSets)}
                    </span>
                </li>
            ))}
        </ul>
    );
}

function ExerciseBreakdown({ exercises }: { exercises: MuscleVolumeExercise[] }): JSX.Element | null {
    if (exercises.length === 0) return null;

    return (
        <details className="surface mt-8 px-6 py-3">
            <summary className="min-h-11 py-2.5 font-semibold">Exercises trained</summary>
            <ul className="pb-3">
                {exercises.map((exercise) => (
                    <li key={exercise.exerciseId} className="flex items-baseline justify-between gap-3">
                        <Link
                            className="min-w-0 truncate py-2.5 hover:underline"
                            to={`/exercises/${exercise.exerciseId}`}
                        >
                            {exercise.name}
                        </Link>
                        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                            {exercise.sets} {exercise.sets === 1 ? 'set' : 'sets'}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}

function shadesFrom(muscles: MuscleVolumeEntry[]): MuscleShades {
    const shades: MuscleShades = {};

    for (const entry of muscles) shades[entry.muscle] = entry.intensity;

    return shades;
}

/**
 * Names a shape and what it took. Where several muscles share a shape only the trained ones are
 * named, so a shoulder reads as the head that was actually worked rather than all three.
 */
function describePart({ parts, muscles }: { parts: MuscleGroup[]; muscles: MuscleVolumeEntry[] }): string {
    const trained = parts
        .map((muscle) => muscles.find((entry) => entry.muscle === muscle))
        .filter((entry): entry is MuscleVolumeEntry => entry !== undefined);

    if (trained.length === 0) return `${parts.map((muscle) => MUSCLE_META[muscle].label).join(' / ')}: nothing yet`;

    return trained.map((entry) => `${MUSCLE_META[entry.muscle].label}: ${formatSets(entry.weightedSets)}`).join(', ');
}

/** Weighted sets are halves at worst, so one decimal is enough and a whole number stays whole. */
function formatSets(weightedSets: number): string {
    const rounded = Math.round(weightedSets * 10) / 10;

    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} ${rounded === 1 ? 'set' : 'sets'}`;
}
