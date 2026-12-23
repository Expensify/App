import addManualAppStartupSpan from '@libs/telemetry/middlewares/addManualAppStartupSpan';

import CONST from '@src/CONST';

import type {TransactionEvent} from '@sentry/core';

const mockLogBenchmarkSpanEnd = jest.fn<void, [string, number]>();
jest.mock('@libs/telemetry/logBenchmarkSpanEnd', () => ({
    __esModule: true,
    default: (name: string, durationMs: number) => mockLogBenchmarkSpanEnd(name, durationMs),
}));

type ChildSpan = NonNullable<TransactionEvent['spans']>[number];
type SpanData = Record<string, string | number | boolean>;

const PROCESS_START = 100;
const SPLASH_HIDDEN = 105;

function buildBootsplashSpan(data: SpanData = {}): ChildSpan {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry protocol field names
    return {span_id: 'bootsplash', trace_id: 'trace', start_timestamp: 102, timestamp: SPLASH_HIDDEN, data, op: 'BootsplashVisible'};
}

function buildAppStart({op = 'app.start', data = {}, spans = [buildBootsplashSpan()]}: {op?: string; data?: SpanData; spans?: ChildSpan[]} = {}): TransactionEvent {
    return {
        type: 'transaction',
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry protocol field names
        start_timestamp: PROCESS_START,
        timestamp: SPLASH_HIDDEN,
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry protocol field names
        contexts: {trace: {span_id: 'root', trace_id: 'trace', op, data}},
        spans,
    };
}

async function getStartupSpan(event: TransactionEvent) {
    const result = await addManualAppStartupSpan(event, {});
    return result?.spans?.find((span) => span.op === 'ManualAppStartup');
}

describe('addManualAppStartupSpan', () => {
    beforeEach(() => mockLogBenchmarkSpanEnd.mockClear());

    it('adds ManualAppStartup from process start to splash hide on a cold start', async () => {
        // Given an app start Sentry measured from process start until the splash screen was hidden
        const event = buildAppStart({data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 5000, [CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_TYPE]: 'cold'}});

        // When the transaction is about to be sent
        const span = await getStartupSpan(event);

        // Then existing ManualAppStartup queries keep working, with the times Sentry measured and a marker for the new start point
        expect(span).toMatchObject({
            /* eslint-disable @typescript-eslint/naming-convention -- Sentry protocol field names */
            start_timestamp: PROCESS_START,
            parent_span_id: 'root',
            trace_id: 'trace',
            /* eslint-enable @typescript-eslint/naming-convention */
            timestamp: SPLASH_HIDDEN,
            description: 'ManualAppStartup',
            data: {[CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]: 'process_start'},
        });
        // And the local benchmark tooling still gets the duration it waits for
        expect(mockLogBenchmarkSpanEnd).toHaveBeenCalledWith('ManualAppStartup', 5000);
    });

    it('marks a warm start as starting when the Activity was created', async () => {
        // Given a process that was already running, for example because of a push notification
        const event = buildAppStart({data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 5000, [CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_TYPE]: 'warm'}});

        // When the transaction is about to be sent
        const span = await getStartupSpan(event);

        // Then it can be told apart from cold starts, which also include creating the process
        expect(span?.data[CONST.TELEMETRY.ATTRIBUTE_STARTUP_START_POINT]).toBe('activity_create');
    });

    it('drops the app start when the user left before the splash screen was hidden', async () => {
        // Given an app start whose bootsplash span was canceled because the app went to the background
        const event = buildAppStart({
            data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 5000, [CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_TYPE]: 'cold'},
            spans: [buildBootsplashSpan({[CONST.TELEMETRY.ATTRIBUTE_CANCELED]: true})],
        });

        // When the transaction is about to be sent
        const result = await addManualAppStartupSpan(event, {});

        // Then nothing is sent, because the duration only says when the user left
        expect(result).toBeNull();
    });

    it('drops the app start when NewDot was opened from Classic', async () => {
        // Given an app start marked as a switch from Classic, whose start is the original launch
        const extendedSpan = {...buildBootsplashSpan({[CONST.TELEMETRY.ATTRIBUTE_IS_CLASSIC_TRANSITION]: true}), op: 'app.start.extended'};
        const event = buildAppStart({
            data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 45000},
            spans: [extendedSpan, buildBootsplashSpan()],
        });

        // When the transaction is about to be sent
        const result = await addManualAppStartupSpan(event, {});

        // Then nothing is sent, because the duration includes the time the user spent in Classic
        expect(result).toBeNull();
    });

    it('drops the app start when the bootsplash span is missing', async () => {
        // Given an app start without a bootsplash span, which Sentry ends at the first React render
        const event = buildAppStart({data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 1000}, spans: []});

        // When the transaction is about to be sent
        // Then nothing is sent, because it would look like a very fast startup
        expect(await addManualAppStartupSpan(event, {})).toBeNull();
    });

    it('removes child spans that Sentry cut off', async () => {
        // Given a network span that was still running when the app start was sent
        const cutOffSpan = {...buildBootsplashSpan(), op: 'PusherInit', status: 'cancelled'};
        const event = buildAppStart({data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_DURATION]: 5000}, spans: [buildBootsplashSpan(), cutOffSpan]});

        // When the transaction is about to be sent
        const result = await addManualAppStartupSpan(event, {});

        // Then only finished spans are sent, because the cut-off one has a false duration
        expect(result?.spans?.map((span) => span.op)).toEqual(['BootsplashVisible', 'ManualAppStartup']);
    });

    it('adds nothing when Sentry gave up on measuring the app start', async () => {
        // Given an app start that hit Sentry's deadline, so it carries no duration
        const event = buildAppStart({data: {[CONST.TELEMETRY.SENTRY_APP_START.ATTRIBUTE_TYPE]: 'cold'}});

        // When the transaction is about to be sent
        // Then ManualAppStartup does not report the 30 s deadline as a startup time
        expect(await getStartupSpan(event)).toBeUndefined();
    });

    it('leaves other transactions alone', async () => {
        // Given a transaction that is not an app start, like the ones iOS and web send
        const event = buildAppStart({op: 'ManualOpenReport'});

        // When it is about to be sent
        // Then it is passed through unchanged
        expect(await addManualAppStartupSpan(event, {})).toBe(event);
    });
});
