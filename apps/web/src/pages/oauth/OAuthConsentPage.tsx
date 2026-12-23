import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, BadgeCheck, Check, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FullPageSpinner } from '@/components/FullPageSpinner';
import { useAuth } from '@/contexts/AuthContext';
import { oauthApi } from '@/lib/api';
import { analyticsEvents, useAnalytics } from '@/lib/analytics';
import type { OAuthConsentDecision } from '@/models/mcp';

/** What approving actually grants. One scope, so this is prose rather than a checklist. */
const GRANTED_CAPABILITIES = [
    'Read your exercises, routines and workout history',
    'Create and update exercises and routines',
    'Start, log and finish workout sessions',
];

/**
 * The consent screen. It is reached by a full-page redirect from the API's authorization endpoint,
 * and it leaves the same way — approving hands back a URL on the client, which this navigates to
 * with `window.location.assign` rather than the router, because the destination is another origin.
 */
export default function OAuthConsentPage(): JSX.Element {
    const [searchParams] = useSearchParams();
    const requestId = searchParams.get('request_id') ?? '';
    const { user } = useAuth();
    const { capture } = useAnalytics();
    const [decided, setDecided] = useState(false);

    const {
        data: request,
        isLoading,
        isError,
    } = useQuery({
        queryKey: ['oauth-consent', requestId],
        queryFn: () => oauthApi.getConsentRequest(requestId),
        enabled: requestId.length > 0,
        retry: false,
    });

    const decide = useMutation({
        mutationFn: (decision: OAuthConsentDecision) => oauthApi.decideConsent(requestId, decision),
        onSuccess: ({ redirectTo }, decision) => {
            if (decision === 'approve') capture(analyticsEvents.mcpAppConnected);

            setDecided(true);
            window.location.assign(redirectTo);
        },
    });

    if (requestId.length === 0 || isError) return <ExpiredRequest />;

    if (isLoading || !request) return <FullPageSpinner />;

    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-10">
            <Card>
                <CardHeader className="space-y-3">
                    {request.verified ? (
                        <ShieldCheck className="h-9 w-9 text-success" aria-hidden />
                    ) : (
                        <ShieldAlert className="h-9 w-9 text-warning" aria-hidden />
                    )}
                    <CardTitle className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[1.75rem]">
                        <span>Connect {request.clientName} to your training data?</span>
                        {request.verified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-light px-3 py-1 text-xs font-medium tracking-normal text-success">
                                <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                                Verified
                            </span>
                        )}
                    </CardTitle>
                    <CardDescription>
                        {request.previouslyApproved
                            ? 'You have connected this app before. Approving again issues it a fresh key.'
                            : 'Approve only if you started this from the app itself.'}
                        {user ? ` Signed in as ${user.email}.` : ''}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {!request.verified && (
                        <div role="note" className="flex gap-3 rounded-xl bg-warning-light p-5">
                            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
                            <p>
                                <span className="font-bold">This app has not been verified.</span> Anyone can publish an
                                app under any name. Check the address below is one you recognise before connecting.
                            </p>
                        </div>
                    )}

                    <section aria-labelledby="consent-grants" className="space-y-3">
                        <h2 id="consent-grants" className="text-lg">
                            It will be able to
                        </h2>
                        <ul className="space-y-2">
                            {GRANTED_CAPABILITIES.map((capability) => (
                                <li key={capability} className="flex gap-2">
                                    <Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                                    {capability}
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="consent-destination" className="space-y-2">
                        <h2 id="consent-destination" className="text-lg">
                            You will be sent to
                        </h2>
                        <ul className="space-y-1">
                            {request.redirectHosts.map((host) => (
                                <li key={host} className="font-mono text-sm break-all">
                                    {host}
                                </li>
                            ))}
                        </ul>
                        <p className="text-sm text-muted-foreground break-all">
                            Identified by <span className="font-mono">{request.clientId}</span>
                        </p>
                        {(request.tosUri || request.policyUri) && (
                            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                {request.tosUri && <ExternalLink href={request.tosUri} label="Terms" />}
                                {request.policyUri && <ExternalLink href={request.policyUri} label="Privacy" />}
                            </p>
                        )}
                    </section>

                    <div className="flex flex-col gap-3">
                        <Button
                            size="lg"
                            disabled={decide.isPending || decided}
                            onClick={() => decide.mutate('approve')}
                        >
                            {decide.isPending || decided ? 'Connecting…' : 'Connect'}
                        </Button>
                        <Button
                            variant="ghost"
                            size="lg"
                            disabled={decide.isPending || decided}
                            onClick={() => decide.mutate('deny')}
                        >
                            Cancel
                        </Button>
                    </div>

                    <p className="text-sm text-muted-foreground">
                        You can disconnect this app at any time from Integrations in Settings.
                    </p>
                </CardContent>
            </Card>
        </main>
    );
}

function ExpiredRequest(): JSX.Element {
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-10">
            <Card>
                <CardHeader className="space-y-3">
                    <AlertTriangle className="h-9 w-9 text-destructive" aria-hidden />
                    <CardTitle className="text-2xl">This request has expired</CardTitle>
                    <CardDescription>
                        Authorization requests are short-lived. Start the connection again from the app you were
                        connecting.
                    </CardDescription>
                </CardHeader>
            </Card>
        </main>
    );
}

function ExternalLink({ href, label }: { href: string; label: string }): JSX.Element {
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 underline underline-offset-4"
        >
            {label}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
        </a>
    );
}
