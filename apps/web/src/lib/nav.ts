/** One destination in the app navigation, shared by the desktop header and mobile tab bar. */
export type NavItem = {
    to: string;
    label: string;
    end: boolean;
};

/** Primary destinations shared by desktop and mobile navigation. */
export function appNavItems(): NavItem[] {
    return [
        { to: '/today', label: 'Today', end: true },
        { to: '/routines', label: 'Routines', end: false },
        { to: '/exercises', label: 'Exercises', end: false },
        { to: '/history', label: 'History', end: false },
        { to: '/settings', label: 'Settings', end: false },
    ];
}
