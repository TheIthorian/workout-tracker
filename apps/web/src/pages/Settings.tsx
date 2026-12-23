import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState, useEffect } from 'react';
import { useLogout } from '@/hooks/use-logout';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { useQueryString } from '@/hooks/use-query-string';
import { ProfileSettings } from '@/components/settings/ProfileSettings';
import { PreferencesSettings } from '@/components/settings/PreferencesSettings';
import { IntegrationsSettings } from '@/components/settings/IntegrationsSettings';
import { EquipmentSettings } from '@/components/settings/EquipmentSettings';

const tabs = [
    { value: 'profile', label: 'Profile' },
    { value: 'preferences', label: 'Preferences' },
    { value: 'equipment', label: 'Equipment' },
    { value: 'integrations', label: 'Integrations' },
] as const;

export default function Settings(): JSX.Element {
    const { params, setParam } = useQueryString(['tab']);
    const [activeTab, setActiveTab] = useState(tabs.some((tab) => tab.value === params.tab) ? params.tab : 'profile');

    const logout = useLogout();

    useEffect(() => {
        setActiveTab(tabs.some((tab) => tab.value === params.tab) ? params.tab : 'profile');
    }, [params.tab]);

    function handleTabChange(value: string): void {
        setActiveTab(value);
        setParam('tab', value);
    }

    return (
        <div className="page-shell">
            <h1 className="page-title mb-6">Settings</h1>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
                <TabsList
                    aria-label="Settings sections"
                    className="scrollbar-none w-full justify-start overflow-x-auto md:w-auto"
                >
                    {tabs.map(({ value, label }) => (
                        <TabsTrigger key={value} value={value} className="flex-1">
                            {label}
                        </TabsTrigger>
                    ))}
                </TabsList>

                <div className="max-w-3xl">
                    <TabsContent value="profile" className="m-0 focus-visible:outline-none">
                        <ProfileSettings />
                    </TabsContent>

                    <TabsContent value="preferences" className="m-0 focus-visible:outline-none">
                        <PreferencesSettings />
                    </TabsContent>

                    <TabsContent value="equipment" className="m-0 focus-visible:outline-none">
                        <EquipmentSettings />
                    </TabsContent>

                    <TabsContent value="integrations" className="m-0 focus-visible:outline-none">
                        <IntegrationsSettings />
                    </TabsContent>
                </div>
            </Tabs>
            <Button variant="ghost" className="mt-6" onClick={() => void logout()}>
                <LogOut />
                Sign out
            </Button>
        </div>
    );
}
