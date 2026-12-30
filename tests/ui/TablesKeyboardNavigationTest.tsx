import CONST from '@src/CONST';

import fs from 'fs';
import path from 'path';
import React from 'react';

import type * as TablesKeyboardFixturesModule from '../utils/tablesKeyboardFixtures';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const {
    ARROW_DOWN: {shortcutKey: ARROW_DOWN},
    ARROW_UP: {shortcutKey: ARROW_UP},
    SPACE: {
        trigger: {
            DEFAULT: {input: SPACE},
        },
    },
} = CONST.KEYBOARD_SHORTCUTS;
const ROOT_DIR = path.resolve(__dirname, '../..');
const FIXTURES_PATH = 'tests/utils/tablesKeyboardFixtures.tsx';
const TABLE_NAMES = fs
    .readdirSync(path.join(ROOT_DIR, 'src/components/Tables'), {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

// The packages the tables load whose native files need native modules that react-native-web doesn't have
const PACKAGES_WITH_WEB_FILES = ['expo-image', 'expo-web-browser', 'react-native-gesture-handler', 'react-native-svg', '@react-navigation/elements', '@react-navigation/native'];

/** Fills in the layout features jsdom lacks. The window is wide, because a narrow one hides the columns and checkboxes. */
function stubBrowserLayout() {
    Object.defineProperty(document.documentElement, 'clientWidth', {value: 1600});
    Object.defineProperty(document.documentElement, 'clientHeight', {value: 1000});
    Element.prototype.scrollIntoView = jest.fn();
    HTMLCanvasElement.prototype.getContext = () => null;
    Object.assign(globalThis, {
        ResizeObserver: class {
            observe = jest.fn();

            unobserve = jest.fn();

            disconnect = jest.fn();
        },
        // React only allows act outside a testing library with this flag
        IS_REACT_ACT_ENVIRONMENT: true,
    });
}

/**
 * Jest resolves `.native` and `.ios` files, which render no DOM and have no key handling. This makes every file with a
 * web version resolve to that version, as the web bundler does, so the tables render the same elements as in a browser.
 */
function mockWebPlatform() {
    jest.resetModules();
    // The mocks in jest/setup.ts hold on to the React loaded before the reset, and hooks only work with a single React
    jest.doMock('react', () => React);
    jest.doMock('react-native', () => ({
        ...jest.requireActual<Record<string, unknown>>('react-native-web'),
        // Reanimated's own Jest mock still reads its native module, which it doesn't use
        TurboModuleRegistry: {get: () => null},
    }));

    for (const directory of [path.join(ROOT_DIR, 'src'), ...PACKAGES_WITH_WEB_FILES.map((name) => path.join(ROOT_DIR, 'node_modules', name))]) {
        const files = new Set(fs.readdirSync(directory, {recursive: true, encoding: 'utf8'}));
        for (const file of files) {
            const [, basePath, nativeSuffix, extension] = /^(.+?)(\.native|\.ios)?\.([jt]sx?)$/.exec(file) ?? [];
            if (!basePath || basePath.endsWith('.web') || basePath.endsWith('.d')) {
                continue;
            }
            const webSuffixes = nativeSuffix ? ['.web', ''] : ['.web'];
            const webFile = webSuffixes
                .flatMap((suffix) => [`${basePath}${suffix}.${extension}`, `${basePath}${suffix}.ts`, `${basePath}${suffix}.tsx`])
                .find((candidate) => files.has(candidate));
            if (webFile) {
                jest.doMock(path.join(directory, file), () => jest.requireActual<Record<string, unknown>>(path.join(directory, webFile)));
            }
        }
    }

    // PDF.js needs browser APIs that jsdom doesn't have, and no table shows a PDF
    jest.doMock('@components/PDFThumbnail', () => () => null);
}

stubBrowserLayout();
mockWebPlatform();
const {act, mountTable, setUpTableData, TABLE_FIXTURES} = require<typeof TablesKeyboardFixturesModule>('../utils/tablesKeyboardFixtures');

const RENDERED_TABLES = TABLE_NAMES.flatMap((tableName) => {
    const fixture = TABLE_FIXTURES[tableName];
    return fixture && 'renderTable' in fixture ? [{tableName, fixture}] : [];
});

const getRows = () => [...document.querySelectorAll<HTMLElement>('[data-table-row-index]')];
const getFocusedRowIndex = () => document.activeElement?.getAttribute('data-table-row-index');
const getCheckedStates = () => getRows().flatMap((row) => [...row.querySelectorAll('[role="checkbox"]')].map((checkbox) => checkbox.getAttribute('aria-checked') === 'true'));

/**
 * Presses and releases a key on the focused element, since pressables react to Space on its release.
 * Returns whether something handled the key, so the browser would skip its own action for it.
 */
async function pressKey(key: string, modifiers: KeyboardEventInit = {}) {
    let isHandled = false;
    await act(async () => {
        const target = document.activeElement;
        const init = {key, bubbles: true, cancelable: true, ...modifiers};
        isHandled = target?.dispatchEvent(new KeyboardEvent('keydown', init)) === false;
        target?.dispatchEvent(new KeyboardEvent('keyup', init));
        await waitForBatchedUpdates();
    });
    return isHandled;
}

describe('Tables keyboard navigation', () => {
    let unmountTable: (() => void) | undefined;

    beforeAll(setUpTableData);

    afterEach(() => {
        unmountTable?.();
        unmountTable = undefined;
    });

    it('has a fixture for every table', () => {
        // Given the folders in src/components/Tables, read from disk so that a new table can't be forgotten here
        const missingTables = TABLE_NAMES.filter((tableName) => !(tableName in TABLE_FIXTURES));
        const removedTables = Object.keys(TABLE_FIXTURES).filter((tableName) => !TABLE_NAMES.includes(tableName));

        // When a folder has no fixture, so none of the tests below would press a key in its table
        const instructions = [
            ...missingTables.map((tableName) => `${tableName} has no fixture. Add one with 3 enabled rows to TABLE_FIXTURES in ${FIXTURES_PATH}, so its keyboard support is tested.`),
            ...removedTables.map((tableName) => `${tableName} is no longer in src/components/Tables. Remove its fixture from ${FIXTURES_PATH}.`),
        ];

        // Then the failure says what to add, because whoever adds a table may not know about this test
        expect(instructions).toEqual([]);
    });

    it.each(RENDERED_TABLES)('moves the focus between the rows of $tableName with the arrow keys', async ({fixture}) => {
        // Given the table with the focus on its first row, where the Tab key leaves it
        unmountTable = await mountTable(fixture);
        expect(getRows().map((row) => row.dataset.tableRowIndex)).toEqual(['0', '1', '2']);
        act(() => getRows().at(0)?.focus());

        // When the down arrow is pressed
        await pressKey(ARROW_DOWN);

        // Then the next row is focused, so the rows can be reached without tabbing through every control in between
        expect(getFocusedRowIndex()).toBe('1');

        // When the up arrow is pressed twice, once more than there are rows above
        await pressKey(ARROW_UP);
        await pressKey(ARROW_UP);

        // Then the focus wraps to the last row instead of getting stuck at the top
        expect(getFocusedRowIndex()).toBe('2');
    });

    it.each(RENDERED_TABLES.filter(({fixture}) => fixture.isSelectable))('selects the rows of $tableName with the keyboard', async ({fixture}) => {
        // Given a table with selection, nothing selected and the focus on the first row
        unmountTable = await mountTable(fixture);
        act(() => getRows().at(0)?.focus());
        expect(getCheckedStates()).toEqual([false, false, false]);

        // When Space is pressed
        await pressKey(SPACE);

        // Then the row is selected once, and the press doesn't also reach the row, which could toggle it back
        expect(getCheckedStates()).toEqual([true, false, false]);

        // When Shift and the down arrow are pressed
        await pressKey(ARROW_DOWN, {shiftKey: true});

        // Then the selection grows to the next row and the focus follows, so the key can be repeated
        expect(getCheckedStates()).toEqual([true, true, false]);
        expect(getFocusedRowIndex()).toBe('1');

        // When Ctrl+A is pressed
        const isHandled = await pressKey('a', {ctrlKey: true});

        // Then every row is selected and the browser doesn't also select the text of the page
        expect(getCheckedStates()).toEqual([true, true, true]);
        expect(isHandled).toBe(true);
    });

    it.each(RENDERED_TABLES.filter(({fixture}) => !fixture.isSelectable))('leaves the selection keys alone in $tableName', async ({fixture}) => {
        // Given a table without selection. No checkboxes confirm that, so a table that gains selection has to update its fixture.
        unmountTable = await mountTable(fixture);
        expect(getRows()).toHaveLength(3);
        expect(getCheckedStates()).toEqual([]);
        act(() => getRows().at(0)?.focus());

        // When Ctrl+A is pressed
        const isHandled = await pressKey('a', {ctrlKey: true});

        // Then the browser still selects the text of the page, since there are no rows to select instead
        expect(isHandled).toBe(false);
    });

    it('keeps a focused row clear of the column header and the bulk action bar', async () => {
        // Given a table whose column header stays on top of its rows as they scroll
        const taxesTable = RENDERED_TABLES.find(({tableName}) => tableName === 'WorkspaceTaxesTable');
        if (!taxesTable) {
            throw new Error('WorkspaceTaxesTable has no fixture');
        }
        unmountTable = await mountTable(taxesTable.fixture);
        let scroller = getRows().at(0)?.parentElement;
        while (scroller && getComputedStyle(scroller).overflowY !== 'auto') {
            scroller = scroller.parentElement;
        }
        const getScrollPadding = (side: 'top' | 'bottom') => Number.parseInt(scroller ? getComputedStyle(scroller).getPropertyValue(`scroll-padding-${side}`) : '', 10);

        // Then the element that scrolls has padding at the top, which is what stops the browser from leaving a focused row behind the header
        expect(getScrollPadding('top')).toBeGreaterThan(0);
        expect(getScrollPadding('bottom')).toBeNaN();

        // When a row is selected, which shows the bulk action bar over the last rows
        act(() => getRows().at(0)?.focus());
        await pressKey(SPACE);

        // Then it has padding at the bottom too, so moving down doesn't leave the focused row behind the bar
        expect(getScrollPadding('bottom')).toBeGreaterThan(0);
        expect(getScrollPadding('top')).toBeGreaterThan(0);
    });
});
