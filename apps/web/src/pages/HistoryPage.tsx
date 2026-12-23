import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { MuscleHeatmap } from '@/components/muscles/MuscleHeatmap';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useSessions } from '@/hooks/use-sessions';
import { formatDate } from '@/lib/date-format';
import type { SessionSummary } from '@/models/session';

/** What has been trained lately, then every finished workout. Each one opens to its full set details. */
export default function HistoryPage(): JSX.Element {
    const { workspaceId } = useWorkspace();
    const navigate = useNavigate();
    const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useSessions({
        workspaceId,
    });
    const sessions = (data?.pages.flatMap((page) => page.data) ?? []).filter((session) => session.completedAt !== null);

    return (
        <div className="page-shell">
            <MuscleHeatmap workspaceId={workspaceId} />
            <section className="mt-10" aria-labelledby="workouts-heading">
                <h2 id="workouts-heading" className="mb-4 text-[1.75rem] leading-none">
                    Workouts
                </h2>
                {isLoading ? (
                    <LoadingState label="Loading workouts…" />
                ) : isError ? (
                    <EmptyState
                        title="Your workouts couldn’t load"
                        description="Check your connection and try again."
                        actionLabel="Try again"
                        onAction={() => void refetch()}
                    />
                ) : sessions.length === 0 ? (
                    <EmptyState
                        title="No workouts yet"
                        description="Finish a workout and it will appear here."
                        actionLabel="Start a workout"
                        onAction={() => navigate('/today')}
                    />
                ) : (
                    <>
                        <ul className="surface p-3">
                            {sessions.map((session) => (
                                <li key={session.id}>
                                    <WorkoutRow session={session} />
                                </li>
                            ))}
                        </ul>
                        {hasNextPage && (
                            <div className="mt-4 text-center">
                                <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                                    {isFetchingNextPage ? 'Loading…' : 'Load more'}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </section>
        </div>
    );
}

function WorkoutRow({ session }: { session: SessionSummary }): JSX.Element {
    return (
        <Link
            to={`/sessions/${session.id}`}
            className="press flex min-h-[4.5rem] items-center gap-4 rounded-xl px-3 py-2 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <span
                aria-hidden
                className="grid h-[3.125rem] w-[3.125rem] shrink-0 place-items-center rounded-full bg-secondary text-xl font-bold tabular-nums"
            >
                {new Date(session.startedAt).getDate()}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold leading-tight">{session.name}</span>
                <span className="block text-sm text-muted-foreground">{formatDate(session.startedAt)}</span>
            </span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {session.setCount} {session.setCount === 1 ? 'set' : 'sets'}
            </span>
        </Link>
    );
}
