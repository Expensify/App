import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/Campfire';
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
jest.mock('@libs/actions/connections/Campfire', () => ({
    clearCampfireErrorField: jest.fn(),
    updateCampfireSubsidiary: jest.fn(),
    updateCampfireExportDate: jest.fn(),
    updateCampfireExporter: jest.fn(),
    updateCampfireDefaultVendor: jest.fn(),
    updateCampfireCreditCardAccount: jest.fn(),
    updateCampfireCardProgramAccount: jest.fn(),
    updateCampfireAccountingMethod: jest.fn(),
    updateCampfireBillPaymentAccount: jest.fn(),
    updateCampfireSettlementsAccount: jest.fn(),
    updateCampfireTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getCampfireVendors: () => [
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
            campfire: {
                config: {
                    subsidiaryID: '1',
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '1', defaultVendorID: '1', cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2'}},
                    sync: {billPaymentAccountID: '1', settlementsBankAccountID: '1', travelInvoicingSettlementsBankAccountID: '1'},
                },
                data: {
                    subsidiaries: [
                        {id: '1', name: 'First'},
                        {id: '2', name: 'Second'},
                    ],
                    accounts: [
                        {id: '1', name: 'First', isActive: true, accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: '2', name: 'Second', isActive: true, accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: 'inactive', name: 'Unavailable', isActive: false, accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, currency: CONST.CURRENCY.USD},
                    ],
                },
            },
        },
    });
}
const CASES = [
    ['CampfireSubsidiarySelector', actions.updateCampfireSubsidiary],
    ['export/CampfireVendorBillDatePage', actions.updateCampfireExportDate],
    ['export/CampfirePreferredExporterPage', actions.updateCampfireExporter],
    ['export/CampfireDefaultCompanyCardVendorPage', actions.updateCampfireDefaultVendor],
    ['export/CampfireCompanyCardAccountPage', actions.updateCampfireCreditCardAccount],
    ['export/CampfireCardProgramAccountSelectorPage', actions.updateCampfireCardProgramAccount],
    ['advanced/CampfireExportMethodPage', actions.updateCampfireAccountingMethod],
    ['advanced/CampfireBillPaymentAccountPage', actions.updateCampfireBillPaymentAccount],
    ['advanced/CampfireExpensifyCardSettlementAccountPage', actions.updateCampfireSettlementsAccount],
    ['advanced/CampfireTravelBillingSettlementAccountPage', actions.updateCampfireTravelBillingSettlementsAccount],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy()) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {feed: string}}}>}>(`@pages/workspace/accounting/campfire/${path}`).default;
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
describe('Campfire settings Save', () => {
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
        // Then: only Save invokes the existing action and return route once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards unsaved choices on Back', (path, action) => {
        // Given: a staged change.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no update occurred and the saved value remains selected.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('clears the feed override when the workspace-default account is saved', () => {
        // Given: an explicit feed override.
        open('export/CampfireCardProgramAccountSelectorPage');
        // When: the workspace default is staged and saved.
        select(getScreen().data.findIndex((row) => row.value === '1'));
        save();
        // Then: the empty value, previous account and actual feed key are preserved.
        expect(actions.updateCampfireCardProgramAccount).toHaveBeenCalledWith('1', CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, '', '2');
    });
    it('preserves empty-string vendor clearing', () => {
        // Given: a configured default vendor.
        open('export/CampfireDefaultCompanyCardVendorPage');
        // When: None is staged and saved.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();
        // Then: the original clear payload reaches the existing action.
        expect(actions.updateCampfireDefaultVendor).toHaveBeenCalledWith('1', '', '1');
    });
});
