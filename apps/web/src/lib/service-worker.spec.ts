import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startServiceWorker } from './service-worker';

type RegisterOptions = { onNeedRefresh: () => void };

const { registerSW, updateServiceWorker, toast } = vi.hoisted(() => ({
    registerSW: vi.fn<(options: RegisterOptions) => (reload: boolean) => Promise<void>>(),
    updateServiceWorker: vi.fn(async () => {}),
    toast: vi.fn<(title: string, options: { action: { onClick: () => void } }) => void>(),
}));

vi.mock('virtual:pwa-register', () => ({ registerSW }));
vi.mock('@/components/ui/sonner', () => ({ toast }));

beforeEach(() => {
    vi.clearAllMocks();
    registerSW.mockReturnValue(updateServiceWorker);
});

describe('startServiceWorker', () => {
    // Reloading unasked could throw away a half-typed set mid-workout.
    it('offers a new version and reloads only once it is accepted', () => {
        startServiceWorker();
        registerSW.mock.calls[0][0].onNeedRefresh();

        expect(updateServiceWorker).not.toHaveBeenCalled();

        toast.mock.calls[0][1].action.onClick();

        expect(updateServiceWorker).toHaveBeenCalledWith(true);
    });
});
