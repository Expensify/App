import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ConnectToMergeFlow from '@components/ConnectToMergeFlow';
import type {MenuItemWithLink} from '@components/MenuItemList';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';

import {copyExistingPolicyConnection} from '@libs/actions/connections';
import {getMergeSetupLink} from '@libs/actions/connections/merge';
import {openPolicyHRPage, openPolicyRecruitingPage} from '@libs/actions/PolicyConnections';
import getPlatform from '@libs/getPlatform';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import ConnectionsMergeExistingPage from '@pages/workspace/connections/ConnectionsMergeExistingPage';

import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type Policy from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
// eslint-disable-next-line no-restricted-imports -- Native text keeps the mocked menu independent of app providers.
import {Text} from 'react-native';

import createRandomPolicy from '../../../../utils/collections/policies';
import createMock from '../../../../utils/createMock';

const MockText = Text;
const mockShowReadOnlyModal = jest.fn();
let mockWrapperPolicyFeature: string | undefined;
let mockMenuItems: MenuItemWithLink[] = [];
let mockRows: Array<{name: string; description: string; source: unknown; isDisabled?: boolean}> = [];
let mockPolicies: OnyxCollection<Policy>;
let mockHasConnectionsDataBeenFetched: boolean | undefined;

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string, provider?: string, date?: string) => (key === 'workspace.common.lastSyncDate' ? `${provider} - Last synced ${date}` : key),
    datetimeToRelative: () => '2 hours ago',
}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePermissions', () => jest.fn());
jest.mock('@hooks/usePolicy', () => jest.fn());
jest.mock('@libs/getPlatform', () => jest.fn(() => 'ios'));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useSingleExecution', () => () => ({singleExecution: (callback: () => void) => callback}));
jest.mock('@libs/ReportUtils', () => ({getDefaultWorkspaceAvatar: () => 'default-avatar'}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@libs/actions/connections', () => ({copyExistingPolicyConnection: jest.fn()}));
jest.mock('@libs/actions/PolicyConnections', () => ({openPolicyHRPage: jest.fn(), openPolicyRecruitingPage: jest.fn()}));
jest.mock('@libs/actions/connections/merge', () => ({getMergeSetupLink: jest.fn(() => 'https://example.com/merge-link')}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({enablePolicyFeatureForConnection: jest.fn()}));
jest.mock('@components/ConnectToMergeFlow', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Header', () => {
    const MockHeader = ({children}: React.PropsWithChildren) => children;
    MockHeader.BackButton = ({onPress}: {onPress: () => void}) => <MockText onPress={onPress}>Back</MockText>;
    MockHeader.Title = () => null;
    return MockHeader;
});
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({children, shouldBeBlocked, policyFeature}: React.PropsWithChildren<{shouldBeBlocked?: boolean; policyFeature?: string}>) => {
    mockWrapperPolicyFeature = policyFeature;
    return shouldBeBlocked ? <MockText>Not found</MockText> : children;
});
jest.mock('@components/MenuItemList', () => ({menuItems}: {menuItems: MenuItemWithLink[]}) => {
    mockMenuItems = menuItems;
    return menuItems.map((item) => (
        <MockText
            key={item.key ?? item.title}
            onPress={(event) => {
                item.onPress?.(event);
            }}
        >
            {item.title}
        </MockText>
    ));
});

jest.mock(
    '@pages/workspace/accounting/CopyExistingConnectionRow',
    () =>
        ({policy, source, description, isDisabled, onPress}: {policy: {id: string; name: string}; source: unknown; description: string; isDisabled?: boolean; onPress: () => void}) => {
            mockRows.push({name: policy.name, description, source, isDisabled});
            return <MockText onPress={onPress}>{policy.name}</MockText>;
        },
);

function makeSourcePolicy(id: number, connectionName: typeof CONST.POLICY.CONNECTIONS.NAME.MERGE_HR | typeof CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, integration: string): Policy {
    return {
        ...createRandomPolicy(id),
        id: `${id}`,
        name: `Workspace ${id}`,
        role: CONST.POLICY.ROLE.ADMIN,
        pendingAction: undefined,
        connections: {
            [connectionName]: {
                config: {integration, accountID: `account-${integration}`, approvalMode: null, finalApprover: null},
                lastSync: {successfulDate: '2026-11-30 10:00:00', isSuccessful: true, isAuthenticationError: false, source: 'NEWEXPENSIFY'},
            },
        },
    };
}

function buildPage(connectionName: string, providerSlug: string) {
    return (
        <ConnectionsMergeExistingPage
            navigation={createMock<PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.CONNECTIONS_MERGE_EXISTING>['navigation']>({})}
            route={{key: 'merge-existing', name: SCREENS.WORKSPACE.CONNECTIONS_MERGE_EXISTING, params: {policyID: '1', connectionName, providerSlug}}}
        />
    );
}

function renderPage(connectionName: string = CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, providerSlug = 'workday') {
    return render(buildPage(connectionName, providerSlug));
}

describe('ConnectionsMergeExistingPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockMenuItems = [];
        mockRows = [];
        jest.mocked(usePolicy).mockReturnValue({...createRandomPolicy(1), id: '1', connections: {}});
        mockPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: makeSourcePolicy(2, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'),
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: makeSourcePolicy(3, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'),
            [`${ONYXKEYS.COLLECTION.POLICY}4`]: makeSourcePolicy(4, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse'),
        };
        mockHasConnectionsDataBeenFetched = true;
        jest.mocked(useOnyx).mockImplementation((key, options) => {
            if (key.startsWith(ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED)) {
                return [mockHasConnectionsDataBeenFetched, {status: 'loaded'}];
            }
            const value: unknown = options?.selector ? options.selector(mockPolicies) : mockPolicies;
            if (value === undefined || value === null) {
                return [undefined, {status: 'loaded'}];
            }
            return [value, {status: 'loaded'}];
        });
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: () => true}));
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
        jest.mocked(usePolicyFeatureWriteAccess).mockReturnValue({canWrite: true, showReadOnlyModal: mockShowReadOnlyModal, withReadOnlyFallback: jest.fn()});
    });

    it('lists only the workspaces connected to the same provider, with when each last synced', () => {
        // Given workspaces connected to Workday, BambooHR and Greenhouse, while this workspace opens the Workday list
        // When the page renders
        renderPage();

        // Then only the Workday workspace is listed, with when it last synced
        expect(screen.getByText('Workspace 2')).toBeOnTheScreen();
        expect(screen.queryByText('Workspace 3')).not.toBeOnTheScreen();
        expect(screen.queryByText('Workspace 4')).not.toBeOnTheScreen();
        expect(mockRows.at(-1)).toEqual(
            expect.objectContaining({name: 'Workspace 2', description: 'Workday - Last synced 2 hours ago', source: mockPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}2`]?.avatarURL}),
        );
    });

    it('copies the chosen connection, turns the feature on, and goes back to Connections', () => {
        // Given the admin opens the Workday list
        renderPage();

        // When they pick the workspace to share from
        fireEvent.press(screen.getByText('Workspace 2'));

        // Then the copy starts without a new Linked Account, and the admin lands back on Connections
        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED);
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith('2', '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, {
            [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: mockPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}2`]?.connections?.[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR],
        });
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute('1'));
        expect(ConnectToMergeFlow).not.toHaveBeenCalled();
    });

    it('stays on the page while the copied connection lands, instead of flashing Not found', () => {
        // Given the admin opens the Workday list
        const page = renderPage();

        // When they pick a workspace and the copied connection reaches Onyx at once
        fireEvent.press(screen.getByText('Workspace 2'));
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
        page.rerender(buildPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));

        // Then the page keeps showing the list while it closes
        expect(screen.queryByText('Not found')).not.toBeOnTheScreen();
    });

    it('shares a recruiting connection the same way', () => {
        // Given the admin opens the Greenhouse list
        renderPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse');

        // When they pick the workspace to share from
        fireEvent.press(screen.getByText('Workspace 4'));

        // Then recruiting is turned on and its connection is copied
        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED);
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith('4', '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, {
            [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: mockPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}4`]?.connections?.[CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS],
        });
    });

    it('starts a new connection instead, and keeps its flow open after the connection arrives', () => {
        // Given the admin prefers a separate Linked Account
        const page = renderPage();

        // When they choose Create new connection
        fireEvent.press(screen.getByText('workspace.common.createNewConnection'));

        // Then the setup flow opens and nothing is copied
        expect(getMergeSetupLink).toHaveBeenCalledWith('1', 'workday', CONST.MERGE.CATEGORY.HRIS);
        expect(ConnectToMergeFlow).toHaveBeenCalledWith(expect.objectContaining({setupLink: 'https://example.com/merge-link'}), undefined);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();

        // When the new connection reaches Onyx while the flow is still open
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
        page.rerender(buildPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));

        // Then the flow stays mounted, and finishing it returns to Connections
        expect(screen.queryByText('Not found')).not.toBeOnTheScreen();

        const [flowProps] = jest.mocked(ConnectToMergeFlow).mock.calls.at(-1) ?? [];
        act(() => flowProps?.onDone?.());
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute('1'));
    });

    it.each([
        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'greenhouse'],
        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'constructor'],
        ['netsuite', 'workday'],
    ])('blocks a link with an unknown connection or provider (%s, %s)', (connectionName, providerSlug) => {
        // Given a link naming a connection or provider this page doesn't support
        // When the page renders
        renderPage(connectionName, providerSlug);

        // Then it shows Not found and offers no copy
        expect(screen.getByText('Not found')).toBeOnTheScreen();
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('blocks the page once the workspace already has that connection', () => {
        // Given this workspace is already connected to BambooHR
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'));

        // When the page renders
        renderPage();

        // Then it shows Not found, so the connection can't be replaced without the confirmation on Connections
        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('blocks the page when the workspace already has a Gusto connection', () => {
        // Given this workspace is connected to Gusto, which counts as its one HR provider
        jest.mocked(usePolicy).mockReturnValue({
            ...createRandomPolicy(1),
            id: '1',
            connections: {[CONST.POLICY.CONNECTIONS.NAME.GUSTO]: createMock<NonNullable<Policy['connections']>['gusto']>({})},
        });

        // When the page renders
        renderPage();

        // Then it shows Not found, the same as for a Merge connection
        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('blocks an unreleased recruiting provider for a user outside its beta', () => {
        // Given an admin without the Lever beta
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: () => false}));

        // When they open the Lever link directly
        renderPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'lever');

        // Then it shows Not found, so the link can't bypass the recruiting rollout
        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('returns to Connections on web once the new connection arrives, since the setup tab never reports back', () => {
        // Given web, where the setup opens in another tab, and the admin starts a new connection
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        const page = renderPage();
        fireEvent.press(screen.getByText('workspace.common.createNewConnection'));
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // When the new connection arrives
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
        page.rerender(buildPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));

        // Then the page returns to Connections on its own
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute('1'));
    });

    it('fetches the workspace connections first and keeps the rows off until they arrive', () => {
        // Given a deep link to a workspace whose connections haven't been fetched yet
        mockHasConnectionsDataBeenFetched = undefined;

        // When the admin opens the Workday list and taps a workspace
        renderPage();
        fireEvent.press(screen.getByText('Workspace 2'));

        // Then the HR data is requested and nothing is copied, since an existing provider could still turn up
        expect(openPolicyHRPage).toHaveBeenCalledWith('1');
        expect(mockRows.every((row) => row.isDisabled) && mockMenuItems.every((item) => item.disabled)).toBe(true);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('does not strand the chooser when the connections fetch failed', () => {
        // Given the connections fetch failed, which settles its flag to false
        mockHasConnectionsDataBeenFetched = false;

        // When the admin opens the Workday list and taps a workspace
        renderPage();
        fireEvent.press(screen.getByText('Workspace 2'));

        // Then the page stops waiting, does not fetch again, and the copy goes through
        expect(openPolicyHRPage).not.toHaveBeenCalled();
        expect(copyExistingPolicyConnection).toHaveBeenCalledTimes(1);
    });

    it('fetches the recruiting data for a recruiting link', () => {
        // Given a deep link to a workspace whose connections haven't been fetched yet
        mockHasConnectionsDataBeenFetched = undefined;

        // When the admin opens the Greenhouse list
        renderPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse');

        // Then the recruiting data is requested, not the HR data
        expect(openPolicyRecruitingPage).toHaveBeenCalledWith('1');
        expect(openPolicyHRPage).not.toHaveBeenCalled();
    });

    it('does nothing offline', () => {
        // Given the admin is offline
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        renderPage();

        // When they pick a workspace
        fireEvent.press(screen.getByText('Workspace 2'));

        // Then the rows are disabled and nothing is copied
        expect(mockRows.every((row) => row.isDisabled) && mockMenuItems.every((item) => item.disabled)).toBe(true);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('gates the page and the write access on the accounting feature, like the Connections page', () => {
        // Given the reuse page
        // When it renders
        renderPage();

        // Then both the wrapper and the write-access check use the accounting feature, so an Integration Admin who can Connect is not sent to Not found
        expect(mockWrapperPolicyFeature).toBe(CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
        expect(usePolicyFeatureWriteAccess).toHaveBeenCalledWith(expect.anything(), CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
    });

    it('shows the read-only modal instead of copying without write access', () => {
        // Given a member without write access to this feature
        jest.mocked(usePolicyFeatureWriteAccess).mockReturnValue({canWrite: false, showReadOnlyModal: mockShowReadOnlyModal, withReadOnlyFallback: jest.fn()});
        renderPage();

        // When they pick a workspace
        fireEvent.press(screen.getByText('Workspace 2'));

        // Then the read-only modal opens instead of copying
        expect(mockShowReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });
});
