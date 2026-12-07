/**
 * Fix for `Element.scrollBy` on iOS WebKit, where the element keeps moving one frame after the call:
 * - iOS 26.5 applies the distance twice. The element moves by the requested distance, and one frame later by the same distance again.
 * - iOS 27.0 moves by the whole pixels of the distance, and one frame later by the fraction it left out.
 *
 * LegendList keeps the visible rows in place with `scrollBy`. After a page of older chat messages loaded, the doubled
 * correction left the chat at the top of the new page, so the next page loaded right away, again and again. With the
 * late fraction, LegendList adds the pixels it saw missing to its next correction, so they are applied twice. A chat
 * opened at a linked message then moved up by a few pixels while its rows were measured, and back down afterwards.
 *
 * `scrollTo` is applied once and in full, so a browser that keeps moving after `scrollBy` gets one that calls `scrollTo` instead.
 */

/** The fraction is most of a pixel, so adding it late moves the probe by a whole pixel at any screen density. */
const PROBE_DISTANCE = 10.9;

/** The late movement arrives one frame after the probe's second scroll, so this leaves a busy page plenty of time to show it. */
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
 * Scrolls an invisible element and replaces `Element.scrollBy` if the browser moves it again after the call.
 * Browsers that apply the whole distance during the call keep their own `scrollBy`.
 */
function installElementScrollByFix() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;overflow:auto;opacity:0;pointer-events:none';
    probe.appendChild(document.createElement('div')).style.height = '100px';
    document.body.appendChild(probe);

    probe.scrollBy(0, PROBE_DISTANCE);
    let offsetAfterCall = probe.scrollTop;
    let hasScrolledAgain = false;

    probe.addEventListener('scroll', () => {
        if (probe.scrollTop !== offsetAfterCall) {
            Element.prototype.scrollBy = scrollByOnce;
            probe.remove();
            return;
        }
        if (hasScrolledAgain) {
            return;
        }
        hasScrolledAgain = true;

        // iOS 27.0 applies the first scroll of a new element in full, and also a scroll made while it reports an earlier one.
        // It only leaves the fraction for later when the element scrolls again in a task of its own.
        setTimeout(() => {
            probe.scrollBy(0, PROBE_DISTANCE);
            offsetAfterCall = probe.scrollTop;

            // A page that is still loading can take longer than the lifetime to report the first scroll, so the lifetime starts here.
            setTimeout(() => probe.remove(), PROBE_LIFETIME_MS);
        }, 0);
    });
}

installElementScrollByFix();
