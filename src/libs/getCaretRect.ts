/**
 * Returns where the caret of a web selection is on screen, for placing things next to it or scrolling it into view.
 */

/**
 * Returns the elements whose rects can stand in for a caret that has no rect of its own, like at the start of a line,
 * nearest first. A caret on an empty line sits on the line element itself, before its line break, so the element after
 * the caret comes first, as the container's parent would be the whole input.
 */
function getElementsAtCaret({startContainer, startOffset}: Range): Element[] {
    if (!(startContainer instanceof Element)) {
        return startContainer.parentElement ? [startContainer.parentElement] : [];
    }
    const nodeAfterCaret = startContainer.childNodes.item(startOffset);
    const elements = nodeAfterCaret instanceof Element ? [nodeAfterCaret, startContainer] : [startContainer];
    return startContainer.parentElement ? [...elements, startContainer.parentElement] : elements;
}

/** Returns the first rect with a height, as a caret or an element with no layout box, like a hidden line break, has none */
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
