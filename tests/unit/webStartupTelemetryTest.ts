import type {PageStartTiming} from '@libs/telemetry/getPageStartTiming/types';

import CONST from '@src/CONST';
import setupTelemetry from '@src/setup/telemetry/index.web';

import type {StartSpanOptions} from '@sentry/core';

// jest/setup.ts mocks '@src/setup/telemetry' globally; unmock so the real web implementation runs.
jest.unmock('@src/setup/telemetry');
jest.unmock('@src/setup/telemetry/index.web');

type StartupSpanStub = {setAttributes: jest.Mock};
type RecordedStage = {name: string; startTime: StartSpanOptions['startTime']; endTime?: number};

const mockGetPageStartTiming = jest.fn<PageStartTiming | undefined, []>();
const mockStartSpan = jest.fn<StartupSpanStub | undefined, [string, StartSpanOptions]>();
const mockStartInactiveSpan = jest.fn<{end: (endTime: number) => void}, [StartSpanOptions]>();

jest.mock('@libs/telemetry/getPageStartTiming', () => ({
    __esModule: true,
    default: () => mockGetPageStartTiming(),
}));
jest.mock('@src/setup/telemetry/setupSentry', () => jest.fn());
jest.mock('@src/setup/telemetry/reportModuleInitTimes', () => jest.fn());
jest.mock('@libs/telemetry/activeSpans', () => ({
    startSpan: (spanID: string, options: StartSpanOptions) => mockStartSpan(spanID, options),
}));
jest.mock('@sentry/react-native', () => ({
    startInactiveSpan: (options: StartSpanOptions) => mockStartInactiveSpan(options),
}));

const TIME_ORIGIN = 1_000_000;

const BASE_TIMING: PageStartTiming = {
    navigationType: 'navigate',
    pageStart: 0,
    documentLoaded: 300,
    scriptsLoaded: 1_200,
    jsStart: 2_000,
    scriptTransferBytes: 1_000_000,
    effectiveConnectionType: '4g',
};

function getStartSpanOptions(spanID: string): StartSpanOptions | undefined {
    return mockStartSpan.mock.calls.find(([calledSpanID]) => calledSpanID === spanID)?.[1];
}

