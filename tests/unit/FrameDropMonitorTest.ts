import getPlatform from '@libs/getPlatform';
import fetchFramesDelay from '@libs/telemetry/frameDrops/fetchFramesDelay';
import {flush, report, scheduleFlush, startFrameDropMonitor, stopFrameDropMonitor, suspendFrameDropMonitor} from '@libs/telemetry/frameDrops/frameDropMonitor';
import {clear, recordPress, recordScreen, startFlow, startOperation} from '@libs/telemetry/frameDrops/frameDropTimeline';
import getDeviceTier from '@libs/telemetry/frameDrops/getDeviceTier';

import CONST from '@src/CONST';

import type {AppStateStatus} from 'react-native';

import * as Sentry from '@sentry/react-native';
import {AppState} from 'react-native';

jest.mock('@libs/telemetry/frameDrops/fetchFramesDelay', () => ({
    __esModule: true,
    default: jest.fn(),
    isFramesDelayAvailable: () => true,
}));
// Tests run as a production build, where sessions are sampled.
jest.mock('@src/CONFIG', () => ({
    __esModule: true,
    default: {...jest.requireActual<{default: Record<string, unknown>}>('@src/CONFIG').default, ENVIRONMENT: 'production'},
}));
jest.mock('@sentry/react-native', () => ({
    metrics: {count: jest.fn(), distribution: jest.fn()},
    flush: jest.fn(() => Promise.resolve(true)),
}));

const FRAME_DROPS = CONST.TELEMETRY.FRAME_DROPS;
const PLATFORM = getPlatform();
const DEVICE_TIER = getDeviceTier();
const PRESS_LABEL = CONST.SENTRY_LABEL.BULK_ACTION_BAR.MORE;
// Date.now() - performance.now(), so timeline times map to Unix seconds as (time + offset) / 1000.
const CLOCK_OFFSET_MS = 1_000_000;

// Jest installs the app's requestIdleCallback polyfill, and tests that replace it get it back after each test.
const originalRequestIdleCallback = globalThis.requestIdleCallback;
const mockFetchFramesDelay = jest.mocked(fetchFramesDelay);
const mockCount = jest.mocked(Sentry.metrics.count);
const mockDistribution = jest.mocked(Sentry.metrics.distribution);

let now = 0;
let appStateListener: ((state: AppStateStatus) => void) | undefined;
let longTaskCallback: ((list: {getEntries: () => Array<{startTime: number; duration: number}>}) => void) | undefined;

/** React Native reports long tasks through PerformanceObserver, which the Jest environment doesn't have. */
class FakePerformanceObserver {
    static supportedEntryTypes = ['longtask'];

    constructor(callback: typeof longTaskCallback) {
        longTaskCallback = callback;
    }

    observe() {}

    disconnect() {}
}

function toTimelineTime(unixSeconds: number): number {
    return unixSeconds * 1000 - CLOCK_OFFSET_MS;
}

/** Makes the mocked native store return `delays` for a query that exactly matches a [start, end) window in timeline time. */
function mockDelays(delays: Array<{start: number; end: number; delaySeconds: number | undefined}>, fallback = 0) {
    mockFetchFramesDelay.mockImplementation((startSeconds, endSeconds) => {
        const match = delays.find(({start, end}) => Math.abs(toTimelineTime(startSeconds) - start) < 1e-3 && Math.abs(toTimelineTime(endSeconds) - end) < 1e-3);
        return Promise.resolve(match ? match.delaySeconds : fallback);
    });
}

