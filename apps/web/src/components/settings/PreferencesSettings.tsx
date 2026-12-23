import { useState } from 'react';
import { BodyFigure } from '@/components/muscles/BodyFigure';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTheme } from '@/components/theme-provider';
import { toast } from '@/hooks/use-toast';
import { DateFormat, readDateFormat } from '@/lib/date-format';
import { MuscleGroup } from '@/models/muscle';

const SAMPLE_SHADES = { [MuscleGroup.Chest]: 1, [MuscleGroup.FrontDelts]: 0.35 };

/** Immediate theme and date choices, remembered on this device. */
export function PreferencesSettings(): JSX.Element {
    const { theme, setTheme } = useTheme();
    const [dateFormat, setDateFormat] = useState(readDateFormat);
    const themes = [
        { value: 'light', label: 'Light', grounds: ['light'] },
        { value: 'dark', label: 'Dark', grounds: ['dark'] },
        { value: 'system', label: 'System', grounds: ['light', 'dark'] },
    ] as const;
    return (
        <Card>
            <CardHeader>
                <CardTitle>Preferences</CardTitle>
                <CardDescription>Remembered on this device.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
                <fieldset>
                    <legend className="mb-3 text-lg font-semibold">Appearance</legend>
                    <div className="grid grid-cols-3 gap-3">
                        {themes.map(({ value, label, grounds }) => (
                            <label key={value} className="press cursor-pointer text-center">
                                <input
                                    type="radio"
                                    name="theme"
                                    checked={theme === value}
                                    onChange={() => {
                                        setTheme(value);
                                        toast({ title: `${label} theme selected` });
                                    }}
                                    className="peer sr-only"
                                />
                                <span className="flex h-40 overflow-hidden rounded-[1.75rem] ring-primary ring-offset-[3px] ring-offset-card peer-checked:ring-[3px] peer-focus-visible:ring-[3px]">
                                    {grounds.map((ground) => (
                                        // The theme class re-declares every colour inside it, so each
                                        // tile is a true sample whatever theme the page is in.
                                        <span
                                            key={ground}
                                            className={`${ground} relative flex-1 overflow-hidden bg-background`}
                                        >
                                            <BodyFigure
                                                view="front"
                                                shades={SAMPLE_SHADES}
                                                className="absolute left-1/2 top-4 h-56 w-auto max-w-none -translate-x-1/2"
                                            />
                                        </span>
                                    ))}
                                </span>
                                <span className="mt-2 block font-medium peer-checked:font-bold">{label}</span>
                            </label>
                        ))}
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                        System follows your device’s light or dark setting.
                    </p>
                </fieldset>
                <div className="space-y-3">
                    <Label htmlFor="date-format" className="text-lg font-semibold">
                        Date format
                    </Label>
                    <Select
                        value={dateFormat}
                        onValueChange={(value) => {
                            const next = Object.values(DateFormat).find((item) => item === value);
                            if (!next) return;
                            try {
                                localStorage.setItem('userPreferences', JSON.stringify({ dateFormat: next }));
                                setDateFormat(next);
                                toast({ title: 'Date format saved' });
                            } catch {
                                toast({ title: 'Could not save your preference', variant: 'destructive' });
                            }
                        }}
                    >
                        <SelectTrigger id="date-format" className="max-w-sm">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={DateFormat.DayFirst}>DD/MM/YYYY, 24/01/2026</SelectItem>
                            <SelectItem value={DateFormat.MonthFirst}>MM/DD/YYYY, 01/24/2026</SelectItem>
                            <SelectItem value={DateFormat.YearFirst}>YYYY-MM-DD, 2026-01-24</SelectItem>
                        </SelectContent>
                    </Select>
                    <p className="text-sm text-muted-foreground">
                        Used for dates in your workout history and connections.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
