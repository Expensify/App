import CONST from '@src/CONST';

import type {ChildNode} from 'domhandler';

import render from 'dom-serializer';
import {DataNode, Element, isText, Text} from 'domhandler';
import {Str} from 'expensify-common';
import {parseDocument} from 'htmlparser2';

import type GetCurrentSelection from './types';

import installTransformedChildren from './installTransformedChildren';

const markdownElements = new Set(['h1', 'strong', 'em', 'del', 'blockquote', 'q', 'code', 'pre', 'a', 'br', 'li', 'ul', 'ol', 'b', 'i', 's', 'mention-user']);
const tagAttribute = 'data-testid';
const hiddenElementAttribute = `data-${CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT}`;
const hiddenElementSelector = `[${hiddenElementAttribute}=true]`;
const COPYABLE_TEXT_SELECTOR = `[data-${CONST.COPYABLE_TEXT_ELEMENT}=true]`;
const COPYABLE_TEXT_DATA_SET = {[CONST.COPYABLE_TEXT_ELEMENT]: true} as const;
const COPYABLE_ROW_SELECTOR = `[data-${CONST.COPYABLE_ROW_ELEMENT}=true]`;
const COPYABLE_ROW_DATA_SET = {[CONST.COPYABLE_ROW_ELEMENT]: true} as const;
const copyableRowContinuationAttribute = `data-${CONST.COPYABLE_ROW_CONTINUATION_ELEMENT}`;
const listItemAttribute = `data-${CONST.SELECTION_SCRAPER_LIST_ITEM_ELEMENT}`;
const listItemMarkerAttribute = `data-${CONST.SELECTION_SCRAPER_LIST_ITEM_MARKER_ELEMENT}`;
// A cloned range loses its ancestors. These are the ones replaceNodes needs back: data-testid names the Markdown
// tag, and the list item row keeps a marker and its text on one line.
const restoredAncestorSelector = `[${tagAttribute}], [${listItemAttribute}]`;

function normalizeSelectedContent(content: globalThis.DocumentFragment) {
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    const textNodes: globalThis.Text[] = [];
    let textNode = walker.nextNode();
    let hasText = false;
    let previousTextEndsWithSpace = false;

    while (textNode) {
        if (textNode instanceof globalThis.Text) {
            textNode.data = textNode.data.replaceAll(/[\t\n\r ]+/g, ' ');
            if (!hasText || previousTextEndsWithSpace) {
                textNode.data = textNode.data.trimStart();
            }
            if (textNode.data) {
                hasText = true;
                previousTextEndsWithSpace = textNode.data.endsWith(' ');
            }
            textNodes.push(textNode);
        }
        textNode = walker.nextNode();
    }

    const lastTextNode = textNodes.findLast((node) => !!node.data);
    if (lastTextNode) {
        lastTextNode.data = lastTextNode.data.trimEnd();
    }
}

function unwrapNonSemanticElements(content: globalThis.DocumentFragment) {
    for (const element of content.querySelectorAll('*')) {
        const renderedTag = element.getAttribute(tagAttribute);
        const nativeTag = element.tagName.toLowerCase();
        if ((renderedTag && markdownElements.has(renderedTag)) || markdownElements.has(nativeTag)) {
            continue;
        }

        element.replaceWith(...Array.from(element.childNodes));
    }
}

function getCopyableElementContent(element: globalThis.Element, selection: Selection): globalThis.DocumentFragment {
    const elementRange = document.createRange();
    elementRange.selectNodeContents(element);
    const selectedContent = document.createDocumentFragment();

    for (let i = 0; i < selection.rangeCount; i++) {
        const intersectionRange = selection.getRangeAt(i).cloneRange();
        if (!intersectionRange.intersectsNode(element)) {
            continue;
        }

        if (intersectionRange.compareBoundaryPoints(globalThis.Range.START_TO_START, elementRange) < 0) {
            intersectionRange.setStart(elementRange.startContainer, elementRange.startOffset);
        }
        if (intersectionRange.compareBoundaryPoints(globalThis.Range.END_TO_END, elementRange) > 0) {
            intersectionRange.setEnd(elementRange.endContainer, elementRange.endOffset);
        }

        let content: globalThis.Node = intersectionRange.cloneContents();
        let parent = getElementFromNode(intersectionRange.commonAncestorContainer)?.closest(`[${tagAttribute}]`) ?? null;
        while (parent && element.contains(parent)) {
            const clonedParent = parent.cloneNode();
            clonedParent.appendChild(content);
            content = clonedParent;
            parent = parent.parentElement?.closest(`[${tagAttribute}]`) ?? null;
        }

        const fragment = document.createDocumentFragment();
        fragment.appendChild(content);
        for (const hiddenElement of fragment.querySelectorAll(hiddenElementSelector)) {
            hiddenElement.remove();
        }
        unwrapNonSemanticElements(fragment);
        normalizeSelectedContent(fragment);
        if (!fragment.textContent?.trim()) {
            continue;
        }

        if (selectedContent.textContent) {
            selectedContent.appendChild(document.createTextNode(' '));
        }
        selectedContent.appendChild(fragment);
    }

    return selectedContent;
}

