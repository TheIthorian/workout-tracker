import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from '@/components/common/PasswordField';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { analyticsEvents, useAnalytics } from '@/lib/analytics';
import { buildAuthPath, readReturnUrl, sanitizeReturnUrl } from '@/lib/return-url';

type LocationState = { from?: { pathname?: string } };

/** The login screen with browser-assisted account fields. */
export default function Login(): JSX.Element {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { capture } = useAnalytics();

    // The returnUrl query parameter survives a full page load (a share link opened cold), the router
    // state does not. Both are sanitized against an allowlist of local paths before we navigate.
    const returnUrl =
        readReturnUrl(location.search) ?? sanitizeReturnUrl((location.state as LocationState)?.from?.pathname);
    const from = returnUrl ?? '/';

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setLoading(true);

        try {
            await login(email, password);
            capture(analyticsEvents.userLoggedIn, { destination_path: from });
            navigate(from, { replace: true });
        } catch (error) {
            // Error handled by http client
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout title="Welcome back">
            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        className="h-[3.625rem]"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        disabled={isLoading}
                    />
                </div>

                <PasswordField
                    id="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={setPassword}
                    disabled={isLoading}
                />

                <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
                    {isLoading ? 'Signing in…' : 'Sign in'}
                </Button>

                <p className="text-center text-muted-foreground">
                    Don’t have an account?{' '}
                    <Link
                        to={buildAuthPath('/register', returnUrl)}
                        state={{ from: (location.state as LocationState)?.from }}
                        className="font-semibold text-foreground underline underline-offset-4"
                    >
                        Create an account
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
