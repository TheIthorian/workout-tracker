import { describe, expect, it, vi } from 'vitest';
import { WakingNotice } from './waking-notice';

describe('WakingNotice', () => {
    it('shows one notice for parallel retrying requests and clears it after the last settles', () => {
        const dismiss = vi.fn();
        const show = vi.fn(() => ({ dismiss }));
        const notice = new WakingNotice(show);

        notice.begin();
        notice.begin();
        notice.end();

        expect(show).toHaveBeenCalledTimes(1);
        expect(dismiss).not.toHaveBeenCalled();

        notice.end();

        expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('shows a fresh notice for the next cold start', () => {
        const show = vi.fn(() => ({ dismiss: vi.fn() }));
        const notice = new WakingNotice(show);

        notice.begin();
        notice.end();
        notice.begin();

        expect(show).toHaveBeenCalledTimes(2);
    });
});
