import {act, render, screen} from '@testing-library/react-native';

import EnableGlobalReimbursementsPayModal from '@components/EnableGlobalReimbursementsPayModal';
import type {ModalProps} from '@components/Modal/Global/ModalContext';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import SupportalPermissionDeniedModal from '@components/SupportalPermissionDeniedModal';

import Navigation from '@libs/Navigation/Navigation';

import {clearEnableGlobalReimbursementsModal, clearSupportalPermissionDenied} from '@userActions/App';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View as MockView} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockCloseModal: ModalProps['closeModal'];
jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => (props: ModalProps) => {
    mockCloseModal = props.closeModal;
    return <MockView testID="auth-prompt" />;
});
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));
jest.mock('@userActions/App', () => ({clearSupportalPermissionDenied: jest.fn(), clearEnableGlobalReimbursementsModal: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), getActiveRoute: () => 'r/123'}));

describe('persistent AuthScreens modal owners', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'auth-token'});
    });

    it.each(['Supportal', 'Corpay'] as const)('releases the %s guard for later requests after account switches', async (owner) => {
        // Given an AuthScreens owner that stays mounted while the real provider observes session changes.
        const Component = owner === 'Supportal' ? SupportalPermissionDeniedModal : EnableGlobalReimbursementsPayModal;
        const clearSignal = owner === 'Supportal' ? clearSupportalPermissionDenied : clearEnableGlobalReimbursementsModal;
        const signalKey = owner === 'Supportal' ? ONYXKEYS.SUPPORTAL_PERMISSION_DENIED : ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL;
        const signal = async (index: number) => {
            await act(async () => {
                if (owner === 'Supportal') {
                    await Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, {command: `command-${index}`});
                } else {
                    await Onyx.set(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL, {bankAccountID: index});
                }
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

        // When account transitions clear the old signal and a fresh request arrives later, even repeatedly.
        for (const accountID of [2, 1]) {
            await act(async () => {
                await Onyx.set(signalKey, null);
                await Onyx.merge(ONYXKEYS.SESSION, {accountID});
                await waitForBatchedUpdates();
            });

            // Then session dismissal runs the original signal cleanup without navigating.
            expect(screen.queryByTestId('auth-prompt')).toBeNull();
            expect(clearSignal).toHaveBeenCalledTimes(accountID === 2 ? 1 : 2);
            expect(Navigation.navigate).not.toHaveBeenCalled();
            await signal(accountID + 2);
            expect(screen.getByTestId('auth-prompt')).toBeTruthy();
        }

        // When the current account answers normally, its fresh interaction is usable.
        await act(async () => {
            mockCloseModal({action: ModalActions.CONFIRM});
            await waitForBatchedUpdates();
        });

        // Then acknowledgment still clears the signal and Corpay can navigate exactly once.
        expect(clearSignal).toHaveBeenCalledTimes(3);
        expect(Navigation.navigate).toHaveBeenCalledTimes(owner === 'Corpay' ? 1 : 0);
    });
});
