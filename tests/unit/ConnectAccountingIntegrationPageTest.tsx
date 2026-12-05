import {fireEvent, render, screen} from '@testing-library/react-native';

import ConnectionOrbitAnimation from '@components/ConnectionOrbitAnimation';
import Icon from '@components/Icon';

import {useMemoizedLazyExpensifyIconsWithLoadingState} from '@hooks/useLazyAsset';

import Navigation from '@libs/Navigation/Navigation';
import {canMemberWrite, isPolicyAccessible} from '@libs/PolicyUtils';
import type * as PolicyConnectionUtils from '@libs/PolicyUtils/connections';

import type {ActiveIntegration} from '@pages/workspace/accounting/AccountingContext/types';
import ConnectAccountingIntegrationPage from '@pages/workspace/accounting/ConnectAccountingIntegrationPage';
import type * as AccountingUtils from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import mockOnyxKeys from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

const POLICY_ID = 'policy-1';
const CURRENT_USER_LOGIN = 'member@example.com';

const mockStartIntegrationFlow = jest.fn();
let mockActiveIntegration: ActiveIntegration | undefined;
let mockConnectedIntegration: ConnectionName | undefined;
let mockValidConnectedIntegration: ConnectionName | undefined;
let mockIsSyncInProgress = false;
let mockPolicy: Policy;

const mockLoadedIcon = () => null;
const mockXeroIcon = () => null;
const mockLoadedIcons = createMock<ReturnType<typeof useMemoizedLazyExpensifyIconsWithLoadingState>['icons']>({
    QBOSquare: mockLoadedIcon,
    IntuitSquare: mockLoadedIcon,
    XeroSquare: mockXeroIcon,
    CertiniaSquare: mockLoadedIcon,
    Checkmark: mockLoadedIcon,
});

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn(), goBack: jest.fn(), dismissModal: jest.fn(), setNavigationActionToMicrotaskQueue: jest.fn(), removeScreenFromNavigationState: jest.fn()},
}));
jest.mock('@hooks/useEnvironment', () => () => ({environment: 'production'}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => {
        if (key === `${mockOnyxKeys.COLLECTION.POLICY}${POLICY_ID}`) {
            return [mockPolicy];
        }
        return [key === mockOnyxKeys.IS_LOADING_REPORT_DATA ? false : undefined];
    },
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: CURRENT_USER_LOGIN, accountID: 1}));
jest.mock('@hooks/useIsWorkspacesTabFocused', () => () => true);
jest.mock('@hooks/usePreferredPolicy', () => () => ({isRestrictedToPreferredPolicy: false}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
}));
jest.mock('@libs/actions/connections', () => ({isConnectionInProgress: () => mockIsSyncInProgress}));
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils'),
    getValidConnectedIntegration: () => mockValidConnectedIntegration,
    isConnectPageConnectionName: jest.requireActual<typeof PolicyConnectionUtils>('@libs/PolicyUtils/connections').isConnectPageConnectionName,
}));
jest.mock('@pages/workspace/accounting/AccountingContext', () => ({
    __esModule: true,
    AccountingContextProvider: ({children}: {children: React.ReactNode}) => children,
    useAccountingActions: () => ({startIntegrationFlow: mockStartIntegrationFlow}),
    useAccountingState: () => ({activeIntegration: mockActiveIntegration, popoverAnchorRefs: {current: {}}}),
}));
jest.mock('@pages/workspace/accounting/utils', () => ({
    getActiveIntegrationToConnect: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').getActiveIntegrationToConnect,
    getAvailableAccountingIntegrations: () => [],
    getConnectedAndSyncingIntegrations: () => ({connectedIntegration: mockConnectedIntegration, syncingIntegration: mockIsSyncInProgress ? mockConnectedIntegration : undefined}),
    isIntuitEnterpriseSuiteConnectionOrSync: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').isIntuitEnterpriseSuiteConnectionOrSync,
}));
jest.mock('@pages/workspace/withPolicyConnections', () => ({
    __esModule: true,
    default: (Component: React.ComponentType<{policy: Policy}>) => Component,
}));
jest.mock('@pages/ErrorPage/NotFoundPage', () => {
    const {Text} = jest.requireActual<{Text: React.ComponentType<{children: React.ReactNode}>}>('react-native');
    return {__esModule: true, default: () => <Text>Not found</Text>};
});
jest.mock('@components/FullscreenLoadingIndicator', () => {
    const {View} = jest.requireActual<{View: React.ComponentType<{testID: string}>}>('react-native');
    return {__esModule: true, default: () => <View testID="fullscreen-loading" />};
});
jest.mock('@components/ScreenWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@components/ScrollView', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@components/FixedFooter', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@components/ConnectionOrbitAnimation', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/Icon', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/Button/composed/ButtonDisabledWhenOffline', () => {
    const {Pressable} = jest.requireActual<Record<string, React.ComponentType<{testID?: string; role?: string; onPress?: () => void}>>>('react-native');
    function MockButtonDisabledWhenOffline({sentryLabel, onPress}: {sentryLabel: string; onPress: () => void}) {
        return (
            <Pressable
                testID={sentryLabel}
                role="button"
                onPress={onPress}
            />
        );
    }
    return {__esModule: true, default: MockButtonDisabledWhenOffline};
});

