const FRAME_MS = 16;
const PROBE_LIFETIME_MS = 2000;

function moveBy(this: Element, distance: number) {
    this.scrollTop += distance;
    this.dispatchEvent(new Event('scroll'));
}

/**
 * jsdom has no element scrolling, so these stand in for the browser.
 * With `appliesScrollByTwice`, `scrollBy` moves the element again one frame later, like Safari on iOS 26.5.
 */
function mockBrowserScrolling({appliesScrollByTwice}: {appliesScrollByTwice: boolean}) {
    const browserScrollBy = jest.fn(function scrollBy(this: Element, optionsOrLeft?: ScrollToOptions | number, top?: number) {
        const distance = (typeof optionsOrLeft === 'object' ? optionsOrLeft.top : top) ?? 0;
        moveBy.call(this, distance);
        if (appliesScrollByTwice) {
            setTimeout(() => moveBy.call(this, distance), FRAME_MS);
        }
    });
    Element.prototype.scrollBy = browserScrollBy;
    Element.prototype.scrollTo = function scrollTo(this: Element, optionsOrLeft?: ScrollToOptions | number, top?: number) {
        const target = (typeof optionsOrLeft === 'object' ? optionsOrLeft.top : top) ?? this.scrollTop;
        moveBy.call(this, target - this.scrollTop);
    };
    return browserScrollBy;
}

/**
 * Jest resolves the polyfill to the empty native file, so the web file is loaded by its path.
 * It probes the browser as soon as it loads.
 */
function loadElementScrollByFix() {
    jest.isolateModules(() => {
        jest.requireActual('../../src/polyfills/ElementScrollBy.web.ts');
    });
}

describe('ElementScrollBy polyfill', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        Reflect.deleteProperty(Element.prototype, 'scrollBy');
        Reflect.deleteProperty(Element.prototype, 'scrollTo');
    });

    it('scrolls by the requested distance once in a browser that applies scrollBy twice', () => {
        // Given a browser that moves an element a second time one frame after scrollBy
        mockBrowserScrolling({appliesScrollByTwice: true});

        // When the fix has probed the browser, and a list then corrects its offset with both call forms of scrollBy
        loadElementScrollByFix();
        jest.advanceTimersByTime(FRAME_MS);
        const list = document.createElement('div');
        list.scrollTop = 100;
        list.scrollBy({top: 300});
        list.scrollBy(0, 50);
        jest.advanceTimersByTime(PROBE_LIFETIME_MS);

        // Then the list moved by exactly those distances, because a doubled correction sent the chat back to the top of a newly loaded page
        expect(list.scrollTop).toBe(450);

        // And the invisible probe element is gone
        expect(document.body.childElementCount).toBe(0);
    });

    it("keeps the browser's scrollBy when it applies the distance once", () => {
        // Given a browser without the bug
        const browserScrollBy = mockBrowserScrolling({appliesScrollByTwice: false});

        // When the fix has probed the browser and waited as long as it does for a second movement, and a list then calls scrollBy
        loadElementScrollByFix();
        jest.advanceTimersByTime(PROBE_LIFETIME_MS);
        document.createElement('div').scrollBy(0, 50);

        // Then the call reaches the browser's scrollBy, because other browsers use it to correct the offset without stopping a fling
        expect(browserScrollBy).toHaveBeenLastCalledWith(0, 50);

        // And the invisible probe element is gone
        expect(document.body.childElementCount).toBe(0);
    });
});
