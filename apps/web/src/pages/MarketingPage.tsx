import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { StepperField } from '@/components/common/StepperField';
import { Brand } from '@/components/layout/Brand';
import { BodyFigure, type MuscleShades } from '@/components/muscles/BodyFigure';
import { CalloutBody } from '@/components/muscles/CalloutBody';
import { busiestView, engagementShades } from '@/components/muscles/muscle-shades';
import { REST_EXTEND_SECONDS, RestBar } from '@/components/sessions/RestTimer';
import { Button } from '@/components/ui/button';
import { MuscleGroup, type MuscleEngagementValue } from '@/models/muscle';

/** What a signed-out visitor sees first: the app's own pieces, working, rather than pictures of them. */
export default function MarketingPage(): JSX.Element {
    return (
        <div className="safe-area-pt mx-auto w-full max-w-[1240px] px-5 pb-16 md:px-10">
            <header className="flex items-center justify-between gap-4 py-5 md:py-7">
                <Brand />
                <Button asChild variant="outline">
                    <Link to="/login">Sign in</Link>
                </Button>
            </header>
            <main className="space-y-24 md:space-y-40">
                <Hero />
                <LogDemo />
                <GuideSection />
                <AssistantSection />
                <section className="pb-6">
                    <h2 className="text-5xl leading-none md:text-7xl">Start with today’s workout</h2>
                    <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
                        <Link to="/register">Create your account</Link>
                    </Button>
                </section>
            </main>
        </div>
    );
}

enum Split {
    Push = 'push',
    Pull = 'pull',
    Legs = 'legs',
}

const SPLIT_LABEL: Record<Split, string> = { [Split.Push]: 'Push', [Split.Pull]: 'Pull', [Split.Legs]: 'Legs' };

/** What the demo suggests after each kind of day, and the reason given for it. */
const NEXT_UP: Record<Split, { next: Split; why: string }> = {
    [Split.Push]: { next: Split.Pull, why: 'Your back and biceps sat that one out.' },
    [Split.Pull]: { next: Split.Legs, why: 'Your legs have rested longest.' },
    [Split.Legs]: { next: Split.Push, why: 'Your chest, shoulders and triceps are fresh.' },
};

const SPLIT_MUSCLES: Record<Split, MuscleEngagementValue> = {
    [Split.Push]: {
        primaryMuscles: [MuscleGroup.Chest, MuscleGroup.FrontDelts, MuscleGroup.Triceps],
        secondaryMuscles: [MuscleGroup.Abs],
    },
    [Split.Pull]: {
        primaryMuscles: [MuscleGroup.Lats, MuscleGroup.UpperBack, MuscleGroup.Traps],
        secondaryMuscles: [MuscleGroup.Biceps, MuscleGroup.RearDelts, MuscleGroup.Forearms],
    },
    [Split.Legs]: {
        primaryMuscles: [MuscleGroup.Quads, MuscleGroup.Calves],
        secondaryMuscles: [MuscleGroup.Glutes, MuscleGroup.Hamstrings, MuscleGroup.Adductors],
    },
};

function Hero(): JSX.Element {
    const [last, setLast] = useState(Split.Push);
    const { next, why } = NEXT_UP[last];
    const muscles = SPLIT_MUSCLES[next];
    const shades = engagementShades(muscles);

    return (
        <section className="grid grid-cols-1 items-center gap-10 pt-6 md:grid-cols-2 md:pt-10">
            <div>
                <h1 className="text-[clamp(3.5rem,7vw,6.25rem)] leading-[0.92]">Train what’s rested</h1>
                <p className="mt-6 max-w-md text-xl leading-snug text-muted-foreground">
                    See which muscles are ready, start the right workout, and log every set in a tap or two.
                </p>
                <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
                    <Link to="/register">Create your account</Link>
                </Button>
            </div>
            <div className="mx-auto w-full max-w-lg">
                <h2 className="text-2xl">What did you train last?</h2>
                <SegmentedControl<Split>
                    label="What did you train last?"
                    className="mt-3"
                    value={last}
                    onChange={setLast}
                    options={Object.values(Split).map((split) => ({ value: split, label: SPLIT_LABEL[split] }))}
                />
                <CalloutBody
                    view={busiestView(shades)}
                    shades={shades}
                    muscles={muscles.primaryMuscles}
                    label={`The muscles a ${SPLIT_LABEL[next].toLowerCase()} workout works`}
                    className="mt-6 max-h-[30rem]"
                />
                <p className="mt-5 text-center text-xl" aria-live="polite">
                    <strong>Next up: {SPLIT_LABEL[next]}.</strong> {why}
                </p>
            </div>
        </section>
    );
}

const DEMO_REST_SECONDS = 90;

