/**
 * Lets the keyboard work a table on web. The arrow keys move the focus between rows, Space selects the focused row,
 * Shift with an arrow key selects a range, and Ctrl+A or Cmd+A selects every row. Enter opens a row without this hook,
 * because the row is pressable.
 *
 * The focused element is the only record of where the user is, so moving between rows renders nothing.
 */
import {getDataVisibleIndices, getListIndex} from '@components/Table/buildTableListData';
import {useTableContext} from '@components/Table/TableContext';
import type {TableData, TableRow} from '@components/Table/types';
import useSelectionVisibility from '@components/Table/useSelectionVisibility';

import useSidePanelState from '@hooks/useSidePanelState';

import {areAllModalsHidden} from '@libs/actions/Modal';
import {isTextEntryElement} from '@libs/FormElementUtils';
import {markHadTabNavigation} from '@libs/hadTabNavigation';
import {useScreenFreezeContext} from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent/ScreenFreezeWrapper/ScreenFreezeContext';
import {isRangeInput} from '@libs/RangeInputUtils';

import CONST from '@src/CONST';

import type {RefObject} from 'react';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useLayoutEffect, useRef} from 'react';

const ARROW_DOWN = CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey;
const ARROW_UP = CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey;
const SPACE = CONST.KEYBOARD_SHORTCUTS.SPACE.trigger.DEFAULT.input;
const ENTER = CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey;
const SELECT_ALL = 'a';

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);

const ROW_SELECTOR = '[data-table-row-index]';

/** A rendered row that does something on Enter */
const ACTIVE_ROW_SELECTOR = `${ROW_SELECTOR}:not([data-table-row-inactive]):not([aria-hidden="true"])`;

/** Controls other than text fields that use the arrows or select all themselves */
const OWN_KEYS_SELECTOR = 'select, [contenteditable="true"]';

/** A step to the next row (`1`) or the previous one (`-1`) */
type Step = 1 | -1;

type SelectionRange = {
    anchorKey: string;

    /** The row the last Shift+Arrow went to. The range only goes on from there */
    endKey: string;
};

/** A move that waits for the list to render its row */
type PendingMove = {
    index: number;

    /** Where the columns were scrolled to sideways, which the list would reset */
    scrollLeft: number;
};

/** The lists of the tables that listen for keys now, so a table can tell that the focus is in another one */
const activeListRefs = new Set<RefObject<unknown>>();

function isSelectable(row: TableRow<TableData> | undefined): row is TableRow<TableData> {
    return !!row && !row.disabled && !row.isSelectionDisabled;
}

/** The index of the row that is the element or holds it. Read each time, since the list reuses a row's element for other records while it scrolls. */
function getRowIndex(container: HTMLElement, element: Element | null): number | undefined {
    const row = container.contains(element) ? element?.closest<HTMLElement>(ROW_SELECTOR) : undefined;
    return row ? Number(row.dataset.tableRowIndex) : undefined;
}

function getRenderedRow(container: HTMLElement, index: number) {
    // The list can keep a hidden copy of a row.
    return container.querySelector<HTMLElement>(`[data-table-row-index="${index}"]:not([aria-hidden="true"])`);
}

function isSelectAllKey({key, code}: KeyboardEvent) {
    // On a layout without Latin letters the browser goes by the place of the key.
    return key.toLowerCase() === SELECT_ALL || (code === 'KeyA' && !/^[a-z]$/i.test(key));
}

