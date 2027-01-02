/**
 * Lets the keyboard work a table on web. The arrow keys move the focus between rows, Space selects the focused row,
 * Shift with an arrow key selects a range, and Ctrl+A or Cmd+A selects every row. Enter opens a row without this hook,
 * because the row is pressable.
 *
 * The focused element is what tells where the user is, except while the list scrolls to a row. Moving between rows renders nothing.
 */
import {getDataVisibleIndices, getListIndex} from '@components/Table/buildTableListData';
import {
    TABLE_ROW_INACTIVE_DATA_ATTRIBUTE,
    TABLE_ROW_INACTIVE_DATA_KEY,
    TABLE_ROW_INDEX_DATA_ATTRIBUTE,
    TABLE_ROW_INDEX_DATA_KEY,
} from '@components/Table/columnResize/columnWidthExpressions';
import isRowSelectable from '@components/Table/isRowSelectable';
import {useTableContext} from '@components/Table/TableContext';
import type {TableData} from '@components/Table/types';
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

const ROW_SELECTOR = `[${TABLE_ROW_INDEX_DATA_ATTRIBUTE}]`;

/** A rendered row the user can act on. Disabled rows and the headers of groups are left out */
const ACTIVE_ROW_SELECTOR = `${ROW_SELECTOR}:not([${TABLE_ROW_INACTIVE_DATA_ATTRIBUTE}]):not([aria-hidden="true"])`;

/** Controls other than text fields that use the arrows or select all themselves */
const OWN_KEYS_SELECTOR = 'select, [contenteditable]:not([contenteditable="false"])';

/** A step to the next row (`1`) or the previous one (`-1`) */
type Step = 1 | -1;

type SelectionRange = {
    anchorKey: string;

    /** The row the last Shift+Arrow went to. The range only goes on from there */
    endKey: string;
};

/** A move that waits for the list to render its row */
type PendingMove = {
    key: string;

    /** Where the row was at last. It can move meanwhile, so read its place with `getMoveIndex` */
    index: number;

    /** Where the columns were scrolled to sideways, which the list would reset */
    scrollLeft: number;
};

/** The list and the pending move of each table that listens for keys now, so a table can tell that the user is in another one */
const activeTables = new Map<RefObject<unknown>, RefObject<PendingMove | null>>();

/** The index of the row that is the element or holds it. Read each time, since the list reuses a row's element for other records while it scrolls. */
function getRowIndex(container: HTMLElement, element: Element | null): number | undefined {
    const row = container.contains(element) ? element?.closest<HTMLElement>(ROW_SELECTOR) : undefined;
    return row ? Number(row.dataset[TABLE_ROW_INDEX_DATA_KEY]) : undefined;
}

function getRenderedRow(container: HTMLElement, index: number) {
    // The list can keep a hidden copy of a row.
    return container.querySelector<HTMLElement>(`[${TABLE_ROW_INDEX_DATA_ATTRIBUTE}="${index}"]:not([aria-hidden="true"])`);
}

