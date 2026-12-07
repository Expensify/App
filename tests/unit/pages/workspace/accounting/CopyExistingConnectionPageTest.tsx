import {render} from '@testing-library/react-native';

import {copyExistingPolicyConnection} from '@libs/actions/connections';
import Navigation from '@libs/Navigation/Navigation';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import React from 'react';

type CapturedMenuItem = {title: string; description: string; onPress: () => void};

// Capture the rows and the create-new row so the tests can press them without rendering the real menu items
let mockMenuItems: CapturedMenuItem[] = [];
let mockCreateNewConnection: (() => void) | undefined;
let mockReusablePolicies: Array<Partial<Policy>> = [];

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, datetimeToRelative: () => 'yesterday'}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useReusablePoliciesConnectedTo', () => () => ({reusablePoliciesConnectedTo: mockReusablePolicies}));
jest.mock('@libs/actions/connections', () => ({copyExistingPolicyConnection: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({dismissModal: jest.fn(), goBack: jest.fn()}));
jest.mock('@libs/ReportUtils', () => ({getDefaultWorkspaceAvatar: jest.fn()}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/Text', () => () => null);
jest.mock('@components/MenuItem/presets/MenuItemNavigation', () => ({onPress}: {onPress: () => void}) => {
    mockCreateNewConnection = onPress;
    return null;
});
jest.mock('@components/MenuItemList', () => ({menuItems}: {menuItems: CapturedMenuItem[]}) => {
    mockMenuItems = menuItems;
    return null;
});

const POLICY_ID = 'target-policy';
const SOURCE_POLICY: Partial<Policy> = {
    id: 'source-policy',
    name: 'Acme',
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The page only reads the last successful sync date, so the rest of the connection is left out.
    connections: {odoo: {lastSync: {successfulDate: '2026-11-30 10:00:00'}}} as Policy['connections'],
};

function renderPage(onCreateNewConnection = jest.fn()) {
    render(
        <CopyExistingConnectionPage
            policyID={POLICY_ID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            onCreateNewConnection={onCreateNewConnection}
            testID="OdooExistingConnectionsPage"
        />,
    );
    return onCreateNewConnection;
}

describe('CopyExistingConnectionPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockMenuItems = [];
        mockCreateNewConnection = undefined;
        mockReusablePolicies = [SOURCE_POLICY];
    });

    it('copies the chosen workspace connection and closes the flow', () => {
        // Given an admin with another workspace connected to Odoo
        renderPage();

        // When the admin picks that workspace
        mockMenuItems.at(0)?.onPress();

        // Then its connection is copied to this workspace and the flow closes, so the admin sees the sync on the Accounting page
        expect(mockMenuItems.at(0)?.title).toBe(SOURCE_POLICY.name);
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith(SOURCE_POLICY.id, POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.ODOO);
        expect(Navigation.dismissModal).toHaveBeenCalled();
    });

    it('names the integration when the workspace has never synced', () => {
        // Given a workspace whose connection has no successful sync yet
        mockReusablePolicies = [{id: 'source-policy', name: 'Acme'}];

        // When the existing connections are listed
        renderPage();

        // Then the row falls back to the integration name instead of a last-sync date
        expect(mockMenuItems.at(0)?.description).toBe(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.odoo);
    });

    it('starts the integration own setup when the admin creates a new connection', () => {
        // Given the existing connections page
        const onCreateNewConnection = renderPage();

        // When the admin chooses to create a new connection
        mockCreateNewConnection?.();

        // Then the integration's own setup starts and nothing is copied
        expect(onCreateNewConnection).toHaveBeenCalled();
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });
});
