import {renderHook} from '@testing-library/react-native';

import useSyncFocus, {isSyncFocusInProgress} from '@hooks/useSyncFocus/useSyncFocusImplementation';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import createMock from '../utils/createMock';

// Jest resolves the native no-ops of these helpers, but the hand-back logic needs the browser's real focus
jest.mock('@libs/DomUtils', () => ({
    __esModule: true,
    default: {
        getActiveElement: () => global.document.activeElement,
    },
}));
jest.mock('@libs/Accessibility/blurActiveElement', () => jest.requireActual<{default: unknown}>('../../src/libs/Accessibility/blurActiveElement/index.web.ts'));

describe('useSyncFocus', () => {
    it('marks focus synchronization only while calling focus', () => {
        // Given a row whose focus handler needs to distinguish synchronization from user focus.
        const focusMock = jest.fn(() => {
            expect(isSyncFocusInProgress()).toBe(true);
        });
        const refMock: RefObject<ComponentRef<typeof View> | null> = {current: createMock<ComponentRef<typeof View>>({focus: focusMock})};
        expect(isSyncFocusInProgress()).toBe(false);

        // When the hook synchronizes the row's DOM focus.
        renderHook(() => useSyncFocus(refMock, true));

        // Then the marker is cleared so subsequent user focus can update the list index.
        expect(focusMock).toHaveBeenCalledWith({preventScroll: true});
        expect(isSyncFocusInProgress()).toBe(false);
    });

    it('clears the synchronization marker when focus throws', () => {
        // Given a focus implementation that fails while synchronization is marked as active.
        const error = new Error('Focus failed');
        const focusMock = jest.fn(() => {
            expect(isSyncFocusInProgress()).toBe(true);
            throw error;
        });
        const refMock: RefObject<ComponentRef<typeof View> | null> = {current: createMock<ComponentRef<typeof View>>({focus: focusMock})};

        // When synchronization fails, the original error still propagates.
        expect(() => renderHook(() => useSyncFocus(refMock, true))).toThrow(error);

        // Then later user focus is not incorrectly ignored because of a stuck marker.
        expect(isSyncFocusInProgress()).toBe(false);
    });

    it('useSyncFocus should only focus if shouldSyncFocus is true', () => {
        const focusMock = jest.fn();
        const refMock: RefObject<ComponentRef<typeof View> | null> = {current: createMock<ComponentRef<typeof View>>({focus: focusMock})};

        // When useSyncFocus is rendered initially while shouldSyncFocus is false.
        const {rerender} = renderHook(
            ({ref = refMock, isFocused = true, shouldSyncFocus = false}: {isFocused?: boolean; shouldSyncFocus?: boolean; ref?: RefObject<ComponentRef<typeof View> | null>}) =>
                useSyncFocus(ref, isFocused, {shouldSyncFocus}),
            {initialProps: {}},
        );
        // Then the ref focus will not be called.
        expect(focusMock).not.toHaveBeenCalled();

        rerender({isFocused: false});
        expect(focusMock).not.toHaveBeenCalled();

        // When shouldSyncFocus and isFocused are true
        rerender({isFocused: true, shouldSyncFocus: true});

        // Then the ref focus will be called.
        expect(focusMock).toHaveBeenCalled();
    });

    describe('when an element loses focus while it holds browser focus', () => {
        /** A list cell showing a focused item */
        function renderCell({shouldHandBackFocusOnRecycle = true}: {shouldHandBackFocusOnRecycle?: boolean} = {}) {
            const element = document.createElement('button');
            document.body.appendChild(element);
            const ref = {current: element};
            const {rerender} = renderHook(({isFocused}: {isFocused: boolean}) => useSyncFocus(ref, isFocused, {shouldHandBackFocusOnRecycle}), {
                initialProps: {isFocused: true},
            });
            return {element, setIsFocused: (isFocused: boolean) => rerender({isFocused})};
        }

        beforeEach(() => jest.useFakeTimers());

        afterEach(() => {
            jest.useRealTimers();
            document.body.innerHTML = '';
        });

        it("keeps browser focus when it didn't opt into blurring", () => {
            // Given a focused row that holds browser focus and didn't opt in
            const cell = renderCell({shouldHandBackFocusOnRecycle: false});

            // When its item loses focus, and the next frame runs
            cell.setIsFocused(false);
            jest.runOnlyPendingTimers();

            // Then it keeps browser focus
            expect(document.activeElement).toBe(cell.element);
        });

        it('blurs when it opted in and no other cell shows the focused item', () => {
            // Given a focused list cell that holds browser focus
            const cell = renderCell();

            // When it is reused for another item, and the next frame runs
            cell.setIsFocused(false);
            jest.runOnlyPendingTimers();

            // Then browser focus leaves it, so its focus ring doesn't show on the next item it renders
            expect(document.activeElement).not.toBe(cell.element);
        });

        it("doesn't blur the previous row when the arrow focuses the next one in the same commit", () => {
            // Given row 3 focused with browser focus, and row 4 below it
            const row3 = document.createElement('button');
            const row4 = document.createElement('button');
            document.body.append(row3, row4);
            const row3Ref = {current: row3};
            const row4Ref = {current: row4};
            const focusTargets: Array<EventTarget | null> = [];
            row3.addEventListener('blur', (event) => focusTargets.push(event.relatedTarget));
            const {rerender} = renderHook(
                ({focusedRow}: {focusedRow: number}) => {
                    useSyncFocus(row3Ref, focusedRow === 3, {shouldHandBackFocusOnRecycle: true});
                    useSyncFocus(row4Ref, focusedRow === 4, {shouldHandBackFocusOnRecycle: true});
                },
                {initialProps: {focusedRow: 3}},
            );

            // When the arrow moves focus to row 4, and the next frame runs
            rerender({focusedRow: 4});
            jest.runOnlyPendingTimers();

            // Then focus goes straight to row 4, without a blur to the body in between
            expect(focusTargets).toEqual([row4]);
            expect(document.activeElement).toBe(row4);
        });

        describe('when a list briefly renders the focused item in two cells', () => {
            it('hands browser focus to the other cell when the one holding it is reused', () => {
                // Given two cells showing the focused item, where the stale one took browser focus last
                const visibleCell = renderCell();
                const staleCell = renderCell();
                expect(document.activeElement).toBe(staleCell.element);
                const syncFlagsOnFocus: boolean[] = [];
                visibleCell.element.addEventListener('focus', () => syncFlagsOnFocus.push(isSyncFocusInProgress()));

                // When the stale cell is reused for another item, and the next frame runs
                staleCell.setIsFocused(false);
                jest.runOnlyPendingTimers();

                // Then the other cell takes browser focus as a sync, so its focus ring stays and the list ignores it
                expect(document.activeElement).toBe(visibleCell.element);
                expect(syncFlagsOnFocus).toEqual([true]);
            });

            it('blurs when the other cell was removed from the page', () => {
                // Given two cells showing the focused item, where the stale one took browser focus last
                const removedCell = renderCell();
                const staleCell = renderCell();

                // When the other cell leaves the page, the stale cell is reused for another item, and the next frame runs
                removedCell.element.remove();
                staleCell.setIsFocused(false);
                jest.runOnlyPendingTimers();

                // Then browser focus leaves the stale cell, since a removed element can't take it
                expect(document.activeElement).not.toBe(staleCell.element);
                expect(document.activeElement).not.toBe(removedCell.element);
            });

            it('skips a cell that ignores focus, such as one on a screen kept mounted underneath', () => {
                // Given a hidden cell on another screen that ignores focus, and two cells showing the focused item on this one
                const hiddenCell = renderCell();
                hiddenCell.element.focus = jest.fn();
                const visibleCell = renderCell();
                const staleCell = renderCell();

                // When the stale cell is reused for another item, and the next frame runs
                staleCell.setIsFocused(false);
                jest.runOnlyPendingTimers();

                // Then the visible cell takes browser focus, so the ring doesn't stay on the reused cell
                expect(document.activeElement).toBe(visibleCell.element);
            });

            it('blurs when no cell showing the focused item takes focus', () => {
                // Given a cell on another screen that ignores focus, and a stale cell holding browser focus
                const hiddenCell = renderCell();
                const hiddenFocusMock = jest.fn();
                hiddenCell.element.focus = hiddenFocusMock;
                const staleCell = renderCell();

                // When the stale cell is reused for another item, and the next frame runs
                staleCell.setIsFocused(false);
                jest.runOnlyPendingTimers();

                // Then browser focus leaves the stale cell, so its ring doesn't show on the next item it renders
                expect(hiddenFocusMock).toHaveBeenCalled();
                expect(document.activeElement).not.toBe(staleCell.element);
            });

            it("doesn't take browser focus back from an element that took it before the next frame", () => {
                // Given two cells showing the focused item, where the stale one took browser focus last
                renderCell();
                const staleCell = renderCell();
                const otherElement = document.createElement('button');
                document.body.appendChild(otherElement);

                // When the stale cell is reused, and another element takes focus before the next frame
                staleCell.setIsFocused(false);
                otherElement.focus();
                jest.runOnlyPendingTimers();

                // Then that element keeps focus, so the two never fight over it
                expect(document.activeElement).toBe(otherElement);
            });

            it("doesn't hand browser focus to a cell whose item stopped being focused", () => {
                // Given two cells showing the focused item, where the stale one took browser focus last
                const visibleCell = renderCell();
                const staleCell = renderCell();

                // When focus moves to an item neither shows, and the stale cell is reused before the next frame
                visibleCell.setIsFocused(false);
                staleCell.setIsFocused(false);
                jest.runOnlyPendingTimers();

                // Then neither cell takes browser focus back
                expect(document.activeElement).not.toBe(visibleCell.element);
                expect(document.activeElement).not.toBe(staleCell.element);
            });
        });
    });
});