/** The place of the row a move goes to. The last known one comes first, as rows can share a key. */
function getMoveIndex(rows: TableData[], {key, index}: PendingMove) {
    return rows.at(index)?.keyForList === key ? index : rows.findIndex(({keyForList}) => keyForList === key);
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

    // The rows and the Side Panel can change while a move waits for the list to scroll, so what comes after the scroll reads them from here.
    const latestRef = useRef({rows: processedData, isSidePanelHiddenOrLargeScreen});
    useLayoutEffect(() => {
        latestRef.current = {rows: processedData, isSidePanelHiddenOrLargeScreen};
    });

    /** Whether something lies over the page, which takes its keys. */
    const isPageCovered = () => !areAllModalsHidden() || !latestRef.current.isSidePanelHiddenOrLargeScreen;

    /** The next row the user can act on, going past either end. A rendered row knows whether it is one. For the others the data has to tell. */
    const getNextIndex = (container: HTMLElement, rows: typeof processedData, startIndex: number, step: Step) => {
        const renderedRows = new Map(
            [...container.querySelectorAll<HTMLElement>(`${ROW_SELECTOR}:not([aria-hidden="true"])`)].map((row) => [Number(row.dataset[TABLE_ROW_INDEX_DATA_KEY]), row]),
        );
        for (let distance = 1; distance <= rows.length; distance++) {
            const index = (startIndex + step * distance + rows.length) % rows.length;
            const row = renderedRows.get(index);
            if (row ? !row.dataset[TABLE_ROW_INACTIVE_DATA_KEY] : !rows.at(index)?.disabled) {
                return index;
            }
        }
        return undefined;
    };

    /** Focuses a row, once the list has scrolled to it if it isn't rendered. With a step, it goes on from a row that turns out to be one the user can't act on. */
    const focusRow = async (container: HTMLElement, targetIndex: number, step?: Step) => {
        const targetRow = processedData.at(targetIndex);
        if (!targetRow) {
            return;
        }
        const scrollableNode: unknown = listRef.current?.getScrollableNode();
        const scroller = scrollableNode instanceof HTMLElement ? scrollableNode : undefined;
        const move = {key: targetRow.keyForList, index: targetIndex, scrollLeft: pendingMoveRef.current?.scrollLeft ?? scroller?.scrollLeft ?? 0};
        pendingMoveRef.current = move;
        const keepScrollLeft = () => {
            if (!scroller) {
                return;
            }
            scroller.scrollLeft = move.scrollLeft;
        };

        let row = getRenderedRow(container, targetIndex);
        // One scroll per row at most, so a table without a row to focus can't loop forever.
        for (let scrollCount = 0; !row && scrollCount < processedData.length; scrollCount++) {
            const scrolledIndex = move.index;
            // The list reuses the element of the current row for other records while it scrolls. Without the focus, Enter can't open one of those.
            if (document.activeElement instanceof HTMLElement && container.contains(document.activeElement)) {
                document.activeElement.blur();
                // When the user goes back to that row during the scroll, the move is off.
                lastFocusedElementRef.current = null;
            }
            // FlashList scrolls a list with wide columns back to its left edge, which this undoes before it shows.
            scroller?.addEventListener('scroll', keepScrollLeft);
            // Centered, so the row doesn't end up behind the sticky header or the bulk action bar.
            // eslint-disable-next-line no-await-in-loop -- whether to go on to the next row is only known once this one renders
            await listRef.current?.scrollToIndex({index: getListIndex(scrolledIndex, tableListMetadata), viewPosition: 0.5, animated: false});
            scroller?.removeEventListener('scroll', keepScrollLeft);
            if (pendingMoveRef.current !== move) {
                return;
            }

            const {rows} = latestRef.current;
            move.index = getMoveIndex(rows, move);
            row = getRenderedRow(container, move.index);
            const hasMoved = move.index !== -1 && move.index !== scrolledIndex;
            // A row that is gone, or that the list doesn't render, is given up on. Trying the next ones could scroll through the whole table.
            if (isPageCovered() || (!row && !hasMoved)) {
                row = null;
                break;
            }
            const nextIndex = step && row?.dataset[TABLE_ROW_INACTIVE_DATA_KEY] ? getNextIndex(container, rows, move.index, step) : undefined;
            const nextRow = nextIndex === undefined ? undefined : rows.at(nextIndex);
            if (nextIndex !== undefined && nextRow) {
                move.key = nextRow.keyForList;
                move.index = nextIndex;
                row = getRenderedRow(container, nextIndex);
            }
        }

        pendingMoveRef.current = null;
        // A range can end at a row that doesn't open, as long as it can be selected.
        if (!row || (row.dataset[TABLE_ROW_INACTIVE_DATA_KEY] && (step || !isRowSelectable(latestRef.current.rows.at(move.index))))) {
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
        while (targetIndex >= 0 && targetIndex < processedData.length && !isRowSelectable(processedData.at(targetIndex))) {
            targetIndex += step;
        }
        const targetRow = targetIndex < 0 ? undefined : processedData.at(targetIndex);
        if (!targetRow) {
            return;
        }

        const startRow = processedData.at(startIndex);
        const range = rangeRef.current;
        // Without its anchor the range would start at the top of the table instead.
        const isContinuing = range?.endKey === startRow?.keyForList && processedData.some((row) => row.keyForList === range?.anchorKey && isRowSelectable(row));
        const anchorKey = isContinuing && range ? range.anchorKey : (isRowSelectable(startRow) ? startRow : targetRow).keyForList;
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
        const isInSiblingTable = [...activeTables].some(
            ([{current: siblingList}, siblingMoveRef]) => siblingList !== container && (!!siblingMoveRef.current || (siblingList instanceof HTMLElement && siblingList.contains(target))),
        );
        if (isPageCovered() || !isInAppRoot || isInSiblingTable) {
            return;
        }
        const pendingIndex = pendingMoveRef.current && getMoveIndex(processedData, pendingMoveRef.current);
        const startIndex = pendingIndex === null || pendingIndex === -1 ? getRowIndex(container, document.activeElement) : pendingIndex;
        if (event.ctrlKey || event.metaKey) {
            if (isSelectionCheckboxVisible && !event.shiftKey && isSelectAllKey(event) && processedData.some(isRowSelectable)) {
                event.preventDefault();
                if (!event.repeat) {
                    tableMethods.selectAllRows();
                }
                const firstRow = processedData.find(isRowSelectable);
                const startRow = startIndex === undefined ? undefined : processedData.at(startIndex);
                // The next Shift+Arrow narrows the selection from the top, as Shift+click does.
                rangeRef.current = firstRow && startRow ? {anchorKey: firstRow.keyForList, endKey: startRow.keyForList} : null;
            }
            return;
        }

        if (key === SPACE) {
            const isMoving = !!pendingMoveRef.current;
            const canSelect = isSelectionCheckboxVisible && !event.shiftKey;
            // A control inside the row, like its checkbox or a switch, does its own thing on Space. During a move nothing has
            // the focus, and Space is for the row the list scrolls to.
            if (!isMoving && (!canSelect || !target.matches(ROW_SELECTOR))) {
                return;
            }
            // Some rows are buttons, which React Native Web presses on Space even when the event is default prevented.
            event.preventDefault();
            event.stopPropagation();
            const row = startIndex === undefined ? undefined : processedData.at(startIndex);
            if (row && canSelect && !event.repeat) {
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
        // Rows can turn out to do nothing though their data doesn't say so, like company cards the user can't manage. With only those
        // rendered, the keys scroll the list as usual until another row shows, instead of the table searching all its rows.
        const canMove =
            !!pendingMoveRef.current ||
            !!container.querySelector(ACTIVE_ROW_SELECTOR) ||
            [...container.querySelectorAll<HTMLElement>(ROW_SELECTOR)].every((row) => processedData.at(Number(row.dataset[TABLE_ROW_INDEX_DATA_KEY]))?.disabled);
        const nextIndex = canMove ? getNextIndex(container, processedData, startIndex ?? getStartIndexOnScreen(), step) : undefined;
        // With no row to go to, the arrow keys scroll the page as usual.
        if (nextIndex === undefined) {
            return;
        }
        event.preventDefault();
        focusRow(container, nextIndex, step);
    });

    // No row has the focus during a move, and then Enter would press the page's submit button.
    const ignoreEnterDuringMove = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== ENTER || !pendingMoveRef.current || isPageCovered()) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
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

        const onWindowKeyDown = (event: KeyboardEvent) => ignoreEnterDuringMove(event);

        activeTables.set(listContainerRef, pendingMoveRef);
        // On the window, to come before the keyboard library.
        window.addEventListener('keydown', onWindowKeyDown, true);
        // The keyboard library listens in the same place and first, so a key that an open menu or a shortcut took arrives
        // here as default prevented.
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('focusin', forgetPositionOnFocusChange, true);
        document.addEventListener('pointerdown', forgetPosition, true);

        return () => {
            activeTables.delete(listContainerRef);
            window.removeEventListener('keydown', onWindowKeyDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('focusin', forgetPositionOnFocusChange, true);
            document.removeEventListener('pointerdown', forgetPosition, true);
            forgetPosition();
            unregisterFreezeDefer();
        };
    }, [isFocused, listContainerRef, registerFreezeDefer]);
}

export default useTableKeyboardNavigation;
