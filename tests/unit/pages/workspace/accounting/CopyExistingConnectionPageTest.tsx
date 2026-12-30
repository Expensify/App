import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as NativeSingleExecution from '@hooks/useSingleExecution/index.native';

import {copyExistingPolicyConnection} from '@libs/actions/connections';
import Navigation from '@libs/Navigation/Navigation';
import {getDefaultWorkspaceAvatarTestID} from '@libs/ReportUtils';

import CertiniaExistingConnectionsPage from '@pages/workspace/accounting/certinia/CertiniaExistingConnectionsPage';
import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';
import CopyExistingConnectionRow from '@pages/workspace/accounting/CopyExistingConnectionRow';
import DigitsExistingConnectionsPage from '@pages/workspace/accounting/digits/DigitsExistingConnectionsPage';
import ExistingConnectionsPage from '@pages/workspace/accounting/intacct/ExistingConnectionsPage';
import NetSuiteExistingConnectionsPage from '@pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteExistingConnectionsPage';
import QuickbooksDesktopExistingConnectionsPage from '@pages/workspace/accounting/qbd/QuickbooksDesktopExistingConnectionsPage';
import RilletExistingConnectionsPage from '@pages/workspace/accounting/rillet/RilletExistingConnectionsPage';
import ZohoBooksExistingConnectionsPage from '@pages/workspace/accounting/zohoBooks/ZohoBooksExistingConnectionsPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {ComponentProps, ReactElement, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../utils/createMock';
import {translateLocal} from '../../../../utils/TestHelper';

let mockReusablePolicies: Policy[] = [];
jest.mock('@react-navigation/native');
jest.mock('@hooks/useSingleExecution', () => jest.requireActual<typeof NativeSingleExecution>('@hooks/useSingleExecution/index.native'));
// Hold the native guard through the assertions, as during a modal dismissal.
jest.mock('@libs/Navigation/runAfterPredictedTransition', () => () => ({cancel: jest.fn()}));
jest.mock('@hooks/useReusablePoliciesConnectedTo', () => () => ({reusablePoliciesConnectedTo: mockReusablePolicies}));
jest.mock('@libs/actions/connections', () => ({copyExistingPolicyConnection: jest.fn()}));
jest.mock('@pages/workspace/accounting/useStartAccountingOAuth', () => () => jest.fn());
jest.mock('@pages/workspace/accounting/zohoBooks/useStartZohoBooksOAuth', () => () => jest.fn());
// ConnectionLayout's access checks are independent of the NetSuite rows rendered inside it.
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);

const POLICY_ID = 'target-policy';
const SOURCE_POLICY = createMock<Policy>({id: 'source-policy', name: 'Acme'});
const route = {params: {policyID: POLICY_ID}};

function renderPage(page?: ReactElement) {
    const onCreateNewConnection = jest.fn();
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            {page ?? (
                <CopyExistingConnectionPage
                    policyID={POLICY_ID}
                    connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
                    onCreateNewConnection={onCreateNewConnection}
                    testID="OdooExistingConnectionsPage"
                />
            )}
        </ComposeProviders>,
    );
    return onCreateNewConnection;
}

