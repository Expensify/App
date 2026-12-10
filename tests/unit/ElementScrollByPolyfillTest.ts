const FRAME_MS = 16;
const PROBE_LIFETIME_MS = 2000;

/** The fix scrolls its probe a second time once the first scroll has been reported, and a browser with the bug moves the probe again one frame later. */
const PROBE_RESULT_MS = 2 * FRAME_MS;

function moveBy(this: Element, distance: number) {
    this.scrollTop += distance;
    setTimeout(() => this.dispatchEvent(new Event('scroll')), 0);
}

type ScrollByBehavior = 'appliesDistanceOnce' | 'appliesDistanceTwice' | 'appliesFractionLate';

/**
 * jsdom has no element scrolling, so these stand in for the browser. Scroll events arrive in the next task, as in a browser.
 * With `appliesDistanceTwice`, `scrollBy` moves the element again one frame later, like Safari on iOS 26.5.
 * With `appliesFractionLate`, `scrollBy` moves it by whole pixels and adds the fraction it left out one frame later,
 * like Safari on iOS 27.0, which only does so once the element has scrolled before. `scrollTo` lands on a whole pixel there and stays.
 */
function mockBrowserScrolling(scrollByBehavior: ScrollByBehavior) {
    const scrolledElements = new WeakSet<Element>();
    const browserScrollBy = jest.fn(function scrollBy(this: Element, optionsOrLeft?: ScrollToOptions | number, top?: number) {
        const distance = (typeof optionsOrLeft === 'object' ? optionsOrLeft.top : top) ?? 0;
        if (scrollByBehavior === 'appliesFractionLate') {
            const wholePixels = Math.trunc(distance);
            const hasScrolledBefore = scrolledElements.has(this);
            scrolledElements.add(this);
            moveBy.call(this, wholePixels);
            if (hasScrolledBefore) {
                setTimeout(() => moveBy.call(this, Math.round(distance) - wholePixels), FRAME_MS);
            }
            return;
        }
        moveBy.call(this, distance);
        if (scrollByBehavior === 'appliesDistanceTwice') {
            setTimeout(() => moveBy.call(this, distance), FRAME_MS);
        }
    });
    Element.prototype.scrollBy = browserScrollBy;
    Element.prototype.scrollTo = function scrollTo(this: Element, optionsOrLeft?: ScrollToOptions | number, top?: number) {
        const target = (typeof optionsOrLeft === 'object' ? optionsOrLeft.top : top) ?? this.scrollTop;
        scrolledElements.add(this);
        moveBy.call(this, (scrollByBehavior === 'appliesFractionLate' ? Math.trunc(target) : target) - this.scrollTop);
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
        mockBrowserScrolling('appliesDistanceTwice');

        // When the fix has probed the browser, and a list then corrects its offset with both call forms of scrollBy
        loadElementScrollByFix();
        jest.advanceTimersByTime(PROBE_RESULT_MS);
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

    it('leaves the list where scrollBy put it in a browser that adds the fraction of the distance one frame later', () => {
        // Given a browser that moves an element by whole pixels during scrollBy and by the fraction it left out one frame later
        mockBrowserScrolling('appliesFractionLate');

        // When the fix has probed the browser, and a list that has scrolled before corrects its offset by a distance with a fraction
        loadElementScrollByFix();
        jest.advanceTimersByTime(PROBE_RESULT_MS);
        const list = document.createElement('div');
        list.scrollTo({top: 100});
        list.scrollBy({top: 204.75});
        const offsetAfterCall = list.scrollTop;
        jest.advanceTimersByTime(PROBE_LIFETIME_MS);

        // Then the list is still where the call left it. LegendList adds the pixels it saw missing to its next correction,
        // so a late fraction was applied twice and moved a chat opened at a linked message up and back down
        expect(offsetAfterCall).toBe(304);
        expect(list.scrollTop).toBe(offsetAfterCall);

        // And the invisible probe element is gone
        expect(document.body.childElementCount).toBe(0);
    });

    it("keeps the browser's scrollBy when it applies the distance once", () => {
        // Given a browser without the bug
        const browserScrollBy = mockBrowserScrolling('appliesDistanceOnce');

        // When the fix has probed the browser and waited as long as it does for a second movement, and a list then calls scrollBy
        loadElementScrollByFix();
        jest.advanceTimersByTime(PROBE_RESULT_MS + PROBE_LIFETIME_MS);
        document.createElement('div').scrollBy(0, 50);

        // Then the call reaches the browser's scrollBy, because other browsers use it to correct the offset without stopping a fling
        expect(browserScrollBy).toHaveBeenLastCalledWith(0, 50);

        // And the invisible probe element is gone
        expect(document.body.childElementCount).toBe(0);
    });
});
