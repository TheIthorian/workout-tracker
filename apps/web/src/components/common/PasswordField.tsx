import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type PasswordFieldProps = {
    id: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: 'current-password' | 'new-password';
    disabled?: boolean;
    minLength?: number;
    hint?: string;
};

/** A password that can be shown while typing, which is what lets sign-up ask for it only once. */
export function PasswordField({
    id,
    value,
    onChange,
    autoComplete,
    disabled,
    minLength,
    hint,
}: PasswordFieldProps): JSX.Element {
    const [isShown, setShown] = useState(false);

    return (
        <div className="space-y-2">
            <Label htmlFor={id}>Password</Label>
            <div className="relative">
                <Input
                    id={id}
                    type={isShown ? 'text' : 'password'}
                    autoComplete={autoComplete}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required
                    disabled={disabled}
                    minLength={minLength}
                    aria-describedby={hint === undefined ? undefined : `${id}-hint`}
                    className="h-[3.625rem] pr-24"
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={isShown ? 'Hide password' : 'Show password'}
                    className="absolute right-[0.4375rem] top-[0.4375rem] bg-segment"
                    onClick={() => setShown((current) => !current)}
                >
                    {isShown ? 'Hide' : 'Show'}
                </Button>
            </div>
            {hint !== undefined && (
                <p id={`${id}-hint`} className="pl-5 text-sm text-muted-foreground">
                    {hint}
                </p>
            )}
        </div>
    );
}
