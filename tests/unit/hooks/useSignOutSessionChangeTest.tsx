import {act, renderHook} from '@testing-library/react-native';

import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';

import useSignOut from '@hooks/useSignOut';

import {disconnect} from '@libs/actions/Delegate';
import {getGpsPoints, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import {getSaveablePendingReceiptRequests, saveReceiptsToGallery} from '@libs/savePendingReceiptsToGallery';

import {stopGpsTripNotification} from '@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications';

import {signOutAndRedirectToSignIn} from '@userActions/Session';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

let mockIsOffline = false;
let mockCloseModal: ModalProps['closeModal'];
const mockConfirmMounted = jest.fn();

jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => (props: ModalProps) => {
    mockCloseModal = props.closeModal;
    mockConfirmMounted();
    return null;
});
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@userActions/Session', () => ({signOutAndRedirectToSignIn: jest.fn()}));
jest.mock('@libs/actions/Delegate', () => ({disconnect: jest.fn()}));
jest.mock('@libs/savePendingReceiptsToGallery', () => ({
    getSaveablePendingReceiptRequests: jest.fn(() => []),
    saveReceiptsToGallery: jest.fn(),
}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications', () => ({stopGpsTripNotification: jest.fn()}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/const', () => ({BACKGROUND_LOCATION_TRACKING_TASK_NAME: 'background-location-tracking'}));
jest.mock('@libs/GPSDraftDetailsUtils', () => ({getGpsPoints: jest.fn(() => []), stopGpsTrip: jest.fn()}));
jest.mock('expo-location', () => ({Accuracy: {Highest: 6}, stopLocationUpdatesAsync: jest.fn(() => Promise.resolve())}));

describe('useSignOut session cancellation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        jest.mocked(getSaveablePendingReceiptRequests).mockReturnValue([]);
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'original-token'});
    });

    it.each(['offline sign-out', 'offline receipts', 'save receipts', 'leave account', 'leave account GPS'] as const)(
        'releases the shared guard when a session change cancels %s',
        async (stage) => {
            // Given a real provider and one of the five awaited sign-out/Leave confirmations.
            mockIsOffline = stage.startsWith('offline');
            const isLeaving = stage.startsWith('leave');
            const hasReceipts = stage.includes('receipts');
            if (hasReceipts) {
                jest.mocked(getSaveablePendingReceiptRequests).mockReturnValue([{localPath: 'file:///receipt.jpg', filename: 'receipt.jpg', type: 'image/jpeg'}]);
            }
            if (stage === 'leave account GPS') {
                await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {isTracking: true});
            }
            const {result, rerender} = renderHook(() => useSignOut(), {
                wrapper: ({children}: {children: React.ReactNode}) => <ModalProvider>{children}</ModalProvider>,
            });
            await act(waitForBatchedUpdates);
            const onSettled = jest.fn();
            act(() => {
                const operation = isLeaving ? result.current.leaveDelegateAccount() : result.current.signOut();
                operation.then(onSettled);
            });
            await act(waitForBatchedUpdates);
            if (stage === 'leave account GPS') {
                await act(async () => {
                    mockCloseModal({action: ModalActions.CONFIRM});
                    await waitForBatchedUpdates();
                });
            }
            expect(mockConfirmMounted).toHaveBeenCalled();
            expect(onSettled).not.toHaveBeenCalled();

            // When connectivity returns and another tab changes the effective account with the prompt open.
            mockIsOffline = false;
            rerender({});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: 2});
                await waitForBatchedUpdates();
            });

            // Then the old flow finishes cleanup without performing outgoing-account work.
            expect(onSettled).toHaveBeenCalledTimes(1);
            for (const action of [signOutAndRedirectToSignIn, disconnect, saveReceiptsToGallery, stopGpsTrip, getGpsPoints, stopGpsTripNotification]) {
                expect(action).not.toHaveBeenCalled();
            }

            // When the new account starts another confirmation and presses Sign out again before answering.
            jest.mocked(getSaveablePendingReceiptRequests).mockReturnValue([]);
            await act(async () => {
                await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {isTracking: false});
                await waitForBatchedUpdates();
            });
            const onNewSettled = jest.fn();
            act(() => {
                result.current.signOut({shouldAlwaysConfirm: true}).then(onNewSettled);
            });
            await act(waitForBatchedUpdates);
            const renderCount = mockConfirmMounted.mock.calls.length;
            await act(async () => {
                await result.current.signOut({shouldAlwaysConfirm: true});
            });

            // Then the new flow is not blocked, but duplicate presses still cannot stack confirmations.
            expect(onNewSettled).not.toHaveBeenCalled();
            expect(mockConfirmMounted).toHaveBeenCalledTimes(renderCount);
            await act(async () => {
                mockCloseModal({action: ModalActions.CONFIRM});
                await waitForBatchedUpdates();
            });
            expect(onNewSettled).toHaveBeenCalledTimes(1);
            expect(signOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
            expect(signOutAndRedirectToSignIn).toHaveBeenCalledWith(expect.objectContaining({accountID: 2}));
        },
    );
});
