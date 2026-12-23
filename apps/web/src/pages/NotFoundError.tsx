import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/** A recoverable missing page state. */
export default function NotFoundError(): JSX.Element {
    const navigate = useNavigate();

    return (
        <div className="mx-auto flex min-h-[75dvh] w-full max-w-xl flex-col justify-center px-6">
            <h1 className="text-5xl leading-none md:text-6xl">Page not found</h1>
            <p className="mt-4 text-lg text-muted-foreground">It may have moved, or it no longer exists.</p>
            <div className="mt-8 flex flex-wrap gap-3">
                <Button onClick={() => navigate('/')}>Go to today</Button>
                <Button onClick={() => navigate(-1)} variant="outline">
                    Go back
                </Button>
            </div>
        </div>
    );
}