/** Count calls of one metric. Every metric carries the platform and device tier; they are checked here and left out of the returned attributes. */
/** Concurrent operations are left out, as most tests don't overlap operations; getConcurrentOperations checks them. */
function getCountCalls(metric: string) {
    return mockCount.mock.calls
        .filter(([name]) => name === metric)
        .map(([, value, options]) => {
            const {
                [FRAME_DROPS.ATTRIBUTE_PLATFORM]: platform,
                [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: deviceTier,
                [FRAME_DROPS.ATTRIBUTE_CONCURRENT_OPERATIONS]: concurrentOperations,
                ...attributes
            } = options?.attributes ?? {};
            expect(platform).toBe(PLATFORM);
            expect(deviceTier).toBe(DEVICE_TIER);
            return {value, attributes};
        });
}

function getConcurrentOperations(metric: string) {
    return mockCount.mock.calls
        .filter(([name]) => name === metric)
        .map(([, value, options]) => ({
            value,
            operation: options?.attributes?.[FRAME_DROPS.ATTRIBUTE_OPERATION],
            concurrentOperations: options?.attributes?.[FRAME_DROPS.ATTRIBUTE_CONCURRENT_OPERATIONS],
        }));
}

function sumCounts(metric: string) {
    return getCountCalls(metric).reduce((sum, {value}) => sum + (value ?? 0), 0);
}

/** The launch window is reported as one "startup" total, so tests flush it first and then work with regular windows. */
async function flushStartupWindow() {
    mockFetchFramesDelay.mockResolvedValueOnce(0);
    await flush(0);
    report();
    mockFetchFramesDelay.mockClear();
    mockCount.mockClear();
    mockDistribution.mockClear();
}

beforeEach(async () => {
    now = -1_000;
    appStateListener = undefined;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    jest.spyOn(Date, 'now').mockImplementation(() => now + CLOCK_OFFSET_MS);
    jest.spyOn(AppState, 'currentState', 'get').mockReturnValue('active');
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
        appStateListener = listener;
        return {remove: jest.fn()};
    });
    mockFetchFramesDelay.mockReset();
    mockCount.mockReset();
    mockDistribution.mockReset();
    longTaskCallback = undefined;
    (globalThis as {PerformanceObserver?: unknown}).PerformanceObserver = FakePerformanceObserver;
    // Every test session is sampled unless a test says otherwise.
    jest.spyOn(Math, 'random').mockReturnValue(0);
    clear();
    startFrameDropMonitor();
    await flushStartupWindow();
    now = 0;
});

afterEach(() => {
    globalThis.requestIdleCallback = originalRequestIdleCallback;
    stopFrameDropMonitor();
    clear();
    delete (globalThis as {PerformanceObserver?: unknown}).PerformanceObserver;
    jest.restoreAllMocks();
});

