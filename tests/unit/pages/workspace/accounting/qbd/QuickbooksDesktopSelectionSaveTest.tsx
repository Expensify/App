import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/QuickbooksDesktop';
import Navigation from '@libs/Navigation/Navigation';

import {getQBDReimbursableAccounts} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/QuickbooksDesktop', () => ({
    updateQuickbooksDesktopSyncClasses: jest.fn(),
    updateQuickbooksDesktopSyncCustomers: jest.fn(),
    updateQuickbooksDesktopPreferredExporter: jest.fn(),
    updateQuickbooksDesktopExportDate: jest.fn(),
    updateQuickbooksDesktopExpensesExportDestination: jest.fn(),
    updateQuickbooksDesktopReimbursableExpensesAccount: jest.fn(),
    updateQuickbooksDesktopNonReimbursableExpensesAccount: jest.fn(),
    updateQuickbooksCompanyCardExpenseAccount: jest.fn(),
    updateQuickbooksDesktopNonReimbursableBillDefaultVendor: jest.fn(),
    updateQuickbooksDesktopAccountingMethod: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
}));
jest.mock('@pages/workspace/accounting/utils', () => ({
    getQBDReimbursableAccounts: jest.fn(() => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ]),
}));
jest.mock('@userActions/Policy/Policy', () => ({clearQBDErrorField: jest.fn()}));

const policy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    connections: {
        quickbooksDesktop: {
            config: {
                mappings: {classes: 'TAG', customers: 'TAG'},
                autoSync: {enabled: true},
                export: {
                    reimbursable: CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY,
                    reimbursableAccount: '1',
                    nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                    nonReimbursableAccount: '1',
                    nonReimbursableBillDefaultVendor: 'vendor-1',
                    exportDate: CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE,
                },
            },
            data: {
                vendors: [
                    {id: 'vendor-1', name: 'Vendor One'},
                    {id: 'vendor-2', name: 'Vendor Two'},
                ],
            },
        },
    },
});

const CASES = [
    ['import/QuickbooksDesktopClassesDisplayedAsPage', actions.updateQuickbooksDesktopSyncClasses],
    ['import/QuickbooksDesktopCustomersDisplayedAsPage', actions.updateQuickbooksDesktopSyncCustomers],
    ['export/DynamicQuickbooksDesktopPreferredExporterConfigurationPage', actions.updateQuickbooksDesktopPreferredExporter],
    ['export/DynamicQuickbooksDesktopExportDateSelectPage', actions.updateQuickbooksDesktopExportDate],
    ['export/DynamicQuickbooksDesktopOutOfPocketExpenseEntitySelectPage', actions.updateQuickbooksDesktopExpensesExportDestination],
    ['export/DynamicQuickbooksDesktopOutOfPocketExpenseAccountSelectPage', actions.updateQuickbooksDesktopReimbursableExpensesAccount],
    ['export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectCardPage', actions.updateQuickbooksCompanyCardExpenseAccount],
    ['export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectPage', actions.updateQuickbooksDesktopNonReimbursableExpensesAccount],
    ['export/QuickbooksDesktopNonReimbursableDefaultVendorSelectPage', actions.updateQuickbooksDesktopNonReimbursableBillDefaultVendor],
    ['advanced/QuickbooksDesktopAccountingMethodPage', actions.updateQuickbooksDesktopAccountingMethod],
] as const;

function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected SelectionScreen');
    }
    return props;
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
function renderPage(path: string, pagePolicy: Policy = policy) {
    const Page = require<{default: ComponentType<{policy: Policy}>}>(`@pages/workspace/accounting/qbd/${path}`).default;
    return render(<Page policy={pagePolicy} />);
}

