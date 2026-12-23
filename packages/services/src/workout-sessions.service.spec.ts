import { randomUUID } from 'node:crypto';
import { type Db } from '@app/db';
import { startTestDatabase } from '@app/db/testing';
import { DEFAULT_REST_SECONDS, Equipment, MuscleGroup } from '@app/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ExercisesService } from './exercises.service.js';
import { seedCatalogExercise, seedUser, seedWorkspace } from './testing.js';
import { WorkoutSessionsService } from './workout-sessions.service.js';
import { RoutineRecommendationsService } from './routine-recommendations.service.js';
import { WorkspaceMembershipService } from './workspace-membership.service.js';

let database: Awaited<ReturnType<typeof startTestDatabase>>;
let db: Db;
let sessions: WorkoutSessionsService;
let exercises: ExercisesService;

let userId: string;
let workspaceId: string;
let outsiderId: string;
let otherWorkspaceId: string;

beforeAll(async () => {
    database = await startTestDatabase();
    db = database.db;
    const membership = new WorkspaceMembershipService({ db });
    sessions = new WorkoutSessionsService({
        db,
        membership,
        recommendations: new RoutineRecommendationsService({ db }),
    });
    exercises = new ExercisesService({ db, membership, recommendations: new RoutineRecommendationsService({ db }) });

    userId = await seedUser(db, 'Member');
    workspaceId = await seedWorkspace(db, userId);
    outsiderId = await seedUser(db, 'Outsider');
    otherWorkspaceId = await seedWorkspace(db, outsiderId);
});

afterAll(async () => {
    await database?.stop();
});

describe('session exercise equipment', () => {
    it("carries each exercise's equipment, empty for a bodyweight movement", async () => {
        const benchId = await seedCatalogExercise(db, {
            slug: `catalog-${randomUUID()}`,
            equipment: [Equipment.Barbell, Equipment.Bench],
        });
        const plankId = await seedCatalogExercise(db, { slug: `catalog-${randomUUID()}`, equipment: [] });
        const session = await sessions.start({ userId, workspaceId });
        const sessionId = session.id;

        await sessions.addExercise({ userId, workspaceId, sessionId, exerciseId: benchId, targetSets: 3 });
        const detail = await sessions.addExercise({
            userId,
            workspaceId,
            sessionId,
            exerciseId: plankId,
            targetSets: 3,
        });

        expect(detail.exercises.map((exercise) => exercise.exercise.equipment)).toEqual([
            [Equipment.Barbell, Equipment.Bench],
            [],
        ]);

        await sessions.abandon({ userId, workspaceId, sessionId });
    });
});

describe('session exercise muscles', () => {
    it('carries what each exercise works, so a workout can be drawn as it is logged', async () => {
        const benchId = await seedCatalogExercise(db, {
            slug: `catalog-${randomUUID()}`,
            primaryMuscles: [MuscleGroup.Chest],
            secondaryMuscles: [MuscleGroup.Triceps],
        });
        const { id: sessionId } = await sessions.start({ userId, workspaceId });

        const detail = await sessions.addExercise({
            userId,
            workspaceId,
            sessionId,
            exerciseId: benchId,
            targetSets: 3,
        });

        expect(detail.exercises[0]?.exercise).toMatchObject({
            primaryMuscles: [MuscleGroup.Chest],
            secondaryMuscles: [MuscleGroup.Triceps],
        });

        await sessions.abandon({ userId, workspaceId, sessionId });
    });
});

describe('rest between sets', () => {
    it("resolves each session exercise's rest from the workspace's setting, then the slot, then the default", async () => {
        const preferredId = await seedCatalogExercise(db, { slug: `catalog-${randomUUID()}` });
        const plannedId = await seedCatalogExercise(db, { slug: `catalog-${randomUUID()}` });
        const defaultedId = await seedCatalogExercise(db, { slug: `catalog-${randomUUID()}` });
        await exercises.setPreferences({ userId, workspaceId, exerciseId: preferredId, restSeconds: 150 });
        const session = await sessions.start({ userId, workspaceId });
        const sessionId = session.id;
        await sessions.addExercise({
            userId,
            workspaceId,
            sessionId,
            exerciseId: preferredId,
            targetSets: 3,
            restSeconds: 60,
        });
        await sessions.addExercise({
            userId,
            workspaceId,
            sessionId,
            exerciseId: plannedId,
            targetSets: 3,
            restSeconds: 60,
        });
        const detail = await sessions.addExercise({
            userId,
            workspaceId,
            sessionId,
            exerciseId: defaultedId,
            targetSets: 3,
        });

        expect(detail.exercises.map((exercise) => exercise.restSeconds)).toEqual([150, 60, DEFAULT_REST_SECONDS]);

        await sessions.abandon({ userId, workspaceId, sessionId });
    });

    it("ignores another workspace's setting for the same catalog exercise", async () => {
        const sharedId = await seedCatalogExercise(db, { slug: `catalog-${randomUUID()}` });
        await exercises.setPreferences({ userId, workspaceId, exerciseId: sharedId, restSeconds: 200 });
        const theirs = await sessions.start({ userId: outsiderId, workspaceId: otherWorkspaceId });

        const detail = await sessions.addExercise({
            userId: outsiderId,
            workspaceId: otherWorkspaceId,
            sessionId: theirs.id,
            exerciseId: sharedId,
            targetSets: 3,
        });

        expect(detail.exercises[0]?.restSeconds).toBe(DEFAULT_REST_SECONDS);

        await sessions.abandon({ userId: outsiderId, workspaceId: otherWorkspaceId, sessionId: theirs.id });
    });
});
