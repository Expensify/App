import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateManyPolicyConnectionConfigs} from '@libs/actions/connections';
import * as actions from '@libs/actions/connections/Xero';
import {enablePolicyReportFields} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';
import {isControlPolicy, isXeroVendorMatchingActive} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@pages/workspace/withPolicy', () => (Component: ComponentType) => Component);
jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@hooks/useSelectionListSearch', () => ({__esModule: true, default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), navigate: jest.fn()}}));
jest.mock('@libs/actions/connections/Xero', () => ({
    updateXeroTenantID: jest.fn(),
    updateXeroMappings: jest.fn(),
    updateXeroExportBillStatus: jest.fn(),
    updateXeroExportBillDate: jest.fn(),
    updateXeroExportExporter: jest.fn(),
    updateXeroExportNonReimbursableAccount: jest.fn(),
    updateXeroSyncInvoiceCollectionsAccountID: jest.fn(),
    updateXeroSyncReimbursementAccountID: jest.fn(),
    updateXeroAccountingMethod: jest.fn(),
}));
jest.mock('@libs/actions/connections', () => ({updateManyPolicyConnectionConfigs: jest.fn()}));
jest.mock('@libs/actions/Policy/Policy', () => ({clearXeroErrorField: jest.fn(), enablePolicyReportFields: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isControlPolicy: jest.fn(() => true),
    isExpensifyTeam: () => false,
    isXeroVendorMatchingActive: jest.fn(() => true),
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getXeroBankAccounts: (_policy: unknown, selected: string) => ['1', '2'].map((id) => ({value: id, keyForList: id, text: `Bank ${id}`, isSelected: id === selected})),
    getXeroTenants: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
    findCurrentXeroOrganization: () => ({id: '1', name: 'First'}),
    getXeroSuppliers: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
    sortVendors: (vendors: unknown[]) => vendors,
}));

const TRACKING_CATEGORY_KEY = `${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}cat`;
const policy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    connections: {
        xero: {
            config: {
                tenantID: '1',
                defaultVendor: '1',
                mappings: {[TRACKING_CATEGORY_KEY]: CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG},
                autoSync: {enabled: true},
                sync: {invoiceCollectionsAccountID: '1', reimbursementAccountID: '1', syncReimbursedReports: true},
                export: {
                    nonReimbursableAccount: '1',
                    billDate: CONST.XERO_EXPORT_DATE.LAST_EXPENSE,
                    billStatus: {purchase: CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT, sales: CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT},
                },
            },
            data: {
                tenants: [
                    {id: '1', name: 'First'},
                    {id: '2', name: 'Second'},
                ],
                trackingCategories: [{id: 'cat', name: 'Category'}],
            },
        },
    },
});

const CASES = [
    ['XeroOrganizationConfigurationPage', actions.updateXeroTenantID],
    ['XeroMapTrackingCategoryConfigurationPage', actions.updateXeroMappings],
    ['export/DynamicXeroPurchaseBillStatusSelectorPage', actions.updateXeroExportBillStatus],
    ['export/DynamicXeroPurchaseBillDateSelectPage', actions.updateXeroExportBillDate],
    ['export/DynamicXeroPreferredExporterSelectPage', actions.updateXeroExportExporter],
    ['export/DynamicXeroBankAccountSelectPage', actions.updateXeroExportNonReimbursableAccount],
    ['export/DynamicXeroNonReimbursableDefaultContactSelectPage', updateManyPolicyConnectionConfigs],
    ['advanced/XeroInvoiceAccountSelectorPage', actions.updateXeroSyncInvoiceCollectionsAccountID],
    ['advanced/XeroBillPaymentAccountSelectorPage', actions.updateXeroSyncReimbursementAccountID],
    ['advanced/DynamicXeroAccountingMethodPage', actions.updateXeroAccountingMethod],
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
function renderPage(path: string, value = policy) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {organizationID: string; categoryId: string; categoryName: string}}}>}>(
        `@pages/workspace/accounting/xero/${path}`,
    ).default;
    return render(
        <Page
            policy={value}
            route={{params: {organizationID: '1', categoryId: 'cat', categoryName: 'Category'}}}
        />,
    );
}

