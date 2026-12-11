/** Returns the on-screen rect of a web selection's caret */

/**
 * Returns elements whose rects can stand in for a caret with no rect, like at a line start, nearest first. On an empty
 * line the caret sits before the line break, so the element after it comes before the parent, which can be the whole input.
 */
function getElementsAtCaret({startContainer, startOffset}: Range): Element[] {
    if (!(startContainer instanceof Element)) {
        return startContainer.parentElement ? [startContainer.parentElement] : [];
    }
    const nodeAfterCaret = startContainer.childNodes.item(startOffset);
    const elements = nodeAfterCaret instanceof Element ? [nodeAfterCaret, startContainer] : [startContainer];
    return startContainer.parentElement ? [...elements, startContainer.parentElement] : elements;
}

/** Returns the first rect with a height, as a caret or a hidden line break has none */
function getFirstLineRect(rects: DOMRectList): DOMRect | undefined {
    return Array.from(rects).find((rect) => rect.height > 0);
}

function getCaretRect(selection: Selection): DOMRect | undefined {
    if (!selection.rangeCount) {
        return undefined;
    }
    const range = selection.getRangeAt(0).cloneRange();
    range.collapse(true);
    const caretRect = getFirstLineRect(range.getClientRects());
    if (caretRect) {
        return caretRect;
    }
    for (const element of getElementsAtCaret(range)) {
        const lineRect = getFirstLineRect(element.getClientRects());
        if (lineRect) {
            return lineRect;
        }
    }
    return undefined;
}

export default getCaretRect;
