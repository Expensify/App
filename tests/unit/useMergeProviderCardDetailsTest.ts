import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import {removePolicyConnection, syncConnection} from '@libs/actions/connections';

import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';
import useMergeProviderCardDetails from '@pages/workspace/merge/useMergeProviderCardDetails';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

const mockShowConfirmModal = jest.fn();
let mockIsOffline = false;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, datetimeToRelative: () => ''}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@libs/actions/connections', () => ({removePolicyConnection: jest.fn(), syncConnection: jest.fn()}));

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

function renderDetails(overrides: Partial<MergeProviderCardDescriptor> = {}, canWriteMoreFeatures = true) {
    const handleConnect = jest.fn();
    const showReadOnlyModal = jest.fn();
    const {result} = renderHook(() => useMergeProviderCardDetails({card: {...card, ...overrides}, policy: undefined, handleConnect, canWriteMoreFeatures, showReadOnlyModal}));
    return {menu: result.current.overflowMenu, handleConnect, showReadOnlyModal};
}

describe('useMergeProviderCardDetails manage connection', () => {
    beforeEach(() => {
        jest.clearAllMocks();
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
        menu.at(0)?.onSelected?.();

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
        const {menu, handleConnect} = renderDetails();

        // When the admin selects Manage connection and responds to its confirmation
        await act(async () => {
            menu.at(1)?.onSelected?.();
            expect(handleConnect).not.toHaveBeenCalled();
        });

        // Then only explicit confirmation launches the existing connection handler
        expect(menu.at(1)?.shouldCallAfterModalHide).toBe(true);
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
        const {menu, handleConnect, showReadOnlyModal} = renderDetails({}, false);

        // When credential management is invoked
        menu.at(1)?.onSelected?.();

        // Then the read-only explanation appears without starting an authentication flow
        expect(showReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(handleConnect).not.toHaveBeenCalled();
    });
});
