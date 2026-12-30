import createTimeLimit from '@pages/iou/request/step/IOURequestStepScan/documentDetection/createTimeLimit';

describe('createTimeLimit', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('resolves with the work when it finishes in time', async () => {
        // Given a time limit and work that finishes before it
        const timeLimit = createTimeLimit(1000);

        // When the work is raced against the limit
        const result = timeLimit.race(Promise.resolve('cleaned'), () => 'fallback');

        // Then the work's result is used and the limit has not passed, so later code may still use the work
        await expect(result).resolves.toBe('cleaned');
        expect(timeLimit.hasExpired()).toBe(false);
    });

    it('resolves with the fallback once the limit passes, and marks it expired', async () => {
        // Given work that never finishes in time
        const timeLimit = createTimeLimit(1000);
        const pending = timeLimit.race(new Promise<string>(() => {}), () => 'fallback');

        // When the limit passes
        await jest.advanceTimersByTimeAsync(1000);

        // Then the fallback is used and the limit reports it passed, so work that lands later is not used
        await expect(pending).resolves.toBe('fallback');
        expect(timeLimit.hasExpired()).toBe(true);
    });

    it('stops the timer when the work fails first', async () => {
        // Given work that fails before the limit
        const timeLimit = createTimeLimit(1000);
        const fallback = jest.fn(() => 'fallback');

        // When it is raced and fails
        await expect(timeLimit.race(Promise.reject(new Error('failed')), fallback)).rejects.toThrow('failed');
        await jest.advanceTimersByTimeAsync(1000);

        // Then the limit never fires, so nothing is marked expired and no fallback is built
        expect(fallback).not.toHaveBeenCalled();
        expect(timeLimit.hasExpired()).toBe(false);
    });

    it('remainingMs counts down and never goes below 0', async () => {
        // Given a time limit, whose remaining time is handed to native steps so they can skip themselves before it passes
        const timeLimit = createTimeLimit(1000);

        // When part of the limit passes, and then more than all of it
        const atStart = timeLimit.remainingMs();
        await jest.advanceTimersByTimeAsync(400);
        const afterPart = timeLimit.remainingMs();
        await jest.advanceTimersByTimeAsync(1000);
        const afterAll = timeLimit.remainingMs();

        // Then it counts down from the full limit, and stops at 0, since a negative budget means nothing to a native step
        expect(atStart).toBe(1000);
        expect(afterPart).toBe(600);
        expect(afterAll).toBe(0);
    });
});
