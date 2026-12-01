import {act, renderHook} from '@testing-library/react-native';

import {ModalProvider} from '@components/Modal/Global/ModalContext';

import useSignOut from '@hooks/useSignOut';

import {disconnect} from '@libs/actions/Delegate';
import {signOutAndRedirectToSignIn} from '@libs/actions/Session';
import {saveReceiptsToGallery} from '@libs/savePendingReceiptsToGallery';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

let mockIsOffline = false;
const mockConfirmMounted = jest.fn();

jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => () => {
    mockConfirmMounted();
    return null;
});
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@libs/actions/Session', () => ({signOutAndRedirectToSignIn: jest.fn()}));
jest.mock('@libs/actions/Delegate', () => ({disconnect: jest.fn()}));
jest.mock('@libs/savePendingReceiptsToGallery', () => ({
    getSaveablePendingReceiptRequests: jest.fn(() => []),
    saveReceiptsToGallery: jest.fn(),
}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications', () => ({stopGpsTripNotification: jest.fn()}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/const', () => ({BACKGROUND_LOCATION_TRACKING_TASK_NAME: 'background-location-tracking'}));
jest.mock('@libs/GPSDraftDetailsUtils', () => ({getGpsPoints: jest.fn(() => []), stopGpsTrip: jest.fn()}));
jest.mock('expo-location', () => ({Accuracy: {Highest: 6}, stopLocationUpdatesAsync: jest.fn()}));

describe('useSignOut session cancellation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'original-token'});
    });

    it.each(['signOut', 'leaveDelegateAccount'] as const)('releases the %s guard when an account switch cancels the confirmation', async (operation) => {
        // Given a real global confirmation opened by offline Sign out or Leave account.
        mockIsOffline = operation === 'signOut';
        const {result, rerender} = renderHook(() => useSignOut(), {
            wrapper: ({children}: {children: React.ReactNode}) => <ModalProvider>{children}</ModalProvider>,
        });
        await act(waitForBatchedUpdates);
        const onSettled = jest.fn();
        act(() => {
            result.current[operation]().then(onSettled);
        });
        await act(waitForBatchedUpdates);
        expect(mockConfirmMounted).toHaveBeenCalled();
        expect(onSettled).not.toHaveBeenCalled();

        // When connectivity returns and another tab switches the effective account.
        mockIsOffline = false;
        rerender({});
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 2});
            await waitForBatchedUpdates();
        });

        // Then the old flow settles without signing out, disconnecting, or saving receipts.
        expect(onSettled).toHaveBeenCalledTimes(1);
        expect(signOutAndRedirectToSignIn).not.toHaveBeenCalled();
        expect(disconnect).not.toHaveBeenCalled();
        expect(saveReceiptsToGallery).not.toHaveBeenCalled();

        // When Sign out is pressed again, the module-level lock no longer blocks the new session.
        await act(async () => {
            await result.current.signOut();
        });

        // Then the new session can sign out normally.
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledWith(expect.objectContaining({accountID: 2}));
    });
});
