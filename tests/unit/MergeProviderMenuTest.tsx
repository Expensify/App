import {act, render} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import * as PopoverMenu from '@components/PopoverMenu/v2';

import {removePolicyConnection, syncConnection} from '@libs/actions/connections';
import Log from '@libs/Log';
import {showMergeManualSyncLimitModalIfReached} from '@libs/merge/MergeUtils';
import type * as MergeUtils from '@libs/merge/MergeUtils';
import Navigation from '@libs/Navigation/Navigation';

import MergeProviderMenu from '@pages/workspace/merge/MergeProviderMenu';
import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type Policy from '@src/types/onyx/Policy';

import type {PropsWithChildren} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

const mockShowConfirmModal = jest.fn();
const mockLogAlert = jest.spyOn(Log, 'alert');
let mockIsOffline = false;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, datetimeToRelative: () => ''}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useTheme', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@libs/actions/connections', () => ({removePolicyConnection: jest.fn(), syncConnection: jest.fn()}));
jest.mock('@libs/Log', () => ({__esModule: true, default: {alert: jest.fn()}}));
jest.mock('@libs/merge/MergeUtils', () => ({
    ...jest.requireActual<typeof MergeUtils>('@libs/merge/MergeUtils'),
    showMergeManualSyncLimitModalIfReached: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@components/Icon', () => () => null);
jest.mock(
    '@components/Tooltip/PopoverAnchorTooltip',
    () =>
        ({children}: PropsWithChildren) =>
            children,
);
jest.mock('@components/Pressable/PressableWithFeedback', () => () => null);
jest.mock('@components/PopoverMenu/v2', () => ({
    Root: ({children}: PropsWithChildren) => children,
    Trigger: ({children}: PropsWithChildren) => children,
    Content: jest.fn(({children}: PropsWithChildren) => children),
    Item: jest.fn(() => null),
    useIsPopoverVisible: () => false,
}));

const card: MergeProviderCardDescriptor = {
    key: 'bamboohr',
    category: CONST.POLICY.CONNECTIONS.CATEGORY.HR,
    connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
    displayName: 'BambooHR',
    icon: '',
    setupLink: 'https://merge.dev/setup',
    isConnected: true,
    isSyncInProgress: false,
    hasError: false,
    needsReconnect: false,
};

function renderDetails(overrides: Partial<MergeProviderCardDescriptor> = {}, canWriteMoreFeatures = true, policy?: Policy, onDisconnect?: (disconnect: () => void) => void) {
    const handleConnect = jest.fn();
    const showReadOnlyModal = jest.fn();
    render(
        <MergeProviderMenu
            card={{...card, ...overrides}}
            policy={policy}
            handleConnect={handleConnect}
            canWriteMoreFeatures={canWriteMoreFeatures}
            showReadOnlyModal={showReadOnlyModal}
            onDisconnect={onDisconnect}
        />,
    );
    const menu = jest.mocked(PopoverMenu.Item).mock.calls.map(([props]) => props);
    const hideMenu = () => {
        act(() => jest.mocked(PopoverMenu.Content).mock.calls.at(-1)?.[0].onModalHide?.());
    };
    return {menu, hideMenu, handleConnect, showReadOnlyModal};
}

describe('MergeProviderMenu manage connection', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(showMergeManualSyncLimitModalIfReached).mockReturnValue(false);
        mockIsOffline = false;
    });

    it.each([
        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, CONST.POLICY.CONNECTIONS.CATEGORY.HR],
        [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, CONST.POLICY.CONNECTIONS.CATEGORY.RECRUITING],
    ] as const)('offers credential management above Disconnect for %s', (connectionName, category) => {
        // Given a healthy Merge connection in either supported category
        const overrides = {connectionName, category};

        // When the admin opens the connection menu
        const {menu} = renderDetails(overrides);

        // Then reauthentication is available without removing the existing connection
        expect(menu.map((item) => item.text)).toEqual(['workspace.merge.syncNow', 'workspace.merge.manageConnection', 'workspace.merge.disconnect']);
    });

    it.each([CONST.POLICY.CONNECTIONS.NAME.GUSTO, CONST.POLICY.CONNECTIONS.NAME.ZENEFITS])('does not offer Merge management for %s', (connectionName) => {
        // Given a direct HR integration with its own OAuth flow
        const overrides = {connectionName};

        // When the shared card builds its menu
        const {menu} = renderDetails(overrides);

        // Then the Merge-only action is omitted
        expect(menu.map((item) => item.text)).toEqual(['workspace.merge.syncNow', 'workspace.merge.disconnect']);
    });

    it('keeps the existing Reconnect action for authentication errors', () => {
        // Given a connection whose credentials have expired
        const overrides = {needsReconnect: true};

        // When its menu is built
        const {menu, handleConnect} = renderDetails(overrides);
        act(() => menu.at(0)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false}));

        // Then Reconnect remains the sole authentication action and bypasses the new confirmation
        expect(menu.map((item) => item.text)).toEqual(['workspace.merge.reconnect', 'workspace.merge.disconnect']);
        expect(handleConnect).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('allows managing credentials while setup is incomplete or a non-authentication error exists', () => {
        // Given a connection that needs configuration rather than new credentials
        const overrides = {completeSetupRoute: ROUTES.WORKSPACE_INITIAL.getRoute('policy-1'), hasError: true};

        // When its menu is built
        const {menu} = renderDetails(overrides);

        // Then the primary setup action stays first without hiding credential management
        expect(menu.map((item) => item.text)).toEqual(['workspace.merge.completeSetup', 'workspace.merge.manageConnection', 'workspace.merge.disconnect']);
    });

    it('disables credential management offline', () => {
        // Given no network to load Merge Link
        mockIsOffline = true;

        // When the connection menu is built
        const {menu} = renderDetails();

        // Then the admin cannot start the online flow
        expect(menu.at(1)?.disabled).toBe(true);
    });

    it.each([ModalActions.CONFIRM, ModalActions.CLOSE])('only reauthenticates after confirmation: %s', async (action) => {
        // Given a healthy connection that must not be removed or automatically synced
        mockShowConfirmModal.mockResolvedValue({action});
        const {menu, hideMenu, handleConnect} = renderDetails();

        // When the admin selects Manage connection and responds to its confirmation
        await act(async () => {
            menu.at(1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            hideMenu();
            expect(handleConnect).not.toHaveBeenCalled();
        });

        // Then only explicit confirmation launches the existing connection handler
        expect(mockShowConfirmModal).toHaveBeenCalledWith({
            title: 'workspace.merge.manageConnectionTitle',
            prompt: 'workspace.merge.manageConnectionPrompt',
            confirmText: 'common.continue',
            cancelText: 'common.cancel',
            shouldDisableConfirmButtonWhenOffline: true,
        });
        expect(handleConnect).toHaveBeenCalledTimes(action === ModalActions.CONFIRM ? 1 : 0);
        expect(removePolicyConnection).not.toHaveBeenCalled();
        expect(syncConnection).not.toHaveBeenCalled();
    });

    it('blocks read-only callers before showing the confirmation', () => {
        // Given an admin without write access to this workspace feature
        const {menu, hideMenu, handleConnect, showReadOnlyModal} = renderDetails({}, false);

        // When credential management is invoked
        menu.at(1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
        hideMenu();

        // Then the read-only explanation appears without starting an authentication flow
        expect(showReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(handleConnect).not.toHaveBeenCalled();
    });

    it('runs a selected action only once after dismissal, and ignores unselected dismissals', async () => {
        // Given a menu that can be dismissed without selecting an action
        const confirmation = Promise.withResolvers<{action: typeof ModalActions.CLOSE}>();
        mockShowConfirmModal.mockReturnValueOnce(confirmation.promise);
        const {menu, hideMenu} = renderDetails();

        // When it is dismissed, then Manage connection is selected and hide fires twice
        hideMenu();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        await act(async () => {
            menu.at(1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            hideMenu();
            hideMenu();
        });

        // Then the confirmation is opened exactly once
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        await act(async () => {
            confirmation.resolve({action: ModalActions.CLOSE});
        });
        hideMenu();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('handles a rejected pending action without replaying it on another hide', async () => {
        // Given a confirmation that fails before the admin can respond
        const error = new Error('Confirmation failed');
        mockShowConfirmModal.mockRejectedValueOnce(error);
        const {menu, hideMenu, handleConnect} = renderDetails();

        // When the selected action rejects after the menu hides
        await act(async () => {
            menu.at(1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            hideMenu();
        });
        await act(async () => {
            hideMenu();
        });

        // Then the failure is logged once, without reopening confirmation or starting authentication
        expect(mockLogAlert).toHaveBeenCalledTimes(1);
        expect(mockLogAlert).toHaveBeenCalledWith('[MergeProviderMenu] Failed to run pending action', {error: String(error)});
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(handleConnect).not.toHaveBeenCalled();
    });

    it('handles a synchronous throw from a pending action', async () => {
        // Given a sync action whose limit check throws before returning
        const error = new Error('Sync limit check failed');
        jest.mocked(showMergeManualSyncLimitModalIfReached).mockImplementationOnce(() => {
            throw error;
        });
        const {menu, hideMenu} = renderDetails();

        // When the pending sync action runs on dismissal
        await act(async () => {
            menu.at(0)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            hideMenu();
        });

        // Then the executor's rejection handler logs the failure instead of starting a sync
        expect(mockLogAlert).toHaveBeenCalledTimes(1);
        expect(mockLogAlert).toHaveBeenCalledWith('[MergeProviderMenu] Failed to run pending action', {error: String(error)});
        expect(syncConnection).not.toHaveBeenCalled();
    });

    it('keeps Sync now deferred until the menu hides', () => {
        // Given a healthy connection with no manual sync limit
        const {menu, hideMenu} = renderDetails();

        // When Sync now is selected and the menu finishes closing
        menu.at(0)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
        expect(syncConnection).not.toHaveBeenCalled();
        hideMenu();

        // Then the existing sync handler runs once without opening authentication
        expect(syncConnection).toHaveBeenCalledWith(undefined, card.connectionName);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('does not sync when the existing manual sync limit blocks the action', () => {
        // Given a connection whose manual sync limit has been reached
        jest.mocked(showMergeManualSyncLimitModalIfReached).mockReturnValue(true);
        const {menu, hideMenu} = renderDetails();

        // When Sync now is selected and the menu closes
        menu.at(0)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
        expect(showMergeManualSyncLimitModalIfReached).not.toHaveBeenCalled();
        hideMenu();

        // Then the existing limit flow handles the request without syncing
        expect(showMergeManualSyncLimitModalIfReached).toHaveBeenCalledTimes(1);
        expect(syncConnection).not.toHaveBeenCalled();
    });

    it.each([false, true])('keeps Complete setup routing guarded by write access: %s', (canWrite) => {
        // Given an incomplete connection
        const completeSetupRoute = ROUTES.WORKSPACE_INITIAL.getRoute('policy-1');
        const {menu, showReadOnlyModal} = renderDetails({completeSetupRoute}, canWrite);

        // When Complete setup is selected
        menu.at(0)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});

        // Then only writable callers navigate to setup
        expect(showReadOnlyModal).toHaveBeenCalledTimes(canWrite ? 0 : 1);
        expect(Navigation.navigate).toHaveBeenCalledTimes(canWrite ? 1 : 0);
        if (canWrite) {
            expect(Navigation.navigate).toHaveBeenCalledWith(completeSetupRoute);
        }
    });

    it.each([undefined, createMock<Policy>({id: 'policy-1'})])('only disconnects a present policy when no panel callback is supplied: %j', async (policy) => {
        // Given a confirmed disconnect without a panel callback
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {menu, hideMenu} = renderDetails({}, true, policy);

        // When the menu closes and the confirmation resolves
        await act(async () => {
            menu.at(-1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            hideMenu();
        });

        // Then removal requires a policy and uses the existing connection handler
        expect(removePolicyConnection).toHaveBeenCalledTimes(policy ? 1 : 0);
        if (policy) {
            expect(removePolicyConnection).toHaveBeenCalledWith(policy, card.connectionName);
        }
    });

    it.each([ModalActions.CONFIRM, ModalActions.CLOSE])('preserves disconnect confirmation and panel dismissal: %s', async (action) => {
        // Given a connected policy whose panel must close before removal
        const policy = createMock<Policy>({id: 'policy-1'});
        const onDisconnect = jest.fn<void, [() => void]>();
        mockShowConfirmModal.mockResolvedValue({action});
        const {menu, hideMenu} = renderDetails({}, true, policy, onDisconnect);

        // When Disconnect is selected and the confirmation is answered after menu dismissal
        await act(async () => {
            menu.at(-1)?.onSelect?.({preventDefault: jest.fn(), isDefaultPrevented: () => false});
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            hideMenu();
        });

        // Then cancellation changes nothing, while confirmation lets the panel own removal
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({buttonVariant: CONST.BUTTON_VARIANT.DANGER}));
        expect(removePolicyConnection).not.toHaveBeenCalled();
        expect(onDisconnect).toHaveBeenCalledTimes(action === ModalActions.CONFIRM ? 1 : 0);
        if (action === ModalActions.CONFIRM) {
            onDisconnect.mock.calls.at(0)?.[0]();
            expect(removePolicyConnection).toHaveBeenCalledWith(policy, card.connectionName);
        }
    });
});
