import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '@/components/layout/Brand';
import { APP_NAME } from '@/constants';

/** The shared frame for signing in and creating an account: a headline, and the form on a sheet under it. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }): JSX.Element {
    return (
        <div className="safe-area-pt flex min-h-dvh flex-col md:mx-auto md:max-w-6xl md:px-10 md:pb-10">
            <header className="px-6 pt-6 md:px-0">
                <Link
                    to="/"
                    aria-label={`${APP_NAME} home`}
                    className="inline-block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <Brand />
                </Link>
            </header>
            <main className="flex flex-1 flex-col md:grid md:grid-cols-2 md:items-center md:gap-16">
                <h1 className="px-6 pb-9 pt-12 text-[clamp(3rem,15vw,3.75rem)] leading-[0.95] md:p-0 md:text-[clamp(4rem,7vw,6rem)]">
                    {title}
                </h1>
                <div className="flex-1 rounded-t-2xl bg-card px-6 pb-10 pt-8 text-card-foreground md:flex-none md:rounded-2xl md:p-10">
                    {children}
                </div>
            </main>
        </div>
    );
}