describe('frameDropMonitor', () => {
    it('reports active time with a single native query when no frame dropped', async () => {
        // Given a screen and a press during a window in which nothing dropped
        mockDelays([], 0);
        recordScreen('Home');
        now = 100;
        recordPress(PRESS_LABEL);

        // When the window is flushed and reported
        now = 5_000;
        await flush(5_000);
        report();

        // Then the native store is asked only once, for the whole window, and the press is sent with no delay
        expect(mockFetchFramesDelay).toHaveBeenCalledTimes(1);
        expect(getCountCalls(FRAME_DROPS.METRIC_ACTIVE_TIME)).toEqual([
            {value: 4_000, attributes: {screen: 'Home', interaction: FRAME_DROPS.NONE, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
            {value: 1_000, attributes: {screen: 'Home', interaction: PRESS_LABEL, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
        ]);
        expect(getCountCalls(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([]);
        expect(mockDistribution).toHaveBeenCalledWith(FRAME_DROPS.METRIC_INTERACTION_DELAY, 0, {
            unit: 'millisecond',
            attributes: {[FRAME_DROPS.ATTRIBUTE_PLATFORM]: PLATFORM, [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: DEVICE_TIER, screen: 'Home', interaction: PRESS_LABEL},
        });
    });

    it('reports the first window after launch as one startup total with a single query', async () => {
        // Given a fresh launch with jank everywhere: a screen, a press, an API response and a long task
        stopFrameDropMonitor();
        now = 0;
        startFrameDropMonitor();
        mockDelays([], 1.2);
        recordScreen('Home');
        now = 1_000;
        recordPress(PRESS_LABEL);
        startOperation(`${FRAME_DROPS.OPERATION_API_PREFIX}ReconnectApp`);
        longTaskCallback?.({getEntries: () => [{startTime: 1_500, duration: 400}]});

        // When the launch window is flushed and reported
        now = 30_000;
        await flush(30_000);
        report();

        // Then it costs one native query and everything goes to "startup", which ManualAppStartup measures in detail
        const startup = {screen: FRAME_DROPS.STARTUP, interaction: FRAME_DROPS.STARTUP, operation: FRAME_DROPS.STARTUP, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.STARTUP};
        expect(mockFetchFramesDelay).toHaveBeenCalledTimes(1);
        expect(getCountCalls(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([{value: 1_200, attributes: startup}]);
        expect(getCountCalls(FRAME_DROPS.METRIC_ACTIVE_TIME)).toEqual([{value: 30_000, attributes: startup}]);
        expect(getCountCalls(FRAME_DROPS.METRIC_LONG_TASK_COUNT)).toEqual([{value: 1, attributes: startup}]);
        expect(mockDistribution).not.toHaveBeenCalled();
    });

    it('attributes dropped frames to the context they happened in', async () => {
        // Given an API response being applied while frames dropped
        recordScreen('Search_Root');
        now = 1_000;
        startOperation(`${FRAME_DROPS.OPERATION_API_PREFIX}Search`);
        mockDelays([
            {start: 0, end: 5_000, delaySeconds: 0.3},
            {start: 0, end: 1_000, delaySeconds: 0.05},
        ]);

        // When the window is flushed and reported
        now = 5_000;
        await flush(5_000);
        report();

        // Then each part of the delay goes to the context that was active when the frames dropped
        expect(getCountCalls(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([
            {value: 50, attributes: {screen: 'Search_Root', interaction: FRAME_DROPS.NONE, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
            {value: 250, attributes: {screen: 'Search_Root', interaction: FRAME_DROPS.NONE, operation: 'api.Search', [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
        ]);
    });

    it('sends the operations running alongside the one that owns the frames', async () => {
        // Given a Pusher update still being applied when an API response starts being applied, while frames dropped
        recordScreen('Search_Root');
        startOperation(FRAME_DROPS.OPERATION_PUSHER);
        now = 1_000;
        startOperation(`${FRAME_DROPS.OPERATION_API_PREFIX}Search`);
        mockDelays([
            {start: 0, end: 5_000, delaySeconds: 0.3},
            {start: 0, end: 1_000, delaySeconds: 0.05},
        ]);

        // When the window is flushed and reported
        now = 5_000;
        await flush(5_000);
        report();

        // Then each delay keeps one owning operation and lists every operation that was running, so it is counted once
        expect(getConcurrentOperations(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([
            {value: 50, operation: FRAME_DROPS.OPERATION_PUSHER, concurrentOperations: '[pusher]'},
            {value: 250, operation: 'api.Search', concurrentOperations: '[api.Search][pusher]'},
        ]);
    });

    it('finds a single drop among many segments with a binary search', async () => {
        // Given four screens in one window, and frames that dropped only on the last one
        recordScreen('A');
        now = 1_000;
        recordScreen('B');
        now = 2_000;
        recordScreen('C');
        now = 3_000;
        recordScreen('D');
        mockDelays([
            {start: 0, end: 4_000, delaySeconds: 0.2},
            {start: 0, end: 2_000, delaySeconds: 0},
            {start: 2_000, end: 3_000, delaySeconds: 0},
        ]);

        // When the window is flushed and reported
        now = 4_000;
        await flush(4_000);
        report();

        // Then the whole window, the empty left half and one quarter are queried, and the rest is derived by subtraction
        expect(mockFetchFramesDelay).toHaveBeenCalledTimes(3);
        expect(getCountCalls(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([
            {value: 200, attributes: {screen: 'D', interaction: FRAME_DROPS.NONE, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
        ]);
    });

    it('gives segments it could not resolve within the query budget to "unattributed", time and delay alike', async () => {
        // Given 40 screens of 50ms each, every one with 5ms of delay, so resolving all of them needs more queries than allowed
        for (let i = 0; i < 40; i++) {
            now = i * 50;
            recordScreen(`Screen${i}`);
        }
        mockFetchFramesDelay.mockImplementation((startSeconds, endSeconds) => Promise.resolve((toTimelineTime(endSeconds) - toTimelineTime(startSeconds)) / 10_000));

        // When the window is flushed and reported
        now = 2_000;
        await flush(2_000);
        report();

        // Then the budget holds, nothing is lost, and the unresolved part isn't credited to the screens as healthy time
        expect(mockFetchFramesDelay.mock.calls.length).toBeLessThanOrEqual(FRAME_DROPS.MAX_QUERIES_PER_FLUSH);
        expect(sumCounts(FRAME_DROPS.METRIC_FRAME_DELAY)).toBe(200);
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(2_000);
        const unattributed = {
            screen: FRAME_DROPS.UNATTRIBUTED,
            interaction: FRAME_DROPS.UNATTRIBUTED,
            operation: FRAME_DROPS.UNATTRIBUTED,
            [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.UNATTRIBUTED,
        };
        const unattributedTime = getCountCalls(FRAME_DROPS.METRIC_ACTIVE_TIME).find(({attributes}) => attributes?.screen === FRAME_DROPS.UNATTRIBUTED);
        expect(unattributedTime?.attributes).toEqual(unattributed);
        expect(unattributedTime?.value).toBeGreaterThan(0);
    });

    it('spends the query budget on the press first when a busy window has more drops than it can split', async () => {
        // Given 20 janky screens in one window, with a press on the last one
        for (let i = 0; i < 20; i++) {
            now = i * 100;
            recordScreen(`Screen${i}`);
        }
        now = 1_950;
        recordPress(PRESS_LABEL);
        mockFetchFramesDelay.mockImplementation((startSeconds, endSeconds) => Promise.resolve((toTimelineTime(endSeconds) - toTimelineTime(startSeconds)) / 10_000));

        // When the window is flushed after the press window ended
        now = 3_000;
        await flush(3_000);

        // Then the press still gets its own measured delay instead of being lost to the query budget
        expect(mockDistribution).toHaveBeenCalledWith(FRAME_DROPS.METRIC_INTERACTION_DELAY, 100, {
            unit: 'millisecond',
            attributes: {[FRAME_DROPS.ATTRIBUTE_PLATFORM]: PLATFORM, [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: DEVICE_TIER, screen: 'Screen19', interaction: PRESS_LABEL},
        });
    });

    it('splits the press with more delay first when two presses compete for the query budget', async () => {
        // Given a window of 60 screens with two presses, one with 5 ms of delay spread over it and one with 200 ms in a single screen
        for (let i = 0; i < 60; i++) {
            now = i * 50;
            recordScreen(`Screen${i}`);
            if (i === 0 || i === 40) {
                recordPress(PRESS_LABEL);
            }
        }
        const overlapMs = (start: number, end: number, from: number, to: number) => Math.max(0, Math.min(end, to) - Math.max(start, from));
        mockFetchFramesDelay.mockImplementation((startSeconds, endSeconds) => {
            const start = toTimelineTime(startSeconds);
            const end = toTimelineTime(endSeconds);
            return Promise.resolve((overlapMs(start, end, 0, 1_000) * 0.005) / 1_000 + (overlapMs(start, end, 2_500, 2_550) * 0.2) / 50);
        });

        // When the window is flushed after both press windows ended
        now = 3_000;
        await flush(3_000);

        // Then the budget goes to the press with 200 ms of delay instead of being spent on the one with 5 ms, which is not sent as smooth
        expect(mockDistribution).toHaveBeenCalledTimes(1);
        expect(mockDistribution).toHaveBeenCalledWith(FRAME_DROPS.METRIC_INTERACTION_DELAY, 200, {
            unit: 'millisecond',
            attributes: {[FRAME_DROPS.ATTRIBUTE_PLATFORM]: PLATFORM, [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: DEVICE_TIER, screen: 'Screen40', interaction: PRESS_LABEL},
        });
    });

    it('sends no delay for a press whose window could not be measured', async () => {
        // Given a press in a window the native store can't answer for
        mockFetchFramesDelay.mockResolvedValue(undefined);
        recordScreen('Home');
        recordPress(PRESS_LABEL);

        // When the window is flushed after the press window ended
        now = 5_000;
        await flush(5_000);

        // Then the press is not sent as a smooth one
        expect(mockDistribution).not.toHaveBeenCalled();
    });

    it('reports the frame delay of a press that spans two flushes once its window has ended', async () => {
        // Given a press shortly before the first flush, with frames dropping after that flush
        recordScreen('Home');
        now = 4_500;
        recordPress(PRESS_LABEL);
        mockDelays([
            {start: 0, end: 5_000, delaySeconds: 0},
            {start: 5_000, end: 10_000, delaySeconds: 0.12},
            {start: 5_000, end: 5_500, delaySeconds: 0.12},
        ]);

        // When both windows are flushed
        now = 5_000;
        await flush(5_000);
        const distributionCallsAfterFirstFlush = mockDistribution.mock.calls.length;
        now = 10_000;
        await flush(10_000);

        // Then the press is reported once, after its window ended, with the delay from both windows
        expect(distributionCallsAfterFirstFlush).toBe(0);
        expect(mockDistribution).toHaveBeenCalledTimes(1);
        expect(mockDistribution).toHaveBeenCalledWith(FRAME_DROPS.METRIC_INTERACTION_DELAY, 120, {
            unit: 'millisecond',
            attributes: {[FRAME_DROPS.ATTRIBUTE_PLATFORM]: PLATFORM, [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: DEVICE_TIER, screen: 'Home', interaction: PRESS_LABEL},
        });
    });

    it('attributes frames to the telemetry span that was running, not to helper spans or runtime names', async () => {
        // Given a report being opened (a span from the list), a request phase span started during it, and a span whose name was built at runtime
        mockDelays([], 0.2);
        recordScreen('Report');
        startFlow(CONST.TELEMETRY.SPAN_OPEN_REPORT);
        startFlow(CONST.TELEMETRY.SPAN_SEARCH_DATA.APPLY);
        startFlow('Report Lincoln Foster');

        // When the window is flushed and reported
        now = 5_000;
        await flush(5_000);
        report();

        // Then the delay is grouped under the known span, and the runtime name never leaves the device
        expect(getCountCalls(FRAME_DROPS.METRIC_FRAME_DELAY)).toEqual([
            {value: 200, attributes: {screen: 'Report', interaction: FRAME_DROPS.NONE, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: CONST.TELEMETRY.SPAN_OPEN_REPORT}},
        ]);
        expect(JSON.stringify(mockCount.mock.calls)).not.toContain('Lincoln');
    });

    it('never reports a press label that is not a static Sentry label', async () => {
        // Given a press whose label was built at runtime from user data, like Switch does with its accessibility label
        mockDelays([], 0);
        recordScreen('Home');
        recordPress('Enable tag: Client ACME Corp');

        // When the window is flushed and reported
        now = 5_000;
        await flush(5_000);
        report();

        // Then the label never leaves the device, and the press is still sent as a generic press
        expect(JSON.stringify([mockCount.mock.calls, mockDistribution.mock.calls])).not.toContain('ACME');
        expect(mockDistribution).toHaveBeenCalledWith(FRAME_DROPS.METRIC_INTERACTION_DELAY, 0, {
            unit: 'millisecond',
            attributes: {[FRAME_DROPS.ATTRIBUTE_PLATFORM]: PLATFORM, [FRAME_DROPS.ATTRIBUTE_DEVICE_TIER]: DEVICE_TIER, screen: 'Home', interaction: FRAME_DROPS.INTERACTION_UNLABELED_PRESS},
        });
    });

    it('attributes a long task to the context it overlaps most, not to the one before it', async () => {
        // Given a long task that started just before the press it was running (the press is recorded from inside the task)
        mockDelays([], 0);
        recordScreen('Home');
        now = 1_000;
        recordPress(PRESS_LABEL);

        // When the long task is observed and attributed during the flush
        now = 5_000;
        longTaskCallback?.({getEntries: () => [{startTime: 990, duration: 300}]});
        await flush(5_000);
        report();

        // Then it lands on the press rather than on the idle time before it
        expect(getCountCalls(FRAME_DROPS.METRIC_LONG_TASK_COUNT)).toEqual([
            {value: 1, attributes: {screen: 'Home', interaction: PRESS_LABEL, operation: FRAME_DROPS.NONE, [FRAME_DROPS.ATTRIBUTE_ACTIVE_SPAN]: FRAME_DROPS.NONE}},
        ]);
    });

    it('still measures the last window when the app goes to the background during a flush', async () => {
        // Given a flush that is waiting for its first native answer
        recordScreen('Home');
        let resolveFirstQuery: (delaySeconds: number) => void = () => {};
        mockFetchFramesDelay.mockImplementationOnce(
            () =>
                new Promise<number>((resolve) => {
                    resolveFirstQuery = resolve;
                }),
        );
        mockFetchFramesDelay.mockResolvedValue(0);
        now = 5_000;
        const firstFlush = flush(5_000);
        while (!mockFetchFramesDelay.mock.calls.length) {
            // The flush is queued, so its first query starts a few microtasks later.
            await Promise.resolve();
        }

        // When the app goes to the background before the answer arrives
        now = 8_000;
        appStateListener?.('background');
        resolveFirstQuery(0);
        await firstFlush;
        await flush(8_000);

        // Then the window up to the moment the app left is queried too, and everything is reported once
        expect(mockFetchFramesDelay).toHaveBeenCalledTimes(2);
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(8_000);
    });

    it('does nothing in a session that is not sampled', async () => {
        // Given an app launch that falls outside the sample
        stopFrameDropMonitor();
        jest.spyOn(Math, 'random').mockReturnValue(1 - Number.EPSILON);
        startFrameDropMonitor();
        mockDelays([], 0.5);

        // When the user navigates, presses something and the window is flushed and reported
        recordScreen('Home');
        recordPress(PRESS_LABEL);
        now = 5_000;
        await flush(5_000);
        report();

        // Then the native store is never asked and nothing is sent to Sentry
        expect(mockFetchFramesDelay).not.toHaveBeenCalled();
        expect(mockCount).not.toHaveBeenCalled();
        expect(mockDistribution).not.toHaveBeenCalled();
    });

    it('sends what it has right away when the app goes to the background, before the last window is measured', async () => {
        // Given a flushed window, and a native store that hasn't answered for the window after it yet
        mockDelays([], 0);
        recordScreen('Home');
        now = 5_000;
        await flush(5_000);
        let resolveLastWindow: (delaySeconds: number) => void = () => {};
        mockFetchFramesDelay.mockImplementationOnce(
            () =>
                new Promise<number>((resolve) => {
                    resolveLastWindow = resolve;
                }),
        );

        // When the app goes to the background
        now = 8_000;
        appStateListener?.('background');

        // Then what was already aggregated is sent and flushed to Sentry without waiting for the native store
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(5_000);
        expect(Sentry.flush).toHaveBeenCalled();

        // Then the last window follows once the native store answers
        while (mockFetchFramesDelay.mock.calls.length < 2) {
            // The last window's flush is queued, so its query starts a few microtasks later.
            await Promise.resolve();
        }
        resolveLastWindow(0);
        await flush(8_000);
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(8_000);
    });

    it('sends what it has and stops for good when NewDot hands over to OldDot', async () => {
        // Given a flushed window and a window that hasn't been flushed yet, on a NewDot screen
        mockDelays([], 0);
        recordScreen('Home');
        now = 5_000;
        await flush(5_000);
        now = 8_000;

        // When NewDot closes in favor of OldDot, and AppState still reports active during the dismissal
        suspendFrameDropMonitor();
        appStateListener?.('active');

        // Then what was already aggregated is sent and flushed to Sentry right away, before the runtime goes away
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(5_000);
        expect(Sentry.flush).toHaveBeenCalled();

        // Then the last window is sent once its native query answers, and nothing is measured after
        await flush(8_000);
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(8_000);
        mockFetchFramesDelay.mockClear();
        now = 40_000;
        recordPress(PRESS_LABEL);
        await flush(40_000);
        expect(mockFetchFramesDelay).not.toHaveBeenCalled();
    });

    it('flushes at the latest after a timeout on a screen that never leaves the JS thread idle, without piling up callbacks', async () => {
        // Given a JS thread that is never idle, so idle callbacks only run when their timeout expires
        const requestIdleCallbackMock = jest.fn<void, [() => void, {timeout: number}]>();
        (globalThis as {requestIdleCallback?: unknown}).requestIdleCallback = requestIdleCallbackMock;
        mockDelays([], 0);
        recordScreen('Home');
        now = 5_000;

        // When two flush intervals pass while the first callback is still waiting
        scheduleFlush();
        scheduleFlush();

        // Then a single callback is waiting, and it has a timeout so it still runs
        expect(requestIdleCallbackMock).toHaveBeenCalledTimes(1);
        expect(requestIdleCallbackMock).toHaveBeenCalledWith(expect.any(Function), {timeout: FRAME_DROPS.IDLE_FLUSH_TIMEOUT_MS});

        // When the timeout expires and the callback runs
        requestIdleCallbackMock.mock.calls.at(0)?.[0]();
        await flush(now);

        // Then the window is flushed
        expect(mockFetchFramesDelay).toHaveBeenCalled();
    });

    it('turns itself off when native frame tracking never answers', async () => {
        // Given a native store that can't answer, e.g. native Sentry isn't initialized in a development build
        mockFetchFramesDelay.mockResolvedValue(undefined);
        recordScreen('Home');

        // When it stays unanswered for the allowed number of flushes
        for (let i = 1; i <= FRAME_DROPS.MAX_UNMEASURED_FLUSHES; i++) {
            now = i * 30_000;
            await flush(now);
        }
        report();
        mockFetchFramesDelay.mockClear();
        now += 30_000;
        recordPress(PRESS_LABEL);
        await flush(now);

        // Then nothing unmeasured is reported and the monitor stops recording and querying
        expect(mockCount).not.toHaveBeenCalled();
        expect(mockFetchFramesDelay).not.toHaveBeenCalled();
    });

    it('sends the windows it measured before turning itself off', async () => {
        // Given a measured window, after which native frame tracking stops answering
        mockFetchFramesDelay.mockResolvedValueOnce(0);
        recordScreen('Home');
        now = 30_000;
        await flush(now);
        mockFetchFramesDelay.mockResolvedValue(undefined);

        // When it stays unanswered for the allowed number of flushes
        for (let i = 2; i <= FRAME_DROPS.MAX_UNMEASURED_FLUSHES + 1; i++) {
            now = i * 30_000;
            await flush(now);
        }

        // Then the measured window is reported without waiting for a report that would never come
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(30_000);
    });

    it('keeps measuring when the windows it loses are the ones the app left before they were queried', async () => {
        // Given a native store that is cleared whenever the app stops being active, like Sentry's iOS frame tracker
        mockFetchFramesDelay.mockResolvedValue(undefined);
        recordScreen('Home');

        // When the user leaves the app and comes back more times than the unmeasured limit
        for (let i = 1; i <= FRAME_DROPS.MAX_UNMEASURED_FLUSHES + 1; i++) {
            now = i * 10_000;
            appStateListener?.('inactive');
            await flush(now);
            now += 1_000;
            appStateListener?.('active');
        }
        mockFetchFramesDelay.mockResolvedValue(0);
        now += 30_000;
        await flush(now);
        report();

        // Then the monitor is still running and measures the next window
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(30_000);
    });

    it('waits for the JS thread to be idle before a periodic report', async () => {
        // Given a JS thread whose idle callbacks are run by the test, and a report that is due
        const idleCallbacks: Array<() => void> = [];
        (globalThis as {requestIdleCallback?: unknown}).requestIdleCallback = (callback: () => void) => idleCallbacks.push(callback);
        mockDelays([], 0);
        recordScreen('Home');
        now = FRAME_DROPS.REPORT_INTERVAL_MS + 2_000;

        // When the flush runs and its native query answers
        scheduleFlush();
        idleCallbacks.shift()?.();
        await flush(now - FRAME_DROPS.SETTLE_MS);

        // Then nothing is reported until the JS thread is idle again
        expect(mockCount).not.toHaveBeenCalled();
        idleCallbacks.shift()?.();
        expect(sumCounts(FRAME_DROPS.METRIC_ACTIVE_TIME)).toBe(FRAME_DROPS.REPORT_INTERVAL_MS + 1_000);
    });
});
