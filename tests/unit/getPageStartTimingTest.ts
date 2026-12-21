import getPageStartTiming, {MAX_PRE_JS_DURATION_MS} from '@libs/telemetry/getPageStartTiming/index.web';

import CONST from '@src/CONST';

type NavigationEntry = {type: string; responseEnd: number; activationStart?: number};
type ResourceEntry = {name: string; initiatorType: string; responseEnd: number; transferSize: number};
type EntriesByType = {
    navigation?: NavigationEntry[];
    resource?: ResourceEntry[];
};

function mockEntries(entries: EntriesByType) {
    // jsdom has no resource or navigation timing, so the entries the browser would record are supplied here
    Object.defineProperty(performance, 'getEntriesByType', {
        configurable: true,
        value: (type: keyof EntriesByType) => (entries[type] ?? []).map((entry) => ({...entry, entryType: type})),
    });
}

function ownScript(path: string, responseEnd: number, transferSize: number): ResourceEntry {
    return {name: `${window.location.origin}${path}`, initiatorType: 'script', responseEnd, transferSize};
}

describe('getPageStartTiming', () => {
    beforeEach(() => {
        jest.spyOn(performance, 'now').mockReturnValue(2_000);
        window.pageHiddenBeforeAppStart = undefined;
    });

    afterEach(() => {
        jest.restoreAllMocks();
        Reflect.deleteProperty(performance, 'getEntriesByType');
    });

    it('returns undefined when the browser has no navigation entry', () => {
        // Given a browser that exposes no navigation timing for this document
        mockEntries({});

        // When the timing is read
        const timing = getPageStartTiming();

        // Then there is nothing to backdate to, so the caller keeps starting the span when our JavaScript runs
        expect(timing).toBeUndefined();
    });

    it('splits the wait before our JavaScript into document, script download and script run stages', () => {
        // Given a reload where the HTML arrived at 300 ms and our two scripts finished downloading at 900 ms and 1,200 ms,
        // plus a third-party script whose size we cannot read
        mockEntries({
            navigation: [{type: 'reload', responseEnd: 300}],
            resource: [
                ownScript('/main.js', 1_200, 400_000),
                ownScript('/vendors.js', 900, 600_000),
                {name: 'https://cdn.example.com/tag.js', initiatorType: 'script', responseEnd: 1_500, transferSize: 0},
            ],
        });

        // When the timing is read at 2,000 ms
        const timing = getPageStartTiming();

        // Then each stage ends where the next begins, and only our own scripts count toward the download stage and bytes
        expect(timing).toEqual({
            navigationType: 'reload',
            pageStart: 0,
            documentLoaded: 300,
            scriptsLoaded: 1_200,
            jsStart: 2_000,
            scriptTransferBytes: 1_000_000,
            effectiveConnectionType: undefined,
            skipReason: undefined,
        });
    });

    it('reports zero script bytes when every script came from the cache', () => {
        // Given a warm-cache load where our script was served from the HTTP cache
        mockEntries({
            navigation: [{type: 'navigate', responseEnd: 50}],
            resource: [ownScript('/main.js', 120, 0)],
        });

        // When the timing is read
        const timing = getPageStartTiming();

        // Then zero bytes tells dashboards this was a warm-cache load
        expect(timing?.scriptTransferBytes).toBe(0);
    });

    it('starts a prerendered page at its activation instead of its navigation start', () => {
        // Given a page that was prerendered and only shown to the user at 1,500 ms, after its HTML had already loaded
        mockEntries({
            navigation: [{type: 'prerender', responseEnd: 400, activationStart: 1_500}],
        });

        // When the timing is read
        const timing = getPageStartTiming();

        // Then the user's wait starts at activation, and the document stage collapses because it finished before then
        expect(timing?.pageStart).toBe(1_500);
        expect(timing?.documentLoaded).toBe(1_500);
    });

    it('asks the caller to keep the old start when the tab was hidden before our JavaScript ran', () => {
        // Given a tab opened in the background, which the inline script in index.html flags
        mockEntries({navigation: [{type: 'navigate', responseEnd: 300}]});
        window.pageHiddenBeforeAppStart = true;

        // When the timing is read
        const timing = getPageStartTiming();

        // Then the time spent in the background is not counted as the user's wait
        expect(timing?.skipReason).toBe(CONST.TELEMETRY.PAGE_START_SKIP_REASON.HIDDEN);
    });

    it('asks the caller to keep the old start when the wait before our JavaScript is implausibly long', () => {
        // Given a load where our JavaScript ran more than a minute after page start, as after a device sleep
        jest.spyOn(performance, 'now').mockReturnValue(MAX_PRE_JS_DURATION_MS + 1);
        mockEntries({navigation: [{type: 'navigate', responseEnd: 300}]});

        // When the timing is read
        const timing = getPageStartTiming();

        // Then the load is treated as interrupted rather than slow
        expect(timing?.skipReason).toBe(CONST.TELEMETRY.PAGE_START_SKIP_REASON.STALE);
    });
});
