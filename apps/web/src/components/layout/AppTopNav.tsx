import { Link, NavLink } from 'react-router-dom';
import { UserMenu } from '@/components/layout/UserMenu';
import { Brand } from '@/components/layout/Brand';
import { APP_NAME } from '@/constants';
import { appNavItems } from '@/lib/nav';

/** The desktop header. On a phone the tab bar does this job and the screen is left to the content. */
export function AppTopNav(): JSX.Element {
    return (
        <header className="sticky top-0 z-30 hidden shrink-0 bg-background/90 backdrop-blur-md md:block">
            <div className="mx-auto flex max-w-[88rem] items-center justify-between gap-4 px-8 py-4">
                <Link
                    to="/today"
                    aria-label={`${APP_NAME} home`}
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <Brand />
                </Link>
                <nav aria-label="Primary navigation" className="flex rounded-full bg-nav p-1.5 shadow-float">
                    {appNavItems().map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className="flex h-11 items-center rounded-full px-3.5 font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-nav-active aria-[current=page]:font-bold aria-[current=page]:text-foreground lg:px-5"
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </nav>
                <UserMenu />
            </div>
        </header>
    );
}
