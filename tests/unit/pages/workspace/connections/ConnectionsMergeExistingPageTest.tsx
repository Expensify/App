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
import getPlatform from '@libs/getPlatform';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import ConnectionsMergeExistingPage from '@pages/workspace/connections/ConnectionsMergeExistingPage';

import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import MERGE_HR_PROVIDERS from '@src/CONST/MERGE_HR_PROVIDERS';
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
let mockMenuItems: MenuItemWithLink[] = [];
let mockPolicies: OnyxCollection<Policy>;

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
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@libs/actions/connections', () => ({copyExistingPolicyConnection: jest.fn()}));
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
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children, shouldBeBlocked}: React.PropsWithChildren<{shouldBeBlocked?: boolean}>) =>
            shouldBeBlocked ? <MockText>Not found</MockText> : children,
);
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
        jest.mocked(usePolicy).mockReturnValue({...createRandomPolicy(1), id: '1', connections: {}});
        mockPolicies = {
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: makeSourcePolicy(2, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'),
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: makeSourcePolicy(3, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'),
            [`${ONYXKEYS.COLLECTION.POLICY}4`]: makeSourcePolicy(4, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse'),
        };
        jest.mocked(useOnyx).mockImplementation((_key, options) => {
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
        renderPage();

        expect(screen.getByText('Workspace 2')).toBeOnTheScreen();
        expect(screen.queryByText('Workspace 3')).not.toBeOnTheScreen();
        expect(screen.queryByText('Workspace 4')).not.toBeOnTheScreen();
        expect(mockMenuItems.at(0)).toEqual(expect.objectContaining({icon: MERGE_HR_PROVIDERS.workday.iconUrl, description: 'Workday - Last synced 2 hours ago'}));
    });

    it('copies the chosen connection, turns the feature on, and goes back to Connections', () => {
        renderPage();
        fireEvent.press(screen.getByText('Workspace 2'));

        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED);
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith('2', '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, {integration: 'workday', accountID: 'account-workday'});
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute('1'));
        expect(ConnectToMergeFlow).not.toHaveBeenCalled();
    });

    it('shares a recruiting connection the same way', () => {
        renderPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse');
        fireEvent.press(screen.getByText('Workspace 4'));

        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED);
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith('4', '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, {integration: 'greenhouse', accountID: 'account-greenhouse'});
    });

    it('starts a new connection instead, and keeps its flow open after the connection arrives', () => {
        const page = renderPage();
        fireEvent.press(screen.getByText('workspace.common.createNewConnection'));

        expect(getMergeSetupLink).toHaveBeenCalledWith('1', 'workday', CONST.MERGE.CATEGORY.HRIS);
        expect(ConnectToMergeFlow).toHaveBeenCalledWith(expect.objectContaining({setupLink: 'https://example.com/merge-link'}), undefined);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();

        // The new connection reaches Onyx while the flow is still open
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
        page.rerender(buildPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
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
        renderPage(connectionName, providerSlug);

        expect(screen.getByText('Not found')).toBeOnTheScreen();
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('blocks the page once the workspace already has that connection', () => {
        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'));
        renderPage();

        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('blocks the page when the workspace already has a Gusto connection', () => {
        jest.mocked(usePolicy).mockReturnValue({
            ...createRandomPolicy(1),
            id: '1',
            connections: {[CONST.POLICY.CONNECTIONS.NAME.GUSTO]: createMock<NonNullable<Policy['connections']>['gusto']>({})},
        });
        renderPage();

        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('blocks an unreleased recruiting provider for a user outside its beta', () => {
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: () => false}));
        renderPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'lever');

        expect(screen.getByText('Not found')).toBeOnTheScreen();
    });

    it('returns to Connections on web once the new connection arrives, since the setup tab never reports back', () => {
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        const page = renderPage();
        fireEvent.press(screen.getByText('workspace.common.createNewConnection'));
        expect(Navigation.goBack).not.toHaveBeenCalled();

        jest.mocked(usePolicy).mockReturnValue(makeSourcePolicy(1, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));
        page.rerender(buildPage(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'workday'));

        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute('1'));
    });

    it('does nothing offline', () => {
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        renderPage();
        fireEvent.press(screen.getByText('Workspace 2'));

        expect(mockMenuItems.every((item) => item.disabled)).toBe(true);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('shows the read-only modal instead of copying without write access', () => {
        jest.mocked(usePolicyFeatureWriteAccess).mockReturnValue({canWrite: false, showReadOnlyModal: mockShowReadOnlyModal, withReadOnlyFallback: jest.fn()});
        renderPage();
        fireEvent.press(screen.getByText('Workspace 2'));

        expect(mockShowReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });
});