function replaceElementContentWithLines(element: globalThis.Element, lines: Array<{row: globalThis.Element; content: globalThis.DocumentFragment}>) {
    for (const [index, {content}] of lines.entries()) {
        if (index > 0) {
            const previousRow = lines.at(index - 1)?.row;
            const separator = previousRow?.getAttribute(copyableRowContinuationAttribute) === 'true' ? document.createTextNode(' ') : document.createElement('br');
            element.appendChild(separator);
        }
        element.appendChild(content);
    }
}

function getSelectedTextForTextNode(textNode: globalThis.Text, range: Range): string {
    const textNodeRange = document.createRange();
    textNodeRange.selectNodeContents(textNode);

    const intersectionRange = range.cloneRange();
    if (intersectionRange.compareBoundaryPoints(globalThis.Range.START_TO_START, textNodeRange) < 0) {
        intersectionRange.setStart(textNodeRange.startContainer, textNodeRange.startOffset);
    }
    if (intersectionRange.compareBoundaryPoints(globalThis.Range.END_TO_END, textNodeRange) > 0) {
        intersectionRange.setEnd(textNodeRange.endContainer, textNodeRange.endOffset);
    }

    return intersectionRange.toString();
}

function getElementFromNode(node: globalThis.Node): globalThis.Element | null {
    if (node instanceof globalThis.Element) {
        return node;
    }

    return node.parentElement;
}

function getSelectedRowsForRange(range: Range): globalThis.Element[] {
    const rootElement = getElementFromNode(range.commonAncestorContainer);
    if (!rootElement) {
        return [];
    }

    // Use the live selection range so partially selected first/last grouped rows are still included.
    return [rootElement.closest(COPYABLE_ROW_SELECTOR), ...Array.from(rootElement.querySelectorAll(COPYABLE_ROW_SELECTOR))].filter(
        (row): row is globalThis.Element => !!row && range.intersectsNode(row),
    );
}

function isTopLevelCopyableElementForRow(copyableElement: globalThis.Element, row: globalThis.Element): boolean {
    if (!copyableElement.matches(COPYABLE_TEXT_SELECTOR) || copyableElement.closest(COPYABLE_ROW_SELECTOR) !== row) {
        return false;
    }

    const copyableAncestor = copyableElement.parentElement?.closest(COPYABLE_TEXT_SELECTOR);
    return !copyableAncestor || copyableAncestor.closest(COPYABLE_ROW_SELECTOR) !== row;
}

function getCopyableElementsForSelectedRow(row: globalThis.Element, range: Range): globalThis.Element[] {
    return [row, ...Array.from(row.querySelectorAll(COPYABLE_TEXT_SELECTOR))].filter(
        (copyableElement) => isTopLevelCopyableElementForRow(copyableElement, row) && range.intersectsNode(copyableElement),
    );
}

function selectionContainsTextOutsideCopyableRows(selection: Selection): boolean {
    if (typeof document === 'undefined' || typeof NodeFilter === 'undefined') {
        return false;
    }

    for (let i = 0; i < selection.rangeCount; i++) {
        const range = selection.getRangeAt(i);
        const rootElement = getElementFromNode(range.commonAncestorContainer);
        if (!rootElement) {
            continue;
        }

        const walker = document.createTreeWalker(rootElement, NodeFilter.SHOW_TEXT);
        let textNode = walker.nextNode();

        while (textNode) {
            if (textNode instanceof globalThis.Text && range.intersectsNode(textNode) && getSelectedTextForTextNode(textNode, range).trim()) {
                const textElement = getElementFromNode(textNode);
                if (!textElement?.closest(COPYABLE_ROW_SELECTOR) && !textElement?.closest(hiddenElementSelector)) {
                    return true;
                }
            }

            textNode = walker.nextNode();
        }
    }

    return false;
}

