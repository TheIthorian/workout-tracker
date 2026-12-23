import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AuthStatus, useAuth } from '@/contexts/AuthContext';

/**
 * The app, except that a signed-out visitor to the front door gets `welcome` instead of a sign-in
 * form. Any deeper link still goes to sign-in, which is what brings them back to it afterwards.
 */
export function HomeRoute({ welcome, children }: { welcome: ReactNode; children: ReactNode }): JSX.Element {
    const { user, status } = useAuth();
    const { pathname } = useLocation();

    if (pathname === '/' && !user && status === AuthStatus.SignedOut) return <>{welcome}</>;

    return <ProtectedRoute>{children}</ProtectedRoute>;
}
