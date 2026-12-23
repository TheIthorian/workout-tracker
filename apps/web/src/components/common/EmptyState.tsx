import { Button } from '@/components/ui/button';

interface EmptyStateProps {
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
}

/** An inviting next step when there is no content yet. */
export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps): JSX.Element {
    return (
        <div className="surface px-6 py-10 text-center">
            <h3 className="text-2xl leading-tight">{title}</h3>
            <p className="mx-auto mt-2 max-w-sm text-muted-foreground">{description}</p>
            {actionLabel && onAction && (
                <Button className="mt-6" onClick={onAction}>
                    {actionLabel}
                </Button>
            )}
        </div>
    );
}