type CopyableRowLine = {row: globalThis.Element; content: globalThis.DocumentFragment};

/** Returns one line of copied content per selected row. Empty when the selection covers a single cell or no row at all. */
function getSelectedCopyableRowLines(selection: Selection): CopyableRowLine[] {
    const selectedRows: globalThis.Element[] = [];
    const selectedCopyableElementsByRow = new Map<globalThis.Element, Set<globalThis.Element>>();

    // Build an ordered row -> cells map so multi-row copied output follows the visual table order.
    for (let i = 0; i < selection.rangeCount; i++) {
        const range = selection.getRangeAt(i);
        for (const row of getSelectedRowsForRange(range)) {
            const copyableElements = getCopyableElementsForSelectedRow(row, range);
            if (copyableElements.length === 0) {
                continue;
            }

            if (!selectedCopyableElementsByRow.has(row)) {
                selectedRows.push(row);
                selectedCopyableElementsByRow.set(row, new Set());
            }

            const selectedCopyableElements = selectedCopyableElementsByRow.get(row);
            for (const copyableElement of copyableElements) {
                selectedCopyableElements?.add(copyableElement);
            }
        }
    }

    const selectedCopyableElementCount = Array.from(selectedCopyableElementsByRow.values()).reduce((count, copyableElements) => count + copyableElements.size, 0);
    if (selectedCopyableElementCount <= 1) {
        // Single-cell selections should preserve the browser's exact selected text instead of forcing full-cell output.
        return [];
    }

    return selectedRows
        .map((row) => {
            const content = document.createDocumentFragment();
            for (const copyableElement of [row, ...Array.from(row.querySelectorAll(COPYABLE_TEXT_SELECTOR))]) {
                if (!selectedCopyableElementsByRow.get(row)?.has(copyableElement)) {
                    continue;
                }

                const copyableContent = getCopyableElementContent(copyableElement, selection);
                if (!copyableContent.textContent) {
                    continue;
                }

                if (content.textContent) {
                    content.appendChild(document.createTextNode(' '));
                }
                content.appendChild(copyableContent);
            }
            return {row, content};
        })
        .filter(({content}) => !!content.textContent);
}

/** Clones the content of a range into the container, inside copies of the ancestors that replaceNodes needs. */
function appendClonedRange(range: Range, container: globalThis.Element) {
    // A range with nothing in it has no end to trim, and trimming one that sits at the start of the document would throw.
    if (range.collapsed) {
        return;
    }

    while (range.endOffset === 0) {
        range.setEndBefore(range.endContainer);
    }

    const clonedSelection = range.cloneContents();

    // If clonedSelection has no text content this data has no meaning to us.
    if (!clonedSelection.textContent) {
        return;
    }

    let parent: globalThis.Element | null = null;
    let child: globalThis.Node = clonedSelection;

    // If selection starts and ends within same text node we use its parentNode. This is because we can't
    // use closest function on a [Text](https://developer.mozilla.org/en-US/docs/Web/API/Text) node.
    // We are selecting closest node because nodes with data-testid can be one of the parents of the actual node.
    // Assuming we selected only "block" part of following html:
    // <div className="..." style="..." data-testid="pre">
    //     <div dir="auto" class="..." style="...">
    //         this is block code
    //     </div>
    // </div>
    // commonAncestorContainer: #text "this is block code"
    // commonAncestorContainer.parentNode:
    //     <div dir="auto" class="..." style="...">
    //         this is block code
    //     </div>
    // and finally commonAncestorContainer.parentNode.closest('data-testid') is targeted dom.
    if (range.commonAncestorContainer instanceof HTMLElement) {
        parent = range.commonAncestorContainer.closest(restoredAncestorSelector);
    } else {
        parent = range.commonAncestorContainer.parentElement?.closest(restoredAncestorSelector) ?? null;
    }

    // Keep traversing up to clone all parents with 'data-testid' attribute, and every list item row. A selection
    // inside one list item has that row as its common ancestor, so the clone would otherwise leave the row out.
    while (parent) {
        const cloned = parent.cloneNode();
        cloned.appendChild(child);
        child = cloned;

        parent = parent.parentElement?.closest(restoredAncestorSelector) ?? null;
    }

    container.appendChild(child);
}

