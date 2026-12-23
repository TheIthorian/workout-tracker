/** A notice on screen that can be taken down again. */
export type Notice = { dismiss: () => void };

/**
 * One notice for every request waiting on a cold start, shown while any of them is still retrying
 * and cleared once the last one settles, so parallel page loads do not stack a toast each.
 */
export class WakingNotice {
    private waiting = 0;
    private notice: Notice | undefined;

    constructor(private readonly show: () => Notice) {}

    /** Marks a request as retrying; the first one raises the notice. */
    begin(): void {
        this.waiting++;
        this.notice ??= this.show();
    }

    /** Marks a retrying request as settled; the last one clears the notice. */
    end(): void {
        this.waiting = Math.max(0, this.waiting - 1);
        if (this.waiting > 0) return;

        this.notice?.dismiss();
        this.notice = undefined;
    }
}
