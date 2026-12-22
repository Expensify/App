import {act, render} from '@testing-library/react-native';

import {getTableListMetadata} from '@components/Table/buildTableListData';
import useSelection from '@components/Table/middlewares/selection';
import TableContext from '@components/Table/TableContext';
import type {TableContextValue} from '@components/Table/TableContext';
import type {TableData} from '@components/Table/types';
import useTableKeyboardNavigation from '@components/Table/useTableKeyboardNavigation/index.web';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';

import {setCloseModal} from '@libs/actions/Modal';
import getHadTabNavigation, {resetForTests as resetHadTabNavigation} from '@libs/hadTabNavigation';

import CONST from '@src/CONST';

import {useIsFocused} from '@react-navigation/native';
import React, {useLayoutEffect, useState} from 'react';

import createMock from '../../../utils/createMock';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/useSidePanelState', () => ({
    __esModule: true,
    default: jest.fn(),
}));

type TestItem = TableData & {
    /** Rendered with `interactive={false}`, which only the rendered row knows, not the data. */
    isInactive?: boolean;
};

type HarnessProps = {
    items: TestItem[];
    selectionEnabled?: boolean;
    initialSelectedKeys?: string[];
    hasStickyHeaderRow?: boolean;
};

const mockUseIsFocused = jest.mocked(useIsFocused);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockUseSidePanelState = jest.mocked(useSidePanelState);
const ARROW_DOWN = CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey;
const ARROW_UP = CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey;
const ITEMS: TestItem[] = ['a', 'b', 'c', 'd'].map((keyForList) => ({keyForList}));

let appRoot: HTMLElement;
let listContainer: HTMLElement;
let selectedKeys: string[] = [];
let clearSelection: () => void = () => {};
const onRowSelectionChange = jest.fn<void, [string[]]>();
const scrollToIndex = jest.fn<Promise<void>, [{index: number}]>();
const computeVisibleIndices = jest.fn<{startIndex: number; endIndex: number}, []>();

function mockLayout(shouldUseNarrowLayout: boolean) {
    mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout, isSmallScreenWidth: false}));
}

function mockSidePanel(isSidePanelHiddenOrLargeScreen: boolean) {
    mockUseSidePanelState.mockReturnValue(createMock<ReturnType<typeof useSidePanelState>>({isSidePanelHiddenOrLargeScreen}));
}

/** Adds a row to the page the way `TableRow` renders it on web, with a checkbox in it. */
function mountRow(item: TestItem, index: number, container = listContainer) {
    const row = document.createElement('div');
    row.id = item.keyForList;
    // Every row can take DOM focus on web, a disabled one included, so the hook has to read the mark instead.
    row.tabIndex = 0;
    row.setAttribute('data-table-row-index', String(index));
    if (item.disabled || item.isInactive) {
        row.setAttribute('data-table-row-inactive', 'true');
    }
    const checkbox = document.createElement('div');
    checkbox.tabIndex = 0;
    checkbox.setAttribute('role', CONST.ROLE.CHECKBOX);
    row.append(checkbox);
    container.append(row);
    return row;
}

function getRow(key: string) {
    const row = document.getElementById(key);
    if (!row) {
        throw new Error(`Row ${key} is not on the page`);
    }
    return row;
}

function getCheckbox(key: string) {
    const checkbox = getRow(key).querySelector<HTMLElement>('[role="checkbox"]');
    if (!checkbox) {
        throw new Error(`Row ${key} has no checkbox`);
    }
    return checkbox;
}

function KeyboardNavigation() {
    useTableKeyboardNavigation();
    return null;
}