function useTableKeyboardNavigation() {
    const {processedData, tableMethods, listRef, listContainerRef, tableListMetadata} = useTableContext();
    const {isSelectionCheckboxVisible} = useSelectionVisibility();
    const {isSidePanelHiddenOrLargeScreen} = useSidePanelState();
    const {registerFreezeDefer} = useScreenFreezeContext();
    const isFocused = useIsFocused();

    const pendingMoveRef = useRef<PendingMove | null>(null);
    const rangeRef = useRef<SelectionRange | null>(null);
    const lastFocusedElementRef = useRef<EventTarget | null>(null);

    // The rows can change while a move waits for the list to scroll, so what comes after the scroll reads them from here.
    const latestRowsRef = useRef(processedData);
    useLayoutEffect(() => {
        latestRowsRef.current = processedData;
    });

    /** The next row that opens on Enter, going past either end. A rendered row knows whether it does. For the others the data has to tell. */
    const getNextIndex = (container: HTMLElement, rows: typeof processedData, startIndex: number, step: Step) => {
        for (let distance = 1; distance <= rows.length; distance++) {
            const index = (startIndex + step * distance + rows.length) % rows.length;
            const row = getRenderedRow(container, index);
            if (row ? !row.dataset.tableRowInactive : !rows.at(index)?.disabled) {
                return index;
            }
        }
        return undefined;
    };

    /** Focuses a row, once the list has scrolled to it if it isn't rendered. With a step, it goes on from a row that turns out to do nothing on Enter. */
    const focusRow = async (container: HTMLElement, targetIndex: number, step?: Step) => {
        const scrollableNode: unknown = listRef.current?.getScrollableNode();
        const scroller = scrollableNode instanceof HTMLElement ? scrollableNode : undefined;
        const move = {index: targetIndex, scrollLeft: pendingMoveRef.current?.scrollLeft ?? scroller?.scrollLeft ?? 0};
        pendingMoveRef.current = move;
        const keepScrollLeft = () => {
            if (!scroller) {
                return;
            }
            scroller.scrollLeft = move.scrollLeft;
        };

        let row = getRenderedRow(container, move.index);
        // One scroll per row at most, so a table without a row to focus can't loop forever.
        for (let scrollCount = 0; !row && scrollCount < processedData.length; scrollCount++) {
            const targetKey = latestRowsRef.current.at(move.index)?.keyForList;
            // The list reuses the element of the current row for other records while it scrolls. Without the focus, Enter can't open one of those.
            if (document.activeElement instanceof HTMLElement && container.contains(document.activeElement)) {
                document.activeElement.blur();
            }
            // FlashList scrolls a list with wide columns back to its left edge, which this undoes before it shows.
            scroller?.addEventListener('scroll', keepScrollLeft);
            // Centered, so the row doesn't end up behind the sticky header or the bulk action bar.
            // eslint-disable-next-line no-await-in-loop -- whether to go on to the next row is only known once this one renders
            await listRef.current?.scrollToIndex({index: getListIndex(move.index, tableListMetadata), viewPosition: 0.5, animated: false});
            scroller?.removeEventListener('scroll', keepScrollLeft);
            if (pendingMoveRef.current !== move) {
                return;
            }

            const rows = latestRowsRef.current;
            // The rows can change during the scroll, and another record must not take the focus in place of the target.
            move.index = rows.findIndex(({keyForList}) => keyForList === targetKey);
            row = areAllModalsHidden() ? getRenderedRow(container, move.index) : null;
            // The rows after it wouldn't render either, and trying each would scroll through the whole table.
            if (!row) {
                break;
            }
            if (step && row.dataset.tableRowInactive) {
                move.index = getNextIndex(container, rows, move.index, step) ?? move.index;
                row = getRenderedRow(container, move.index);
            }
        }

        pendingMoveRef.current = null;
        if (!row || (step && row.dataset.tableRowInactive)) {
            return;
        }
        // Counts as tabbing to the row, or the app would hide the focus ring and not return the focus to the row when the user comes back to the page.
        markHadTabNavigation();
        // The user hasn't gone anywhere else, so the range goes on.
        lastFocusedElementRef.current = row;
        row.focus();
    };

    /** Selects right away and not once the row has the focus, so a key pressed in between, like Escape, has the last word. */
    const extendSelection = (container: HTMLElement, startIndex: number, step: Step) => {
        let targetIndex = startIndex + step;
        while (targetIndex >= 0 && targetIndex < processedData.length && !isSelectable(processedData.at(targetIndex))) {
            targetIndex += step;
        }
        const targetRow = targetIndex < 0 ? undefined : processedData.at(targetIndex);
        if (!targetRow) {
            return;
        }

        const startRow = processedData.at(startIndex);
        const range = rangeRef.current;
        // Without its anchor the range would start at the top of the table instead.
        const isContinuing = range?.endKey === startRow?.keyForList && processedData.some((row) => row.keyForList === range?.anchorKey && isSelectable(row));
        const anchorKey = isContinuing && range ? range.anchorKey : (isSelectable(startRow) ? startRow : targetRow).keyForList;
        if (!isContinuing) {
            tableMethods.setSelectionAnchor(anchorKey);
        }
        tableMethods.handleMultipleRowSelection(targetRow.keyForList);
        rangeRef.current = {anchorKey, endKey: targetRow.keyForList};
        focusRow(container, targetIndex);
    };

    const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
        const {key, target} = event;
        const isArrowKey = key === ARROW_DOWN || key === ARROW_UP;
        // Any other key ends the range, one that something else handles included. Escape clears the selection, for example.
        if (!MODIFIER_KEYS.has(key) && !(event.shiftKey && isArrowKey)) {
            rangeRef.current = null;
        }

        const container = listContainerRef.current;
        if (!(container instanceof HTMLElement) || !(target instanceof Element)) {
            return;
        }
        if (event.defaultPrevented || event.altKey || event.isComposing || isTextEntryElement(target) || isRangeInput(target) || target.closest(OWN_KEYS_SELECTOR)) {
            return;
        }
        // The Side Panel isn't in the list of open modals. When it sits beside the page, its keys are left to it. It
        // renders outside the app's root element, the child of the body that holds the table.
        const isInAppRoot = target === document.body || !!container.closest('body > *')?.contains(target);
        const isInSiblingTable = [...activeListRefs].some(({current}) => current !== container && current instanceof HTMLElement && current.contains(target));
        if (!areAllModalsHidden() || !isSidePanelHiddenOrLargeScreen || !isInAppRoot || isInSiblingTable) {
            return;
        }
        const focusedRowIndex = getRowIndex(container, document.activeElement);
        const startIndex = pendingMoveRef.current?.index ?? focusedRowIndex;
        if (event.ctrlKey || event.metaKey) {
            if (isSelectionCheckboxVisible && !event.shiftKey && isSelectAllKey(event) && processedData.some(isSelectable)) {
                event.preventDefault();
                tableMethods.selectAllRows();
                const firstRow = processedData.find(isSelectable);
                const startRow = startIndex === undefined ? undefined : processedData.at(startIndex);
                // The next Shift+Arrow narrows the selection from the top, as Shift+click does.
                rangeRef.current = firstRow && startRow ? {anchorKey: firstRow.keyForList, endKey: startRow.keyForList} : null;
            }
            return;
        }

        if (key === SPACE) {
            // Nothing has the focus during a move, and then Space would scroll the page away from the row it goes to.
            if (pendingMoveRef.current) {
                event.preventDefault();
                return;
            }
            const row = focusedRowIndex === undefined ? undefined : processedData.at(focusedRowIndex);
            // A control inside the row, like its checkbox or a switch, does its own thing on Space.
            const isOnRowItself = target.matches(ROW_SELECTOR);
            if (!isSelectionCheckboxVisible || event.shiftKey || !row || !isOnRowItself) {
                return;
            }
            // Some rows are buttons, which React Native Web presses on Space even when the event is default prevented.
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) {
                tableMethods.handleSingleRowSelection(row.keyForList);
            }
            return;
        }

        if (!isArrowKey) {
            return;
        }
        const step = key === ARROW_DOWN ? 1 : -1;
        if (event.shiftKey) {
            const textSelection = document.getSelection();
            // In rows with text to copy, like Workspace members, it extends the text the user is selecting in the row.
            const isSelectingText = !!textSelection && !textSelection.isCollapsed && target.contains(textSelection.anchorNode) && target !== document.body;
            if (isSelectionCheckboxVisible && startIndex !== undefined && !isSelectingText) {
                event.preventDefault();
                extendSelection(container, startIndex, step);
            }
            return;
        }

        // With no row focused, it starts at the rows on screen, so a list scrolled with the mouse doesn't jump back to an end.
        const getStartIndexOnScreen = () => {
            const visibleIndices = listRef.current && getDataVisibleIndices(listRef.current.computeVisibleIndices(), tableListMetadata);
            if (!visibleIndices || visibleIndices.endIndex < 0) {
                return step === 1 ? -1 : processedData.length;
            }
            return step === 1 ? visibleIndices.startIndex - 1 : visibleIndices.endIndex + 1;
        };
        // When the rendered rows do nothing on Enter though the data doesn't say so, the rest won't either, like company cards the user can't manage.
        const canHaveRowToOpen =
            !!pendingMoveRef.current ||
            !!container.querySelector(ACTIVE_ROW_SELECTOR) ||
            [...container.querySelectorAll<HTMLElement>(ROW_SELECTOR)].every((row) => processedData.at(Number(row.dataset.tableRowIndex))?.disabled);
        const nextIndex = canHaveRowToOpen ? getNextIndex(container, processedData, startIndex ?? getStartIndexOnScreen(), step) : undefined;
        // With no row to go to, the arrow keys scroll the page as usual.
        if (nextIndex === undefined) {
            return;
        }
        event.preventDefault();
        focusRow(container, nextIndex, step);
    });

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        const unregisterFreezeDefer = registerFreezeDefer();
        const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event);
        // The user went somewhere else, so a row still on its way must not take the focus, and the next range starts anew.
        const forgetPosition = () => {
            pendingMoveRef.current = null;
            rangeRef.current = null;
        };

        const forgetPositionOnFocusChange = (event: FocusEvent) => {
            // The list reorders its rows while it scrolls. That drops the focus of the current row and React puts it back, so the user hasn't moved.
            if (event.target === lastFocusedElementRef.current) {
                return;
            }
            lastFocusedElementRef.current = event.target;
            forgetPosition();
        };

        // No row has the focus during a move, and then Enter would press the page's submit button.
        const ignoreEnterDuringMove = (event: KeyboardEvent) => {
            if (event.key !== ENTER || !pendingMoveRef.current) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
        };

        activeListRefs.add(listContainerRef);
        // On the window, to come before the keyboard library.
        window.addEventListener('keydown', ignoreEnterDuringMove, true);
        // The keyboard library listens in the same place and first, so a key that an open menu or a shortcut took arrives
        // here as default prevented.
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('focusin', forgetPositionOnFocusChange, true);
        document.addEventListener('pointerdown', forgetPosition, true);

        return () => {
            activeListRefs.delete(listContainerRef);
            window.removeEventListener('keydown', ignoreEnterDuringMove, true);
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('focusin', forgetPositionOnFocusChange, true);
            document.removeEventListener('pointerdown', forgetPosition, true);
            forgetPosition();
            unregisterFreezeDefer();
        };
    }, [isFocused, listContainerRef, registerFreezeDefer]);
}

export default useTableKeyboardNavigation;
