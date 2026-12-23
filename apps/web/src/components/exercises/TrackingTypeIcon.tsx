import { cn } from '@/lib/utils';
import { TRACKING_TYPE_META, type TrackingType } from '@/models/exercise';

type TrackingTypeIconProps = {
    type: TrackingType;
    /** Sizing and shape of the tile; defaults to a 36px circle. */
    className?: string;
    iconClassName?: string;
    /** True where a visible label already names the tracking type, so it is not announced twice. */
    decorative?: boolean;
};

/** How an exercise is tracked, as one icon every surface shares. */
export function TrackingTypeIcon({
    type,
    className,
    iconClassName,
    decorative = false,
}: TrackingTypeIconProps): JSX.Element {
    const { icon: Icon, label } = TRACKING_TYPE_META[type];

    return (
        <span
            className={cn('grid h-9 w-9 place-items-center rounded-full bg-secondary text-foreground', className)}
            {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
        >
            <Icon className={cn('h-4 w-4', iconClassName)} aria-hidden />
        </span>
    );
}
