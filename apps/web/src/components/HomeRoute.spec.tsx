// @vitest-environment jsdom
import { render, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { HomeRoute } from './HomeRoute';
import { AuthStatus } from '@/contexts/AuthContext';
import type { UserResponse } from '@/models/user';

const auth = vi.hoisted(() => ({ value: {} as { user: UserResponse | null; status: AuthStatus } }));

vi.mock('@/contexts/AuthContext', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/contexts/AuthContext')>()),
    useAuth: () => ({ ...auth.value, refreshUser: vi.fn() }),
}));

describe('HomeRoute', () => {
    it('welcomes a signed-out visitor at the front door', () => {
        const scope = renderAt({ path: '/', user: null, status: AuthStatus.SignedOut });

        expect(scope.queryByText('welcome')).toBeTruthy();
    });

    it('opens the app at the front door for someone signed in', () => {
        const scope = renderAt({ path: '/', user: buildUser(), status: AuthStatus.Authenticated });

        expect(scope.queryByText('app')).toBeTruthy();
    });

    it('sends a signed-out visitor with a deeper link to sign in', () => {
        const scope = renderAt({ path: '/history', user: null, status: AuthStatus.SignedOut });

        expect(scope.queryByText('login page')).toBeTruthy();
    });

    it('does not mistake an unreachable API for a signed-out visitor', () => {
        const scope = renderAt({ path: '/', user: null, status: AuthStatus.Unreachable });

        expect(scope.queryByText('welcome')).toBeNull();
        expect(scope.getByRole('button', { name: /try again/i })).toBeTruthy();
    });
});

function renderAt({
    path,
    user,
    status,
}: {
    path: string;
    user: UserResponse | null;
    status: AuthStatus;
}): ReturnType<typeof within> {
    auth.value = { user, status };

    const { container } = render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/login" element={<span>login page</span>} />
                <Route
                    path="*"
                    element={
                        <HomeRoute welcome={<span>welcome</span>}>
                            <span>app</span>
                        </HomeRoute>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );

    return within(container);
}

function buildUser(): UserResponse {
    return { userId: 'user-1', email: 'lifter@example.com', displayName: 'Lifter', workspaces: [] };
}
