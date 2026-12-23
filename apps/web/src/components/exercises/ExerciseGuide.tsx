import { ExternalLink } from 'lucide-react';
import type { ExerciseDetail } from '@/models/exercise';

/** A quick reference that shows only authored guide sections and their attachments. */
export function ExerciseGuide({ exercise }: { exercise: ExerciseDetail }): JSX.Element {
    const sections = [
        { heading: 'Setup', body: exercise.guideSetup },
        { heading: 'Execution', body: exercise.guideExecution },
        { heading: 'Cues', body: exercise.guideCues },
        { heading: 'Common mistakes', body: exercise.guideMistakes },
    ].filter((section) => section.body?.trim());
    if (!sections.length && !exercise.images.length && !exercise.links.length)
        return (
            <div className="surface px-6 py-10 text-center">
                <h2 className="text-2xl">No guide yet</h2>
                <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
                    {exercise.isCatalog
                        ? 'There aren’t any technique notes for this exercise yet.'
                        : 'Choose Edit guide to add your setup, helpful cues, and a reference for your next session.'}
                </p>
            </div>
        );
    return (
        <div className="space-y-6">
            {exercise.images.length > 0 && (
                <section aria-label="Movement references">
                    {/* One image gets the column to itself, capped so it doesn't balloon on a wide
                        screen; several share a two-up grid. Either way the image keeps its own
                        aspect ratio rather than being letterboxed into a fixed box. */}
                    <div
                        className={exercise.images.length === 1 ? 'max-w-3xl' : 'grid grid-cols-1 gap-4 sm:grid-cols-2'}
                    >
                        {exercise.images.map((image) => (
                            <figure key={image.id}>
                                <a
                                    href={image.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block overflow-hidden rounded-2xl bg-card focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <img
                                        src={image.url}
                                        alt={image.caption || `${exercise.name} reference`}
                                        loading="lazy"
                                        className="block h-auto w-full"
                                    />
                                </a>
                                {image.caption && (
                                    <figcaption className="mt-2 px-1 text-sm text-muted-foreground">
                                        {image.caption}
                                    </figcaption>
                                )}
                            </figure>
                        ))}
                    </div>
                </section>
            )}
            {sections.length > 0 && (
                <div className="surface space-y-7 p-6 md:p-8">
                    {sections.map(({ heading, body }) => (
                        <section key={heading}>
                            <h2 className="text-2xl">{heading}</h2>
                            <p className="mt-2 max-w-[62ch] whitespace-pre-line text-lg leading-relaxed">{body}</p>
                        </section>
                    ))}
                </div>
            )}
            {exercise.links.length > 0 && (
                <section>
                    <h2 className="mb-3 text-2xl">See it in action</h2>
                    <ul className="space-y-2">
                        {exercise.links.map((link) => (
                            <li key={link.id}>
                                <a
                                    href={safeWebUrl(link.url)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex min-h-14 items-center gap-3 rounded-full bg-quiet px-6 py-3 font-medium hover:bg-track focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <ExternalLink className="h-5 w-5 shrink-0" aria-hidden />
                                    <span className="min-w-0 flex-1 break-words">{link.label || link.url}</span>
                                    <span className="sr-only"> (opens in a new tab)</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}

function safeWebUrl(value: string): string | undefined {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? value : undefined;
    } catch {
        return undefined;
    }
}
