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
                useSyncFocus(ref, isFocused, shouldSyncFocus),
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
});
