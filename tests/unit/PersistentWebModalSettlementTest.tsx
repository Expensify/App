/** Exercises persistent web owners through the real provider so missing settlement opt-ins strand observable cleanup. */
import {act, render, renderHook, screen} from '@testing-library/react-native';

import DelegateNoAccessModalProvider, {useDelegateNoAccessActions} from '@components/DelegateNoAccessModalProvider';
import EnableGlobalReimbursementsPayModal from '@components/EnableGlobalReimbursementsPayModal';
import LockedAccountModalProvider, {useLockedAccountActions} from '@components/LockedAccountModalProvider';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import PriorityModeController from '@components/PriorityModeController';

import useApproveOnlyRoleBlockedModal from '@hooks/useApproveOnlyRoleBlockedModal';
import type * as MockUseConfirmModalModule from '@hooks/useConfirmModal';
import useCreateEmptyReportConfirmation from '@hooks/useCreateEmptyReportConfirmation';
import useMembersNeedCategoryModal from '@hooks/useMembersNeedCategoryModal';
import useScreenShareRequestPrompt from '@hooks/useScreenShareRequestPrompt';

import Navigation from '@libs/Navigation/Navigation';

import {showEnableGlobalReimbursementsModal} from '@userActions/App';
import {clearBlockedRoleChange} from '@userActions/Policy/Member';
import {clearScreenShareRequest, joinScreenShare} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import MOCK_SCREENS from '@src/SCREENS';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import {View as MockView} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockNavigationStateListener: () => void;
const mockOnSettlement = jest.fn();
const mockOnCreateReport = jest.fn();
const mockOnCancelReport = jest.fn();
const mockOrderedReportIDs = Array.from({length: CONST.REPORT.MAX_COUNT_BEFORE_FOCUS_UPDATE}, (_, index) => String(index));

jest.mock('@hooks/useConfirmModal', () => {
    const {default: useRealConfirmModal} = jest.requireActual<typeof MockUseConfirmModalModule>('@hooks/useConfirmModal');
    return () => {
        const context = useRealConfirmModal();
        return {
            ...context,
            showConfirmModal: (options: Parameters<typeof context.showConfirmModal>[0]) => {
                const interaction = context.showConfirmModal(options);
                interaction.then(mockOnSettlement);
                return interaction;
            },
        };
    };
});
jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => () => <MockView testID="persistent-web-prompt" />);
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (value: string) => value}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'owner@example.com'}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/usePolicy', () => () => ({employeeList: {}}));
jest.mock('@hooks/useEnvironment', () => () => ({environmentURL: 'https://example.com'}));
jest.mock('@hooks/useSidebarOrderedReports', () => ({useSidebarOrderedReportsState: () => ({orderedReportIDs: mockOrderedReportIDs})}));
jest.mock('@libs/getIsNarrowLayout', () => () => false);
jest.mock('@libs/deferModalPresentationAfterPopoverDismiss', () => (callback: () => void) => callback());
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), getActiveRoute: () => 'r/123'}));
jest.mock('@libs/Navigation/navigationRef', () => ({__esModule: true, default: {getCurrentRoute: () => ({name: MOCK_SCREENS.REPORT})}}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => ({
        addListener: (_event: string, listener: () => void) => {
            mockNavigationStateListener = listener;
            return () => {};
        },
    }),
}));
jest.mock('@userActions/App', () => ({clearEnableGlobalReimbursementsModal: jest.fn(), showEnableGlobalReimbursementsModal: jest.fn()}));
jest.mock('@userActions/Policy/Member', () => ({clearBlockedRoleChange: jest.fn()}));
jest.mock('@userActions/User', () => ({clearScreenShareRequest: jest.fn(), joinScreenShare: jest.fn(), updateChatPriorityMode: jest.fn()}));

function Providers({children}: React.PropsWithChildren) {
    return (
        <ModalProvider>
            <LockedAccountModalProvider>
                <DelegateNoAccessModalProvider>{children}</DelegateNoAccessModalProvider>
            </LockedAccountModalProvider>
        </ModalProvider>
    );
}

