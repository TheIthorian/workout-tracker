import { cn } from '@/lib/utils';

/** A small set of choices on one track, with the chosen one raised. */
export function SegmentedControl<T extends string | number>({
    label,
    options,
    value,
    onChange,
    className,
}: {
    label: string;
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
}): JSX.Element {
    return (
        <div
            role="group"
            aria-label={label}
            className={cn('scrollbar-none flex overflow-x-auto rounded-full bg-track p-1', className)}
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={option.value === value}
                    onClick={() => onChange(option.value)}
                    className="min-h-11 shrink-0 grow whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:bg-segment aria-pressed:font-bold"
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}
