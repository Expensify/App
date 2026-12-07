/**
 * Fix for `Element.scrollBy` on iOS WebKit, measured on iOS 26.5: the browser applies the distance twice.
 * The element first moves by the requested distance, and one frame later it moves by the same distance again.
 *
 * LegendList keeps the visible rows in place with `scrollBy`. After a page of older chat messages loaded, the doubled
 * correction left the chat at the top of the new page, so the next page loaded right away, again and again.
 *
 * `scrollTo` is applied once, so a browser that doubles `scrollBy` gets one that calls `scrollTo` instead.
 */
const PROBE_DISTANCE = 10;

/** The doubled distance arrives one frame after the call, so this leaves a busy page plenty of time to show it. */
const PROBE_LIFETIME_MS = 2000;

function scrollByOnce(this: Element, optionsOrLeft?: ScrollToOptions | number, top?: number) {
    const options = typeof optionsOrLeft === 'object' ? optionsOrLeft : {left: optionsOrLeft, top};
    this.scrollTo({
        behavior: options.behavior,
        left: this.scrollLeft + (options.left ?? 0),
        top: this.scrollTop + (options.top ?? 0),
    });
}

/**
 * Scrolls an invisible element once and replaces `Element.scrollBy` if the browser moves it twice as far.
 * Browsers that apply the distance once keep their own `scrollBy`.
 */
function installElementScrollByFix() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;overflow:auto;opacity:0;pointer-events:none';
    probe.appendChild(document.createElement('div')).style.height = '100px';
    document.body.appendChild(probe);

    probe.addEventListener('scroll', () => {
        if (probe.scrollTop <= PROBE_DISTANCE) {
            return;
        }
        Element.prototype.scrollBy = scrollByOnce;
    });
    probe.scrollBy(0, PROBE_DISTANCE);
    setTimeout(() => probe.remove(), PROBE_LIFETIME_MS);
}

installElementScrollByFix();