function usePersistentPromptActions() {
    const {showLockedAccountModal} = useLockedAccountActions();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {showMembersNeedCategoryModal} = useMembersNeedCategoryModal(undefined);
    const {openCreateReportConfirmation} = useCreateEmptyReportConfirmation({onConfirm: mockOnCreateReport, onCancel: mockOnCancelReport});
    return {
        locked: showLockedAccountModal,
        delegate: showDelegateNoAccessModal,
        category: () => showMembersNeedCategoryModal([], ['Travel']),
        report: openCreateReportConfirmation,
    };
}

async function switchAccount(accountID: number) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID});
        await waitForBatchedUpdates();
    });
}

describe('persistent web modal settlement', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'auth-token'});
    });

    it.each(['locked', 'delegate', 'category', 'report'] as const)('settles the %s prompt without taking its confirmation action', async (owner) => {
        // Given a prompt opened by a persistent owner, observed without changing its real promise.
        const {result} = renderHook(usePersistentPromptActions, {wrapper: Providers});
        await act(waitForBatchedUpdates);
        await act(async () => {
            result.current[owner]();
            await waitForBatchedUpdates();
        });
        expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

        // When the owner stays mounted across an account switch.
        await switchAccount(2);

        // Then its pending interaction settles, existing cancellation cleanup runs, and confirmation work does not.
        expect(mockOnSettlement).toHaveBeenCalledTimes(1);
        expect(mockOnSettlement).toHaveBeenCalledWith({action: ModalActions.DISMISS});
        expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(mockOnCreateReport).not.toHaveBeenCalled();
        expect(mockOnCancelReport).toHaveBeenCalledTimes(owner === 'report' ? 1 : 0);
    });

    it('settles the unpaid-reports prompt without starting reimbursement onboarding', async () => {
        // Given the bulk branch in the persistent reimbursements owner, not just its Corpay branch.
        await Onyx.set(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL, {bankAccountID: 1, unpaidReportNames: ['Unpaid report']});
        render(<EnableGlobalReimbursementsPayModal />, {wrapper: Providers});
        await act(waitForBatchedUpdates);
        expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

        // When a session change closes the summary.
        await switchAccount(2);

        // Then its existing non-confirmation branch does not launch onboarding.
        expect(mockOnSettlement).toHaveBeenCalledWith({action: ModalActions.DISMISS});
        expect(showEnableGlobalReimbursementsModal).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it.each(['screen share', 'blocked role'] as const)('runs the original %s cleanup on session dismissal', async (owner) => {
        // Given the deferred application-global owners, which also remain mounted across account changes.
        renderHook(
            () => {
                useScreenShareRequestPrompt();
                useApproveOnlyRoleBlockedModal();
            },
            {wrapper: Providers},
        );
        await act(waitForBatchedUpdates);
        await act(async () => {
            if (owner === 'screen share') {
                await Onyx.set(ONYXKEYS.SCREEN_SHARE_REQUEST, {accessToken: 'token', roomName: 'room'});
            } else {
                await Onyx.set(ONYXKEYS.BLOCKED_ROLE_CHANGE, {blockedReasons: []});
            }
            await waitForBatchedUpdates();
        });
        expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

        // When the session changes with the prompt still pending.
        await switchAccount(2);

        // Then original signal cleanup is not skipped, while joining a screen share still requires confirmation.
        expect(mockOnSettlement).toHaveBeenCalledWith({action: ModalActions.DISMISS});
        expect(owner === 'screen share' ? clearScreenShareRequest : clearBlockedRoleChange).toHaveBeenCalledTimes(1);
        expect(joinScreenShare).not.toHaveBeenCalled();
        expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
    });

    it('settles the focus-mode notification on an account switch', async () => {
        // Given a loaded account eligible for the persistent focus-mode notification.
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
            [ONYXKEYS.NVP_PRIORITY_MODE]: CONST.PRIORITY_MODE.DEFAULT,
            [ONYXKEYS.NVP_TRY_FOCUS_MODE]: false,
        });
        const animationFrame = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            callback(0);
            return 0;
        });
        try {
            render(<PriorityModeController />, {wrapper: Providers});
            await act(waitForBatchedUpdates);
            await act(async () => {
                mockNavigationStateListener();
                await waitForBatchedUpdates();
            });
            expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

            // When the account changes while its notification is open.
            await switchAccount(2);

            // Then the original promise continuation can release the notification's guard.
            expect(mockOnSettlement).toHaveBeenCalledWith({action: ModalActions.DISMISS});
            expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
        } finally {
            animationFrame.mockRestore();
        }
    });
});
