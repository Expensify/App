import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as connectionActions from '@libs/actions/connections';
import * as actions from '@libs/actions/connections/QuickbooksOnline';
import Navigation from '@libs/Navigation/Navigation';
import {isControlPolicy} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {Account} from '@src/types/onyx/Policy';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@hooks/useSelectionListSearch', () => ({__esModule: true, default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), navigate: jest.fn()}}));
jest.mock('@libs/actions/connections/QuickbooksOnline', () => ({
    updateQuickbooksOnlineSyncClasses: jest.fn(),
    updateQuickbooksOnlineSyncCustomers: jest.fn(),
    updateQuickbooksOnlineSyncLocations: jest.fn(),
    updateQuickbooksOnlinePreferredExporter: jest.fn(),
    updateQuickbooksOnlineExportDate: jest.fn(),
    updateQuickbooksOnlineReceivableAccount: jest.fn(),
    updateQuickbooksOnlineReimbursableExpensesAccount: jest.fn(),
    updateQuickbooksOnlineNonReimbursableExpensesAccount: jest.fn(),
    updateQuickbooksOnlineNonReimbursableBillDefaultVendor: jest.fn(),
    updateQuickbooksOnlineNonReimbursableCreditCardDefaultVendor: jest.fn(),
    updateQuickbooksOnlineReimbursementAccountID: jest.fn(),
    updateQuickbooksOnlineCollectionAccountID: jest.fn(),
    updateQuickbooksOnlineAccountingMethod: jest.fn(),
}));
jest.mock('@libs/actions/connections', () => ({updateManyPolicyConnectionConfigs: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isControlPolicy: jest.fn(() => true),
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}, {email: 'third@example.com'}],
    sortVendors: (vendors: unknown[]) => vendors,
}));
jest.mock('@pages/workspace/accounting/utils', () => ({getQuickbooksOnlineIntegrationName: () => 'QuickBooks Online'}));
jest.mock('@userActions/Policy/Policy', () => ({clearQBOErrorField: jest.fn()}));

const ACCOUNTS = [
    {id: '1', name: 'First'},
    {id: '2', name: 'Second'},
    {id: '3', name: 'Third'},
];
const policy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    connections: {
        quickbooksOnline: {
            config: {
                syncClasses: 'TAG',
                syncCustomers: 'TAG',
                syncLocations: 'REPORT_FIELD',
                export: {exporter: 'owner@example.com'},
                exportDate: CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE,
                reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY,
                reimbursableExpensesAccount: ACCOUNTS[0],
                nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                nonReimbursableExpensesAccount: ACCOUNTS[0],
                receivableAccount: ACCOUNTS[0],
                reimbursementAccountID: '1',
                collectionAccountID: '1',
                nonReimbursableBillDefaultVendor: '1',
                nonReimbursableCreditCardDefaultVendor: '1',
                autoSync: {enabled: true},
            },
            data: {
                bankAccounts: ACCOUNTS,
                creditCards: ACCOUNTS,
                accountPayable: ACCOUNTS,
                journalEntryAccounts: ACCOUNTS,
                accountsReceivable: ACCOUNTS,
                otherCurrentAssetAccounts: ACCOUNTS,
                vendors: ACCOUNTS,
            },
        },
    },
});

