import type * as ClipboardTextWebModule from '@libs/Clipboard/getClipboardText/index';
import type * as SelectionScraperWebModule from '@libs/SelectionScraper/index';
import installTransformedChildren from '@libs/SelectionScraper/installTransformedChildren';

import CONST from '@src/CONST';

import {Element, Text} from 'domhandler';

// cspell:ignore mtext
// Selection scraping only exists in the web implementation. The native variant always returns an empty string.
const {default: SelectionScraper} = jest.requireActual<typeof SelectionScraperWebModule>('@libs/SelectionScraper/index.web.ts');
const {default: getClipboardText} = jest.requireActual<typeof ClipboardTextWebModule>('@libs/Clipboard/getClipboardText/index.ts');

const copyableRowAttribute = `data-${CONST.COPYABLE_ROW_ELEMENT}`;
const copyableTextAttribute = `data-${CONST.COPYABLE_TEXT_ELEMENT}`;
const hiddenElementAttribute = `data-${CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT}`;
const fixtures: HTMLElement[] = [];

function createFixture(html: string): HTMLElement {
    const fixture = document.createElement('div');
    fixture.innerHTML = html;
    document.body.append(fixture);
    fixtures.push(fixture);
    return fixture;
}

function selectFixture(html: string) {
    const fixture = createFixture(html);
    const range = document.createRange();
    range.selectNodeContents(fixture);
    const selection = window.getSelection();
    if (!selection) {
        throw new Error('Selection API is unavailable');
    }
    selection.removeAllRanges();
    selection.addRange(range);
}

function getTextNode(id: string): ChildNode {
    const element = document.getElementById(id);
    if (!element?.firstChild) {
        throw new Error(`Missing text node for ${id}`);
    }

    return element.firstChild;
}

function selectText(startNode: Node, startOffset: number, endNode: Node, endOffset: number) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);

    selection?.removeAllRanges();
    selection?.addRange(range);
}