describe('Xero settings Save', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(isControlPolicy).mockReturnValue(true);
        jest.mocked(isXeroVendorMatchingActive).mockReturnValue(true);
    });

    it.each(CASES)('%s stages changes and commits only on Save', (path, action) => {
        // Given: a saved setting or displayed default.
        renderPage(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);

        // When: choices change before confirmation, including a return to the saved value.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(enablePolicyReportFields).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        select(original);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        select(next);
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();

        // Then: the original update and return path run only once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it.each(CASES)('%s discards changes on Back', (path, action) => {
        // Given: an unsaved setting is staged.
        const page = renderPage(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));

        // When: the page is dismissed then reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        renderPage(path);

        // Then: the prior saved selection remains, without a write.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });

    it('defers the report-field upgrade and allows retry after cancelling', () => {
        // Given: report fields requires upgrading this workspace.
        jest.mocked(isControlPolicy).mockReturnValue(false);
        renderPage('XeroMapTrackingCategoryConfigurationPage');

        // When: report fields is selected, then confirmed and retried.
        select(getScreen().data.findIndex((row) => row.value === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD));
        expect(Navigation.navigate).not.toHaveBeenCalled();
        save();
        save();

        // Then: both confirmations can reach Upgrade, without prematurely changing mappings.
        expect(Navigation.navigate).toHaveBeenCalledTimes(2);
        expect(actions.updateXeroMappings).not.toHaveBeenCalled();
        expect(enablePolicyReportFields).not.toHaveBeenCalled();
    });

    it('updates mapping and report-field availability together on Save', () => {
        // Given: no persisted tracking category uses report fields yet.
        renderPage('XeroMapTrackingCategoryConfigurationPage');

        // When: report fields is staged then confirmed.
        select(getScreen().data.findIndex((row) => row.value === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD));
        expect(enablePolicyReportFields).not.toHaveBeenCalled();
        save();

        // Then: the old mapping and category-specific new mapping are preserved.
        expect(actions.updateXeroMappings).toHaveBeenCalledWith('1', {[TRACKING_CATEGORY_KEY]: 'REPORT_FIELD'}, {[TRACKING_CATEGORY_KEY]: 'TAG'});
        expect(enablePolicyReportFields).toHaveBeenCalledWith('1', true);
    });

    it('clears a supplier using the empty-string value', () => {
        // Given: a saved default supplier and an explicit None row.
        renderPage('export/DynamicXeroNonReimbursableDefaultContactSelectPage');

        // When: None is saved.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();

        // Then: clearing is a real write with its original rollback value.
        expect(updateManyPolicyConnectionConfigs).toHaveBeenCalledWith('1', CONST.POLICY.CONNECTIONS.NAME.XERO, {defaultVendor: ''}, {defaultVendor: '1'});
    });

    it('preserves the tenant-switch guard when confirming a supplier', () => {
        // Given: matching became unavailable while old supplier options still exist.
        jest.mocked(isXeroVendorMatchingActive).mockReturnValue(false);
        renderPage('export/DynamicXeroNonReimbursableDefaultContactSelectPage');

        // When: an old option is staged and confirmation is attempted.
        select(getScreen().data.findIndex((row) => row.value === '2'));
        save();

        // Then: the page remains blocked and no stale-tenant supplier is written.
        expect(getScreen().shouldBeBlocked).toBe(true);
        expect(updateManyPolicyConnectionConfigs).not.toHaveBeenCalled();
    });

    it('does not latch an incomplete bill-status save while config is loading', () => {
        // Given: bill status has not loaded, even though option rows are available.
        const value = structuredClone(policy);
        const config = value.connections?.xero?.config;
        if (!config?.export) {
            throw new Error('Expected Xero config');
        }
        config.export.billStatus = createMock<typeof config.export.billStatus>({});
        const page = renderPage('export/DynamicXeroPurchaseBillStatusSelectorPage', value);

        // When: confirmation is attempted without its prerequisite, then config arrives.
        select(1);
        save();
        expect(actions.updateXeroExportBillStatus).not.toHaveBeenCalled();
        const Page = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/xero/export/DynamicXeroPurchaseBillStatusSelectorPage').default;
        page.rerender(<Page policy={policy} />);
        save();

        // Then: a complete status update retains the saved object's fields.
        expect(actions.updateXeroExportBillStatus).toHaveBeenCalledWith(
            '1',
            {...policy.connections?.xero?.config.export?.billStatus, purchase: getScreen().data[1].value},
            policy.connections?.xero?.config.export?.billStatus,
        );
    });

    it('selects the saved organization and keeps Save disabled when the route has no organization ID', () => {
        // Given: the saved organization is '1' and the route params carry no organizationID.
        const Page = require<{
            default: ComponentType<{policy: Policy; route: {params: Record<string, string>}}>;
        }>('@pages/workspace/accounting/xero/XeroOrganizationConfigurationPage').default;
        render(
            <Page
                policy={policy}
                route={{params: {}}}
            />,
        );

        // Then: the saved organization is selected and Save is disabled.
        expect(getScreen().data.map((row) => row.isSelected)).toEqual([true, false]);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);

        // When: the saved organization is picked again.
        select(0);

        // Then: Save stays disabled because nothing changed.
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
});
