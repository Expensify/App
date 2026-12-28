import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import useConfirmModal from '@hooks/useConfirmModal';

import * as actions from '@libs/actions/connections/NetSuiteCommands';
import Navigation from '@libs/Navigation/Navigation';

import type {Policy} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
import type {ComponentType} from 'react';

import React from 'react';

import createMock from './createMock';

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => true})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@hooks/useSelectionListSearch', () => ({__esModule: true, default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}})}));
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useRoute: () => ({params: {policyID: '1', expenseType: 'nonReimbursable'}}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/NetSuiteCommands', () => ({
    updateNetSuiteSubsidiary: jest.fn(),
    updateNetSuiteExporter: jest.fn(),
    updateNetSuiteExportDate: jest.fn(),
    updateNetSuiteExportReportsTo: jest.fn(),
    updateNetSuiteExportVendorBillsTo: jest.fn(),
    updateNetSuiteExportJournalsTo: jest.fn(),
    updateNetSuiteApprovalAccount: jest.fn(),
    updateNetSuiteCollectionAccount: jest.fn(),
    updateNetSuiteReimbursementAccountID: jest.fn(),
    updateNetSuiteReimbursablePayableAccount: jest.fn(),
    updateNetSuitePayableAcct: jest.fn(),
    updateNetSuiteCreditCardAccount: jest.fn(),
    updateNetSuiteReceivableAccount: jest.fn(),
    updateNetSuiteAccountingMethod: jest.fn(),
    updateNetSuiteDefaultVendor: jest.fn(),
    updateNetSuiteReimbursableExpensesExportDestination: jest.fn(),
    updateNetSuiteNonReimbursableExpensesExportDestination: jest.fn(),
    updateNetSuiteImportMapping: jest.fn(),
    updateNetSuiteCustomersJobsMapping: jest.fn(),
    updateNetSuiteTaxPostingAccount: jest.fn(),
    updateNetSuiteProvincialTaxPostingAccount: jest.fn(),
    updateNetSuiteJournalPostingPreference: jest.fn(),
    updateNetSuiteTravelBillingJournalPostingPreference: jest.fn(),
    updateNetSuiteInvoiceItem: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({clearNetSuiteErrorField: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    areSettingsInErrorFields: () => false,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
}));
jest.mock('@libs/NetSuiteUtils', () => {
    const options = () => [
        {value: '1', keyForList: '1', text: 'First', isSelected: true},
        {value: '2', keyForList: '2', text: 'Second'},
    ];
    return {
        getNetSuiteApprovalAccountOptions: options,
        getNetSuiteCollectionAccountOptions: options,
        getNetSuiteReimbursableAccountOptions: options,
        getNetSuitePayableAccountOptions: options,
        getNetSuiteCreditCardAccountOptions: options,
        getNetSuiteReceivableAccountOptions: options,
        getNetSuiteVendorOptions: options,
        getNetSuiteTaxAccountOptions: options,
        getNetSuiteInvoiceItemOptions: options,
        canUseTaxNetSuite: () => true,
        canUseProvincialTaxNetSuite: () => true,
    };
});

const policy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    areCompanyCardsEnabled: true,
    connections: {
        netsuite: {
            options: {
                config: {
                    subsidiary: 'First',
                    subsidiaryID: '1',
                    defaultVendor: '1',
                    syncOptions: {mapping: {customers: 'TAG', jobs: 'NETSUITE_DEFAULT'}},
                    nonreimbursableExpensesExportDestination: 'VENDOR_BILL',
                },
                data: {
                    subsidiaryList: [
                        {internalID: '1', name: 'First'},
                        {internalID: '2', name: 'Second'},
                    ],
                },
            },
        },
    },
});

function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, pagePolicy: Policy = policy) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {policyID: string; importField: string; expenseType: string}}}>}>(
        `@pages/workspace/accounting/netsuite/${path}`,
    ).default;
    return render(
        <Page
            policy={pagePolicy}
            route={{params: {policyID: '1', importField: 'departments', expenseType: 'nonReimbursable'}}}
        />,
    );
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
function verifyPages(cases: ReadonlyArray<readonly [string, unknown]>) {
    it.each(cases)('%s stages rows without writing until Save', (path, action) => {
        // Given: a saved or unconfigured setting.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: selection changes, is optionally restored, and then confirmed.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        if (original >= 0) {
            select(original);
            expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
            select(next);
        }
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();
        // Then: the original action/navigation runs once, not on the row tap.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(cases)('%s discards unsaved choices on Back', (path, action) => {
        // Given: a staged change.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the selector and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no write occurred and no draft remains.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
}
export {actions, Navigation, useConfirmModal, policy, getScreen, open, select, save, verifyPages};
