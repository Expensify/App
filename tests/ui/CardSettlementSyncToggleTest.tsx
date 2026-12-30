/**
 * Covers when the accounting integrations show their Expensify Card settlement sync on a workspace that has no
 * Expensify Card program of its own.
 */
import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {updateBusinessCentralSyncExpensifyCardSettlements} from '@libs/actions/connections/BusinessCentral';
import {updateCountSyncExpensifyCardSettlements} from '@libs/actions/connections/Count';
import {updateDigitsSyncExpensifyCardSettlements} from '@libs/actions/connections/Digits';
import {updateDualEntrySyncExpensifyCardSettlements} from '@libs/actions/connections/DualEntry';
import {updateOdooSyncExpensifyCardSettlements} from '@libs/actions/connections/Odoo';
import {updateZohoBooksSyncExpensifyCardSettlements} from '@libs/actions/connections/ZohoBooks';

import BusinessCentralAdvancedPage from '@pages/workspace/accounting/businessCentral/advanced/BusinessCentralAdvancedPage';
import CountAdvancedPage from '@pages/workspace/accounting/count/advanced/CountAdvancedPage';
import DigitsAdvancedPage from '@pages/workspace/accounting/digits/advanced/DigitsAdvancedPage';
import DualEntryAdvancedPage from '@pages/workspace/accounting/dualentry/advanced/DualEntryAdvancedPage';
import OdooAdvancedPage from '@pages/workspace/accounting/odoo/advanced/OdooAdvancedPage';
import ZohoBooksAdvancedPage from '@pages/workspace/accounting/zohoBooks/advanced/ZohoBooksAdvancedPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const POLICY_ID = 'AAAA1111';
const OTHER_POLICY_ID = 'BBBB2222';
const DOMAIN_FUND_ID = 5555;

let mockPolicy = createMock<Policy>({});

jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/actions/connections/BusinessCentral');
jest.mock('@libs/actions/connections/Count');
jest.mock('@libs/actions/connections/Digits');
jest.mock('@libs/actions/connections/DualEntry');
jest.mock('@libs/actions/connections/Odoo');
jest.mock('@libs/actions/connections/ZohoBooks');

type AdvancedPageProps = React.ComponentProps<typeof DigitsAdvancedPage>;

type Integration = {
    connectionName: ConnectionName;
    Page: React.ComponentType<AdvancedPageProps>;
    updateSync: (policyID: string, isEnabled: boolean, wasEnabled: boolean) => void;
    switchLabel: string;
    accountLabel: string;
};

const INTEGRATIONS: Integration[] = [
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL,
        Page: BusinessCentralAdvancedPage,
        updateSync: updateBusinessCentralSyncExpensifyCardSettlements,
        switchLabel: 'workspace.businessCentral.advanced.syncExpensifyCardSettlements',
        accountLabel: 'workspace.businessCentral.advanced.settlementsBankAccount.label',
    },
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.COUNT,
        Page: CountAdvancedPage,
        updateSync: updateCountSyncExpensifyCardSettlements,
        switchLabel: 'workspace.count.syncExpensifyCardSettlements',
        accountLabel: 'workspace.count.settlementAccount.label',
    },
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.DIGITS,
        Page: DigitsAdvancedPage,
        updateSync: updateDigitsSyncExpensifyCardSettlements,
        switchLabel: 'workspace.digits.syncExpensifyCardSettlements',
        accountLabel: 'workspace.digits.settlementAccount.label',
    },
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.DUALENTRY,
        Page: DualEntryAdvancedPage,
        updateSync: updateDualEntrySyncExpensifyCardSettlements,
        switchLabel: 'workspace.dualEntry.syncExpensifyCardSettlements',
        accountLabel: 'workspace.dualEntry.settlementAccount.label',
    },
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.ODOO,
        Page: OdooAdvancedPage,
        updateSync: updateOdooSyncExpensifyCardSettlements,
        switchLabel: 'workspace.odoo.syncExpensifyCardSettlements',
        accountLabel: 'workspace.odoo.settlementJournal.label',
    },
    {
        connectionName: CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
        Page: ZohoBooksAdvancedPage,
        updateSync: updateZohoBooksSyncExpensifyCardSettlements,
        switchLabel: 'workspace.zohoBooks.syncExpensifyCardSettlements',
        accountLabel: 'workspace.zohoBooks.settlementAccount.label',
    },
];

async function renderAdvancedPage({connectionName, Page}: Integration, sync: {syncExpensifyCardSettlements?: boolean}, cardProgramPolicyID = OTHER_POLICY_ID) {
    // Travel Billing sync is off, so that anything about a settlement account comes from the card sync
    const config = {sync: {...sync, syncTravelInvoicingSettlements: false}};
    mockPolicy = createMock<Policy>({id: POLICY_ID, policyAccountID: 9001, areExpensifyCardsEnabled: true, connections: {[connectionName]: {config}}});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
    await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${DOMAIN_FUND_ID}`, {
        [CONST.COUNTRY.US]: {paymentBankAccountID: 23242, linkedPolicyIDs: [cardProgramPolicyID]},
        [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true, paymentBankAccountID: 34353, linkedPolicyIDs: [POLICY_ID]},
    });
    render(<Page {...createMock<AdvancedPageProps>({})} />);
    await waitForBatchedUpdates();
}

describe.each(INTEGRATIONS)('$connectionName Expensify Card settlement sync', (integration) => {
    const {updateSync, switchLabel, accountLabel} = integration;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('can be turned off on a workspace without a card program', async () => {
        // Given a workspace that only has Travel Billing, with the sync saved as on
        await renderAdvancedPage(integration, {syncExpensifyCardSettlements: true});

        // Then the switch shows without the account to settle to, because there are no card settlements to sync
        const toggle = screen.getByRole('switch', {name: switchLabel, checked: true});
        expect(screen.queryByText(accountLabel)).toBeNull();
        expect(screen.queryByText('workspace.digits.missingSettlementAccount')).toBeNull();

        // When the admin turns it off
        fireEvent.press(toggle);

        // Then the change is saved
        await waitFor(() => expect(updateSync).toHaveBeenCalledWith(POLICY_ID, false, true));
    });

    it.each([{syncExpensifyCardSettlements: false}, {}])('is hidden on a workspace without a card program when the saved sync is %j', async (sync) => {
        // Given a workspace that only has Travel Billing, and never turned the sync on
        // When the admin opens the advanced page
        await renderAdvancedPage(integration, sync);

        // Then the switch is hidden, even where an unset sync defaults to on
        expect(screen.queryByRole('switch', {name: switchLabel})).toBeNull();
    });

    it('shows with its account on a workspace with a card program', async () => {
        // Given a workspace linked to the domain's Expensify Card program, with the sync saved as on
        // When the admin opens the advanced page
        await renderAdvancedPage(integration, {syncExpensifyCardSettlements: true}, POLICY_ID);

        // Then both the switch and the account show, because there are card settlements to sync. The Digits switch also
        // names the account that's still missing.
        expect(screen.getByRole('switch', {name: new RegExp(`^${switchLabel}`), checked: true})).toBeTruthy();
        expect(screen.getByText(accountLabel)).toBeTruthy();
    });
});