describe('SelectionScraper', () => {
    afterEach(() => {
        window.getSelection()?.removeAllRanges();
        for (const fixture of fixtures) {
            fixture.remove();
        }
        fixtures.length = 0;
    });

    it('formats selected copyable cells as one line per row', () => {
        createFixture(`
            <div>
                <div ${copyableRowAttribute}="true">
                    <span id="date1" ${copyableTextAttribute}="true">Aug 26</span>
                    <span id="status1" ${copyableTextAttribute}="true">Paid</span>
                    <span ${hiddenElementAttribute}="true">T</span>
                </div>
                <div ${copyableRowAttribute}="true">
                    <span id="date2" ${copyableTextAttribute}="true">Aug 27</span>
                    <span id="status2" ${copyableTextAttribute}="true">Draft</span>
                </div>
            </div>
        `);

        selectText(getTextNode('date1'), 0, getTextNode('status2'), 'Draft'.length);

        expect(SelectionScraper.getCurrentSelection()).toBe('Aug 26 Paid<br>Aug 27 Draft');
    });

    it('preserves semantic formatting without layout wrappers in a multi-field selection', () => {
        createFixture(`
            <div ${copyableRowAttribute}="true">
                <span id="amount" ${copyableTextAttribute}="true">TJS 10.00</span>
                <span id="description" ${copyableTextAttribute}="true">
                    <div>
                        <div data-testid="p">
                            <span><span id="formatted-description" data-testid="strong">Test is</span></span>
                            <span data-testid="code">good</span>
                        </div>
                    </div>
                </span>
                <span id="merchant" ${copyableTextAttribute}="true">Merchant</span>
            </div>
        `);

        selectText(getTextNode('amount'), 0, getTextNode('merchant'), 'Merchant'.length);

        const selectionHTML = SelectionScraper.getCurrentSelection();
        expect(selectionHTML).toBe('TJS 10.00 <strong>Test is</strong> <code>good</code> Merchant');
        expect(getClipboardText(selectionHTML)).toBe('TJS 10.00 Test is good Merchant');

        selectText(getTextNode('formatted-description'), 'Test '.length, getTextNode('merchant'), 'Merchant'.length);
        expect(SelectionScraper.getCurrentSelection()).toBe('<strong>is</strong> <code>good</code> Merchant');
    });

    it('joins a continuation row to the next row with a space', () => {
        // Given report fields followed by expense details in separate copyable rows
        createFixture(`
            <div>
                <div ${copyableRowAttribute}="true" data-${CONST.COPYABLE_ROW_CONTINUATION_ELEMENT}="true">
                    <span id="report-field" ${copyableTextAttribute}="true">Test is good</span>
                </div>
                <div ${copyableRowAttribute}="true">
                    <span id="date" ${copyableTextAttribute}="true">2026-10-03</span>
                    <span id="amount" ${copyableTextAttribute}="true">10.00</span>
                </div>
            </div>
        `);

        // When the selection crosses from the report field into the expense details
        selectText(getTextNode('report-field'), 0, getTextNode('amount'), '10.00'.length);

        // Then all selected values are separated by spaces without introducing a line break
        expect(SelectionScraper.getCurrentSelection()).toBe('Test is good 2026-10-03 10.00');
    });

    it('keeps browser selection behavior for a single selected copyable cell', () => {
        createFixture(`
            <div ${copyableRowAttribute}="true">
                <span id="amount" ${copyableTextAttribute}="true">$123.45</span>
            </div>
        `);

        selectText(getTextNode('amount'), 1, getTextNode('amount'), 4);

        expect(SelectionScraper.getCurrentSelection()).toBe('123');
    });

    it.each([
        {startOffset: 0, endOffset: 11, expectedText: 'Ann Manager'},
        {startOffset: 0, endOffset: 3, expectedText: 'Ann'},
    ])('preserves exactly "$expectedText" in the approver clipboard text', ({startOffset, endOffset, expectedText}) => {
        // Given an approver cell whose avatar must not become part of the copied name.
        createFixture(`<div ${copyableRowAttribute}="true"><span ${hiddenElementAttribute}="true">A</span><span id="approver" ${copyableTextAttribute}="true">Ann Manager</span></div>`);

        // When the user selects either the whole name or just its first word.
        selectText(getTextNode('approver'), startOffset, getTextNode('approver'), endOffset);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the clipboard payload preserves the exact selection, not the full field or avatar initial.
        expect(selectionHTML).toBe(expectedText);
        expect(getClipboardText(selectionHTML)).toBe(expectedText);
    });

    it('excludes approver avatar text when the selection range crosses the avatar', () => {
        // Given an excluded avatar next to a copyable approver name in an interactive row.
        createFixture(
            `<div ${copyableRowAttribute}="true"><span id="approver-avatar" ${hiddenElementAttribute}="true">A</span><span id="approver" ${copyableTextAttribute}="true">Ann Manager</span></div>`,
        );

        // When selection handles extend across the avatar as well as the name.
        selectText(getTextNode('approver-avatar'), 0, getTextNode('approver'), 'Ann Manager'.length);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the copied plain text and HTML exclude the avatar initial.
        expect(selectionHTML).toBe('<span>Ann Manager</span>');
        expect(getClipboardText(selectionHTML)).toBe('Ann Manager');
    });

    it('preserves partial first and last cell boundaries in multi-row selections', () => {
        createFixture(`
            <div>
                <div ${copyableRowAttribute}="true">
                    <span id="date1" ${copyableTextAttribute}="true">Aug 26</span>
                    <span id="status1" ${copyableTextAttribute}="true">Paid</span>
                    <span id="title1" ${copyableTextAttribute}="true">Expense Report</span>
                </div>
                <div ${copyableRowAttribute}="true">
                    <span id="date2" ${copyableTextAttribute}="true">Aug 27</span>
                    <span id="status2" ${copyableTextAttribute}="true">Draft</span>
                    <span id="title2" ${copyableTextAttribute}="true">Expense Report</span>
                </div>
            </div>
        `);

        selectText(getTextNode('date1'), 'Aug '.length, getTextNode('title2'), 'Expense'.length);

        const selectionHTML = SelectionScraper.getCurrentSelection();
        expect(selectionHTML).toBe('26 Paid Expense Report<br>Aug 27 Draft Expense');
        expect(getClipboardText(selectionHTML)).toBe('26 Paid Expense Report\nAug 27 Draft Expense');
    });

    it('keeps each row on one line when the selection also covers text outside the rows', () => {
        // Given a heading above two table rows and a comment below them, where the cells are block elements like the real table cells
        createFixture(`
            <div>
                <h1 id="title">Expenses</h1>
                <div ${hiddenElementAttribute}="true">Type</div>
                <div ${copyableRowAttribute}="true">
                    <div id="amount" ${copyableTextAttribute}="true">$40.00</div>
                    <div id="merchant" ${copyableTextAttribute}="true">APPLE TEST</div>
                </div>
                <div ${copyableRowAttribute}="true">
                    <div ${copyableTextAttribute}="true">$12.00</div>
                    <div ${copyableTextAttribute}="true">PLAIN SHOP</div>
                </div>
                <p id="comment">submitted a comment</p>
            </div>
        `);

        // When the selection runs from the heading to the comment
        selectText(getTextNode('title'), 0, getTextNode('comment'), 'submitted a comment'.length);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the outside text is kept, the hidden header label is left out, and each row is still a single line, because
        // cloning the rows like ordinary content would put every cell on its own line
        expect(getClipboardText(selectionHTML)).toBe('Expenses\n$40.00 APPLE TEST\n$12.00 PLAIN SHOP\nsubmitted a comment');
    });

    it('copies only the selected part of the first and last row when the selection starts outside the rows', () => {
        // Given a heading above two table rows
        createFixture(`
            <div>
                <h1 id="heading">Expenses</h1>
                <div ${copyableRowAttribute}="true">
                    <div ${copyableTextAttribute}="true">$40.00</div>
                    <div ${copyableTextAttribute}="true">APPLE TEST</div>
                </div>
                <div ${copyableRowAttribute}="true">
                    <div id="lastAmount" ${copyableTextAttribute}="true">$12.00</div>
                    <div ${copyableTextAttribute}="true">PLAIN SHOP</div>
                </div>
            </div>
        `);

        // When the selection ends in the middle of the first cell of the last row
        selectText(getTextNode('heading'), 0, getTextNode('lastAmount'), '$12'.length);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the last row holds only what was selected, because a row line must not add cells the user left out
        expect(getClipboardText(selectionHTML)).toBe('Expenses\n$40.00 APPLE TEST\n$12');
    });

    it('copies the row line and the text after it when the selection starts inside a row', () => {
        // Given a table row followed by a comment
        createFixture(`
            <div>
                <div ${copyableRowAttribute}="true">
                    <div id="startAmount" ${copyableTextAttribute}="true">$40.00</div>
                    <div ${copyableTextAttribute}="true">APPLE TEST</div>
                </div>
                <p id="after">submitted a comment</p>
            </div>
        `);

        // When the selection starts in the first cell, so there is no text in front of the row to copy
        selectText(getTextNode('startAmount'), 0, getTextNode('after'), 'submitted a comment'.length);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the row is written once, followed by the comment, because the empty part before the row must add nothing
        expect(getClipboardText(selectionHTML)).toBe('$40.00 APPLE TEST\nsubmitted a comment');
    });

    it('writes nested rows under their outer row when the selection also covers text outside the rows', () => {
        // Given a group row that holds its own cells and two expense rows, like a grouped expense list, below a heading
        createFixture(`
            <div>
                <h1 id="groupTitle">Reports</h1>
                <div ${copyableRowAttribute}="true">
                    <div ${copyableTextAttribute}="true">Trip to Paris</div>
                    <div ${copyableTextAttribute}="true">$52.00</div>
                    <div ${copyableRowAttribute}="true">
                        <div ${copyableTextAttribute}="true">Aug 26</div>
                        <div ${copyableTextAttribute}="true">$40.00</div>
                    </div>
                    <div ${copyableRowAttribute}="true">
                        <div ${copyableTextAttribute}="true">Aug 27</div>
                        <div id="lastNested" ${copyableTextAttribute}="true">$12.00</div>
                    </div>
                </div>
            </div>
        `);

        // When the selection runs from the heading to the last nested cell
        selectText(getTextNode('groupTitle'), 0, getTextNode('lastNested'), '$12.00'.length);
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the group and each expense are one line each and no cell is copied twice, because the nested rows
        // belong to the outer row and must not be cloned again as text between rows
        expect(getClipboardText(selectionHTML)).toBe('Reports\nTrip to Paris $52.00\nAug 26 $40.00\nAug 27 $12.00');
    });

    it('serializes HTML children in SVG foreignObject with paired tags', () => {
        selectFixture('<svg><foreignObject><div></div></foreignObject></svg><span>selected</span>');

        expect(SelectionScraper.getCurrentSelection()).toBe('<svg><foreignObject><div></div></foreignObject></svg><span>selected</span>');
    });

    it('installs transformed children with coherent parent and sibling links', () => {
        const parent = new Element('div', {});
        const first = new Text('first');
        const middle = new Text('middle');
        const last = new Text('last');
        const children = [first, middle, last];

        installTransformedChildren(parent, children);

        expect(parent.children).toEqual(children);
        expect(first.parent).toBe(parent);
        expect(first.prev).toBeNull();
        expect(first.next).toBe(middle);
        expect(middle.parent).toBe(parent);
        expect(middle.prev).toBe(first);
        expect(middle.next).toBe(last);
        expect(last.parent).toBe(parent);
        expect(last.prev).toBe(middle);
        expect(last.next).toBeNull();
    });

    it('serializes a collapsed editor child at a MathML integration point with paired tags', () => {
        selectFixture(`<div data-testid="editor"><math><mtext><div><span></span></div></mtext></math></div><span data-${CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT}="true">selected</span>`);

        expect(SelectionScraper.getCurrentSelection()).toBe('<div><math><mtext><span></span></mtext></math></div>');
    });

    it('keeps the line break between a message header and its body', () => {
        // Given a report action row whose timestamp line and body line are each a single-child div under a data-testid ancestor
        createFixture(
            `<div data-testid="report-actions-list">` +
                `<div><div id="timestamp">Sep 10, 2026 at 4:42 PM</div></div>` +
                `<div><div id="body">added nischay.extension@gmail.com as a member</div></div>` +
                `</div>`,
        );

        // When the selection starts in the timestamp and ends in the body
        selectText(getTextNode('timestamp'), 0, getTextNode('body'), 'added nischay.extension@gmail.com as a member'.length);

        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then the two lines stay separate instead of merging into "PMadded"
        expect(selectionHTML).toBe('<div><div>Sep 10, 2026 at 4:42 PM</div><div>added nischay.extension@gmail.com as a member</div></div>');
        expect(getClipboardText(selectionHTML)).toBe('Sep 10, 2026 at 4:42 PM\nadded nischay.extension@gmail.com as a member');
    });

    describe('list items', () => {
        const listItemAttribute = `data-${CONST.SELECTION_SCRAPER_LIST_ITEM_ELEMENT}="true"`;
        const markerAttribute = `data-${CONST.SELECTION_SCRAPER_LIST_ITEM_MARKER_ELEMENT}="true"`;

        // The list renderers draw the marker and the item content as separate flex children of one row
        const createList = () =>
            createFixture(
                `<div data-testid="report-actions-list">` +
                    `<div ${listItemAttribute}><div id="number" ${markerAttribute}>1.</div><div><div><span id="firstStart">Click </span><span data-testid="strong">Create</span><span id="firstEnd"> to start</span></div></div></div>` +
                    `<div ${listItemAttribute}><div id="bullet" ${markerAttribute}>•</div><div><div id="second">Second item</div></div></div>` +
                    `</div>`,
            );

        it('keeps list markers beside their item text', () => {
            // Given a selection that covers two whole list items
            createList();
            selectText(getTextNode('number'), 0, getTextNode('second'), 'Second item'.length);

            // When the list is copied
            const selectionHTML = SelectionScraper.getCurrentSelection();

            // Then each marker stays on the same line as its item text
            expect(getClipboardText(selectionHTML)).toBe('1. Click Create to start\n• Second item');
        });

        it('keeps the marker beside the text when only one list item is selected', () => {
            // Given a selection from the marker to the end of the same item, so the item row itself is the common ancestor of the range
            createList();
            selectText(getTextNode('bullet'), 0, getTextNode('second'), 'Second item'.length);

            // When that single item is copied
            const selectionHTML = SelectionScraper.getCurrentSelection();

            // Then the marker is not split onto its own line, which is what happened when the row was left out of the copy
            expect(getClipboardText(selectionHTML)).toBe('• Second item');
        });

        it('does not add a space inside the item text when the selection starts after the marker', () => {
            // Given a selection of formatted item text that leaves the marker out
            createList();
            selectText(getTextNode('firstStart'), 0, getTextNode('firstEnd'), ' to start'.length);

            // When the text is copied
            const selectionHTML = SelectionScraper.getCurrentSelection();

            // Then only the spaces of the original text remain, because the separator belongs after a marker and there is none here
            expect(getClipboardText(selectionHTML)).toBe('Click Create to start');
        });

        it('copies a marker without a trailing space when the selection ends in it', () => {
            // Given a selection that runs from the first item text into the marker of the second item and stops there
            createList();
            selectText(getTextNode('firstStart'), 0, getTextNode('bullet'), CONST.DOT_SEPARATOR.length);

            // When it is copied, so the second row holds its marker and nothing after it
            const selectionHTML = SelectionScraper.getCurrentSelection();

            // Then nothing is appended to that marker, because there is no item text to separate it from
            expect(getClipboardText(selectionHTML)).toBe('Click Create to start\n•');
        });
    });

    it('strips copied content when the row wrapper carries the selection-scraper hidden marker', () => {
        selectFixture(
            `<div data-${CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT}="true"><div data-testid="text-fragment">first</div></div>` +
                `<div data-${CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT}="true"><div data-testid="text-fragment">second</div></div>`,
        );

        expect(window.getSelection()?.toString()).toContain('first');
        expect(window.getSelection()?.toString()).toContain('second');
        expect(SelectionScraper.getCurrentSelection().trim()).toBe('');
    });

    it('preserves copied content when the row wrapper is not marked hidden', () => {
        selectFixture('<div data-testid="text-fragment">hello</div>');

        expect(SelectionScraper.getCurrentSelection()).toContain('hello');
    });

    it('normalizes button tags to div in the rendered clipboard HTML', () => {
        selectFixture('<button><div data-testid="text-fragment">hello</div></button>');

        const selection = SelectionScraper.getCurrentSelection();
        expect(selection).toContain('hello');
        expect(selection).not.toContain('<button');
        expect(selection).toContain('<div');
    });

    it('keeps escaped markup in text and link addresses escaped', () => {
        // Given a message whose text and link address contain characters that look like markup
        const html = '<span>&lt;strong&gt;Sign in&lt;/strong&gt; </span><a href="https://example.com/?q=&lt;b&gt;&amp;quot;&amp;page=2">link</a>';
        selectFixture(html);

        // When the message is copied
        const selectionHTML = SelectionScraper.getCurrentSelection();

        // Then parsing the copied HTML gives the same text and address, so pasting it cannot create markup the author never wrote
        const copied = createFixture(selectionHTML);
        expect(selectionHTML).toBe(html);
        expect(copied.textContent).toBe('<strong>Sign in</strong> link');
        expect(copied.querySelector('a')?.getAttribute('href')).toBe('https://example.com/?q=<b>&quot;&page=2');
    });

    it('preserves ordinary HTML transformations', () => {
        selectFixture(
            '<span data-testid="strong" class="discarded">bold &amp; <a href="https://example.com" class="discarded">link</a><br>\n</span>' +
                '<div data-testid="editor"><div><span>nested</span></div><span data-testid="email-with-break-opportunities">a\u200bb</span></div>',
        );

        expect(SelectionScraper.getCurrentSelection()).toBe('<strong>bold &amp; <a href="https://example.com">link</a><br></strong><div><span>nested</span><span>ab</span></div>');
    });
});