describe('web startup telemetry', () => {
    let startupSpan: StartupSpanStub;
    let recordedStages: RecordedStage[];

    beforeEach(() => {
        jest.clearAllMocks();
        // timeOrigin is a getter on the Performance prototype, so jest.spyOn cannot reach it
        Object.defineProperty(performance, 'timeOrigin', {configurable: true, value: TIME_ORIGIN});
        global.requestIdleCallback = jest.fn();
        startupSpan = {setAttributes: jest.fn()};
        recordedStages = [];
        mockStartSpan.mockImplementation((spanID) => (spanID === CONST.TELEMETRY.SPAN_APP_STARTUP ? startupSpan : undefined));
        mockStartInactiveSpan.mockImplementation((options) => {
            const stage: RecordedStage = {name: options.name, startTime: options.startTime};
            recordedStages.push(stage);
            return {
                end: (endTime) => {
                    stage.endTime = endTime;
                },
            };
        });
    });

    afterEach(() => {
        // Removing the own property brings back the prototype getter
        Reflect.deleteProperty(performance, 'timeOrigin');
    });

    it('starts ManualAppStartup at page start and backdates one child span per stage before our JavaScript', () => {
        // Given a load where the HTML arrived at 300 ms, our scripts at 1,200 ms, and our JavaScript ran at 2,000 ms
        mockGetPageStartTiming.mockReturnValue(BASE_TIMING);

        // When telemetry is set up
        setupTelemetry();

        // Then the span starts at page start in epoch milliseconds, so the 2 s before our JavaScript is part of the duration
        expect(getStartSpanOptions(CONST.TELEMETRY.SPAN_APP_STARTUP)?.startTime).toBe(TIME_ORIGIN);

        // And the three stages tile the time before our JavaScript without gaps or overlap
        expect(recordedStages).toEqual([
            {name: CONST.TELEMETRY.SPAN_STARTUP_WEB_DOCUMENT_LOAD, startTime: TIME_ORIGIN, endTime: TIME_ORIGIN + 300},
            {name: CONST.TELEMETRY.SPAN_STARTUP_WEB_SCRIPT_LOAD, startTime: TIME_ORIGIN + 300, endTime: TIME_ORIGIN + 1_200},
            {name: CONST.TELEMETRY.SPAN_STARTUP_NEW_DOT_JS_INIT, startTime: TIME_ORIGIN + 1_200, endTime: TIME_ORIGIN + 2_000},
        ]);

        // And the attributes let dashboards slice by cache state and network, and subtract the time before our JavaScript
        expect(startupSpan.setAttributes).toHaveBeenCalledWith(
            expect.objectContaining({
                [CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]: CONST.TELEMETRY.STARTUP_START_POINT.PAGE_START,
                [CONST.TELEMETRY.ATTRIBUTE_NAVIGATION_TYPE]: 'navigate',
                [CONST.TELEMETRY.ATTRIBUTE_PRE_JS_DURATION_MS]: 2_000,
                [CONST.TELEMETRY.ATTRIBUTE_SCRIPT_TRANSFER_BYTES]: 1_000_000,
                [CONST.TELEMETRY.ATTRIBUTE_NETWORK_EFFECTIVE_TYPE]: '4g',
            }),
        );
    });

    it('starts a child span at our JavaScript so the earlier definition stays queryable', () => {
        // Given a normal load
        mockGetPageStartTiming.mockReturnValue(BASE_TIMING);

        // When telemetry is set up
        setupTelemetry();

        // Then a child span with no backdated start runs alongside ManualAppStartup
        const childOptions = getStartSpanOptions(CONST.TELEMETRY.SPAN_APP_STARTUP_FROM_JS_START);
        expect(childOptions?.parentSpan).toBe(startupSpan);
        expect(childOptions?.startTime).toBeUndefined();
    });

    it('keeps the JavaScript start and records why when the tab was hidden before our JavaScript ran', () => {
        // Given a tab that spent part of its load in the background
        mockGetPageStartTiming.mockReturnValue({...BASE_TIMING, skipReason: CONST.TELEMETRY.PAGE_START_SKIP_REASON.HIDDEN});

        // When telemetry is set up
        setupTelemetry();

        // Then the span is not backdated and has no stage spans, since background time is not the user's wait
        expect(getStartSpanOptions(CONST.TELEMETRY.SPAN_APP_STARTUP)?.startTime).toBeUndefined();
        expect(recordedStages).toEqual([]);
        expect(startupSpan.setAttributes).toHaveBeenCalledWith(
            expect.objectContaining({
                [CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]: CONST.TELEMETRY.STARTUP_START_POINT.JS_START,
                [CONST.TELEMETRY.ATTRIBUTE_PAGE_START_SKIP_REASON]: CONST.TELEMETRY.PAGE_START_SKIP_REASON.HIDDEN,
            }),
        );
    });

    it('keeps the JavaScript start when the browser has no navigation timing', () => {
        // Given an older browser without a navigation timing entry
        mockGetPageStartTiming.mockReturnValue(undefined);

        // When telemetry is set up
        setupTelemetry();

        // Then the span behaves as before and is marked so it can be told apart from backdated ones
        expect(getStartSpanOptions(CONST.TELEMETRY.SPAN_APP_STARTUP)?.startTime).toBeUndefined();
        expect(startupSpan.setAttributes).toHaveBeenCalledWith(
            expect.objectContaining({
                [CONST.TELEMETRY.ATTRIBUTE_PAGE_START_SKIP_REASON]: CONST.TELEMETRY.PAGE_START_SKIP_REASON.UNSUPPORTED,
            }),
        );
    });

    it('skips a stage that took no time', () => {
        // Given a load where our scripts were already downloaded when the HTML finished, as with a warm cache
        mockGetPageStartTiming.mockReturnValue({...BASE_TIMING, scriptsLoaded: 300});

        // When telemetry is set up
        setupTelemetry();

        // Then no zero-length script download span is sent
        expect(recordedStages.map((stage) => stage.name)).toEqual([CONST.TELEMETRY.SPAN_STARTUP_WEB_DOCUMENT_LOAD, CONST.TELEMETRY.SPAN_STARTUP_NEW_DOT_JS_INIT]);
    });

    it('creates no spans when the tab is hidden as our JavaScript runs', () => {
        // Given startSpan refuses to start because the app is not active
        mockGetPageStartTiming.mockReturnValue(BASE_TIMING);
        mockStartSpan.mockReturnValue(undefined);

        // When telemetry is set up
        setupTelemetry();

        // Then no stage spans or child span are created without a parent
        expect(recordedStages).toEqual([]);
        expect(mockStartSpan).toHaveBeenCalledTimes(1);
    });
});
