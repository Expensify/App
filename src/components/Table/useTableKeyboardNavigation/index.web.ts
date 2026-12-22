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

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent, useLayoutEffect, useRef} from 'react';

const ARROW_DOWN = CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey;
const ARROW_UP = CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey;
const SPACE = CONST.KEYBOARD_SHORTCUTS.SPACE.trigger.DEFAULT.input;
const SELECT_ALL = 'a';

const ROW_SELECTOR = '[data-table-row-index]';

/** A rendered row that does something on Enter */
const ACTIVE_ROW_SELECTOR = `${ROW_SELECTOR}:not([data-table-row-inactive]):not([aria-hidden="true"])`;

/** A step to the next row (`1`) or the previous one (`-1`) */
type Step = 1 | -1;

type SelectionRange = {
    anchorKey: string;

    /** The row the last Shift+Arrow went to. The range only goes on from there */
    endKey: string;
};

type FocusMove = {
    startIndex: number | undefined;
    step: Step;
    shouldWrap: boolean;

    /** Called right after the row takes the focus */
    onRowFocus?: (index: number) => void;
};

function isSelectable(row: TableRow<TableData> | undefined): row is TableRow<TableData> {
    return !!row && !row.disabled && !row.isSelectionDisabled;
}

/** The index of the row that is the element or holds it. Read each time, since the list reuses a row's element for other records while it scrolls. */
function getRowIndex(container: HTMLElement, element: Element | null): number | undefined {
    const row = container.contains(element) ? element?.closest<HTMLElement>(ROW_SELECTOR) : undefined;
    return row ? Number(row.dataset.tableRowIndex) : undefined;
}

