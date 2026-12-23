import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { StepperField } from '@/components/common/StepperField';
import { RpeHint } from '@/components/sessions/RpeHint';
import { Button } from '@/components/ui/button';
import { NextEffortSource, TrackingType, type ExerciseSuggestion } from '@/models/exercise';
import { formatSessionClock, type LogSetRequest, type SessionExercise, type SessionSet } from '@/models/session';

type SetLogFormProps = {
    exercise: SessionExercise;
    previousSet: SessionSet | null;
    /** What to fill in when the user asks for a suggestion; null while it is still loading. */
    suggestion: ExerciseSuggestion | null;
    isPending: boolean;
    onLog: (data: LogSetRequest) => void;
    onApplySuggestion: (suggestion: ExerciseSuggestion) => void;
};

const WEIGHT_STEP_KG = 2.5;
const DURATION_STEP_SECONDS = 5;
const CARDIO_TIME_STEP_SECONDS = 30;
const DISTANCE_STEP_M = 100;
const RPE_STEP = 0.5;
// Most sets land between 6 and 8, so an empty field jumps straight to the nearer end.
const RPE_EMPTY_DEFAULTS = { increase: 8, decrease: 6 };

/** The one-tap logging form, with only the fields valid for the exercise's tracking type. */
export function SetLogForm({
    exercise,
    previousSet,
    suggestion,
    isPending,
    onLog,
    onApplySuggestion,
}: SetLogFormProps): JSX.Element {
    const [weightKg, setWeightKg] = useState(previousSet?.weightKg ?? exercise.targetWeightKg);
    const [reps, setReps] = useState(previousSet?.reps ?? exercise.targetReps);
    const [durationSeconds, setDurationSeconds] = useState(
        previousSet?.durationSeconds ?? exercise.targetDurationSeconds,
    );
    const [distanceM, setDistanceM] = useState(previousSet?.distanceM ?? exercise.targetDistanceM);
    const [isWarmup, setWarmup] = useState(false);
    const [rpe, setRpe] = useState(previousSet?.rpe ?? null);

    useEffect(() => {
        setWeightKg(previousSet?.weightKg ?? exercise.targetWeightKg);
        setReps(previousSet?.reps ?? exercise.targetReps);
        setDurationSeconds(previousSet?.durationSeconds ?? exercise.targetDurationSeconds);
        setDistanceM(previousSet?.distanceM ?? exercise.targetDistanceM);
        setWarmup(false);
        setRpe(previousSet?.rpe ?? null);
    }, [
        exercise.id,
        exercise.targetDistanceM,
        exercise.targetDurationSeconds,
        exercise.targetReps,
        exercise.targetWeightKg,
        previousSet?.distanceM,
        previousSet?.durationSeconds,
        previousSet?.reps,
        previousSet?.rpe,
        previousSet?.weightKg,
    ]);

    const applySuggestion = (): void => {
        if (suggestion === null) return;

        if (exercise.trackingType === TrackingType.WeightReps) {
            setWeightKg(suggestion.weightKg);
            setReps(suggestion.reps);
        }
        if (exercise.trackingType === TrackingType.Duration) setDurationSeconds(suggestion.durationSeconds);
        if (exercise.trackingType === TrackingType.DistanceTime) {
            setDistanceM(suggestion.distanceM);
            setDurationSeconds(suggestion.durationSeconds);
        }

        onApplySuggestion(suggestion);
    };

    const log = (): void => {
        const data: LogSetRequest = { isWarmup, rpe };
        if (exercise.trackingType === TrackingType.WeightReps) {
            data.reps = reps;
            data.weightKg = weightKg;
        }
        if (exercise.trackingType === TrackingType.Duration) data.durationSeconds = durationSeconds;
        if (exercise.trackingType === TrackingType.DistanceTime) {
            data.distanceM = distanceM;
            data.durationSeconds = durationSeconds;
        }
        onLog(data);
    };

    // A baseline answer carries advice but no numbers, and the card already shows that advice.
    const canSuggest = suggestion === null || suggestion.source !== NextEffortSource.Baseline;

    const valid =
        exercise.trackingType === TrackingType.WeightReps
            ? reps !== null
            : exercise.trackingType === TrackingType.Duration
              ? durationSeconds !== null
              : distanceM !== null && durationSeconds !== null;

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {exercise.trackingType === TrackingType.WeightReps && (
                    <StepperField label="Weight (kg)" value={weightKg} onChange={setWeightKg} step={WEIGHT_STEP_KG} />
                )}
                {exercise.trackingType === TrackingType.WeightReps && (
                    <StepperField label="Reps" value={reps} onChange={setReps} step={1} required />
                )}
                {exercise.trackingType === TrackingType.DistanceTime && (
                    <StepperField
                        label="Distance (m)"
                        value={distanceM}
                        onChange={setDistanceM}
                        step={DISTANCE_STEP_M}
                        required
                    />
                )}
                {exercise.trackingType !== TrackingType.WeightReps && (
                    <StepperField
                        label="Time"
                        value={durationSeconds}
                        onChange={setDurationSeconds}
                        step={
                            exercise.trackingType === TrackingType.Duration
                                ? DURATION_STEP_SECONDS
                                : CARDIO_TIME_STEP_SECONDS
                        }
                        format={formatSessionClock}
                        required
                    />
                )}
                <StepperField
                    label="RPE"
                    value={rpe}
                    onChange={setRpe}
                    step={RPE_STEP}
                    emptyDefaults={RPE_EMPTY_DEFAULTS}
                    max={10}
                    hint={<RpeHint />}
                />
            </div>
            <Button onClick={log} disabled={!valid || isPending} size="lg" className="w-full">
                {isPending ? 'Logging…' : isWarmup ? 'Log warm-up' : 'Log set'}
            </Button>
            <div className="flex flex-wrap gap-2">
                {canSuggest && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={applySuggestion}
                        disabled={suggestion === null}
                    >
                        <Sparkles aria-hidden />
                        Use suggestion
                    </Button>
                )}
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-pressed={isWarmup}
                    className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    onClick={() => setWarmup((current) => !current)}
                >
                    Warm-up set
                </Button>
            </div>
        </div>
    );
}
