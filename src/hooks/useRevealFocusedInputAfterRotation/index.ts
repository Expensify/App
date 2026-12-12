/**
 * iOS Safari resets the page scroll on rotation and doesn't bring the focused input back above the keyboard, so this
 * scrolls the page and the scroll views inside it to reveal the line being edited. It acts on the page's focused input,
 * so it's used once at the app root.
 */
import {isMobileWebKit} from '@libs/Browser';
import getCaretRect from '@libs/getCaretRect';
import isEditableElement from '@libs/isEditableElement';
import isInLandscapeMode from '@libs/isInLandscapeMode';
import addViewportResizeListener from '@libs/VisualViewport';

import {useEffect} from 'react';

/**
 * Reveals the selection's focus end, which the user moves, rather than its start. Only a contenteditable input exposes
 * its caret to window.getSelection(), so other inputs are revealed whole.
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

/** When the visible area is shorter than what's revealed, its start is kept in view, as Safari does on focus */
function shouldAlignTop(top: number, bottom: number, visibleTop: number, visibleHeight: number): boolean {
    return top < visibleTop || bottom - top > visibleHeight;
}

/** Whether the revealed line moved up when scrollDistance is positive, or down when it's negative */
function hasMovedToward(focusedElement: HTMLElement, previousTop: number, scrollDistance: number): boolean {
    return (previousTop - getRevealedRect(focusedElement).top) * scrollDistance > 0;
}

/** Page scroll can't reveal a line clipped by the input's own overflow or a scroll view, so those scroll first */
function revealInScrollContainers(focusedElement: HTMLElement) {
    for (let container: HTMLElement | null = focusedElement; container && container !== document.body; container = container.parentElement) {
        if (container.scrollHeight <= container.clientHeight) {
            continue;
        }
        const {overflowY} = window.getComputedStyle(container);
        if (overflowY !== 'auto' && overflowY !== 'scroll') {
            continue;
        }
        const {top, bottom} = getRevealedRect(focusedElement);
        const visibleArea = container.getBoundingClientRect();
        const scrollDistance = shouldAlignTop(top, bottom, visibleArea.top, visibleArea.height) ? top - visibleArea.top : Math.max(bottom - visibleArea.bottom, 0);
        if (Math.abs(scrollDistance) < 1) {
            continue;
        }
        const previousScrollTop = container.scrollTop;
        container.scrollTop = previousScrollTop + scrollDistance;
        if (hasMovedToward(focusedElement, top, scrollDistance)) {
            continue;
        }
        // An inverted list, like the chat, is flipped on web, so its scrollTop moves the content the other way. At the
        // end of its range the first try doesn't move it at all, so the other way is tried before giving up.
        container.scrollTop = previousScrollTop - scrollDistance;
        if (!hasMovedToward(focusedElement, top, scrollDistance)) {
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

    revealInScrollContainers(focusedElement);
    const {top, bottom} = getRevealedRect(focusedElement);
    const visibleTop = viewport.offsetTop;
    const visibleBottom = viewport.offsetTop + viewport.height;
    const scrollDistance = shouldAlignTop(top, bottom, visibleTop, viewport.height) ? top - visibleTop : Math.max(bottom - visibleBottom, 0);
    if (Math.abs(scrollDistance) < 1) {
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
        let rotatedInput: HTMLElement | undefined;
        let revealFrameID: number | undefined;

        const trackRotation = () => {
            const isNowInLandscapeMode = isInLandscapeMode(window.innerWidth);
            if (isNowInLandscapeMode === wasInLandscapeMode) {
                return;
            }
            wasInLandscapeMode = isNowInLandscapeMode;
            rotatedInput = isEditableElement(document.activeElement) ? document.activeElement : undefined;
        };

        const stopRevealingFocusedInput = () => {
            rotatedInput = undefined;
        };

        const cancelPendingReveal = () => {
            if (revealFrameID === undefined) {
                return;
            }
            cancelAnimationFrame(revealFrameID);
            revealFrameID = undefined;
        };

        // The viewport resizes several times after a rotation, so the input is checked on each one until it loses focus
        const revealFocusedInputAfterRotation = () => {
            if (!rotatedInput) {
                return;
            }
            cancelPendingReveal();
            revealFrameID = requestAnimationFrame(() => {
                revealFrameID = undefined;
                // Safari sends no focusout for a removed input, so focus is checked here
                if (!rotatedInput || document.activeElement !== rotatedInput) {
                    rotatedInput = undefined;
                    return;
                }
                revealFocusedInput(rotatedInput);
            });
        };

        window.addEventListener('resize', trackRotation);
        document.addEventListener('focusout', stopRevealingFocusedInput);
        const removeViewportResizeListener = addViewportResizeListener(revealFocusedInputAfterRotation);

        return () => {
            window.removeEventListener('resize', trackRotation);
            document.removeEventListener('focusout', stopRevealingFocusedInput);
            removeViewportResizeListener();
            cancelPendingReveal();
        };
    }, []);
}

export default useRevealFocusedInputAfterRotation;
