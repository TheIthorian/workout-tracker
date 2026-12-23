import { registerSW } from 'virtual:pwa-register';
import { toast } from '@/components/ui/sonner';

/**
 * Registers the service worker that keeps the app shell on the device. Does nothing under `vite
 * dev`, where the plugin serves no worker.
 */
export function startServiceWorker(): void {
    const updateServiceWorker = registerSW({
        immediate: true,
        onNeedRefresh: () => {
            // Reloading by itself could throw away a set being typed, so the person chooses when.
            toast('A new version is ready', {
                description: 'Reload to start using it.',
                duration: Infinity,
                action: { label: 'Reload', onClick: () => void updateServiceWorker(true) },
            });
        },
    });
}
