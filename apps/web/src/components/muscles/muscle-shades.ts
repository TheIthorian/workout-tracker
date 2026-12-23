import { MUSCLE_ENGAGEMENT_WEIGHT, MuscleEngagement, workingSetCount } from '@app/domain';
import { BODY_VIEWS, type BodyViewName } from './body-paths';
import { bodyPartLabel, MUSCLE_BODY_PARTS } from './muscle-body-parts';
import type { MuscleShades } from './BodyFigure';
import { MUSCLE_META, MuscleGroup, orderMuscles, type MuscleEngagementValue } from '@/models/muscle';
import type { SessionExercise } from '@/models/session';

/**
 * What an exercise or routine is tagged as working. Either list is missing while the page is newer
 * than the API answering it, which happens for a moment on every deploy.
 */
export type MaybeEngagement = Partial<MuscleEngagementValue>;

const ALSO_WORKED_SHADE = 0.35;

/** Working sets on one muscle that turn it fully pink during a workout. */
const FULL_SHADE_SETS = 8;

/** Shades main muscles fully and the ones worked along the way faintly. */
export function engagementShades({ primaryMuscles = [], secondaryMuscles = [] }: MaybeEngagement): MuscleShades {
    const shades: MuscleShades = {};

    for (const muscle of secondaryMuscles) shades[muscle] = ALSO_WORKED_SHADE;
    for (const muscle of primaryMuscles) shades[muscle] = 1;

    return shades;
}

/** Shades each muscle by the working sets logged on it so far, so the body fills in as a workout goes on. */
export function sessionShades(exercises: SessionExercise[]): MuscleShades {
    const shades: MuscleShades = {};
    const add = ({ muscles = [], sets }: { muscles?: MuscleGroup[]; sets: number }): void => {
        for (const muscle of muscles) shades[muscle] = Math.min(1, (shades[muscle] ?? 0) + sets / FULL_SHADE_SETS);
    };

    for (const exercise of exercises) {
        const sets = workingSetCount(exercise);
        if (sets === 0) continue;

        const { primaryMuscles, secondaryMuscles }: MaybeEngagement = exercise.exercise;
        add({ muscles: primaryMuscles, sets });
        add({ muscles: secondaryMuscles, sets: sets * MUSCLE_ENGAGEMENT_WEIGHT[MuscleEngagement.Secondary] });
    }

    return shades;
}

/** The side of the body that shows more of the shaded work; the front when neither does. */
export function busiestView(shades: MuscleShades): BodyViewName {
    return viewWeight({ shades, view: 'back' }) > viewWeight({ shades, view: 'front' }) ? 'back' : 'front';
}

/** Muscles in plain words, e.g. "chest, shoulders and triceps"; empty when there are none. */
export function muscleSentence(muscles: MuscleGroup[]): string {
    const names = [...new Set(orderMuscles(muscles).map((muscle) => plainName(muscle).toLowerCase()))];

    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function plainName(muscle: MuscleGroup): string {
    const [part] = MUSCLE_BODY_PARTS[muscle];

    return part === undefined ? MUSCLE_META[muscle].label : bodyPartLabel(part);
}

function viewWeight({ shades, view }: { shades: MuscleShades; view: BodyViewName }): number {
    return Object.values(MuscleGroup)
        .filter((muscle) => MUSCLE_BODY_PARTS[muscle].some((part) => part in BODY_VIEWS[view].parts))
        .reduce((total, muscle) => total + (shades[muscle] ?? 0), 0);
}
