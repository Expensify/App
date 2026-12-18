import createMock from '../utils/createMock';

// Jest resolves the native variant by default.
const prefetchDeferredAssets = jest.requireActual<{default: () => void}>('@libs/prefetchDeferredAssets/index.web.ts').default;

describe('prefetchDeferredAssets (web)', () => {
    const originalFetch = global.fetch;
    const originalRequestIdleCallback = global.requestIdleCallback;

    afterAll(() => {
        global.fetch = originalFetch;
        global.requestIdleCallback = originalRequestIdleCallback;
    });

    it('downloads every deferred file once, at low priority, when the browser is idle', async () => {
        // Given the deferred links in the page
        document.head.innerHTML = [
            '<template data-deferred-prefetch><link rel="prefetch" as="script" href="/pdf.worker.min.0123456789.js"></template>',
            '<template data-deferred-prefetch><link rel="prefetch" as="fetch" href="/Hands.0123456789.lottie"></template>',
        ].join('');
        const fetchMock = jest.fn(() => Promise.resolve(createMock<Response>({blob: () => Promise.resolve(new Blob())})));
        global.fetch = fetchMock;
        let runIdleCallback: () => void = () => {};
        global.requestIdleCallback = jest.fn((callback: IdleRequestCallback) => {
            runIdleCallback = () => callback(createMock<IdleDeadline>({didTimeout: false, timeRemaining: () => 50}));
            return 1;
        });

        // When the app starts
        prefetchDeferredAssets();

        // Then nothing downloads before idle
        expect(fetchMock).not.toHaveBeenCalled();

        // When the browser is idle
        runIdleCallback();
        await Promise.resolve();

        // Then each file is fetched once at low priority
        expect(fetchMock.mock.calls).toEqual([
            ['/pdf.worker.min.0123456789.js', {priority: 'low'}],
            ['/Hands.0123456789.lottie', {priority: 'low'}],
        ]);
        expect(document.querySelectorAll('template[data-deferred-prefetch]')).toHaveLength(0);
    });
});
