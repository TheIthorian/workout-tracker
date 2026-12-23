import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from '@/components/common/PasswordField';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { toast } from '@/hooks/use-toast';
import { analyticsEvents, useAnalytics } from '@/lib/analytics';
import { buildAuthPath, readReturnUrl, sanitizeReturnUrl } from '@/lib/return-url';

/** The register screen with browser-assisted account fields. */
export default function Register(): JSX.Element {
    const [email, setEmail] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setLoading] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { capture } = useAnalytics();
    const from = (location.state as { from?: { pathname?: string } })?.from;
    // Keep whichever app link brought the visitor here across sign-up.
    const returnUrl = readReturnUrl(location.search) ?? sanitizeReturnUrl(from?.pathname);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();

        setLoading(true);

        try {
            await register(email, password, displayName || undefined);
            capture(analyticsEvents.userRegistered, { has_display_name: !!displayName.trim() });
            toast({
                title: 'Your account is ready',
                description: 'Sign in to start your first workout.',
            });
            navigate(buildAuthPath('/login', returnUrl), { replace: true, state: from ? { from } : undefined });
        } catch {
            // The HTTP client displays the server’s validation message.
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout title="Create your account">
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

                <div className="space-y-2">
                    <Label htmlFor="displayName">Your name (optional)</Label>
                    <Input
                        id="displayName"
                        type="text"
                        className="h-[3.625rem]"
                        autoComplete="nickname"
                        maxLength={100}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        disabled={isLoading}
                    />
                </div>

                <PasswordField
                    id="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={setPassword}
                    disabled={isLoading}
                    minLength={8}
                    hint="At least 8 characters"
                />

                <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
                    {isLoading ? 'Creating account…' : 'Create account'}
                </Button>

                <p className="text-center text-muted-foreground">
                    Already have an account?{' '}
                    <Link
                        to={buildAuthPath('/login', returnUrl)}
                        state={from ? { from } : undefined}
                        className="font-semibold text-foreground underline underline-offset-4"
                    >
                        Sign in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
