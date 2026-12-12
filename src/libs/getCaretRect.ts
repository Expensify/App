/** Returns the on-screen rect of a caret in a web input */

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

/** Returns the rect of the caret at the range's start */
function getCaretRect(range: Range): DOMRect | undefined {
    const caret = range.cloneRange();
    caret.collapse(true);
    const caretRect = getFirstLineRect(caret.getClientRects());
    if (caretRect) {
        return caretRect;
    }
    for (const element of getElementsAtCaret(caret)) {
        const lineRect = getFirstLineRect(element.getClientRects());
        if (lineRect) {
            return lineRect;
        }
    }
    return undefined;
}

export default getCaretRect;