// The real `withPolicyConnections` HOC reads `policy` from Onyx and takes `route` from the navigator. It is mocked to an
// identity wrapper above, so the page under test takes both directly.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the HOC and navigator that would pass these props are mocked out
const ConnectAccountingIntegrationPageUnderTest = ConnectAccountingIntegrationPage as unknown as React.ComponentType<{
    policy: Policy;
    route: {params: {policyID: string; connectionName: ConnectionName; isIntuitEnterpriseSuite?: string}};
}>;

function buildPolicy(role: Policy['role']): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
        id: POLICY_ID,
        role,
        owner: 'owner@example.com',
        ownerAccountID: 99,
        employeeList: {[CURRENT_USER_LOGIN]: {email: CURRENT_USER_LOGIN, role}},
        pendingAction: null,
        archivedDate: undefined,
        isLoading: false,
        connections: undefined,
    };
}

function renderPage(connectionName: ConnectionName, isIntuitEnterpriseSuite?: boolean) {
    return render(
        <ConnectAccountingIntegrationPageUnderTest
            policy={mockPolicy}
            route={{params: {policyID: POLICY_ID, connectionName, isIntuitEnterpriseSuite: isIntuitEnterpriseSuite ? 'true' : undefined}}}
        />,
    );
}

function pressConnect() {
    fireEvent.press(screen.getByTestId(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONNECT_PAGE_CONNECT));
}

describe('ConnectAccountingIntegrationPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockActiveIntegration = undefined;
        mockConnectedIntegration = undefined;
        mockValidConnectedIntegration = undefined;
        mockIsSyncInProgress = false;
        mockPolicy = buildPolicy(CONST.POLICY.ROLE.ADMIN);
        jest.mocked(useMemoizedLazyExpensifyIconsWithLoadingState).mockReturnValue({icons: mockLoadedIcons, isLoading: false});
    });

    it('shows a spinner until icons are ready, then renders the content with its icons', () => {
        // Given an admin opening the page before the shared icons are ready.
        jest.mocked(useMemoizedLazyExpensifyIconsWithLoadingState).mockReturnValue({icons: mockLoadedIcons, isLoading: true});
        const {rerender} = renderPage(CONST.POLICY.CONNECTIONS.NAME.XERO);
        expect(screen.getByTestId('fullscreen-loading')).toBeOnTheScreen();
        expect(screen.queryByTestId(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONNECT_PAGE_CONNECT)).toBeNull();
        expect(ConnectionOrbitAnimation).not.toHaveBeenCalled();
        expect(Icon).not.toHaveBeenCalled();

        // When the icon hook finishes loading and the page renders again.
        jest.mocked(useMemoizedLazyExpensifyIconsWithLoadingState).mockReturnValue({icons: mockLoadedIcons, isLoading: false});
        rerender(
            <ConnectAccountingIntegrationPageUnderTest
                policy={mockPolicy}
                route={{params: {policyID: POLICY_ID, connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO}}}
            />,
        );

        // Then the spinner is replaced by the action and the loaded asset references.
        expect(screen.queryByTestId('fullscreen-loading')).toBeNull();
        expect(screen.getByTestId(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONNECT_PAGE_CONNECT)).toBeOnTheScreen();
        expect(ConnectionOrbitAnimation).toHaveBeenCalledWith(expect.objectContaining({integrationIcon: mockLoadedIcons.XeroSquare}), undefined);
        expect(jest.mocked(Icon).mock.calls.filter(([props]) => props.src === mockLoadedIcons.Checkmark)).toHaveLength(4);
    });

    it('renders immediately when icons are already ready', () => {
        // Given cached icons and an admin with access to the workspace.
        // When the integration page first mounts.
        renderPage(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // Then no intermediate icon-loading screen is shown.
        expect(screen.queryByTestId('fullscreen-loading')).toBeNull();
        expect(screen.getByTestId(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONNECT_PAGE_CONNECT)).toBeOnTheScreen();
    });

    it('shows not found to an ordinary member while icons are loading', () => {
        // Given an accessible workspace whose member cannot edit More features.
        mockPolicy = buildPolicy(CONST.POLICY.ROLE.USER);
        expect(isPolicyAccessible(mockPolicy, CURRENT_USER_LOGIN)).toBe(true);
        expect(canMemberWrite(mockPolicy, CURRENT_USER_LOGIN, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES)).toBe(false);
        jest.mocked(useMemoizedLazyExpensifyIconsWithLoadingState).mockReturnValue({icons: mockLoadedIcons, isLoading: true});

        // When the member opens a valid integration before icons finish loading.
        renderPage(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // Then the real access wrapper denies access instead of rendering its loading child.
        expect(screen.getByText('Not found')).toBeOnTheScreen();
        expect(screen.queryByTestId('fullscreen-loading')).toBeNull();
        expect(screen.queryByTestId(CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONNECT_PAGE_CONNECT)).toBeNull();
    });

    it('asks to replace the integration the workspace is connected to', () => {
        // Given a workspace connected to NetSuite, since only one accounting integration can be connected
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        mockValidConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        renderPage(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // When the admin presses Connect on the Xero Connect page
        pressConnect();

        // Then the flow is told to disconnect NetSuite first, which asks the admin before replacing it
        expect(mockStartIntegrationFlow).toHaveBeenCalledWith({
            name: CONST.POLICY.CONNECTIONS.NAME.XERO,
            isIntuitEnterpriseSuite: false,
            isSandbox: false,
            integrationToDisconnect: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
            shouldDisconnectIntegrationBeforeConnecting: true,
        });
    });

    it('reconnects an unverified connection to the same integration without asking to replace it', () => {
        // Given a failed first Xero attempt, which leaves a Xero connection that isn't verified
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.XERO;
        renderPage(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // When the admin presses Connect on the Xero Connect page again
        pressConnect();

        // Then Xero connects again without a prompt, since replacing Xero with Xero would only disconnect it
        expect(mockStartIntegrationFlow).toHaveBeenCalledWith({name: CONST.POLICY.CONNECTIONS.NAME.XERO, isIntuitEnterpriseSuite: false, isSandbox: false});
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('closes once the Intuit Enterprise Suite sync it started is running, before the connection has the Intuit Enterprise Suite scope', () => {
        // Given a QBO sync that this page started for Intuit Enterprise Suite, while the saved connection doesn't have the scope yet
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBO;
        mockIsSyncInProgress = true;
        mockActiveIntegration = {name: CONST.POLICY.CONNECTIONS.NAME.QBO, isIntuitEnterpriseSuite: true};

        // When the Intuit Enterprise Suite Connect page renders
        renderPage(CONST.POLICY.CONNECTIONS.NAME.QBO, true);

        // Then it closes, so the admin can't press Connect again and be asked to replace QuickBooks Online
        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('stays open for Intuit Enterprise Suite while a QuickBooks Online sync runs', () => {
        // Given a QBO sync that wasn't started for Intuit Enterprise Suite
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBO;
        mockIsSyncInProgress = true;
        mockActiveIntegration = {name: CONST.POLICY.CONNECTIONS.NAME.QBO, isIntuitEnterpriseSuite: false};

        // When the Intuit Enterprise Suite Connect page renders
        renderPage(CONST.POLICY.CONNECTIONS.NAME.QBO, true);

        // Then it stays open, since the workspace is connecting QuickBooks Online rather than Intuit Enterprise Suite
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });
});
