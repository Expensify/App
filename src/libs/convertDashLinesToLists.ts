/**
 * Turns runs of lines that start with "- " in chat message HTML into a real `<ul>` list.
 *
 * Markdown in chat leaves "- item" lines as plain text joined by `<br />`, so the bullets are typed hyphens with no
 * indent or list spacing. As a real list, they render with the same drawn bullets and spacing as other lists.
 */
import {BREAK_PATTERN, SPACED_BLOCK_TAGS, transformOutsideCodeBlocks} from './ChatHtmlPatterns';

const BREAK = new RegExp(BREAK_PATTERN, 'gi');
const HAS_BREAK = new RegExp(BREAK_PATTERN, 'i');

// The marker must start the line and be followed by a space, so text like "-5 degrees" stays as it is
const DASH_LINE = /^[-•]\s+([\s\S]+)$/;

// An indented item is a sub-item, and a flat list would lose that nesting
const INDENTED_DASH_LINE = /^(?:\s|&nbsp;)+[-•]\s+/;

// A line that holds a block element is not a plain text line, so it is never treated as a list item
const BLOCK_TAG = new RegExp(`</?(?:${[...SPACED_BLOCK_TAGS, 'li', 'div', 'p', 'block-gap'].join('|')})[\\s/>]`, 'i');

const TAG = /<(\/?)([a-z][\w-]*)[^>]*?(\/?)>/gi;
const VOID_TAGS = new Set(['br', 'img', 'hr', 'input', 'wbr']);

/** Returns the tags still open after the line, starting from the tags open before it */
function getOpenTagsAfterLine(line: string, openTags: string[]): string[] {
    const stillOpen = [...openTags];
    for (const [, closingSlash, tagName, selfClosingSlash] of line.matchAll(TAG)) {
        const name = tagName.toLowerCase();
        if (selfClosingSlash || VOID_TAGS.has(name)) {
            continue;
        }
        if (!closingSlash) {
            stillOpen.push(name);
            continue;
        }
        const openIndex = stillOpen.lastIndexOf(name);
        if (openIndex !== -1) {
            stillOpen.splice(openIndex, 1);
        }
    }
    return stillOpen;
}

function convertLines(html: string): string {
    const lines = html.split(BREAK);
    const output: string[] = [];
    let runLines: string[] = [];
    let runItems: string[] = [];
    let openTags: string[] = [];

    const closeRun = (shouldKeepAsText: boolean) => {
        if (runLines.length === 0) {
            return;
        }
        output.push(shouldKeepAsText ? runLines.join('<br />') : `<ul>${runItems.map((item) => `<li>${item}</li>`).join('')}</ul>`);
        runLines = [];
        runItems = [];
    };

    for (const line of lines) {
        const openTagsAfterLine = getOpenTagsAfterLine(line, openTags);
        // A line inside formatting, a quote or a paragraph that spans several lines can't move into a list without breaking the markup
        const isSelfContained = openTags.length === 0 && openTagsAfterLine.length === 0;
        const itemText = isSelfContained && !BLOCK_TAG.test(line) ? DASH_LINE.exec(line)?.[1] : undefined;
        openTags = openTagsAfterLine;

        if (itemText !== undefined) {
            runLines.push(line);
            runItems.push(itemText);
            continue;
        }
        if (runLines.length > 0 && INDENTED_DASH_LINE.test(line)) {
            runLines.push(line);
            closeRun(true);
            continue;
        }
        const wasInList = runLines.length > 0;
        closeRun(false);
        // An empty line right after a list was its trailing break, and the list's own margin replaces it
        if (wasInList && line.trim() === '') {
            continue;
        }
        output.push(line);
    }
    closeRun(false);

    // Lists are block elements, so no break is needed on either side of one
    return output.reduce((result, part, index) => {
        if (index === 0) {
            return part;
        }
        const isList = part.startsWith('<ul>');
        const followsList = output.at(index - 1)?.endsWith('</ul>') ?? false;
        return `${result}${isList || followsList ? '' : '<br />'}${part}`;
    }, '');
}

function convertDashLinesToLists(html: string): string {
    if (!DASH_LINE.test(html) && !HAS_BREAK.test(html)) {
        return html;
    }
    return transformOutsideCodeBlocks(html, convertLines);
}

export default convertDashLinesToLists;
