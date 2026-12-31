import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/DualEntry';
import Navigation from '@libs/Navigation/Navigation';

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
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [undefined]}));
jest.mock('@hooks/useTravelBillingFundID', () => ({__esModule: true, default: () => '1'}));
jest.mock('@libs/CardFeedUtils', () => ({findMatchingCards: () => [{}]}));
jest.mock('@libs/CardUtils', () => ({getCustomOrFormattedFeedName: () => 'Feed', getCardSettings: () => ({})}));
jest.mock('@libs/AccountingSettlementStreamUtils', () => ({hasUSExpensifyCardProgram: () => true}));
jest.mock('@libs/TravelBillingUtils', () => ({getTravelBillingCardSettingsKey: () => 'cardSettings_1', getIsTravelBillingEnabled: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/DualEntry', () => ({
    clearDualEntryErrorField: jest.fn(),
    updateDualEntrySubsidiary: jest.fn(),
    updateDualEntryExportDate: jest.fn(),
    updateDualEntryExporter: jest.fn(),
    updateDualEntryDefaultVendor: jest.fn(),
    updateDualEntryCreditCardAccount: jest.fn(),
    updateDualEntryCardProgramAccount: jest.fn(),
    updateDualEntryAccountingMethod: jest.fn(),
    updateDualEntryBillPaymentAccount: jest.fn(),
    updateDualEntrySettlementsAccount: jest.fn(),
    updateDualEntryTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getDualEntryVendors: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
    sortVendors: (vendors: unknown[]) => vendors,
}));

function buildPolicy() {
    return createMock<Policy>({
        id: '1',
        owner: 'owner@example.com',
        connections: {
            dualEntry: {
                config: {
                    subsidiaryID: '1',
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '1', defaultVendorID: '1', cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2'}},
                    sync: {billPaymentAccountID: '1', settlementsBankAccountID: '1', travelInvoicingSettlementsBankAccountID: '1'},
                },
                data: {
                    companies: [
                        {id: '1', name: 'First'},
                        {id: '2', name: 'Second'},
                    ],
                    accounts: [
                        {id: '1', number: '100', name: 'First', isActive: true, accountType: CONST.DUALENTRY_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: '2', number: '200', name: 'Second', isActive: true, accountType: CONST.DUALENTRY_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: 'inactive', name: 'Unavailable', isActive: false, accountType: CONST.DUALENTRY_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                    ],
                },
            },
        },
    });
}
const CASES = [
    ['DualEntrySubsidiarySelector', actions.updateDualEntrySubsidiary],
    ['export/DualEntryVendorBillDatePage', actions.updateDualEntryExportDate],
    ['export/DualEntryPreferredExporterPage', actions.updateDualEntryExporter],
    ['export/DualEntryDefaultCompanyCardVendorPage', actions.updateDualEntryDefaultVendor],
    ['export/DualEntryCompanyCardAccountPage', actions.updateDualEntryCreditCardAccount],
    ['export/DualEntryCardProgramAccountSelectorPage', actions.updateDualEntryCardProgramAccount],
    ['advanced/DualEntryExportMethodPage', actions.updateDualEntryAccountingMethod],
    ['advanced/DualEntryBillPaymentAccountPage', actions.updateDualEntryBillPaymentAccount],
    ['advanced/DualEntryExpensifyCardSettlementAccountPage', actions.updateDualEntrySettlementsAccount],
    ['advanced/DualEntryTravelBillingSettlementAccountPage', actions.updateDualEntryTravelBillingSettlementsAccount],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy()) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {feed: string}}}>}>(`@pages/workspace/accounting/dualentry/${path}`).default;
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
describe('DualEntry settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each(CASES)('%s stages repeatable choices and saves once', (path, action) => {
        // Given: the saved selection or effective default.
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
        // Then: only Save calls the original updater and navigation once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards staged changes on Back', (path, action) => {
        // Given: an unsaved choice.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no write occurred and the saved choice remains selected.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('clears the card-program override when the workspace default is confirmed', () => {
        // Given: the feed overrides the workspace account.
        open('export/DualEntryCardProgramAccountSelectorPage');
        // When: the workspace default is selected and saved.
        select(getScreen().data.findIndex((row) => row.value === '1'));
        save();
        // Then: the action receives the actual feed key and an empty override, not a bank number.
        expect(actions.updateDualEntryCardProgramAccount).toHaveBeenCalledWith('1', CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, '', '2');
    });
    it('preserves account IDs and eligibility when choosing a bill-payment account', () => {
        // Given: eligible and inactive synced accounts.
        open('advanced/DualEntryBillPaymentAccountPage');
        expect(getScreen().data.map((row) => row.value)).toEqual(['1', '2']);
        // When: another account is confirmed.
        select(1);
        save();
        // Then: the ID, not number/name, is persisted with the previous ID.
        expect(actions.updateDualEntryBillPaymentAccount).toHaveBeenCalledWith('1', '2', '1');
    });
    it('preserves explicit vendor clearing behind Save', () => {
        // Given: a configured vendor.
        open('export/DualEntryDefaultCompanyCardVendorPage');
        // When: None is staged and confirmed.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();
        // Then: empty string retains its clearing meaning.
        expect(actions.updateDualEntryDefaultVendor).toHaveBeenCalledWith('1', '', '1');
    });
});