/** Runs the hook with the real selection middleware, so the tests see the selection a page would get. */
function Harness({items, selectionEnabled = true, initialSelectedKeys = [], hasStickyHeaderRow = false}: HarnessProps) {
    const [keys, setKeys] = useState(initialSelectedKeys);
    const {methods, middleware} = useSelection<TestItem>({
        data: items,
        originalSelectableCount: items.length,
        selectedKeys: keys,
        currentFilters: CONST.EMPTY_OBJECT,
        activeSearchString: '',
        onRowSelectionChange: (nextKeys) => {
            onRowSelectionChange(nextKeys);
            setKeys(nextKeys);
        },
        isSelectionModeEnabled: false,
        setSelectionModeEnabled: () => {},
        shouldPreserveSelectionOnSearchAndFilter: true,
    });
    useLayoutEffect(() => {
        selectedKeys = keys;
        clearSelection = methods.clearSelection;
    });
    // eslint-disable-next-line react/jsx-no-constructed-context-values -- the hook has to see the latest value on every render
    const contextValue = Object.assign(
        createMock<TableContextValue<TableData>>({
            processedData: middleware(items),
            tableMethods: methods,
            selectionEnabled,
            isMobileSelectionEnabled: false,
            listRef: {current: {scrollToIndex, computeVisibleIndices}},
            tableListMetadata: getTableListMetadata({
                listHeaderElement: hasStickyHeaderRow ? 'Header' : undefined,
                hasColumnHeaderElement: hasStickyHeaderRow,
                hasRows: true,
                isColumnHeaderHiddenInNarrowLayout: false,
                canStickColumnHeaderInScroller: false,
            }),
        }),
        {listContainerRef: {current: listContainer}},
    );

    return (
        <TableContext.Provider value={contextValue}>
            <KeyboardNavigation />
        </TableContext.Provider>
    );
}

function renderTable(props: Partial<HarnessProps> = {}) {
    const items = props.items ?? ITEMS;
    for (const [index, item] of items.entries()) {
        mountRow(item, index);
    }
    return render(
        <Harness
            {...props}
            items={items}
        />,
    );
}

function pressKey(key: string, init: KeyboardEventInit = {}, target: Element = document.activeElement ?? document.body) {
    const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...init});
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

/** Lets the hook go on after a scroll it waits for. */
async function finishScroll(resolveScroll: (() => void) | undefined) {
    if (!resolveScroll) {
        throw new Error('The list was not asked to scroll');
    }
    await act(async () => {
        resolveScroll();
        await Promise.resolve();
    });
}

/** Keeps every scroll pending until the test finishes it, as FlashList settles its scroll later. */
function holdScrolls() {
    const resolvers: Array<() => void> = [];
    scrollToIndex.mockImplementation(
        () =>
            new Promise<void>((resolve) => {
                resolvers.push(resolve);
            }),
    );
    return resolvers;
}

