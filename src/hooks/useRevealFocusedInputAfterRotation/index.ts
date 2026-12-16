/**
 * iOS Safari resets the page scroll on rotation and doesn't bring the focused input back above the keyboard, and in
 * landscape its own reveal on focus can leave the line under the keyboard. So this scrolls the page and the scroll views
 * inside it to reveal the line being edited. It acts on the page's focused input, so it's used once at the app root.
 */
import {isMobileWebKit} from '@libs/Browser';
import getCaretRect from '@libs/getCaretRect';
import isEditableElement from '@libs/isEditableElement';
import isInLandscapeMode from '@libs/isInLandscapeMode';
import addViewportResizeListener from '@libs/VisualViewport';

import {useEffect} from 'react';

/** Safari opens the keyboard and settles the viewport well within this time after a focus */
const KEYBOARD_OPEN_DURATION_MS = 1000;

type VerticalArea = {top: number; bottom: number};

/**
 * Returns the rect to reveal: the selection's focus end, which the user moves, rather than its start. Only a
 * contenteditable input exposes its caret to window.getSelection(), so other inputs are revealed whole.
 */
function getRevealedRect(focusedElement: HTMLElement): DOMRect {
    const selection = window.getSelection();
    const focusNode = selection?.focusNode;
    if (!focusedElement.isContentEditable || !selection || !focusNode || !focusedElement.contains(focusNode)) {
        return focusedElement.getBoundingClientRect();
    }
    const caret = document.createRange();
    caret.setStart(focusNode, selection.focusOffset);
    return getCaretRect(caret) ?? focusedElement.getBoundingClientRect();
}

/**
 * Returns how far to scroll so the rect shows in the area, or 0 when it's within a pixel of that. When the area is
 * shorter than the rect, the rect's start is kept in view, as Safari does on focus.
 */
function getScrollDistance({top, bottom}: VerticalArea, area: VerticalArea): number {
    const scrollDistance = top < area.top || bottom - top > area.bottom - area.top ? top - area.top : Math.max(bottom - area.bottom, 0);
    return Math.abs(scrollDistance) < 1 ? 0 : scrollDistance;
}

/** Whether the revealed line moved up when scrollDistance is positive, or down when it's negative */
function hasMovedToward(focusedElement: HTMLElement, previousTop: number, scrollDistance: number): boolean {
    return (previousTop - getRevealedRect(focusedElement).top) * scrollDistance > 0;
}

/**
 * The part of the page above the keyboard, in the same coordinates as element rects. iOS 26 Safari reports the page
 * scroll as visualViewport.offsetTop, so the offset is taken from pageTop instead, which it reports right.
 */
function getVisibleArea(viewport: VisualViewport): VerticalArea {
    const top = viewport.pageTop - window.scrollY;
    return {top, bottom: top + viewport.height};
}

function isScrollContainer(element: HTMLElement): boolean {
    if (element.scrollHeight <= element.clientHeight) {
        return false;
    }
    const {overflowY} = window.getComputedStyle(element);
    return overflowY === 'auto' || overflowY === 'scroll';
}

/** Page scroll can't reveal a line clipped by the input's own overflow or a scroll view, so those scroll first */
function revealInScrollContainers(focusedElement: HTMLElement, visibleArea: VerticalArea) {
    for (let container: HTMLElement | null = focusedElement; container && container !== document.body; container = container.parentElement) {
        if (!isScrollContainer(container)) {
            continue;
        }
        const revealedRect = getRevealedRect(focusedElement);
        const containerRect = container.getBoundingClientRect();
        // Only the part of the container above the keyboard counts, when there's room in it for the line
        const visibleContainer = {top: Math.max(containerRect.top, visibleArea.top), bottom: Math.min(containerRect.bottom, visibleArea.bottom)};
        const hasRoomAboveKeyboard = visibleContainer.bottom - visibleContainer.top >= revealedRect.bottom - revealedRect.top;
        const scrollDistance = getScrollDistance(revealedRect, hasRoomAboveKeyboard ? visibleContainer : containerRect);
        if (!scrollDistance) {
            continue;
        }
        const previousScrollTop = container.scrollTop;
        container.scrollTop = previousScrollTop + scrollDistance;
        if (hasMovedToward(focusedElement, revealedRect.top, scrollDistance)) {
            continue;
        }
        // An inverted list, like the chat, is flipped on web, so its scrollTop moves the content the other way. At the
        // end of its range the first try doesn't move it at all, so the other way is tried before giving up.
        container.scrollTop = previousScrollTop - scrollDistance;
        if (!hasMovedToward(focusedElement, revealedRect.top, scrollDistance)) {
            container.scrollTop = previousScrollTop;
        }
    }
}