describe('Accounting existing connection rows', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
    beforeEach(() => {
        jest.clearAllMocks();
        mockReusablePolicies = [SOURCE_POLICY];
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());

    it.each([
        {name: 'shared', connection: CONST.POLICY.CONNECTIONS.NAME.ODOO, page: undefined},
        {
            name: 'Certinia',
            connection: CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
            page: <CertiniaExistingConnectionsPage {...createMock<ComponentProps<typeof CertiniaExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'Digits',
            connection: CONST.POLICY.CONNECTIONS.NAME.DIGITS,
            page: <DigitsExistingConnectionsPage {...createMock<ComponentProps<typeof DigitsExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'Sage Intacct',
            connection: CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
            page: <ExistingConnectionsPage {...createMock<ComponentProps<typeof ExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'NetSuite',
            connection: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
            page: <NetSuiteExistingConnectionsPage {...createMock<ComponentProps<typeof NetSuiteExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'QuickBooks Desktop',
            connection: CONST.POLICY.CONNECTIONS.NAME.QBD,
            page: <QuickbooksDesktopExistingConnectionsPage {...createMock<ComponentProps<typeof QuickbooksDesktopExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'Rillet',
            connection: CONST.POLICY.CONNECTIONS.NAME.RILLET,
            page: <RilletExistingConnectionsPage {...createMock<ComponentProps<typeof RilletExistingConnectionsPage>>({route})} />,
        },
        {
            name: 'Zoho Books',
            connection: CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
            page: <ZohoBooksExistingConnectionsPage {...createMock<ComponentProps<typeof ZohoBooksExistingConnectionsPage>>({route})} />,
        },
    ])('copies the selected workspace from the $name page', ({connection, page}) => {
        // Given an eligible source workspace and the real compound rows.
        renderPage(page);
        expect(screen.getByTestId(getDefaultWorkspaceAvatarTestID('Acme'), {includeHiddenElements: true})).toBeOnTheScreen();

        // When the source workspace is pressed.
        fireEvent.press(screen.getByText('Acme'), {nativeEvent: {}});

        // Then the source, target and integration are preserved, including NetSuite's different exit route and lack of chevron.
        expect(copyExistingPolicyConnection).toHaveBeenCalledWith(SOURCE_POLICY.id, POLICY_ID, connection);
        fireEvent.press(screen.getByText('Acme'), {nativeEvent: {}});
        expect(copyExistingPolicyConnection).toHaveBeenCalledTimes(1);
        const copyRow = screen.UNSAFE_getByType(CopyExistingConnectionRow);
        expect(copyRow.find((node) => node.type === MenuItem.Root).props.isDisabled).not.toBe(true);
        expect(copyRow.findAll((node) => node.type === MenuItem.Chevron)).toHaveLength(connection === CONST.POLICY.CONNECTIONS.NAME.NETSUITE ? 0 : 1);
        if (connection === CONST.POLICY.CONNECTIONS.NAME.NETSUITE) {
            expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID));
        } else {
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        }
    });

    it('names an integration without a sync date and starts its own create-new flow', () => {
        // Given a source connection that has never synced.
        const createNew = renderPage();
        expect(screen.getByText(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.odoo)).toBeOnTheScreen();

        // When a new connection is requested instead of copying the source.
        fireEvent.press(screen.getByText(translateLocal('workspace.common.createNewConnection')), {nativeEvent: {}});

        // Then the provider's setup runs and no connection is copied.
        expect(createNew).toHaveBeenCalledTimes(1);
        expect(copyExistingPolicyConnection).not.toHaveBeenCalled();
    });

    it('keeps the Digits company name as its connection description', () => {
        // Given a Digits connection scoped to a particular company.
        mockReusablePolicies = [createMock<Policy>({...SOURCE_POLICY, connections: {digits: {data: {company: {name: 'Digits company'}}}}})];

        // When the existing Digits connections are shown.
        renderPage(<DigitsExistingConnectionsPage {...createMock<ComponentProps<typeof DigitsExistingConnectionsPage>>({route})} />);

        // Then the company, not a generic last-sync value, identifies the copied connection.
        expect(screen.getByText('Digits company')).toBeOnTheScreen();
    });

    it('keeps the last successful sync in the shared row description', () => {
        // Given a source connection with a successful sync.
        mockReusablePolicies = [createMock<Policy>({...SOURCE_POLICY, connections: {odoo: {lastSync: {successfulDate: '2026-11-30 10:00:00'}}}})];

        // When the shared page renders its connection.
        renderPage();

        // Then the sync status still distinguishes it from a connection that never synced.
        expect(screen.getByText(/Odoo - Last synced/)).toBeOnTheScreen();
    });

    it('keeps all copy rows without disabled styling while the native guard blocks further copies', () => {
        // Given two eligible source workspaces and a pending native transition.
        mockReusablePolicies = [SOURCE_POLICY, createMock<Policy>({id: 'other-source', name: 'Other workspace'})];
        renderPage();

        // When a copy starts and either source is pressed again before dismissal finishes.
        fireEvent.press(screen.getByText('Acme'), {nativeEvent: {}});
        for (const copyRow of screen.UNSAFE_getAllByType(CopyExistingConnectionRow)) {
            expect(copyRow.find((node) => node.type === MenuItem.Root).props.isDisabled).not.toBe(true);
        }
        fireEvent.press(screen.getByText('Acme'), {nativeEvent: {}});
        fireEvent.press(screen.getByText('Other workspace'), {nativeEvent: {}});

        // Then the shared guard prevents extra copies without applying disabled-row styling.
        expect(copyExistingPolicyConnection).toHaveBeenCalledTimes(1);
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });
});