describe('useTableKeyboardNavigation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseIsFocused.mockReturnValue(true);
        mockLayout(false);
        mockSidePanel(true);
        scrollToIndex.mockReset();
        scrollToIndex.mockResolvedValue(undefined);
        computeVisibleIndices.mockReturnValue({startIndex: 0, endIndex: ITEMS.length - 1});
        appRoot = document.createElement('div');
        listContainer = document.createElement('div');
        appRoot.append(listContainer);
        document.body.append(appRoot);
    });

    afterEach(() => {
        document.body.replaceChildren();
    });

    describe('arrow keys', () => {
        it('moves the focus row by row and wraps at both ends', () => {
            // Given a table with nothing focused
            renderTable();

            // When the down arrow is pressed
            const event = pressKey(ARROW_DOWN);

            // Then the first row takes the focus and the page doesn't scroll as well
            expect(document.activeElement).toBe(getRow('a'));
            expect(event.defaultPrevented).toBe(true);

            // When the up arrow is pressed on the first row
            pressKey(ARROW_UP);

            // Then the focus wraps to the last row, as it does on Spend
            expect(document.activeElement).toBe(getRow('d'));

            // When the down arrow is pressed on the last row, and once more
            pressKey(ARROW_DOWN);
            pressKey(ARROW_DOWN);

            // Then the focus wraps to the first row and goes on from there
            expect(document.activeElement).toBe(getRow('b'));
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('goes to the last row on the up arrow when nothing is focused', () => {
            // Given a table with nothing focused
            renderTable();

            // When the up arrow is pressed
            pressKey(ARROW_UP);

            // Then the focus comes in from the bottom of the table
            expect(document.activeElement).toBe(getRow('d'));
        });

        it('starts at the rows on screen when nothing is focused', () => {
            // Given a list scrolled with the mouse, so its first and last rows are off screen and no row has the focus
            renderTable();
            computeVisibleIndices.mockReturnValue({startIndex: 1, endIndex: 2});

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the first row on screen is focused, so the list doesn't jump back to the top
            expect(document.activeElement).toBe(getRow('b'));

            // When the up arrow is pressed with nothing focused
            getRow('b').blur();
            pressKey(ARROW_UP);

            // Then the last row on screen is focused
            expect(document.activeElement).toBe(getRow('c'));
        });

        it('keeps the focus ring for someone who only uses the arrow keys', () => {
            // Given a click, after which the app hides the focus ring of anything it puts the focus on itself
            renderTable();
            resetHadTabNavigation();

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the app counts the user as a keyboard user, so clearing the selection with Escape leaves the ring on the row
            expect(getHadTabNavigation()).toBe(true);
        });

        it('starts from the row of the control that has the focus', () => {
            // Given the focus on the checkbox of the second row
            renderTable();
            getCheckbox('b').focus();

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the focus goes to the row below it, not back to the top
            expect(document.activeElement).toBe(getRow('c'));
        });

        it('follows a row element the list reused for another record', () => {
            // Given a focused row whose element now shows a record further down, as FlashList does while the list scrolls
            renderTable();
            const element = getRow('a');
            element.focus();
            getRow('c').remove();
            element.id = 'c';
            element.setAttribute('data-table-row-index', '2');

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the focus goes on from the record the user sees highlighted
            expect(document.activeElement).toBe(getRow('d'));
        });

        it('skips disabled rows and rows that are not interactive', () => {
            // Given a disabled row and a group header between the first and the last row, which would do nothing on Enter
            renderTable({items: [{keyForList: 'a'}, {keyForList: 'b', disabled: true}, {keyForList: 'c', isInactive: true}, {keyForList: 'd'}]});
            getRow('a').focus();

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the focus goes past both
            expect(document.activeElement).toBe(getRow('d'));
        });

        it('ignores the hidden copy a list keeps of a row', () => {
            // Given a hidden copy of the first row before the real one, as FlashList renders for a sticky row
            mountRow({keyForList: 'copy'}, 0).setAttribute('aria-hidden', 'true');
            renderTable();

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the row that screen readers can reach takes the focus
            expect(document.activeElement).toBe(getRow('a'));
        });

        it('leaves the page to scroll when no row can be opened, though the data does not say so', () => {
            // Given rows that only turn out to do nothing once they render, like company cards the user can't manage
            renderTable();
            for (const {keyForList} of ITEMS) {
                getRow(keyForList).dataset.tableRowInactive = 'true';
            }

            // When the down arrow is pressed
            const event = pressKey(ARROW_DOWN);

            // Then the browser scrolls as before, instead of the table searching all its rows
            expect(event.defaultPrevented).toBe(false);
            expect(scrollToIndex).not.toHaveBeenCalled();
        });

        it('leaves the page to scroll when every row is disabled', () => {
            // Given a table with no row to go to
            renderTable({items: [{keyForList: 'a', disabled: true}]});

            // When the down arrow is pressed
            const event = pressKey(ARROW_DOWN);

            // Then the key keeps what the browser does with it, and the list isn't scrolled to find a row
            expect(event.defaultPrevented).toBe(false);
            expect(scrollToIndex).not.toHaveBeenCalled();
        });
    });

    describe('rows that are not rendered', () => {
        it('scrolls to the row and focuses it once it is there', async () => {
            // Given a list that has not rendered its last row, with the column header as an extra list row before the data
            const scrolls = holdScrolls();
            renderTable({hasStickyHeaderRow: true});
            getRow('d').remove();
            getRow('a').focus();

            // When the up arrow wraps to that row
            pressKey(ARROW_UP);

            // Then the list is asked for it by its place in the list, which counts the header
            expect(scrollToIndex).toHaveBeenCalledWith(expect.objectContaining({index: 4, animated: false}));

            // When the scroll ends with the row rendered
            const lastRow = mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then it takes the focus
            expect(document.activeElement).toBe(lastRow);
        });

        it('drops the pending row when another key is pressed, and goes on from it', async () => {
            // Given a scroll to the last row that has not ended
            const scrolls = holdScrolls();
            renderTable();
            getRow('d').remove();
            getRow('a').focus();
            pressKey(ARROW_UP);

            // When the up arrow is pressed again before it ends, and then the scroll ends
            pressKey(ARROW_UP);
            mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then the focus is two rows up from the first one, and the late scroll doesn't pull it back
            expect(document.activeElement).toBe(getRow('c'));
        });

        it('does not take the focus from something the user moved to during the scroll', async () => {
            // Given a scroll to the last row that has not ended
            const scrolls = holdScrolls();
            renderTable();
            getRow('d').remove();
            getRow('a').focus();
            pressKey(ARROW_UP);

            // When the user focuses the search input and the scroll ends
            const input = document.createElement('input');
            appRoot.append(input);
            input.focus();
            mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then the input keeps the focus
            expect(document.activeElement).toBe(input);
        });

        it('still goes to the row when React puts the focus back on the current one', async () => {
            // Given a scroll to the last row that has not ended
            const scrolls = holdScrolls();
            renderTable();
            getRow('d').remove();
            const row = getRow('a');
            row.focus();
            pressKey(ARROW_UP);

            // When the list reorders its rows meanwhile, which drops the focus of the current row, and React restores it
            row.blur();
            row.focus();
            mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then the last row is focused, because the user hasn't gone anywhere
            expect(document.activeElement).toBe(getRow('d'));
        });

        it('does not move the focus after the table is gone', async () => {
            // Given a scroll to the last row that has not ended
            const scrolls = holdScrolls();
            const {unmount} = renderTable();
            getRow('d').remove();
            getRow('a').focus();
            pressKey(ARROW_UP);

            // When the table unmounts and the scroll ends
            unmount();
            mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then the row doesn't take the focus of whatever is on the page now
            expect(document.activeElement).toBe(document.body);
        });

        it('gives up when the list does not render the row', async () => {
            // Given a last row that never renders
            renderTable();
            getRow('d').remove();
            getRow('a').focus();

            // When the up arrow wraps to it
            pressKey(ARROW_UP);
            await act(async () => {
                await jest.runAllTimersAsync();
            });

            // Then the other rows aren't tried, which would scroll through the whole table
            expect(scrollToIndex).toHaveBeenCalledTimes(1);
        });

        it('leaves no row focused until the scroll ends', async () => {
            // Given a scroll to the last row that has not ended
            const scrolls = holdScrolls();
            renderTable();
            getRow('d').remove();
            const row = getRow('a');
            row.focus();
            pressKey(ARROW_UP);

            // When the list reuses the element of the current row for another record
            row.dataset.tableRowIndex = '2';

            // Then that record doesn't have the focus, so Enter can't open it and Space can't select it
            expect(document.activeElement).toBe(document.body);
            const space = pressKey(' ');
            expect(selectedKeys).toEqual([]);
            expect(space.defaultPrevented).toBe(true);

            // When the scroll ends
            mountRow({keyForList: 'd'}, 3);
            await finishScroll(scrolls.at(0));

            // Then the last row is focused
            expect(document.activeElement).toBe(getRow('d'));
        });

        it('selects nothing when the rows change during the scroll', async () => {
            // Given a range on its way to a row that is not rendered
            const scrolls = holdScrolls();
            const {rerender} = renderTable();
            getRow('c').remove();
            getRow('b').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});

            // When a new row takes the place of the target before the scroll ends
            const items = [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'new'}, {keyForList: 'c'}, {keyForList: 'd'}];
            rerender(<Harness items={items} />);
            mountRow({keyForList: 'new'}, 2);
            await finishScroll(scrolls.at(0));

            // Then neither row is selected, because the user aimed at a row that has moved
            expect(selectedKeys).toEqual([]);
        });
    });

    describe('Space', () => {
        it('toggles the focused row without pressing it or scrolling the page', () => {
            // Given the focus on a row with a button role, which presses on Space even when the event is default prevented
            renderTable();
            const row = getRow('b');
            row.setAttribute('role', CONST.ROLE.BUTTON);
            const pressRow = jest.fn();
            row.addEventListener('keydown', pressRow);
            row.focus();

            // When Space is pressed
            const event = pressKey(' ');

            // Then the row is selected, the page stays and the row never hears the key
            expect(selectedKeys).toEqual(['b']);
            expect(event.defaultPrevented).toBe(true);
            expect(pressRow).not.toHaveBeenCalled();

            // When the key repeats because it is held down
            const repeatedEvent = pressKey(' ', {repeat: true});

            // Then the row doesn't flicker between selected and not, and the page still doesn't scroll
            expect(selectedKeys).toEqual(['b']);
            expect(repeatedEvent.defaultPrevented).toBe(true);
            expect(pressRow).not.toHaveBeenCalled();

            // When Space is pressed again
            pressKey(' ');

            // Then the row is no longer selected
            expect(selectedKeys).toEqual([]);
        });

        it('leaves Space to a control inside the row', () => {
            // Given the focus on the checkbox of a row, which toggles itself on Space
            renderTable();
            getCheckbox('b').focus();

            // When Space is pressed
            const event = pressKey(' ');

            // Then the table doesn't toggle the row a second time
            expect(onRowSelectionChange).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
        });
    });

    describe('select all', () => {
        it.each([{ctrlKey: true}, {metaKey: true}])('adds every selectable row to the selection with %p', (modifier) => {
            // Given one selected row, which the header checkbox would clear, and a row that can't be selected
            renderTable({items: [{keyForList: 'a'}, {keyForList: 'b', isSelectionDisabled: true}, {keyForList: 'c'}], initialSelectedKeys: ['c']});

            // When select all is pressed
            const event = pressKey('a', modifier);

            // Then the rest is added and the text of the page isn't highlighted
            expect(selectedKeys).toEqual(['c', 'a']);
            expect(event.defaultPrevented).toBe(true);

            // When it is pressed again
            const secondEvent = pressKey('a', modifier);

            // Then nothing changes, and the text still isn't highlighted
            expect(onRowSelectionChange).toHaveBeenCalledTimes(1);
            expect(secondEvent.defaultPrevented).toBe(true);
        });
    });

    describe('when the table shows no checkboxes', () => {
        it.each([
            ['selection is off', () => renderTable({selectionEnabled: false})],
            [
                'selection is on but the narrow layout hides it, as for categories in the right-hand pane',
                () => {
                    mockLayout(true);
                    renderTable();
                },
            ],
        ])('only moves the focus while %s', (_case, renderWithoutCheckboxes) => {
            // Given the focus on a row of a table where the user can't see a selection
            renderWithoutCheckboxes();
            getRow('b').focus();

            // When the selection keys are pressed
            const events = [pressKey(' '), pressKey('a', {ctrlKey: true}), pressKey(ARROW_DOWN, {shiftKey: true})];

            // Then the row and the browser keep them, and nothing is selected out of sight
            expect(events.map((event) => event.defaultPrevented)).toEqual([false, false, false]);
            expect(onRowSelectionChange).not.toHaveBeenCalled();

            // When a plain arrow is pressed
            pressKey(ARROW_DOWN);

            // Then the focus moves as in any table
            expect(document.activeElement).toBe(getRow('c'));
        });
    });

    describe('Shift with the arrow keys', () => {
        it('selects from the row it started on, shrinks when reversed and stops at the end', () => {
            // Given the focus on the second row
            renderTable();
            getRow('b').focus();

            // When Shift and the down arrow are pressed twice
            pressKey(ARROW_DOWN, {shiftKey: true});
            expect(selectedKeys).toEqual(['b', 'c']);
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the row it started on and every row on the way are selected
            expect(selectedKeys).toEqual(['b', 'c', 'd']);
            expect(document.activeElement).toBe(getRow('d'));

            // When it is pressed once more on the last row
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then it stays there, as wrapping would select the whole table
            expect(selectedKeys).toEqual(['b', 'c', 'd']);
            expect(document.activeElement).toBe(getRow('d'));

            // When the direction is reversed
            pressKey(ARROW_UP, {shiftKey: true});

            // Then the last row is given back
            expect(selectedKeys).toEqual(['b', 'c']);
            expect(document.activeElement).toBe(getRow('c'));
        });

        it('goes on with the range when React puts the focus back on the current row', () => {
            // Given a range from the second row to the third
            renderTable();
            getRow('b').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});

            // When the list reorders its rows, which drops the focus of the current row, and React restores it
            const row = getRow('c');
            row.blur();
            row.focus();
            pressKey(ARROW_UP, {shiftKey: true});

            // Then the range shrinks back to where it started, instead of starting over at the third row
            expect(selectedKeys).toEqual(['b']);
        });

        it('needs a focused row to start from', () => {
            // Given a table with nothing focused
            renderTable();

            // When Shift and the down arrow are pressed
            const event = pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the browser keeps the key, which extends a text selection
            expect(event.defaultPrevented).toBe(false);
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('starts from a control inside the row', () => {
            // Given the focus on the checkbox of the second row
            renderTable();
            getCheckbox('b').focus();

            // When Shift and the up arrow are pressed
            pressKey(ARROW_UP, {shiftKey: true});

            // Then its row and the one above are selected
            expect(selectedKeys).toEqual(['a', 'b']);
        });

        it.each([
            ['a plain arrow and back', () => [pressKey(ARROW_DOWN), pressKey(ARROW_UP)]],
            ['Space twice', () => [pressKey(' '), pressKey(' ')]],
            [
                'the focus moving elsewhere and back',
                () => {
                    getCheckbox('c').focus();
                    getRow('c').focus();
                },
            ],
            ['a press of the mouse', () => document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}))],
        ])('starts a new range after %s', (_case, interrupt) => {
            // Given a range from the first row to the third
            renderTable();
            getRow('a').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});
            pressKey(ARROW_DOWN, {shiftKey: true});

            // When something else happens and Shift with the up arrow is pressed
            interrupt();
            pressKey(ARROW_UP, {shiftKey: true});

            // Then the third row stays selected. The old range would have shrunk and given it back
            expect(selectedKeys).toEqual(expect.arrayContaining(['a', 'b', 'c']));
        });

        it('does not bring back a selection that Escape cleared', () => {
            // Given a range from the first row to the second, which Escape then clears as the bulk action bar does
            renderTable();
            getRow('a').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});
            pressKey(CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey);
            act(() => clearSelection());

            // When Shift and the down arrow are pressed on the second row
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the range starts there and leaves the first row out
            expect(selectedKeys).toEqual(['b', 'c']);
        });

        it('starts at the target when the focused row can not be selected', () => {
            // Given the focus on a row that can't be selected, below rows that can
            renderTable({items: [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'c', isSelectionDisabled: true}, {keyForList: 'd'}, {keyForList: 'e'}]});
            getRow('c').focus();

            // When Shift and the down arrow are pressed
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then only the next row is selected. Without an anchor the range would start at the top of the list
            expect(selectedKeys).toEqual(['d']);

            // When it is pressed again
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the range goes on from there
            expect(selectedKeys).toEqual(['d', 'e']);
        });

        it('passes over a row that can not be selected', () => {
            // Given a row that can't be selected in the middle
            renderTable({items: [{keyForList: 'a'}, {keyForList: 'b', isSelectionDisabled: true}, {keyForList: 'c'}]});
            getRow('a').focus();

            // When Shift and the down arrow are pressed onto it
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the row it started on is selected and the focus still moves
            expect(selectedKeys).toEqual(['a']);
            expect(document.activeElement).toBe(getRow('b'));

            // When it is pressed again
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then the range reaches the row after it
            expect(selectedKeys).toEqual(['a', 'c']);

            // When the direction is reversed twice
            pressKey(ARROW_UP, {shiftKey: true});
            pressKey(ARROW_UP, {shiftKey: true});

            // Then the range shrinks back to the row it started on
            expect(selectedKeys).toEqual(['a']);
        });

        it('shrinks past a row that can not be selected', () => {
            // Given a range from the first row to the last, over a row that can't be selected
            renderTable({items: [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'c', isSelectionDisabled: true}, {keyForList: 'd'}]});
            getRow('a').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});
            pressKey(ARROW_DOWN, {shiftKey: true});
            pressKey(ARROW_DOWN, {shiftKey: true});
            expect(selectedKeys).toEqual(['a', 'b', 'd']);

            // When the range is reversed onto that row
            pressKey(ARROW_UP, {shiftKey: true});

            // Then the last row is no longer selected, as the focus has moved back past it
            expect(selectedKeys).toEqual(['a', 'b']);
        });

        it('starts a new range when the row the last one started on is gone', () => {
            // Given the first row selected on its own, and a range from the third row to the fourth
            const {rerender} = renderTable({initialSelectedKeys: ['a']});
            getRow('c').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});
            expect(selectedKeys).toEqual(['a', 'c', 'd']);

            // When the third row leaves the table, a row is added at the end and the range is extended to it
            getRow('c').remove();
            getRow('d').setAttribute('data-table-row-index', '2');
            mountRow({keyForList: 'e'}, 3);
            rerender(<Harness items={['a', 'b', 'd', 'e'].map((keyForList) => ({keyForList}))} />);
            pressKey(ARROW_DOWN, {shiftKey: true});

            // Then it starts at the fourth row. A range without its anchor would start at the first selected row and take in the second
            expect(selectedKeys).toEqual(['a', 'c', 'd', 'e']);
        });

        it('keeps the range when a key is pressed before the list rendered the next row', async () => {
            // Given a held key that outruns the list, so the third row isn't rendered yet
            const scrolls = holdScrolls();
            renderTable();
            getRow('c').remove();
            getRow('a').focus();
            pressKey(ARROW_DOWN, {shiftKey: true});
            pressKey(ARROW_DOWN, {shiftKey: true});

            // When the key repeats and the row after it is there
            pressKey(ARROW_DOWN, {shiftKey: true});
            await finishScroll(scrolls.at(0));

            // Then no row is left out
            expect(selectedKeys).toEqual(['a', 'b', 'c', 'd']);
            expect(document.activeElement).toBe(getRow('d'));

            // When the direction is reversed all the way
            getRow('d').before(mountRow({keyForList: 'c'}, 2));
            pressKey(ARROW_UP, {shiftKey: true});
            pressKey(ARROW_UP, {shiftKey: true});
            pressKey(ARROW_UP, {shiftKey: true});

            // Then it is still the range that started at the first row
            expect(selectedKeys).toEqual(['a']);
        });
    });

    describe('keys that belong to something else', () => {
        it('leaves Enter to the focused row, which opens on it', () => {
            // Given the focus on a row
            renderTable();
            const openRow = jest.fn();
            getRow('b').addEventListener('keydown', openRow);
            getRow('b').focus();

            // When Enter is pressed
            const event = pressKey(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey);

            // Then the key reaches the row untouched
            expect(openRow).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(false);
        });

        it.each([
            ['Alt is held', {altKey: true}],
            ['Ctrl is held', {ctrlKey: true}],
            ['Cmd is held', {metaKey: true}],
            ['an input method is composing', {isComposing: true}],
        ])('ignores the arrow keys while %s', (_case, init) => {
            // Given the focus on a row
            renderTable();
            getRow('a').focus();

            // When the down arrow is pressed in that state
            const event = pressKey(ARROW_DOWN, init);

            // Then the key keeps its own meaning
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(getRow('a'));
        });

        it.each(['text', 'range'])('ignores keys pressed in a %s input', (type) => {
            // Given the focus in an input inside a row, like an inline editor, or in a column's resize handle
            renderTable();
            const input = document.createElement('input');
            input.type = type;
            getRow('a').append(input);
            input.focus();

            // When keys the table uses are pressed
            const events = [pressKey(ARROW_DOWN), pressKey(' '), pressKey('a', {ctrlKey: true})];

            // Then the input keeps them all
            expect(events.map((event) => event.defaultPrevented)).toEqual([false, false, false]);
            expect(document.activeElement).toBe(input);
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('ignores a key another handler already took', () => {
            // Given a menu that takes the arrow keys on the document, as the keyboard library does
            const takeKey = (event: KeyboardEvent) => event.preventDefault();
            document.addEventListener('keydown', takeKey, true);
            renderTable();

            // When the down arrow is pressed
            pressKey(ARROW_DOWN);
            document.removeEventListener('keydown', takeKey, true);

            // Then the table doesn't move the focus behind the menu
            expect(document.activeElement).toBe(document.body);
        });

        it('ignores keys while a modal is open', () => {
            // Given an open modal over the table
            renderTable();
            const removeModal = setCloseModal(() => {});

            // When the down arrow is pressed
            const event = pressKey(ARROW_DOWN);
            removeModal();

            // Then the table behind it doesn't react
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(document.body);

            // When it is pressed again with the modal closed
            pressKey(ARROW_DOWN);

            // Then the table takes the key again
            expect(document.activeElement).toBe(getRow('a'));
        });

        it('ignores keys while its screen is not focused', () => {
            // Given a table behind an open right-hand pane
            mockUseIsFocused.mockReturnValue(false);
            renderTable();

            // When the down arrow is pressed
            const event = pressKey(ARROW_DOWN);

            // Then only the pane on top can use it
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(document.body);
        });
    });

    describe('focus outside the table', () => {
        it.each([
            ['a link in the sidebar', () => appRoot.append(Object.assign(document.createElement('button'), {id: 'outside'}))],
            [
                'a row of a table behind the pane this table is in',
                () => {
                    const otherContainer = document.createElement('div');
                    appRoot.append(otherContainer);
                    mountRow({keyForList: 'outside'}, 2, otherContainer);
                },
            ],
        ])('works while the focus is on %s', (_case, addOutsideElement) => {
            // Given the focus on what opened the table, which is where the keyboard user comes from
            renderTable();
            addOutsideElement();
            getRow('outside').focus();

            // When select all and the down arrow are pressed
            pressKey('a', {ctrlKey: true});
            pressKey(ARROW_DOWN);

            // Then the table takes both, and the focus comes in at the top
            expect(selectedKeys).toEqual(['a', 'b', 'c', 'd']);
            expect(document.activeElement).toBe(getRow('a'));
        });

        it('ignores every key while the Side Panel covers the page', () => {
            // Given the Side Panel laid over the page, which the list of open modals doesn't know about
            mockSidePanel(false);
            renderTable();

            // When keys the table uses are pressed
            const events = [pressKey(ARROW_DOWN), pressKey('a', {ctrlKey: true})];

            // Then the table under it doesn't react
            expect(events.map((event) => event.defaultPrevented)).toEqual([false, false]);
            expect(document.activeElement).toBe(document.body);
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('ignores keys pressed inside a Side Panel that sits beside the page', () => {
            // Given the focus in the Side Panel, which renders in a portal next to the app's own root
            renderTable();
            const sidePanel = document.createElement('div');
            const button = document.createElement('button');
            sidePanel.append(button);
            document.body.append(sidePanel);
            button.focus();

            // When keys the table uses are pressed there
            const events = [pressKey(ARROW_DOWN), pressKey('a', {ctrlKey: true})];

            // Then the panel keeps them
            expect(events.map((event) => event.defaultPrevented)).toEqual([false, false]);
            expect(document.activeElement).toBe(button);
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });
    });
});
