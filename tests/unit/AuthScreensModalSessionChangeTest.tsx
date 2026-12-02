import {act, render, screen} from '@testing-library/react-native';

import EnableGlobalReimbursementsPayModal from '@components/EnableGlobalReimbursementsPayModal';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import SupportalPermissionDeniedModal from '@components/SupportalPermissionDeniedModal';

import useGPSInProgressModal from '@hooks/useGPSInProgressModal/index.native';
import useGPSTripStateChecker from '@hooks/useGPSTripStateChecker/index.native';

import {closeReactNativeApp} from '@libs/actions/HybridApp';
import {stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import Navigation from '@libs/Navigation/Navigation';

import {clearEnableGlobalReimbursementsModal, clearSupportalPermissionDenied} from '@userActions/App';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View as MockView} from 'react-native';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockCloseModal: ModalProps['closeModal'];
jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => (props: ModalProps) => {
    mockCloseModal = props.closeModal;
    return <MockView testID="auth-prompt" />;
});
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));
jest.mock('@userActions/App', () => ({clearSupportalPermissionDenied: jest.fn(), clearEnableGlobalReimbursementsModal: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), getActiveRoute: () => 'r/123'}));
jest.mock('@libs/actions/HybridApp', () => ({closeReactNativeApp: jest.fn()}));
jest.mock('@libs/GPSDraftDetailsUtils', () => ({stopGpsTrip: jest.fn(() => Promise.resolve()), getGpsPoints: () => []}));
jest.mock('@hooks/useGPSTripStateChecker/useUpdateGpsNotification', () => () => {});
jest.mock('@hooks/useGPSTripStateChecker/useUpdateGpsTripOnReconnect', () => () => {});
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/const', () => ({BACKGROUND_LOCATION_TASK_OPTIONS: {}, BACKGROUND_LOCATION_TRACKING_TASK_NAME: 'gps-task'}));
jest.mock('@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications', () => ({
    checkAndCleanGpsNotification: () => Promise.resolve(),
    startGpsTripNotification: jest.fn(),
}));
jest.mock('expo-location', () => ({
    hasStartedLocationUpdatesAsync: () => Promise.resolve(true),
    startLocationUpdatesAsync: jest.fn(),
    stopLocationUpdatesAsync: () => Promise.resolve(),
}));
jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: () => ({splashScreenState: 'hidden'})}));

function GPSInProgressOwner() {
    useGPSInProgressModal();
    return null;
}

function ContinueTripOwner() {
    useGPSTripStateChecker();
    return null;
}

async function updateSession(accountID: number) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID});
        await waitForBatchedUpdates();
    });
}

describe('persistent AuthScreens modal owners', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'auth-token'});
    });

    it.each([
        ['Supportal', false],
        ['Supportal', true],
        ['Corpay', false],
        ['Corpay', true],
    ] as const)('releases the %s guard with batched destination signal=%s', async (owner, isBatched) => {
        // Given an AuthScreens owner that stays mounted while the real provider observes session changes.
        const Component = owner === 'Supportal' ? SupportalPermissionDeniedModal : EnableGlobalReimbursementsPayModal;
        const clearSignal = owner === 'Supportal' ? clearSupportalPermissionDenied : clearEnableGlobalReimbursementsModal;
        const writeSignal = (index: number) => {
            if (owner === 'Supportal') {
                return Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, {command: `command-${index}`});
            }
            return Onyx.set(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL, {bankAccountID: index});
        };
        const signal = async (index: number) => {
            await act(async () => {
                await writeSignal(index);
                await waitForBatchedUpdates();
            });
        };
        render(
            <ModalProvider>
                <Component />
            </ModalProvider>,
        );
        await act(waitForBatchedUpdates);
        await signal(1);
        expect(screen.getByTestId('auth-prompt')).toBeTruthy();

        // When the effective account changes before the user answers, even repeatedly.
        for (const accountID of [2, 1]) {
            if (isBatched) {
                await act(async () => {
                    await Promise.all([Onyx.merge(ONYXKEYS.SESSION, {accountID}), writeSignal(accountID + 2)]);
                    await waitForBatchedUpdates();
                });
            } else {
                await updateSession(accountID);
                expect(screen.queryByTestId('auth-prompt')).toBeNull();
                await signal(accountID + 2);
            }

            // Then teardown only releases the guard; it cannot acknowledge or navigate for the old account.
            expect(clearSignal).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(screen.getByTestId('auth-prompt')).toBeTruthy();
        }

        // When the current account answers normally, its fresh interaction is usable.
        await act(async () => {
            mockCloseModal({action: ModalActions.CONFIRM});
            await waitForBatchedUpdates();
        });

        // Then acknowledgment still clears the signal and Corpay can navigate exactly once.
        expect(clearSignal).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledTimes(owner === 'Corpay' ? 1 : 0);
    });

    it.each([false, true])('releases the GPS exit guard with batched destination request=%s', async (isBatched) => {
        // Given a native exit prompt opened by AuthScreens while the provider remains mounted.
        render(
            <ModalProvider>
                <GPSInProgressOwner />
            </ModalProvider>,
        );
        await act(waitForBatchedUpdates);
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN, true);
            await waitForBatchedUpdates();
        });
        expect(screen.getByTestId('auth-prompt')).toBeTruthy();

        // When a session switch dismisses it and the destination trip continues updating.
        if (isBatched) {
            await act(async () => {
                await Promise.all([Onyx.merge(ONYXKEYS.SESSION, {accountID: 2}), Onyx.set(ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN, true)]);
                await waitForBatchedUpdates();
            });
        } else {
            await updateSession(2);
            await act(async () => {
                await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {distanceInMeters: 100});
                await waitForBatchedUpdates();
            });
            expect(screen.queryByTestId('auth-prompt')).toBeNull();
        }

        // Then no outgoing trigger can reopen the prompt or run GPS/app-switch actions.
        expect(await getOnyxValue(ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN)).toBe(false);
        expect(stopGpsTrip).not.toHaveBeenCalled();
        expect(closeReactNativeApp).not.toHaveBeenCalled();

        // When the new account requests exit and confirms, it receives its own working prompt.
        if (!isBatched) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN, true);
                await waitForBatchedUpdates();
            });
        }
        expect(screen.getByTestId('auth-prompt')).toBeTruthy();
        await act(async () => {
            mockCloseModal({action: ModalActions.CONFIRM});
            await waitForBatchedUpdates();
        });

        // Then only that explicit confirmation submits and exits.
        expect(stopGpsTrip).toHaveBeenCalledTimes(1);
        expect(closeReactNativeApp).toHaveBeenCalledTimes(1);
    });

    it('cancels the native continue-trip prompt without treating DISMISS as View trip', async () => {
        // Given a restored legacy trip with no stored account ID, so the owner does not auto-close it as another user's trip.
        await Onyx.set(ONYXKEYS.GPS_DRAFT_DETAILS, {isTracking: true, reportID: '1', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});
        render(
            <ModalProvider>
                <ContinueTripOwner />
            </ModalProvider>,
        );
        await act(waitForBatchedUpdates);
        expect(screen.getByTestId('auth-prompt')).toBeTruthy();

        // When the global provider dismisses the prompt on an authenticated account switch.
        await updateSession(2);

        // Then neither destructive cancellation nor continuation runs, and the local visibility is released.
        expect(screen.queryByTestId('auth-prompt')).toBeNull();
        expect(stopGpsTrip).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
