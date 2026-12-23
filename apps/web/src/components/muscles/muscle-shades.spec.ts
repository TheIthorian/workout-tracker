import { describe, expect, it } from 'vitest';
import { calloutsFor } from './CalloutBody';
import { busiestView, engagementShades, muscleSentence, sessionShades } from './muscle-shades';
import { TrackingType } from '@/models/exercise';
import { MuscleGroup } from '@/models/muscle';
import type { SessionExercise, SessionSet } from '@/models/session';

describe('engagementShades', () => {
    it('shades a main muscle fully even when it is also tagged as assisting', () => {
        const shades = engagementShades({
            primaryMuscles: [MuscleGroup.Chest],
            secondaryMuscles: [MuscleGroup.Chest, MuscleGroup.Triceps],
        });

        expect(shades[MuscleGroup.Chest]).toBe(1);
        expect(shades[MuscleGroup.Triceps]).toBeLessThan(1);
    });

    it('shades nothing when the API predates the muscle lists', () => {
        expect(engagementShades({})).toEqual({});
    });
});

describe('sessionShades', () => {
    it('ignores warm-ups and gives an assisting muscle half the credit', () => {
        const shades = sessionShades([buildExercise({ working: 2, warmups: 3 })]);

        expect(shades[MuscleGroup.Chest]).toBeGreaterThan(0);
        expect(shades[MuscleGroup.Triceps]).toBe((shades[MuscleGroup.Chest] ?? 0) / 2);
    });

    it('stays empty until a working set is logged', () => {
        expect(sessionShades([buildExercise({ working: 0, warmups: 2 })])).toEqual({});
    });

    it('never goes past fully shaded', () => {
        expect(sessionShades([buildExercise({ working: 40, warmups: 0 })])[MuscleGroup.Chest]).toBe(1);
    });
});

describe('busiestView', () => {
    it('turns the body round for back work and faces front when there is nothing to show', () => {
        expect(busiestView({ [MuscleGroup.Lats]: 1 })).toBe('back');
        expect(busiestView({ [MuscleGroup.Chest]: 1 })).toBe('front');
        expect(busiestView({})).toBe('front');
    });
});

describe('muscleSentence', () => {
    it('names muscles head to toe, and heads of the shoulder once', () => {
        expect(muscleSentence([MuscleGroup.Triceps, MuscleGroup.SideDelts, MuscleGroup.FrontDelts])).toBe(
            'shoulders and triceps',
        );
        expect(muscleSentence([])).toBe('');
    });
});

describe('calloutsFor', () => {
    it('labels only muscles drawn on that side', () => {
        const callouts = calloutsFor({ view: 'back', muscles: [MuscleGroup.Chest, MuscleGroup.Glutes] });

        expect(callouts.map((callout) => callout.label)).toEqual(['Glutes']);
    });

    it('spreads labels whose muscles sit side by side', () => {
        const ys = calloutsFor({
            view: 'front',
            muscles: [MuscleGroup.Chest, MuscleGroup.FrontDelts, MuscleGroup.Biceps, MuscleGroup.Triceps],
        }).map((callout) => callout.y);

        expect(ys).toHaveLength(4);
        ys.slice(1).forEach((y, index) => expect(y - ys[index]).toBeGreaterThanOrEqual(100));
    });
});

function buildExercise({ working, warmups }: { working: number; warmups: number }): SessionExercise {
    const set = (index: number, isWarmup: boolean): SessionSet => ({
        id: `set-${index}`,
        setIndex: index,
        completedAt: '2026-01-01T10:00:00.000Z',
        isWarmup,
        rpe: null,
        weightKg: 60,
        reps: 8,
        durationSeconds: null,
        distanceM: null,
    });

    return {
        id: 'session-exercise-1',
        position: 1,
        source: 'from_routine',
        trackingType: TrackingType.WeightReps,
        targetSets: 3,
        restSeconds: 90,
        notes: null,
        skippedAt: null,
        targetReps: 8,
        targetWeightKg: 60,
        targetDurationSeconds: null,
        targetDistanceM: null,
        exercise: {
            id: 'exercise-1',
            name: 'Bench press',
            isCatalog: true,
            equipment: [],
            primaryMuscles: [MuscleGroup.Chest],
            secondaryMuscles: [MuscleGroup.Triceps],
            archivedAt: null,
        },
        sets: [
            ...Array.from({ length: warmups }, (_, index) => set(index + 1, true)),
            ...Array.from({ length: working }, (_, index) => set(warmups + index + 1, false)),
        ],
    };
}