describe('QBD settings Save', () => {
    beforeEach(() => jest.clearAllMocks());

    it.each(CASES)('%s stages changes and commits only on Save', (path, action) => {
        // Given: the saved value or effective owner/Cash default is selected.
        renderPage(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);

        // When: several choices are made before Save.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        select(original);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        select(next);
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();

        // Then: the existing action and return route run once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        if (path.includes('CompanyCardExpenseAccount')) {
            expect(Navigation.goBack).toHaveBeenCalledWith('original-back-path', {compareParams: false});
        }
    });

    it.each(CASES)('%s discards the draft on Back', (path, action) => {
        // Given: an unsaved change is selected.
        const page = renderPage(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));

        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        renderPage(path);

        // Then: the saved state is unchanged.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });

    it('defers destructive company-card account and vendor resets until Save', () => {
        // Given: an existing card account and default vendor are configured.
        renderPage('export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectCardPage');

        // When: Check is staged, then saved.
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK));
        expect(actions.updateQuickbooksCompanyCardExpenseAccount).not.toHaveBeenCalled();
        save();

        // Then: all three configuration fields and their rollback values are passed together.
        expect(actions.updateQuickbooksCompanyCardExpenseAccount).toHaveBeenCalledWith(
            '1',
            {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK, nonReimbursableAccount: '', nonReimbursableBillDefaultVendor: 'NONE'},
            {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, nonReimbursableAccount: '1', nonReimbursableBillDefaultVendor: 'vendor-1'},
        );
    });

    it('saves the destination with its first account ID rather than the account name', () => {
        // Given: journal entry is the saved export type and its account list starts with the account whose ID is '1'.
        renderPage('export/DynamicQuickbooksDesktopOutOfPocketExpenseEntitySelectPage');

        // When: Check is confirmed.
        select(getScreen().data.findIndex((row) => row.value === CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK));
        save();

        // Then: the coupled destination/account payload preserves previous values.
        expect(actions.updateQuickbooksDesktopExpensesExportDestination).toHaveBeenCalledWith(
            '1',
            {reimbursable: CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK, reimbursableAccount: '1'},
            {reimbursable: CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY, reimbursableAccount: '1'},
        );
    });

    it.each([
        ['export/DynamicQuickbooksDesktopOutOfPocketExpenseAccountSelectPage', actions.updateQuickbooksDesktopReimbursableExpensesAccount],
        ['export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectPage', actions.updateQuickbooksDesktopNonReimbursableExpensesAccount],
    ] as const)('%s saves the first of two same-named accounts when the second one is saved', (path, action) => {
        // Given: two accounts share a name and the second one (ID '2') is the saved account.
        jest.mocked(getQBDReimbursableAccounts).mockReturnValue([
            {id: '1', name: 'Same name', currency: 'USD'},
            {id: '2', name: 'Same name', currency: 'USD'},
        ]);
        const config = policy.connections?.quickbooksDesktop?.config;
        const pagePolicy = createMock<Policy>({
            ...policy,
            connections: {
                quickbooksDesktop: {...policy.connections?.quickbooksDesktop, config: {...config, export: {...config?.export, reimbursableAccount: '2', nonReimbursableAccount: '2'}}},
            },
        });
        renderPage(path, pagePolicy);
        expect(getScreen().data.map((row) => row.isSelected)).toEqual([false, true]);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);

        // When: the first account is picked and saved.
        select(0);
        expect(getScreen().data.map((row) => row.isSelected)).toEqual([true, false]);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(false);
        save();

        // Then: the first account's ID is saved, because rows are matched by ID and not by name.
        expect(action).toHaveBeenCalledWith('1', '1', '2');
        jest.mocked(getQBDReimbursableAccounts).mockReturnValue([
            {id: '1', name: 'First', currency: 'USD'},
            {id: '2', name: 'Second', currency: 'USD'},
        ]);
    });

    it('saves the first of two same-named vendors when the second one is saved', () => {
        // Given: two vendors share a name and the second one is the saved default vendor.
        const qbd = policy.connections?.quickbooksDesktop;
        const pagePolicy = createMock<Policy>({
            ...policy,
            connections: {
                quickbooksDesktop: {
                    ...qbd,
                    config: {...qbd?.config, export: {...qbd?.config?.export, nonReimbursableBillDefaultVendor: 'vendor-2'}},
                    data: {
                        vendors: [
                            {id: 'vendor-1', name: 'Same name'},
                            {id: 'vendor-2', name: 'Same name'},
                        ],
                    },
                },
            },
        });
        renderPage('export/QuickbooksDesktopNonReimbursableDefaultVendorSelectPage', pagePolicy);
        expect(getScreen().data.map((row) => row.isSelected)).toEqual([false, false, true]);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);

        // When: the first vendor (after the None row) is picked and saved.
        select(1);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(false);
        save();

        // Then: the first vendor's ID is saved, because rows are matched by ID and not by name.
        expect(actions.updateQuickbooksDesktopNonReimbursableBillDefaultVendor).toHaveBeenCalledWith('1', 'vendor-1', 'vendor-2');
    });
});
