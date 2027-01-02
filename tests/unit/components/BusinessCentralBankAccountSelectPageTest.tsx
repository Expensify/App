import {act, render} from '@testing-library/react-native';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import BusinessCentralBankAccountSelectPage from '@pages/workspace/accounting/businessCentral/advanced/BusinessCentralBankAccountSelectPage';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

type Option = {value: string; text: string; isSelected?: boolean};
type SelectionProps = {data: Option[]; shouldBeBlocked: boolean; title: string; onSelectRow: (item: Option) => void; confirmButtonOptions: {onConfirm: () => void}};
type PageProps = React.ComponentProps<typeof BusinessCentralBankAccountSelectPage>;
type PageRoute = PageProps['route'];

const POLICY_ID = 'policy-1';
const DOMAIN_FUND_ID = 18452096;

const mockSelectionScreen = jest.fn<null, [SelectionProps]>().mockReturnValue(null);
let mockPolicy: Policy;

jest.mock('@libs/API');
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(),
    },
}));
jest.mock('@components/SelectionScreen', () => (props: SelectionProps) => mockSelectionScreen(props));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useSelectionListSearch', () => (data: Option[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<WithPolicyConnectionsProps>) => {
    function MockPolicyConnections(props: WithPolicyConnectionsProps) {
        return (
            <WrappedComponent
                {...props}
                policy={mockPolicy}
            />
        );
    }
    return MockPolicyConnections;
});

const writeSpy = jest.spyOn(API, 'write');

function getLatestProps() {
    const props = mockSelectionScreen.mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('Expected bank account selection screen');
    }
    return props;
}

// Selecting a row only stages it until the admin presses Save.
function selectAndSave(props: SelectionProps, index: number) {
    act(() => props.onSelectRow(props.data[index]));
    act(() => getLatestProps().confirmButtonOptions.onConfirm());
}

async function renderPage(route: PageRoute) {
    render(
        <BusinessCentralBankAccountSelectPage
            route={route}
            navigation={createMock<PageProps['navigation']>({})}
            isConnectionDataFetchNeeded={false}
        />,
    );
    await waitForBatchedUpdatesWithAct();
    return getLatestProps();
}

function getRoute(settingName: string): PageRoute {
    // The route param type only allows the three bank account settings, so an unknown one needs this assertion.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test passes a setting name outside the route's union on purpose
    return createMock<PageRoute>({params: {policyID: POLICY_ID, settingName: settingName as PageRoute['params']['settingName']}});
}

function enableTravelBilling() {
    return Onyx.merge(getTravelBillingCardSettingsKey(DOMAIN_FUND_ID), {
        [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true, linkedPolicyIDs: [POLICY_ID], paymentBankAccountID: 8789966},
    });
}

describe('BusinessCentralBankAccountSelectPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, policyAccountID: 22588762});
        mockPolicy = createMock<Policy>({
            id: POLICY_ID,
            connections: {
                businessCentral: {
                    config: {
                        sync: {
                            reimbursementBankAccountID: 'bank-1',
                            settlementsBankAccountID: 'bank-1',
                            travelInvoicingSettlementsBankAccountID: 'bank-1',
                        },
                    },
                    data: {
                        bankAccounts: [
                            {id: 'bank-1', number: '1000', name: 'Main'},
                            {id: 'bank-2', number: '2000', name: 'Reserve'},
                        ],
                    },
                },
            },
        });
    });

    it('blocks the travel billing settlement account when Consolidated Travel Billing is not enabled', async () => {
        // Given the travel billing settlements sync is on, but the workspace has no Consolidated Travel Billing
        const sync = mockPolicy.connections?.businessCentral?.config?.sync;
        if (!sync) {
            throw new Error('Expected Business Central sync settings');
        }
        sync.syncTravelInvoicingSettlements = true;

        // When the travel billing settlement account picker opens
        const props = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID));

        // Then the page is blocked
        expect(props.shouldBeBlocked).toBe(true);
    });

    it('blocks the travel billing settlement account when its sync is off', async () => {
        // Given the workspace has Consolidated Travel Billing, but the travel billing settlements sync is off
        await enableTravelBilling();
        const sync = mockPolicy.connections?.businessCentral?.config?.sync;
        if (!sync) {
            throw new Error('Expected Business Central sync settings');
        }
        sync.syncTravelInvoicingSettlements = false;

        // When the travel billing settlement account picker opens
        const props = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID));

        // Then the page is blocked
        expect(props.shouldBeBlocked).toBe(true);
    });

    it('lists the bank accounts and saves the selected travel billing settlement account', async () => {
        // Given the workspace has Consolidated Travel Billing and the travel billing settlements sync is on
        await enableTravelBilling();
        const sync = mockPolicy.connections?.businessCentral?.config?.sync;
        if (!sync) {
            throw new Error('Expected Business Central sync settings');
        }
        sync.syncTravelInvoicingSettlements = true;

        // When the picker opens and the admin selects the second bank account and saves
        const props = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID));
        selectAndSave(props, 1);

        // Then the page is not blocked, lists both accounts with the current one selected, and sends the travel billing command
        expect(props.shouldBeBlocked).toBe(false);
        expect(props.data).toMatchObject([
            {value: 'bank-1', text: '1000 Main', isSelected: true},
            {value: 'bank-2', text: '2000 Reserve', isSelected: false},
        ]);
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_BUSINESS_CENTRAL_TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT,
            {policyID: POLICY_ID, travelBillingSettlementsBankAccountID: 'bank-2'},
            expect.anything(),
        );
    });

    it('falls back to the reimbursement bank account for an unknown setting', async () => {
        // Given a route whose setting name is not one of the bank account settings
        // When the picker opens and the admin selects the second bank account and saves
        const props = await renderPage(getRoute('unknownSetting'));
        selectAndSave(props, 1);

        // Then it behaves like the reimbursement picker instead of throwing
        expect(props.title).toBe('workspace.businessCentral.advanced.reimbursementBankAccount.label');
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_BUSINESS_CENTRAL_REIMBURSEMENT_BANK_ACCOUNT,
            {policyID: POLICY_ID, reimbursementBankAccountID: 'bank-2'},
            expect.anything(),
        );
    });

    it('blocks the reimbursement bank account only when reimbursed reports sync is off, and saves with the reimbursement command', async () => {
        // Given the reimbursed reports sync is turned off
        const sync = mockPolicy.connections?.businessCentral?.config?.sync;
        if (!sync) {
            throw new Error('Expected Business Central sync settings');
        }
        sync.syncReimbursedReports = false;
        const blockedProps = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID));

        // When it is turned on and the picker opens again, then the admin selects the second bank account
        sync.syncReimbursedReports = true;
        const props = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID));
        selectAndSave(props, 1);

        // Then the page is blocked only while the sync is off, and the reimbursement command is sent
        expect(blockedProps.shouldBeBlocked).toBe(true);
        expect(props.shouldBeBlocked).toBe(false);
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.UPDATE_BUSINESS_CENTRAL_REIMBURSEMENT_BANK_ACCOUNT,
            {policyID: POLICY_ID, reimbursementBankAccountID: 'bank-2'},
            expect.anything(),
        );
    });

    it('blocks the Expensify Card settlement account without an Expensify Card feed, and saves with the settlements command', async () => {
        // Given the Expensify Card settlements sync is on, but the workspace has no Expensify Card feed
        const sync = mockPolicy.connections?.businessCentral?.config?.sync;
        if (!sync) {
            throw new Error('Expected Business Central sync settings');
        }
        sync.syncExpensifyCardSettlements = true;

        // When the picker opens and the admin selects the second bank account and saves
        const props = await renderPage(getRoute(CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID));
        selectAndSave(props, 1);

        // Then the page is blocked, and the settlements command is sent
        expect(props.shouldBeBlocked).toBe(true);
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_BUSINESS_CENTRAL_SETTLEMENTS_BANK_ACCOUNT, {policyID: POLICY_ID, settlementsBankAccountID: 'bank-2'}, expect.anything());
    });
});
