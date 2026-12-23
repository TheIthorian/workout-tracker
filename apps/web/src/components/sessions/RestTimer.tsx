import { lastLoggedSet, restTimer } from '@app/domain';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatSessionClock, type SessionDetail } from '@/models/session';

/** How much one tap adds to a rest. */
export const REST_EXTEND_SECONDS = 30;

/**
 * A rest clock pinned over the page that counts from the last logged set's persisted timestamp, so it stays
 * correct through a reload or a backgrounded tab. Extending it is a local nudge for this rest only.
 */
export function RestTimer({ session }: { session: SessionDetail }): JSX.Element | null {
    const [now, setNow] = useState(() => new Date());
    const [isDismissed, setDismissed] = useState(false);
    const [extraSeconds, setExtraSeconds] = useState(0);
    const last = session.completedAt === null ? lastLoggedSet(session) : null;
    const plannedSeconds = last?.restSeconds ?? 0;
    const timer =
        last !== null && plannedSeconds > 0
            ? restTimer({ startedAt: last.completedAt, restSeconds: plannedSeconds + extraSeconds, now })
            : null;
    const startedAt = last?.completedAt;
    const isTimerFinished = timer?.isFinished ?? true;

    useEffect(() => {
        if (!startedAt || isTimerFinished || isDismissed) return;
        const interval = window.setInterval(() => setNow(new Date()), 1_000);
        return () => window.clearInterval(interval);
    }, [isDismissed, isTimerFinished, startedAt]);

    useEffect(() => {
        setDismissed(false);
        setExtraSeconds(0);
        setNow(new Date());
    }, [startedAt]);

    if (!timer || timer.isFinished || isDismissed) return null;

    const total = plannedSeconds + extraSeconds;
    const progress = total === 0 ? 0 : Math.max(0, Math.min(1, 1 - timer.remainingSeconds / total));

    return (
        <RestBar
            remainingSeconds={timer.remainingSeconds}
            progress={progress}
            onExtend={() => setExtraSeconds((current) => current + REST_EXTEND_SECONDS)}
            onSkip={() => setDismissed(true)}
            className="fixed inset-x-3 bottom-[calc(5.375rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl md:bottom-6"
        />
    );
}

/** The rest clock itself: a solid bar that fills as the rest runs out, unlike anything else on the page. */
export function RestBar({
    remainingSeconds,
    progress,
    onExtend,
    onSkip,
    className,
}: {
    remainingSeconds: number;
    /** How much of the rest has passed, 0 to 1. */
    progress: number;
    onExtend: () => void;
    onSkip: () => void;
    className?: string;
}): JSX.Element {
    return (
        <div
            role="timer"
            aria-label="Rest"
            className={cn(
                'relative h-[4.5rem] overflow-hidden rounded-full bg-timer text-timer-foreground shadow-float',
                className,
            )}
        >
            <div
                aria-hidden
                className="absolute inset-y-0 left-0 bg-timer-fill transition-[width] duration-1000 ease-linear"
                style={{ width: `${progress * 100}%` }}
            />
            <div className="relative flex h-full items-center gap-3 pl-6 pr-2.5">
                <span className="text-lg font-medium">Rest</span>
                <time className="flex-1 text-[2.125rem] font-bold leading-none tabular-nums">
                    {formatSessionClock(remainingSeconds)}
                </time>
                <Button
                    className="h-[3.25rem] bg-timer-control/20 px-4 text-timer-foreground hover:bg-timer-control/30"
                    aria-label={`Add ${REST_EXTEND_SECONDS} seconds to rest timer`}
                    onClick={onExtend}
                >
                    +{REST_EXTEND_SECONDS} s
                </Button>
                <Button
                    className="h-[3.25rem] bg-timer-control px-5 text-timer-control-foreground hover:bg-timer-control/90"
                    aria-label="Skip rest timer"
                    onClick={onSkip}
                >
                    Skip
                </Button>
            </div>
        </div>
    );
}
