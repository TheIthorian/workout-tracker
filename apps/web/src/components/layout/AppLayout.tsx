import { Navigate, Outlet } from 'react-router-dom';
import { AppBottomNav } from '@/components/layout/AppBottomNav';
import { AppTopNav } from '@/components/layout/AppTopNav';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import NotFoundError from '@/pages/NotFoundError';
import { OnboardingStage } from '@/models/equipment';

/** The signed-in shell for every app route: header, content outlet, mobile tab bar. */
export function AppLayout(): JSX.Element {
    const { currentWorkspace, isLoading } = useWorkspace();
    if (!isLoading && !currentWorkspace) return <NotFoundError />;
    if (currentWorkspace?.onboardingStage === OnboardingStage.Equipment) return <Navigate to="/welcome" replace />;

    return (
        <div className="safe-area-pt flex min-h-dvh flex-col bg-background">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-card focus:px-6 focus:py-4"
            >
                Skip to content
            </a>
            <AppTopNav />
            <main id="main-content" className="flex min-w-0 flex-1 flex-col pb-28 md:pb-10">
                <Outlet />
            </main>
            <AppBottomNav />
        </div>
    );
}