function useTableKeyboardNavigation() {
    const {processedData, tableMethods, listRef, listContainerRef, tableListMetadata} = useTableContext();
    const {isSelectionCheckboxVisible} = useSelectionVisibility();
    const {isSidePanelHiddenOrLargeScreen} = useSidePanelState();
    const {registerFreezeDefer} = useScreenFreezeContext();
    const isFocused = useIsFocused();

    /** The move that waits for the list to render its row, and the row it waits for. */
    const pendingMoveRef = useRef<{index: number} | null>(null);
    const rangeRef = useRef<SelectionRange | null>(null);
    const lastFocusedElementRef = useRef<EventTarget | null>(null);

    // The rows can change while a move waits for the list to scroll, so what comes after the scroll reads them from here.
    const latestTableRef = useRef({processedData, tableMethods});
    useLayoutEffect(() => {
        latestTableRef.current = {processedData, tableMethods};
    });

    const focusNextRow = async (container: HTMLElement, {startIndex, step, shouldWrap, onRowFocus}: FocusMove) => {
        const rowCount = processedData.length;
        const move = {index: startIndex ?? (step === 1 ? -1 : rowCount)};
        pendingMoveRef.current = move;

        // One pass over the rows at most, so a table without a row to focus can't loop forever.
        for (let triedRowCount = 0; triedRowCount < rowCount; triedRowCount++) {
            const nextIndex = move.index + step;
            if (!shouldWrap && (nextIndex < 0 || nextIndex >= rowCount)) {
                break;
            }
            move.index = (nextIndex + rowCount) % rowCount;
            if (processedData.at(move.index)?.disabled) {
                continue;
            }

            const rowSelector = `[data-table-row-index="${move.index}"]:not([aria-hidden="true"])`;
            let row = container.querySelector<HTMLElement>(rowSelector);
            let isIntendedRow = true;
            if (!row) {
                // The list reuses the element of the current row for other records while it scrolls. Without the focus, Enter can't open one of those.
                if (document.activeElement instanceof HTMLElement && container.contains(document.activeElement)) {
                    document.activeElement.blur();
                }
                // Centered, so the row doesn't end up behind the sticky header or the bulk action bar.
                // eslint-disable-next-line no-await-in-loop -- whether to go on to the next row is only known once this one renders
                await listRef.current?.scrollToIndex({index: getListIndex(move.index, tableListMetadata), viewPosition: 0.5, animated: false});
                if (pendingMoveRef.current !== move) {
                    return;
                }
                row = container.querySelector<HTMLElement>(rowSelector);
                // The rows after it wouldn't render either, and trying each would scroll through the whole table.
                if (!row) {
                    break;
                }
                isIntendedRow = latestTableRef.current.processedData.at(move.index)?.keyForList === processedData.at(move.index)?.keyForList;
            }
            if (!row.dataset.tableRowInactive) {
                row.focus();
                // Counts as tabbing to the row, or the app would hide the focus ring when it handles the focus itself, like when Escape clears the selection.
                markHadTabNavigation();
                if (isIntendedRow) {
                    onRowFocus?.(move.index);
                }
                break;
            }
        }
        pendingMoveRef.current = null;
    };

    const extendSelection = (container: HTMLElement, startIndex: number, step: Step) => {
        const startRow = processedData.at(startIndex);
        const range = rangeRef.current;
        // A held key can come before the list rendered the row of the previous press, and then the range isn't at that row yet.
        const isAtRangeEnd = !!range && (pendingMoveRef.current !== null || range.endKey === startRow?.keyForList);
        // Without its anchor the range would start at the top of the table instead.
        const isContinuing = isAtRangeEnd && processedData.some((row) => row.keyForList === range.anchorKey && isSelectable(row));

        if (!isContinuing) {
            rangeRef.current = null;
            if (isSelectable(startRow)) {
                tableMethods.setSelectionAnchor(startRow.keyForList);
                rangeRef.current = {anchorKey: startRow.keyForList, endKey: startRow.keyForList};
            }
        }

        let anchorKey = rangeRef.current?.anchorKey;
        focusNextRow(container, {
            startIndex,
            step,
            shouldWrap: false,
            onRowFocus: (index) => {
                const {processedData: rows, tableMethods: methods} = latestTableRef.current;
                const targetRow = rows.at(index);
                if (!targetRow) {
                    return;
                }
                if (!anchorKey && isSelectable(targetRow)) {
                    methods.setSelectionAnchor(targetRow.keyForList);
                    anchorKey = targetRow.keyForList;
                }
                const anchorIndex = rows.findIndex((row) => row.keyForList === anchorKey);
                if (!anchorKey || anchorIndex === -1) {
                    return;
                }
                // A row that can't be selected can't end a range, so the range ends at the closest one before it that can.
                let rangeEndIndex = index;
                while (rangeEndIndex !== anchorIndex && !isSelectable(rows.at(rangeEndIndex))) {
                    rangeEndIndex += Math.sign(anchorIndex - rangeEndIndex);
                }
                const rangeEndRow = rows.at(rangeEndIndex);
                if (rangeEndRow) {
                    methods.handleMultipleRowSelection(rangeEndRow.keyForList);
                }
                rangeRef.current = {anchorKey, endKey: targetRow.keyForList};
            },
        });
    };

    const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
        const {key, target} = event;
        const isArrowKey = key === ARROW_DOWN || key === ARROW_UP;
        // Any other key ends the range, one that something else handles included. Escape clears the selection, for example.
        if (key !== 'Shift' && !(event.shiftKey && isArrowKey)) {
            rangeRef.current = null;
        }

        const container = listContainerRef.current;
        if (!(container instanceof HTMLElement) || !(target instanceof Element)) {
            return;
        }
        if (event.defaultPrevented || event.altKey || event.isComposing || isTextEntryElement(target) || isRangeInput(target)) {
            return;
        }
        // The Side Panel isn't in the list of open modals. When it sits beside the page, its keys are left to it. Like every
        // portal, it renders outside the app's root element, the child of the body that holds the table.
        const isInAppRoot = target === document.body || !!container.closest('body > *')?.contains(target);
        if (!areAllModalsHidden() || !isSidePanelHiddenOrLargeScreen || !isInAppRoot) {
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            if (isSelectionCheckboxVisible && !event.shiftKey && key.toLowerCase() === SELECT_ALL && processedData.some(isSelectable)) {
                event.preventDefault();
                tableMethods.selectAllRows();
            }
            return;
        }

        const focusedRowIndex = getRowIndex(container, document.activeElement);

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

        // With no row to go to, the arrow keys scroll the page as usual. Some rows only turn out to do nothing once they render.
        if (!isArrowKey || (!pendingMoveRef.current && !container.querySelector(ACTIVE_ROW_SELECTOR))) {
            return;
        }
        const step = key === ARROW_DOWN ? 1 : -1;
        const startIndex = pendingMoveRef.current?.index ?? focusedRowIndex;
        const getStartIndexOnScreen = () => {
            const visibleIndices = listRef.current && getDataVisibleIndices(listRef.current.computeVisibleIndices(), tableListMetadata);
            if (!visibleIndices || visibleIndices.endIndex < 0) {
                return undefined;
            }
            return step === 1 ? visibleIndices.startIndex - 1 : visibleIndices.endIndex + 1;
        };
        if (!event.shiftKey) {
            event.preventDefault();
            // With no row focused, it starts at the rows on screen, so a list scrolled with the mouse doesn't jump back to an end.
            focusNextRow(container, {startIndex: startIndex ?? getStartIndexOnScreen(), step, shouldWrap: true});
            return;
        }
        if (isSelectionCheckboxVisible && startIndex !== undefined) {
            event.preventDefault();
            extendSelection(container, startIndex, step);
        }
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

        // The keyboard library listens in the same place and first, so a key that an open menu or a shortcut took arrives
        // here as default prevented.
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('focusin', forgetPositionOnFocusChange, true);
        document.addEventListener('pointerdown', forgetPosition, true);

        return () => {
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('focusin', forgetPositionOnFocusChange, true);
            document.removeEventListener('pointerdown', forgetPosition, true);
            forgetPosition();
            unregisterFreezeDefer();
        };
    }, [isFocused, registerFreezeDefer]);
}

export default useTableKeyboardNavigation;