function LogDemo(): JSX.Element {
    const [weightKg, setWeightKg] = useState<number | null>(60);
    const [reps, setReps] = useState<number | null>(8);
    const [sets, setSets] = useState<string[]>([]);
    const [rest, setRest] = useState<{ remaining: number; total: number } | null>(null);
    const isResting = rest !== null;

    useEffect(() => {
        if (!isResting) return;
        const interval = window.setInterval(
            () =>
                setRest((current) =>
                    current === null || current.remaining <= 1
                        ? null
                        : { ...current, remaining: current.remaining - 1 },
                ),
            1_000,
        );
        return () => window.clearInterval(interval);
    }, [isResting]);

    const log = (): void => {
        setSets((current) => [...current, `${weightKg ?? 0} kg × ${reps ?? 0}`].slice(-3));
        setRest({ remaining: DEMO_REST_SECONDS, total: DEMO_REST_SECONDS });
    };

    return (
        <section className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-20">
            <div>
                <h2 className="text-5xl leading-none md:text-6xl">Log a set, get back under the bar</h2>
                <p className="mt-5 max-w-md text-xl leading-snug text-muted-foreground">
                    Big buttons, last time’s numbers already filled in, and a rest timer that starts itself. Try it.
                </p>
            </div>
            <div>
                <div className="surface space-y-4 p-6 md:p-8">
                    <h3 className="text-[1.75rem] leading-none">Bench press</h3>
                    {sets.length > 0 && (
                        <ul className="text-muted-foreground" aria-label="Sets logged">
                            {sets.map((set, index) => (
                                <li key={index} className="py-1 font-semibold tabular-nums">
                                    {set}
                                </li>
                            ))}
                        </ul>
                    )}
                    <StepperField label="Weight (kg)" value={weightKg} onChange={setWeightKg} step={2.5} />
                    <StepperField label="Reps" value={reps} onChange={setReps} step={1} />
                    <Button size="lg" className="w-full" onClick={log} disabled={reps === null}>
                        Log set
                    </Button>
                </div>
                <div className="mt-4 h-[4.5rem]">
                    {rest !== null && (
                        <RestBar
                            remainingSeconds={rest.remaining}
                            progress={1 - rest.remaining / rest.total}
                            onExtend={() =>
                                setRest({
                                    remaining: rest.remaining + REST_EXTEND_SECONDS,
                                    total: rest.total + REST_EXTEND_SECONDS,
                                })
                            }
                            onSkip={() => setRest(null)}
                        />
                    )}
                </div>
            </div>
        </section>
    );
}

const SQUAT_SHADES: MuscleShades = engagementShades({
    primaryMuscles: [MuscleGroup.Quads, MuscleGroup.Glutes],
    secondaryMuscles: [MuscleGroup.Hamstrings, MuscleGroup.LowerBack, MuscleGroup.Adductors, MuscleGroup.Abs],
});

function GuideSection(): JSX.Element {
    return (
        <section className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-20">
            <div className="md:order-2">
                <h2 className="text-5xl leading-none md:text-6xl">Forgot how it goes? Read it mid-rest</h2>
                <p className="mt-5 max-w-md text-xl leading-snug text-muted-foreground">
                    Setup, cues and common mistakes open over your workout, so you never lose your place. Add your own
                    exercises and write the notes that work for you.
                </p>
            </div>
            <div className="surface p-6 md:p-8">
                <h3 className="text-[1.75rem] leading-none">Back squat</h3>
                <div
                    className="mt-6 flex justify-center gap-8"
                    role="img"
                    aria-label="Back squats mainly work the quads and glutes"
                >
                    <BodyFigure view="front" shades={SQUAT_SHADES} className="h-60 w-auto" />
                    <BodyFigure view="back" shades={SQUAT_SHADES} className="h-60 w-auto" />
                </div>
                <h4 className="mt-6 text-xl">Cues</h4>
                <p className="mt-1 text-lg leading-relaxed">
                    Brace before you descend. Knees follow your toes. Drive the floor away.
                </p>
            </div>
        </section>
    );
}

function AssistantSection(): JSX.Element {
    return (
        <section className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-20">
            <div>
                <h2 className="text-5xl leading-none md:text-6xl">Plan it with Claude</h2>
                <p className="mt-5 max-w-md text-xl leading-snug text-muted-foreground">
                    Connect Claude, or any assistant that speaks MCP, and ask it to build a routine or log a set for
                    you. You approve the connection, and can end it whenever you like.
                </p>
            </div>
            <div className="space-y-3 text-lg leading-snug">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-6 py-4 text-primary-foreground">
                    Build me a pull day I can do with just dumbbells.
                </p>
                <p className="w-fit max-w-[85%] rounded-2xl bg-card px-6 py-4 text-card-foreground">
                    Done. Pull day has dumbbell rows, rear delt raises and curls, three sets of each. It’s in your
                    routines now.
                </p>
            </div>
        </section>
    );
}