/**
 * Copies a range that covers table rows and text outside them, such as a page title above a table.
 * The text between rows is cloned like any other selection. Each row is written as the same single line it gets
 * when only rows are selected. Cloning the rows too would put every cell on its own line.
 */
function appendRangeWithCopyableRows(range: Range, copyableRowLines: CopyableRowLine[], container: globalThis.Element) {
    // A row inside another selected row is written together with the outer row, so only outer rows split the range.
    const selectedRows = new Set(copyableRowLines.map(({row}) => row));
    const linesByOuterRow = new Map<globalThis.Element, CopyableRowLine[]>();
    for (const line of copyableRowLines) {
        if (!range.intersectsNode(line.row)) {
            continue;
        }

        let outerRow = line.row;
        let ancestorRow = outerRow.parentElement?.closest(COPYABLE_ROW_SELECTOR);
        while (ancestorRow) {
            if (selectedRows.has(ancestorRow)) {
                outerRow = ancestorRow;
            }
            ancestorRow = ancestorRow.parentElement?.closest(COPYABLE_ROW_SELECTOR);
        }

        const outerRowLines = linesByOuterRow.get(outerRow);
        if (outerRowLines) {
            outerRowLines.push(line);
        } else {
            linesByOuterRow.set(outerRow, [line]);
        }
    }

    const textBetweenRows = range.cloneRange();
    for (const [outerRow, lines] of linesByOuterRow) {
        // Setting an end before the start collapses the range. That is what happens when the selection starts inside
        // this row, and a collapsed range adds nothing.
        textBetweenRows.setEndBefore(outerRow);
        appendClonedRange(textBetweenRows, container);

        // A line holds the cells from every range of the selection and is moved out when it is written. A later
        // range that touches the same row must still skip over the row, but has nothing left to write.
        const unwrittenLines = lines.filter(({content}) => content.hasChildNodes());
        if (unwrittenLines.length > 0) {
            const rowBlock = document.createElement('div');
            replaceElementContentWithLines(rowBlock, unwrittenLines);
            container.appendChild(rowBlock);
        }

        textBetweenRows.setStartAfter(outerRow);
        textBetweenRows.setEnd(range.endContainer, range.endOffset);
    }

    appendClonedRange(textBetweenRows, container);
}

/**
 * Reads html of selection. If browser doesn't support Selection API, returns empty string.
 * @returns HTML of selection as String
 */
const getHTMLOfSelection = (): string => {
    // If browser doesn't support Selection API, return an empty string.
    if (!window.getSelection) {
        return '';
    }
    const selection = window.getSelection();
    if (!selection) {
        return '';
    }

    if (selection.rangeCount <= 0) {
        return window.getSelection()?.toString() ?? '';
    }

    const copyableRowLines = getSelectedCopyableRowLines(selection);
    const hasTextOutsideCopyableRows = copyableRowLines.length > 0 && selectionContainsTextOutsideCopyableRows(selection);
    if (copyableRowLines.length > 0 && !hasTextOutsideCopyableRows) {
        // Explicitly marked rows need normalized row text before generic selection cleanup.
        const rowsContainer = document.createElement('div');
        replaceElementContentWithLines(rowsContainer, copyableRowLines);
        return rowsContainer.innerHTML;
    }

    const div = document.createElement('div');

    // HTML tag of markdown comments is in data-testid attribute (em, strong, blockquote..). Our goal here is to
    // find that nodes and replace that tag with the one inside data-testid, so ExpensiMark can parse it.
    // Simply, we want to replace this:
    // <span class="..." style="..." data-testid="strong">bold</span>
    // to this:
    // <strong>bold</strong>
    //
    // We traverse all ranges, and get closest node with data-testid and replace its contents with contents of
    // range.
    for (let i = 0; i < selection.rangeCount; i++) {
        const range = selection.getRangeAt(i).cloneRange();
        if (hasTextOutsideCopyableRows) {
            appendRangeWithCopyableRows(range, copyableRowLines, div);
        } else {
            appendClonedRange(range, div);
        }
    }

    // Find and remove content that is intentionally hidden from copied selections.
    const hiddenElements = div.querySelectorAll(hiddenElementSelector);

    if (hiddenElements && hiddenElements.length > 0) {
        for (const element of hiddenElements) {
            element.remove();
        }
    }

    return div.innerHTML;
};

/**
 * Clears all attributes from dom elements
 * @param dom - dom htmlparser2 dom representation
 */
