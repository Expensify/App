import {renderHook} from '@testing-library/react-native';

import useSyncFocus, {isSyncFocusInProgress} from '@hooks/useSyncFocus/useSyncFocusImplementation';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import createMock from '../utils/createMock';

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

    it('blurs an element that loses focus while it still has browser focus, only when asked to', () => {
        // Given a focused list row that still has browser focus, like a list cell about to be reused for another item
        const element = document.createElement('button');
        document.body.appendChild(element);
        element.focus();
        const refMock = {current: element};
        const {rerender} = renderHook(
            ({isFocused, shouldBlurOnFocusLoss}: {isFocused: boolean; shouldBlurOnFocusLoss: boolean}) => useSyncFocus(refMock, isFocused, {shouldSyncFocus: false, shouldBlurOnFocusLoss}),
            {
                initialProps: {isFocused: true, shouldBlurOnFocusLoss: false},
            },
        );

        // When it loses focus without opting in
        rerender({isFocused: false, shouldBlurOnFocusLoss: false});

        // Then it keeps browser focus, as other lists expect
        expect(document.activeElement).toBe(element);

        // When it loses focus while opted in
        rerender({isFocused: true, shouldBlurOnFocusLoss: true});
        expect(document.activeElement).toBe(element);
        rerender({isFocused: false, shouldBlurOnFocusLoss: true});

        // Then browser focus leaves it, so its focus ring doesn't show on the next item it renders
        expect(document.activeElement).not.toBe(element);
        element.remove();
    });

    it('marks the focus events it causes, so a list can tell them from the user moving focus', () => {
        // Given an element that records whether its focus came from the hook
        const element = document.createElement('button');
        document.body.appendChild(element);
        const syncFlags: boolean[] = [];
        element.addEventListener('focus', () => syncFlags.push(isSyncFocusInProgress()));

        // When the hook focuses it, and then the user does
        renderHook(() => useSyncFocus({current: element}, true));
        element.blur();
        element.focus();

        // Then only the hook's focus is marked, and the mark is gone afterwards
        expect(syncFlags).toEqual([true, false]);
        expect(isSyncFocusInProgress()).toBe(false);
        element.remove();
    });

    describe('when a list briefly renders the focused item in two cells', () => {
        /** A list cell that opts into blurring, showing a focused item */
        function renderCell() {
            const element = document.createElement('button');
            document.body.appendChild(element);
            const {rerender} = renderHook(({isFocused}: {isFocused: boolean}) => useSyncFocus({current: element}, isFocused, {shouldBlurOnFocusLoss: true}), {
                initialProps: {isFocused: true},
            });
            return {element, setIsFocused: (isFocused: boolean) => rerender({isFocused})};
        }

        beforeEach(() => jest.useFakeTimers());

        afterEach(() => {
            jest.useRealTimers();
            document.body.innerHTML = '';
        });

        it('hands browser focus to the other cell when the one holding it is reused', () => {
            // Given two cells showing the focused item, where the stale one took browser focus last
            const visibleCell = renderCell();
            const staleCell = renderCell();
            expect(document.activeElement).toBe(staleCell.element);

            // When the stale cell is reused for another item, and the next frame runs
            staleCell.setIsFocused(false);
            jest.runOnlyPendingTimers();

            // Then the cell still showing the focused item takes browser focus, so its focus ring stays
            expect(document.activeElement).toBe(visibleCell.element);
        });

        it("doesn't take browser focus back from an element that took it before the next frame", () => {
            // Given two cells showing the focused item, where the stale one took browser focus last
            renderCell();
            const staleCell = renderCell();
            const otherElement = document.createElement('button');
            document.body.appendChild(otherElement);

            // When the stale cell is reused, and another element, like the list restoring its focus,
            // takes focus before the next frame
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