const CASES = [
    ['import/QuickbooksClassesDisplayedAsPage', actions.updateQuickbooksOnlineSyncClasses],
    ['import/QuickbooksCustomersDisplayedAsPage', actions.updateQuickbooksOnlineSyncCustomers],
    ['import/QuickbooksLocationsDisplayedAsPage', actions.updateQuickbooksOnlineSyncLocations],
    ['export/DynamicQuickbooksPreferredExporterConfigurationPage', actions.updateQuickbooksOnlinePreferredExporter],
    ['export/DynamicQuickbooksExportDateSelectPage', actions.updateQuickbooksOnlineExportDate],
    ['export/DynamicQuickbooksExportInvoiceAccountSelectPage', actions.updateQuickbooksOnlineReceivableAccount],
    ['export/DynamicQuickbooksOutOfPocketExpenseAccountSelectPage', actions.updateQuickbooksOnlineReimbursableExpensesAccount],
    ['export/DynamicQuickbooksOutOfPocketExpenseEntitySelectPage', connectionActions.updateManyPolicyConnectionConfigs],
    ['export/DynamicQuickbooksCompanyCardExpenseAccountSelectPage', actions.updateQuickbooksOnlineNonReimbursableExpensesAccount],
    ['export/DynamicQuickbooksCompanyCardExpenseAccountSelectCardPage', connectionActions.updateManyPolicyConnectionConfigs],
    ['export/QuickbooksNonReimbursableDefaultVendorSelectPage', actions.updateQuickbooksOnlineNonReimbursableBillDefaultVendor],
    ['export/QuickbooksNonReimbursableCreditCardDefaultVendorSelectPage', actions.updateQuickbooksOnlineNonReimbursableCreditCardDefaultVendor],
    ['advanced/QuickbooksAccountSelectPage', actions.updateQuickbooksOnlineReimbursementAccountID],
    ['advanced/QuickbooksInvoiceAccountSelectPage', actions.updateQuickbooksOnlineCollectionAccountID],
    ['advanced/DynamicQuickbooksOnlineAccountingMethodPage', actions.updateQuickbooksOnlineAccountingMethod],
] as const;

function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected SelectionScreen');
    }
    return props;
}

function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function renderPage(path: string, value = policy) {
    const Page = require<{default: ComponentType<{policy: Policy}>}>(`@pages/workspace/accounting/qbo/${path}`).default;
    const pickerPolicy = structuredClone(value);
    if (path === 'import/QuickbooksLocationsDisplayedAsPage') {
        const config = pickerPolicy.connections?.quickbooksOnline?.config;
        if (config) {
            config.syncLocations = 'TAG';
        }
    }
    return render(<Page policy={pickerPolicy} />);
}