const replaceNodes = (dom: ChildNode, isChildOfEditorElement: boolean, isInsideMarkdownElement: boolean, isInsideListItem: boolean): ChildNode => {
    // Encoding HTML chars '< >' in the text, because any HTML will be removed in stripHTML method.
    if (dom.type.toString() === 'text' && dom instanceof DataNode) {
        const clonedDom = dom.cloneNode();
        clonedDom.data = Str.htmlEncode(dom.data);
        if (dom.parent instanceof Element && dom.parent?.attribs?.[tagAttribute] === 'email-with-break-opportunities') {
            clonedDom.data = clonedDom.data.replaceAll('\u200b', '');
        }
        return clonedDom;
    }

    if (dom instanceof Element) {
        const clonedDom = dom.cloneNode();
        clonedDom.attribs = {};
        const child = dom.children.at(0);
        const isListItem = dom.attribs?.[listItemAttribute] === 'true';
        // A list item marker and its content sit in separate flex children. Keep every div inside the item inline
        // so the marker and its text copy on one line instead of becoming separate blocks.
        if (isInsideListItem && !isListItem && dom.name === 'div' && !dom.attribs?.[tagAttribute]) {
            clonedDom.name = 'span';
        }
        if (dom.attribs?.[tagAttribute]) {
            // If it's a markdown element, rename it according to the value of data-testid, so ExpensiMark can parse it
            if (markdownElements.has(dom.attribs[tagAttribute])) {
                clonedDom.name = dom.attribs[tagAttribute];
            }
        } else if (dom.name === 'button') {
            // A pressable row can render as a <button> on web. Keep it block-level so the HTML flavor matches what Safari
            // already ships and `htmlToMarkdown` still emits a break between messages.
            clonedDom.name = 'div';
        } else if (clonedDom.name === 'div' && dom.children.length === 1 && isChildOfEditorElement && child && (!isText(child) || isInsideMarkdownElement)) {
            // Unwrapping a single-child wrapper avoids an extra newline in the HTML to Markdown conversion.
            // A text-only div outside a Markdown element is itself the line boundary, so unwrapping it would merge
            // that line into the next one, e.g. a message timestamp and its body would copy as one run-on line.
            return replaceNodes(child, isChildOfEditorElement, isInsideMarkdownElement, isInsideListItem);
        }

        // We need to preserve href attribute in order to copy links. Parsing decoded it and render() writes it as is,
        // so without encoding, an address containing `&lt` would be pasted with `<` instead.
        if (dom.attribs?.href) {
            clonedDom.attribs.href = Str.htmlEncode(dom.attribs.href);
        }

        const isEditorChild = isChildOfEditorElement || !!dom.attribs?.[tagAttribute];
        const isMarkdownElement = markdownElements.has(clonedDom.name);
        const isInsideListItemChild = isInsideListItem || isListItem;
        const lastChildIndex = dom.children.length - 1;
        const transformedChildren: ChildNode[] = [];
        for (const [index, childNode] of dom.children.entries()) {
            transformedChildren.push(replaceNodes(childNode, isEditorChild, isMarkdownElement, isInsideListItemChild));
            // The marker and its content are visually separated by layout padding, not whitespace in the DOM.
            // A marker selected on its own gets no space, so the copy does not end with one.
            if (index < lastChildIndex && childNode instanceof Element && childNode.attribs?.[listItemMarkerAttribute] === 'true') {
                transformedChildren.push(new Text(' '));
            }
        }
        installTransformedChildren(clonedDom, transformedChildren);
        return clonedDom;
    }

    throw new Error(`Unknown dom type: ${dom.type}`);
};

/**
 * Resolves the current selection to values and produces clean HTML.
 */
const getCurrentSelection: GetCurrentSelection = () => {
    const parsedDom = parseDocument(getHTMLOfSelection());
    const domRepresentation = parsedDom.cloneNode();
    installTransformedChildren(
        domRepresentation,
        parsedDom.children.map((item) => replaceNodes(item, false, false, false)),
    );

    // Newline characters need to be removed here because the HTML could contain both newlines and <br> tags, and when
    // <br> tags are converted later to markdown, it creates duplicate newline characters. This means that when the content
    // is pasted, there are extra newlines in the content that we want to avoid.
    const newHtml = render(domRepresentation).replaceAll('<br>\n', '<br>');
    return newHtml || '';
};

export {COPYABLE_ROW_DATA_SET, COPYABLE_TEXT_DATA_SET};

export default {
    getCurrentSelection,
};
