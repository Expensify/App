import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/QuickbooksDesktop';
import Navigation from '@libs/Navigation/Navigation';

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
    getQBDReimbursableAccounts: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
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
function renderPage(path: string) {
    const Page = require<{default: ComponentType<{policy: Policy}>}>(`@pages/workspace/accounting/qbd/${path}`).default;
    return render(<Page policy={policy} />);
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
        // Given: row keys are display names but QBD persists IDs.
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
});
