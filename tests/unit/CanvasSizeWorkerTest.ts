import {retrieveMaxCanvasArea} from '@libs/actions/CanvasSize';
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import canvasSize from 'canvas-size';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

jest.mock('@libs/Log', () => ({warn: jest.fn()}));
jest.mock('@libs/Browser', () => ({isMobile: () => true}));
jest.mock('react-native-onyx', () => ({merge: jest.fn()}));

const mockWarn = jest.spyOn(Log, 'warn');

type ProbeResult = {
    width: number;
    height: number;
    benchmark: number;
    isTestPass: boolean;
};
type MockWorker = {
    onmessage: ((event: {data: ProbeResult}) => void) | null;
    onerror: ((event: {preventDefault: () => void}) => void) | null;
    onmessageerror: (() => void) | null;
    postMessage: jest.Mock<void, [unknown]>;
    terminate: jest.Mock;
};

describe('canvas-size worker lifecycle', () => {
    let workers: MockWorker[];
    let shouldThrowOnPostMessage = false;
    let revokeObjectURL: jest.SpyInstance;
    const originalWorker = Object.getOwnPropertyDescriptor(window, 'Worker');
    const originalOffscreenCanvas = Object.getOwnPropertyDescriptor(window, 'OffscreenCanvas');

    beforeEach(() => {
        jest.clearAllMocks();
        workers = [];
        shouldThrowOnPostMessage = false;
        jest.useFakeTimers();
        Object.defineProperty(window, 'OffscreenCanvas', {
            configurable: true,
            value: jest.fn(),
        });
        Object.defineProperty(window, 'Worker', {
            configurable: true,
            value: jest.fn(() => {
                const worker: MockWorker = {
                    onmessage: null,
                    onerror: null,
                    onmessageerror: null,
                    postMessage: jest.fn<void, [unknown]>(() => {
                        if (!shouldThrowOnPostMessage) {
                            return;
                        }
                        throw new Error('Cannot post');
                    }),
                    terminate: jest.fn(),
                };
                workers.push(worker);
                return worker;
            }),
        });
        jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:canvas-test');
        revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            createMock<CanvasRenderingContext2D & GPUCanvasContext>({
                fillRect: jest.fn(),
                drawImage: jest.fn(),
                getImageData: () => createMock<ImageData>({data: new Uint8ClampedArray([0, 0, 0, 255])}),
            }),
        );
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.clearAllTimers();
        if (originalWorker) {
            Object.defineProperty(window, 'Worker', originalWorker);
        } else {
            Reflect.deleteProperty(window, 'Worker');
        }
        if (originalOffscreenCanvas) {
            Object.defineProperty(window, 'OffscreenCanvas', originalOffscreenCanvas);
        } else {
            Reflect.deleteProperty(window, 'OffscreenCanvas');
        }
    });

    it('keeps simultaneous requests independent and terminates successful workers', async () => {
        // Given two probes started at the same time, their callbacks must not share a timestamp key.
        const first = canvasSize.maxArea({usePromise: true, useWorker: true});
        const second = canvasSize.maxArea({usePromise: true, useWorker: true});

        // When workers finish out of order, each result must reach its own caller.
        workers.at(1)?.onmessage?.({
            data: {width: 4096, height: 4096, benchmark: 1, isTestPass: true},
        });
        workers.at(0)?.onmessage?.({
            data: {width: 8192, height: 8192, benchmark: 2, isTestPass: true},
        });

        // Then neither caller is stranded and no worker or timeout survives completion.
        await expect(first).resolves.toMatchObject({width: 8192});
        await expect(second).resolves.toMatchObject({width: 4096});
        for (const worker of workers) {
            expect(worker.terminate).toHaveBeenCalledTimes(1);
            expect(worker.onmessage).toBeNull();
        }
        expect(jest.getTimerCount()).toBe(0);
        expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    });

    it('continues smaller probes and cleans up when all sizes fail', async () => {
        // Given a browser that rejects every tested size, the promise must reject rather than leak.
        const result = canvasSize.maxArea({usePromise: true, useWorker: true});
        const assertion = expect(result).rejects.toMatchObject({
            width: 1,
            height: 1,
        });

        // When an intermediate size fails, keep the worker until its final attempt.
        workers.at(0)?.onmessage?.({
            data: {width: 16384, height: 16384, benchmark: 1, isTestPass: false},
        });
        expect(workers.at(0)?.terminate).not.toHaveBeenCalled();
        workers.at(0)?.onmessage?.({
            data: {width: 1, height: 1, benchmark: 1, isTestPass: false},
        });

        // Then the terminal failure releases the worker and its timer.
        await assertion;
        expect(workers.at(0)?.terminate).toHaveBeenCalledTimes(1);
        expect(jest.getTimerCount()).toBe(0);
    });

    it.each(['error', 'messageerror', 'timeout', 'postMessage'] as const)('falls back to DOM canvas after worker %s', async (failure) => {
        // Given a worker failure, PDF viewing must retain the existing DOM canvas fallback.
        shouldThrowOnPostMessage = failure === 'postMessage';
        const result = retrieveMaxCanvasArea();
        expect(workers.at(0)?.postMessage.mock.calls.at(0)?.[0]).not.toHaveProperty('onWorkerFallback');

        // When the worker cannot deliver a result, the original size cap still applies.
        if (failure === 'error') {
            workers.at(0)?.onerror?.({preventDefault: jest.fn()});
        } else if (failure === 'messageerror') {
            workers.at(0)?.onmessageerror?.();
        } else if (failure === 'timeout') {
            jest.runOnlyPendingTimers();
        }

        // Then the fallback supplies a usable limit and releases the failed worker.
        await result;
        expect(Onyx.merge).toHaveBeenCalledWith(ONYXKEYS.MAX_CANVAS_AREA, 8192 * 8192);
        expect(mockWarn).toHaveBeenCalledTimes(1);
        expect(mockWarn).toHaveBeenCalledWith('Canvas area probe falling back to the main thread', {reason: failure});
        expect(workers.at(0)?.terminate).toHaveBeenCalledTimes(1);
        expect(jest.getTimerCount()).toBe(0);
    });

    it('revokes the URL and falls back when worker construction is blocked', async () => {
        // Given a browser policy that blocks workers, the object URL must still be released.
        jest.mocked(Worker).mockImplementationOnce(() => {
            throw new Error('Worker blocked');
        });

        // When area detection starts, use the existing canvas path instead.
        await retrieveMaxCanvasArea();

        // Then PDF limits are available without leaving a blob URL behind.
        expect(Onyx.merge).toHaveBeenCalledWith(ONYXKEYS.MAX_CANVAS_AREA, 8192 * 8192);
        expect(mockWarn).toHaveBeenCalledWith('Canvas area probe falling back to the main thread', {reason: 'construction'});
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:canvas-test');
        expect(jest.getTimerCount()).toBe(0);
    });

    it('uses DOM canvas when OffscreenCanvas is unavailable', async () => {
        // Given a browser without OffscreenCanvas, avoid creating an unusable worker.
        Reflect.deleteProperty(window, 'OffscreenCanvas');

        // When detecting the area, preserve the original mobile limit.
        const result = canvasSize.maxArea({
            max: 8192,
            usePromise: true,
            useWorker: true,
        });

        // Then the fallback completes without worker resources.
        await expect(result).resolves.toMatchObject({width: 8192, height: 8192});
        expect(Worker).not.toHaveBeenCalled();
    });
});
