import { NavLink } from 'react-router-dom';
import { appNavItems } from '@/lib/nav';

/** Thumb-reachable primary destinations, floating clear of the device's home indicator. */
export function AppBottomNav(): JSX.Element {
    return (
        <>
            <div className="fade-under-nav" aria-hidden />
            <nav
                aria-label="Mobile navigation"
                className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid h-16 grid-cols-5 rounded-full bg-nav p-[0.4375rem] shadow-float md:hidden"
            >
                {appNavItems().map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className="flex min-w-0 items-center justify-center rounded-full text-[clamp(0.75rem,3.85vw,0.9375rem)] font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-nav-active aria-[current=page]:font-bold aria-[current=page]:text-foreground"
                    >
                        {item.label}
                    </NavLink>
                ))}
            </nav>
        </>
    );
}
