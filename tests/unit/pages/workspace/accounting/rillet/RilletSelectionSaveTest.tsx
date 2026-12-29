import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/Rillet';
import Navigation from '@libs/Navigation/Navigation';
import {shouldShowReimbursableExportDestinationAccountError} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@hooks/useCardFeeds', () => ({__esModule: true, default: () => [{routeFeed: {feed: 'vcf'}}]}));
jest.mock('@hooks/useCardsLists', () => ({__esModule: true, default: () => [{}]}));
jest.mock('@hooks/useExpensifyCardFeeds', () => ({__esModule: true, default: () => ({feed: {}})}));
jest.mock('@libs/CardFeedUtils', () => ({findMatchingCards: () => [{}]}));
jest.mock('@libs/CardUtils', () => ({getCustomOrFormattedFeedName: () => 'Feed'}));
jest.mock('@libs/AccountingSettlementStreamUtils', () => ({hasUSExpensifyCardProgram: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/Rillet', () => ({
    clearRilletErrorField: jest.fn(),
    updateRilletSubsidiary: jest.fn(),
    updateRilletExporter: jest.fn(),
    updateRilletReimbursableExpensesExportDestination: jest.fn(),
    updateRilletReimbursementAccount: jest.fn(),
    updateRilletExportDate: jest.fn(),
    updateRilletDefaultVendor: jest.fn(),
    updateRilletCreditCardAccount: jest.fn(),
    updateRilletCardProgramAccount: jest.fn(),
    updateRilletAccountingMethod: jest.fn(),
    updateRilletBillPaymentAccount: jest.fn(),
    updateRilletSettlementsAccount: jest.fn(),
    updateRilletTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    sortVendors: (vendors: unknown[]) => vendors,
    shouldShowReimbursableExportDestinationAccountError: jest.fn(() => false),
}));

function buildPolicy() {
    return createMock<Policy>({
        id: '1',
        owner: 'owner@example.com',
        connections: {
            rillet: {
                config: {
                    subsidiaryID: '1',
                    autoSync: {enabled: true},
                    export: {
                        reimbursable: CONST.RILLET_EXPORT_REIMBURSABLE.REIMBURSEMENT,
                        reimbursementAccountCode: 'R1',
                        creditCardAccountCode: 'C1',
                        defaultVendorID: '1',
                        cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'C2'},
                    },
                    sync: {billPaymentAccountCode: 'A1', settlementsBankAccountID: 'B1', travelInvoicingSettlementsBankAccountID: 'B1'},
                },
                data: {
                    subsidiaries: [
                        {id: '1', tradeName: 'First'},
                        {id: '2', tradeName: 'Second'},
                    ],
                    vendors: [
                        {id: '1', name: 'First'},
                        {id: '2', name: 'Second'},
                    ],
                    bankAccounts: [
                        {id: 'B1', accountCode: 'A1', name: 'First', status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                        {id: 'B2', accountCode: 'A2', name: 'Second', status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                    ],
                    accounts: [
                        {
                            code: 'C1',
                            name: 'First card',
                            type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY,
                            subtype: CONST.RILLET_ACCOUNT_SUBTYPE.CREDIT_CARD,
                            status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                        },
                        {
                            code: 'C2',
                            name: 'Second card',
                            type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY,
                            subtype: CONST.RILLET_ACCOUNT_SUBTYPE.CREDIT_CARD,
                            status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
                        },
                        {code: 'R1', name: 'First reimbursement', type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY, subtype: 'Accrued expenses', status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                        {code: 'R2', name: 'Second reimbursement', type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY, subtype: 'Accrued expenses', status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                        {code: 'A1', name: 'First asset', type: CONST.RILLET_ACCOUNT_TYPE.ASSET, status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                        {code: 'A2', name: 'Second asset', type: CONST.RILLET_ACCOUNT_TYPE.ASSET, status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE},
                    ],
                },
            },
        },
    });
}
const CASES = [
    ['RilletSubsidiarySelector', actions.updateRilletSubsidiary],
    ['export/RilletPreferredExporterPage', actions.updateRilletExporter],
    ['export/RilletReimbursablePage', actions.updateRilletReimbursableExpensesExportDestination],
    ['export/RilletReimbursementAccountPage', actions.updateRilletReimbursementAccount],
    ['export/RilletGLImpactDatePage', actions.updateRilletExportDate],
    ['export/RilletDefaultCompanyCardVendorPage', actions.updateRilletDefaultVendor],
    ['export/RilletCompanyCardAccountPage', actions.updateRilletCreditCardAccount],
    ['export/RilletCardProgramAccountSelector', actions.updateRilletCardProgramAccount],
    ['advanced/RilletExportMethodPage', actions.updateRilletAccountingMethod],
    ['advanced/RilletACHPaymentAccountPage', actions.updateRilletBillPaymentAccount],
    ['advanced/RilletExpensifyCardSettlementAccountPage', actions.updateRilletSettlementsAccount],
    ['advanced/RilletTravelBillingSettlementAccountPage', actions.updateRilletTravelBillingSettlementsAccount],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy()) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {feed: string}}}>}>(`@pages/workspace/accounting/rillet/${path}`).default;
    return render(
        <Page
            policy={policy}
            route={{params: {feed: 'routeFeed'}}}
        />,
    );
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
describe('Rillet settings Save', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(shouldShowReimbursableExportDestinationAccountError).mockReturnValue(false);
    });
    it.each(CASES)('%s stages choices and saves once', (path, action) => {
        // Given: the saved setting or displayed default.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: choices change before being confirmed.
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
        // Then: only Save invokes the original action and return route, once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards the draft on Back', (path, action) => {
        // Given: a staged selection.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no mutation occurred and the original selection is restored.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('clears the feed override when saving the workspace-default account code', () => {
        // Given: an existing per-feed account override.
        open('export/RilletCardProgramAccountSelector');
        // When: the workspace default is explicitly saved.
        select(getScreen().data.findIndex((row) => row.value === 'C1'));
        save();
        // Then: the action receives a clear value, the actual feed key and previous code.
        expect(actions.updateRilletCardProgramAccount).toHaveBeenCalledWith('1', CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, '', 'C2');
    });
    it('keeps required-account feedback while allowing a valid reimbursement account to resolve it', () => {
        // Given: reimbursement export requires an account that is not yet configured.
        const policy = buildPolicy();
        const config = policy.connections?.rillet?.config.export;
        if (!config) {
            throw new Error('Expected Rillet export config');
        }
        config.reimbursementAccountCode = '';
        jest.mocked(shouldShowReimbursableExportDestinationAccountError).mockReturnValue(true);
        open('export/RilletReimbursementAccountPage', policy);
        expect(getScreen().errors).toBeTruthy();
        expect(getScreen().onClose).toBeUndefined();
        expect(getScreen().data.map((row) => row.value)).toEqual(['R1', 'R2']);
        // When: a valid liability account is staged then saved.
        select(1);
        expect(actions.updateRilletReimbursementAccount).not.toHaveBeenCalled();
        save();
        // Then: the code is persisted, rather than blocking Save on the old configuration error.
        expect(actions.updateRilletReimbursementAccount).toHaveBeenCalledWith('1', 'R2', '');
    });
    it('preserves empty-string vendor clearing on Save', () => {
        // Given: a saved default vendor.
        open('export/RilletDefaultCompanyCardVendorPage');
        // When: None is staged and confirmed.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();
        // Then: the action receives the clear value and original vendor ID.
        expect(actions.updateRilletDefaultVendor).toHaveBeenCalledWith('1', '', '1');
    });
});