describe('QBO settings Save', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(isControlPolicy).mockReturnValue(true);
    });

    it.each(CASES)('%s stages choices, saves once, and retains the original payload', (path, action) => {
        // Given: each picker has a persisted selection or displayed default.
        renderPage(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const options = getScreen().data;
        const original = options.findIndex((row) => row.isSelected);
        const next = options.findIndex((row) => !row.isSelected);

        // When: the user changes their mind and then confirms a new choice.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        select(original);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        select(next);
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();

        // Then: the original commit path runs exactly once and navigates only after Save.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it.each(CASES)('%s discards unsaved choices on Back', (path, action) => {
        // Given: a new value is staged.
        const page = renderPage(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));

        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        renderPage(path);

        // Then: no write occurred and the saved selection is restored.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });

    it.each(CASES.slice(0, 3))('%s defers upgrade navigation and permits retry after cancelling it', (path, action) => {
        // Given: a Collect workspace would need an upgrade for report fields.
        jest.mocked(isControlPolicy).mockReturnValue(false);
        renderPage(path);

        // When: report fields is staged, then Save is pressed twice as if returning from a cancelled upgrade.
        select(getScreen().data.findIndex((row) => row.value === CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD));
        expect(Navigation.navigate).not.toHaveBeenCalled();
        save();
        save();

        // Then: upgrade remains available without a write or unintended Back.
        expect(Navigation.navigate).toHaveBeenCalledTimes(2);
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('retains destination validation and retries with the latest coupled account', () => {
        // Given: Check has no available bank account, but Journal Entry is valid.
        const value = structuredClone(policy);
        const connection = value.connections?.quickbooksOnline;
        if (!connection?.data) {
            throw new Error('Expected QBO connection');
        }
        connection.config.syncLocations = 'REPORT_FIELD';
        connection.config.reimbursableExpensesExportDestination = CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL;
        connection.data.bankAccounts = [];
        renderPage('export/DynamicQuickbooksOutOfPocketExpenseEntitySelectPage', value);

        // When: an invalid destination is confirmed, then a valid one is chosen and saved.
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK));
        save();
        expect(getScreen().errors).toBeTruthy();
        expect(connectionActions.updateManyPolicyConnectionConfigs).not.toHaveBeenCalled();
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY));
        save();

        // Then: the destination/account pair is updated together, only for the valid Save.
        expect(connectionActions.updateManyPolicyConnectionConfigs).toHaveBeenCalledWith(
            '1',
            CONST.POLICY.CONNECTIONS.NAME.QBO,
            {reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY, reimbursableExpensesAccount: ACCOUNTS[0]},
            {reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL, reimbursableExpensesAccount: ACCOUNTS[0]},
        );
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('clears the missing-account error when another destination is picked', () => {
        // Given: Check has no bank account, so saving it shows the missing-account error.
        const value = structuredClone(policy);
        const connection = value.connections?.quickbooksOnline;
        if (!connection?.data) {
            throw new Error('Expected QBO connection');
        }
        connection.config.reimbursableExpensesExportDestination = CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL;
        connection.data.bankAccounts = [];
        renderPage('export/DynamicQuickbooksOutOfPocketExpenseEntitySelectPage', value);
        const errorKey = CONST.QUICKBOOKS_CONFIG.REIMBURSABLE_EXPENSES_EXPORT_DESTINATION;
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK));
        save();
        expect(getScreen().errors?.[errorKey]).toBe('workspace.qbo.exportDestinationSetupAccountsInfo.check');

        // When: the user picks a different destination without saving.
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY));

        // Then: the error for the earlier pick is gone, because it no longer describes the picked row.
        expect(getScreen().errors?.[errorKey]).toBeUndefined();
    });

    it.each([
        ['export/DynamicQuickbooksOutOfPocketExpenseAccountSelectPage', actions.updateQuickbooksOnlineReimbursableExpensesAccount, 'journalEntryAccounts'],
        ['export/DynamicQuickbooksExportInvoiceAccountSelectPage', actions.updateQuickbooksOnlineReceivableAccount, 'accountsReceivable'],
        ['export/DynamicQuickbooksCompanyCardExpenseAccountSelectPage', actions.updateQuickbooksOnlineNonReimbursableExpensesAccount, 'creditCards'],
    ] as const)('%s saves the picked account when another account has the same name', (path, action, listName) => {
        // Given: the second and third accounts share a name, so only their IDs tell them apart.
        const duplicates = [createMock<Account>(ACCOUNTS[0]), createMock<Account>({id: '2', name: 'Same name'}), createMock<Account>({id: '3', name: 'Same name'})];
        const value = structuredClone(policy);
        const data = value.connections?.quickbooksOnline?.data;
        if (!data) {
            throw new Error('Expected QBO connection');
        }
        data[listName] = duplicates;
        renderPage(path, value);

        // When: the user picks the last of the same-named accounts and saves.
        select(2);
        save();

        // Then: only the picked row is checked and that exact account is saved, not the first one with the same name.
        expect(getScreen().data.filter((row) => row.isSelected)).toHaveLength(1);
        expect(jest.mocked(action).mock.calls.at(0)?.[1]).toEqual(duplicates[2]);
    });

    it('switches the company card account to another account with the same name', () => {
        // Given: two accounts share a name and the second one is saved, so matching by name would mark the wrong row as saved.
        const first = createMock<Account>({id: '2', name: 'Same name'});
        const saved = createMock<Account>({id: '3', name: 'Same name'});
        const value = structuredClone(policy);
        const connection = value.connections?.quickbooksOnline;
        if (!connection?.data || !connection.config) {
            throw new Error('Expected QBO connection');
        }
        connection.data.creditCards = [first, saved];
        connection.config.nonReimbursableExpensesAccount = saved;
        renderPage('export/DynamicQuickbooksCompanyCardExpenseAccountSelectPage', value);
        expect(getScreen().data.map((row) => !!row.isSelected)).toEqual([false, true]);

        // When: the user picks the other account and saves.
        select(0);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(false);
        save();

        // Then: the picked account is saved, because it is a different account even though the name is the same.
        expect(jest.mocked(actions.updateQuickbooksOnlineNonReimbursableExpensesAccount).mock.calls.at(0)?.[1]).toEqual(first);
    });
});
