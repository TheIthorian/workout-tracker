import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/** A recoverable access state. */
export default function ForbiddenError(): JSX.Element {
    const navigate = useNavigate();

    return (
        <div className="mx-auto flex min-h-[75dvh] w-full max-w-xl flex-col justify-center px-6">
            <h1 className="text-5xl leading-none md:text-6xl">You don’t have access to this</h1>
            <p className="mt-4 text-lg text-muted-foreground">Your account isn’t allowed to do that.</p>
            <div className="mt-8 flex flex-wrap gap-3">
                <Button onClick={() => navigate('/')}>Go to today</Button>
                <Button onClick={() => navigate(-1)} variant="outline">
                    Go back
                </Button>
            </div>
        </div>
    );
}
