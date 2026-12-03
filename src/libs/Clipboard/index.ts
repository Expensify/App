import * as Browser from '@libs/Browser';

import CONST from '@src/CONST';

import type {CanSetHtml, SetHtml, SetString} from './types';

type ComposerSelection = {
    start: number;
    end: number;
    direction: 'forward' | 'backward' | 'none';
};

type AnchorSelection = {
    anchorOffset: number;
    focusOffset: number;
    anchorNode: Node;
    focusNode: Node;
};

type NullableObject<T> = {[K in keyof T]: T[K] | null};

type OriginalSelection = ComposerSelection | NullableObject<AnchorSelection>;

const canSetHtml: CanSetHtml = () => {
    if (typeof document === 'undefined') {
        return false;
    }

    // Safari cannot use clipboard.write for HTML because it strips leading whitespace. execCommand is the supported path there.
    if (CONST.BROWSER.SAFARI === Browser.getBrowser()) {
        return true;
    }

    return typeof navigator?.clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined';
};

/**
 * Deprecated method to write the content as HTML to clipboard.
 * Returns false when the browser refused the copy so the caller can keep the plain-text flavor.
 */
function setHTMLSync(html: string | undefined, text: string): boolean {
    const selection = window?.getSelection();
    if (!selection || !document.body) {
        return false;
    }
    const node = document.createElement('span');
    let didPopulateClipboard = false;
    node.className = CONST.FULLSTORY.CLASS.MASK;
    node.textContent = html ?? text;
    node.style.all = 'unset';
    node.style.opacity = '0';
    node.style.position = 'absolute';
    node.style.whiteSpace = 'pre-wrap';
    node.style.userSelect = 'text';
    node.addEventListener('copy', (e) => {
        if (!e.clipboardData) {
            return;
        }
        e.stopPropagation();
        e.preventDefault();
        e.clipboardData.clearData();
        if (html !== undefined) {
            e.clipboardData.setData('text/html', html);
        }
        e.clipboardData.setData('text/plain', text);
        didPopulateClipboard = true;
    });
    const firstAnchorChild = selection.anchorNode?.firstChild;
    const isComposer = firstAnchorChild instanceof HTMLTextAreaElement;
    let originalSelection: OriginalSelection | null = null;
    if (isComposer) {
        originalSelection = {
            start: firstAnchorChild.selectionStart,
            end: firstAnchorChild.selectionEnd,
            direction: firstAnchorChild.selectionDirection,
        };
    } else {
        originalSelection = {
            anchorNode: selection.anchorNode,
            anchorOffset: selection.anchorOffset,
            focusNode: selection.focusNode,
            focusOffset: selection.focusOffset,
        };
    }

    try {
        document.body.appendChild(node);
        selection.removeAllRanges();
        const range = document.createRange();
        range.selectNodeContents(node);
        selection.addRange(range);
        return document.execCommand('copy') && didPopulateClipboard;
    } catch {
        // Browsers can reject the legacy copy command too; callers must not report success.
        return false;
    } finally {
        node.remove();
        selection.removeAllRanges();
        const anchorSelection = originalSelection as AnchorSelection;
        if (isComposer && 'start' in originalSelection) {
            firstAnchorChild.setSelectionRange(originalSelection.start, originalSelection.end, originalSelection.direction);
        } else if (anchorSelection.anchorNode && anchorSelection.focusNode) {
            // The original anchor can be null when nothing was selected. setBaseAndExtent rejects null nodes.
            // See https://w3c.github.io/selection-api/#dom-selection-setbaseandextent
            selection.setBaseAndExtent(anchorSelection.anchorNode, anchorSelection.anchorOffset, anchorSelection.focusNode, anchorSelection.focusOffset);
        }
    }
}

/**
 * Copies text without exposing rejected browser writes to fire-and-forget callers.
 */
const setString: SetString = async (text) => {
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // A denied async write may still permit the legacy copy command.
    }
    try {
        return setHTMLSync(undefined, text);
    } catch {
        // Selection APIs may fail too. Never log text, which can contain recovery codes.
        return false;
    }
};

/**
 * Writes HTML and plain text together when the browser supports it.
 * An empty HTML flavor, a missing API, or a failed write keeps the plain text instead of dropping the copy.
 */
const setHtml: SetHtml = (html: string, text: string) => {
    if (!text) {
        return;
    }

    if (!html || !canSetHtml()) {
        setString(text);
        return;
    }

    if (CONST.BROWSER.SAFARI === Browser.getBrowser()) {
        // Safari strips leading whitespace from text/html written through the async clipboard API.
        // The deprecated command keeps that whitespace. See https://webkit.org/blog/10855/async-clipboard-api/
        if (!setHTMLSync(html, text)) {
            setString(text);
        }
        return;
    }

    const htmlNonClosingTags = html
        .replaceAll(/<mention-report reportID="(\d+)" *\/>/gi, '<mention-report reportID="$1"></mention-report>')
        .replaceAll(/<mention-user accountID="(\d+)" *\/>/gi, '<mention-user accountID="$1"></mention-user>');

    try {
        const writeResult = navigator.clipboard.write([
            new ClipboardItem({
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Clipboard MIME types are the required keys.
                'text/html': new Blob([htmlNonClosingTags], {type: 'text/html'}),
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Clipboard MIME types are the required keys.
                'text/plain': new Blob([text], {type: 'text/plain'}),
            }),
        ]);
        Promise.resolve(writeResult).catch(() => {
            setString(text);
        });
    } catch {
        setString(text);
    }
};

export default {
    setString,
    canSetHtml,
    setHtml,
};