function revealFocusedInput(focusedElement: HTMLElement) {
    const viewport = window.visualViewport;
    // With no visible area, like under the landscape emoji keyboard, scrolling only fights Safari's viewport resizing
    if (!viewport || viewport.height <= 0) {
        return;
    }

    // Scrolling the scroll views doesn't scroll the page, so the visible area stays the same
    const visibleArea = getVisibleArea(viewport);
    revealInScrollContainers(focusedElement, visibleArea);
    const scrollDistance = getScrollDistance(getRevealedRect(focusedElement), visibleArea);
    if (!scrollDistance) {
        return;
    }
    window.scrollBy(0, scrollDistance);
}

function useRevealFocusedInputAfterRotation() {
    useEffect(() => {
        if (!isMobileWebKit()) {
            return;
        }

        // Orientation comes from the width, because the keyboard also resizes the window but doesn't change its width
        let wasInLandscapeMode = isInLandscapeMode(window.innerWidth);
        let inputToReveal: HTMLElement | undefined;
        // After a rotation the input is revealed until it loses focus, after a focus only while the keyboard opens
        let revealDeadline = Infinity;
        let revealFrameID: number | undefined;

        const trackRotation = () => {
            const isNowInLandscapeMode = isInLandscapeMode(window.innerWidth);
            if (isNowInLandscapeMode === wasInLandscapeMode) {
                return;
            }
            wasInLandscapeMode = isNowInLandscapeMode;
            inputToReveal = isEditableElement(document.activeElement) ? document.activeElement : undefined;
            revealDeadline = Infinity;
        };

        // In landscape Safari's own reveal on focus can leave the line under the keyboard, so it's checked too. Only a
        // contenteditable input exposes its caret, and revealing another tall input whole would hide its caret line.
        const trackLandscapeFocus = (event: FocusEvent) => {
            if (!isInLandscapeMode(window.innerWidth) || !isEditableElement(event.target) || !event.target.isContentEditable) {
                return;
            }
            inputToReveal = event.target;
            revealDeadline = performance.now() + KEYBOARD_OPEN_DURATION_MS;
        };

        const stopRevealingFocusedInput = () => {
            inputToReveal = undefined;
        };

        const cancelPendingReveal = () => {
            if (revealFrameID === undefined) {
                return;
            }
            cancelAnimationFrame(revealFrameID);
            revealFrameID = undefined;
        };

        // The viewport resizes several times after a rotation or a focus, so the input is checked on each one. Once the
        // keyboard has opened after a focus, later resizes, like a pinch zoom, come from the user, so the page stays put.
        const revealFocusedInputAfterRotation = () => {
            if (!inputToReveal) {
                return;
            }
            if (performance.now() > revealDeadline) {
                inputToReveal = undefined;
                return;
            }
            cancelPendingReveal();
            revealFrameID = requestAnimationFrame(() => {
                revealFrameID = undefined;
                // Safari sends no focusout for a removed input, so focus is checked here
                if (document.activeElement !== inputToReveal) {
                    inputToReveal = undefined;
                    return;
                }
                revealFocusedInput(inputToReveal);
            });
        };

        // After a focus Safari can pan the page only once the keyboard has resized the viewport, which moves the line
        // again without a resize. After a rotation the page is left for the user to scroll.
        const revealAfterPagePan = () => {
            if (revealDeadline === Infinity) {
                return;
            }
            revealFocusedInputAfterRotation();
        };

        window.addEventListener('resize', trackRotation);
        window.addEventListener('scroll', revealAfterPagePan);
        document.addEventListener('focusin', trackLandscapeFocus);
        document.addEventListener('focusout', stopRevealingFocusedInput);
        const removeViewportResizeListener = addViewportResizeListener(revealFocusedInputAfterRotation);

        return () => {
            window.removeEventListener('resize', trackRotation);
            window.removeEventListener('scroll', revealAfterPagePan);
            document.removeEventListener('focusin', trackLandscapeFocus);
            document.removeEventListener('focusout', stopRevealingFocusedInput);
            removeViewportResizeListener();
            cancelPendingReveal();
        };
    }, []);
}

export default useRevealFocusedInputAfterRotation;
