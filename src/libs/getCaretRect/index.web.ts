/** Returns the on-screen rect of a caret in a web input */

/**
 * Returns elements whose rects can stand in for a caret with no rect, like at a line start, nearest first. On an empty
 * line the caret sits before the line break, so the element after it comes before the parent, which can be the whole input.
 */
function getElementsAtCaret({startContainer, startOffset}: Range): Element[] {
    return [startContainer.childNodes.item(startOffset), startContainer, startContainer.parentElement].filter((node) => node instanceof Element);
}

/** Returns the rects with a height, as a caret or a hidden line break has none */
function getLineRects(rects: DOMRectList): DOMRect[] {
    return Array.from(rects).filter((rect) => rect.height > 0);
}

/**
 * Returns the rect of an element's last line. A block element's own rect is one box around all its lines, so its
 * content is measured instead.
 */
function getLastLineRect(element: Element): DOMRect | undefined {
    const content = document.createRange();
    content.selectNodeContents(element);
    return getLineRects(content.getClientRects()).at(-1);
}

/** Returns the rect of the caret at the range's start */
function getCaretRect(range: Range): DOMRect | undefined {
    const caret = range.cloneRange();
    caret.collapse(true);
    const caretRect = getLineRects(caret.getClientRects()).at(0);
    if (caretRect) {
        return caretRect;
    }
    // A caret after an element's last child sits on its last line
    const isCaretAtContainerEnd = caret.startOffset === caret.startContainer.childNodes.length;
    for (const element of getElementsAtCaret(caret)) {
        const lineRect = isCaretAtContainerEnd && element === caret.startContainer ? getLastLineRect(element) : getLineRects(element.getClientRects()).at(0);
        if (lineRect) {
            return lineRect;
        }
    }
    return undefined;
}

export default getCaretRect;
