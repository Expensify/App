/** Exercises persistent web owners through the real provider so missing settlement opt-ins strand observable cleanup. */
import {act, renderHook, screen} from '@testing-library/react-native';

import {ModalProvider, useModal} from '@components/Modal/Global/ModalContext';
import PriorityModeController from '@components/PriorityModeController';

import useApproveOnlyRoleBlockedModal from '@hooks/useApproveOnlyRoleBlockedModal';
import useCreateEmptyReportConfirmation from '@hooks/useCreateEmptyReportConfirmation';
import useScreenShareRequestPrompt from '@hooks/useScreenShareRequestPrompt';

import Navigation from '@libs/Navigation/Navigation';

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
const mockOnCreateReport = jest.fn();
const mockOnCancelReport = jest.fn();
let mockCurrentRouteName: string = MOCK_SCREENS.REPORT;
const mockOrderedReportIDs = Array.from({length: CONST.REPORT.MAX_COUNT_BEFORE_FOCUS_UPDATE}, (_, index) => String(index));

jest.mock('@components/Modal/Global/ConfirmModalWrapper', () => () => <MockView testID="persistent-web-prompt" />);
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (value: string) => value}));
jest.mock('@hooks/useEnvironment', () => () => ({environmentURL: 'https://example.com'}));
jest.mock('@hooks/useSidebarOrderedReports', () => ({useSidebarOrderedReportsState: () => ({orderedReportIDs: mockOrderedReportIDs})}));
jest.mock('@libs/getIsNarrowLayout', () => () => false);
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), getActiveRoute: () => 'r/123'}));
jest.mock('@libs/Navigation/navigationRef', () => ({__esModule: true, default: {getCurrentRoute: () => ({name: mockCurrentRouteName})}}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => ({
        addListener: (_event: string, listener: () => void) => {
            mockNavigationStateListener = listener;
            return () => {};
        },
    }),
}));
jest.mock('@userActions/Policy/Member', () => ({clearBlockedRoleChange: jest.fn()}));
jest.mock('@userActions/User', () => ({clearScreenShareRequest: jest.fn(), joinScreenShare: jest.fn(), updateChatPriorityMode: jest.fn()}));

function DestinationModal() {
    return <MockView testID="destination-modal" />;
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
        mockCurrentRouteName = MOCK_SCREENS.REPORT;
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'auth-token'});
    });

    it('cancels empty-report creation on session dismissal', async () => {
        // Given the real confirmation hook with caller-owned create and cancel actions.
        const {result} = renderHook(() => useCreateEmptyReportConfirmation({onConfirm: mockOnCreateReport, onCancel: mockOnCancelReport}), {wrapper: ModalProvider});
        await act(waitForBatchedUpdates);
        await act(async () => {
            result.current.openCreateReportConfirmation();
            await waitForBatchedUpdates();
        });
        expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

        // When the owner stays mounted across an account switch.
        await switchAccount(2);

        // Then the existing cancellation callback runs, but no report is created or opened.
        expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(mockOnCreateReport).not.toHaveBeenCalled();
        expect(mockOnCancelReport).toHaveBeenCalledTimes(1);
    });

    it.each(['screen share', 'blocked role'] as const)('runs the original %s cleanup on session dismissal', async (owner) => {
        // Given the deferred application-global owners, which also remain mounted across account changes.
        renderHook(owner === 'screen share' ? useScreenShareRequestPrompt : useApproveOnlyRoleBlockedModal, {wrapper: ModalProvider});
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
        expect(owner === 'screen share' ? clearScreenShareRequest : clearBlockedRoleChange).toHaveBeenCalledTimes(1);
        expect(joinScreenShare).not.toHaveBeenCalled();
        expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
    });

    it("does not close a new account's dialog when navigating to priority settings after dismissing focus mode", async () => {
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
            const {result} = renderHook(useModal, {
                wrapper: ({children}: React.PropsWithChildren) => (
                    <ModalProvider>
                        <PriorityModeController />
                        {children}
                    </ModalProvider>
                ),
            });
            await act(waitForBatchedUpdates);
            await act(async () => {
                mockNavigationStateListener();
                await waitForBatchedUpdates();
            });
            expect(screen.getByTestId('persistent-web-prompt')).toBeTruthy();

            // When the account changes and the user opens an unrelated dialog before visiting priority settings.
            await switchAccount(2);
            expect(screen.queryByTestId('persistent-web-prompt')).toBeNull();
            await act(async () => {
                result.current.showModal({component: DestinationModal});
                await waitForBatchedUpdates();
            });
            await act(async () => {
                mockCurrentRouteName = MOCK_SCREENS.SETTINGS.PREFERENCES.PRIORITY_MODE;
                mockNavigationStateListener();
                await waitForBatchedUpdates();
            });

            // Then a stale focus-mode guard must not close the destination account's dialog.
            expect(screen.getByTestId('destination-modal')).toBeTruthy();
        } finally {
            animationFrame.mockRestore();
        }
    });
});
