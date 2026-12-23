import { APP_NAME } from '@/constants';

/** The mark and product name, shared by the app, account and marketing screens. */
export function Brand(): JSX.Element {
    return (
        <span className="inline-flex items-center gap-[0.6875rem]">
            <BrandMark className="h-9 w-9" />
            <span className="text-[1.75rem] font-bold leading-none tracking-[-0.02em]">{APP_NAME}</span>
        </span>
    );
}

/** A dumbbell. The same drawing as public/favicon.svg, and deliberately free of the product name. */
function BrandMark({ className }: { className?: string }): JSX.Element {
    return (
        <svg viewBox="6 6 52 52" className={className} aria-hidden>
            <g transform="rotate(-45 32 32) translate(32 32) scale(0.98) translate(-32 -32)">
                <rect x="18" y="28" width="28" height="8" className="fill-foreground" />
                <rect x="9" y="16" width="14" height="32" rx="5.5" className="fill-muscle" />
                <rect x="41" y="16" width="14" height="32" rx="5.5" className="fill-muscle" />
            </g>
        </svg>
    );
}
