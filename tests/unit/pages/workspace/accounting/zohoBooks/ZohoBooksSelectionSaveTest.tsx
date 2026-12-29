import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/ZohoBooks';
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
jest.mock('@libs/CardUtils', () => ({getCustomOrFormattedFeedName: () => 'Feed', getCardSettings: () => ({}), isExpensifyCardFullySetUp: () => true}));
jest.mock('@libs/TravelBillingUtils', () => ({getTravelBillingCardSettingsKey: () => 'cardSettings_1', getIsTravelBillingEnabled: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/ZohoBooks', () => ({
    clearZohoBooksErrorField: jest.fn(),
    updateZohoBooksSubsidiary: jest.fn(),
    updateZohoBooksExporter: jest.fn(),
    updateZohoBooksExportDate: jest.fn(),
    updateZohoBooksDefaultVendor: jest.fn(),
    updateZohoBooksCreditCardAccount: jest.fn(),
    updateZohoBooksCardProgramAccount: jest.fn(),
    updateZohoBooksAccountingMethod: jest.fn(),
    updateZohoBooksBillPaymentAccount: jest.fn(),
    updateZohoBooksSettlementsAccount: jest.fn(),
    updateZohoBooksTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getZohoBooksVendors: () => [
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
            zohoBooks: {
                config: {
                    subsidiaryID: '1',
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '1', defaultVendorID: '1', cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2'}},
                    sync: {billPaymentAccountID: '1', settlementsBankAccountID: '1', travelInvoicingSettlementsBankAccountID: '1'},
                },
                data: {
                    organizations: [
                        {id: '1', name: 'First'},
                        {id: '2', name: 'Second'},
                        {id: 'blocked', name: 'Multi location', isMultiLocation: true},
                    ],
                    bankAccounts: [
                        {id: '1', name: 'First', isActive: true, accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: '2', name: 'Second', isActive: true, accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: 'inactive', name: 'Unavailable', isActive: false, accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK, currency: CONST.CURRENCY.USD},
                    ],
                },
            },
        },
    });
}
const CASES = [
    ['ZohoBooksOrganizationSelector', actions.updateZohoBooksSubsidiary],
    ['export/ZohoBooksPreferredExporterPage', actions.updateZohoBooksExporter],
    ['export/ZohoBooksVendorBillDatePage', actions.updateZohoBooksExportDate],
    ['export/ZohoBooksDefaultCompanyCardVendorPage', actions.updateZohoBooksDefaultVendor],
    ['export/ZohoBooksCompanyCardAccountPage', actions.updateZohoBooksCreditCardAccount],
    ['export/ZohoBooksCardProgramAccountSelectorPage', actions.updateZohoBooksCardProgramAccount],
    ['advanced/ZohoBooksExportMethodPage', actions.updateZohoBooksAccountingMethod],
    ['advanced/ZohoBooksBillPaymentAccountPage', actions.updateZohoBooksBillPaymentAccount],
    ['advanced/ZohoBooksExpensifyCardSettlementAccountPage', actions.updateZohoBooksSettlementsAccount],
    ['advanced/ZohoBooksTravelBillingSettlementAccountPage', actions.updateZohoBooksTravelBillingSettlementsAccount],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy()) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {feed: string}}}>}>(`@pages/workspace/accounting/zohoBooks/${path}`).default;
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
describe('Zoho Books settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each(CASES)('%s stages repeatable choices and saves once', (path, action) => {
        // Given: a saved selection or displayed default.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected && !row.isDisabled);
        // When: the choice changes, returns to the original, and is confirmed.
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
        // Then: only Save invokes the existing action and navigation, once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards its draft on Back', (path, action) => {
        // Given: an unsaved choice.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected && !row.isDisabled));
        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no write occurred and the saved value is restored.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('retains the multi-location organization restriction', () => {
        // Given: an unsupported organization remains visible but disabled.
        open('ZohoBooksOrganizationSelector');
        const index = getScreen().data.findIndex((row) => row.value === 'blocked');
        expect(getScreen().data[index].isDisabled).toBe(true);
        // When: selection/confirmation is attempted despite the disabled UI.
        select(index);
        save();
        // Then: the guard cannot be bypassed through the new Save callback.
        expect(actions.updateZohoBooksSubsidiary).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });
    it('preserves feed override clearing and the actual feed identity', () => {
        // Given: the feed has an override rather than inheriting the workspace account.
        open('export/ZohoBooksCardProgramAccountSelectorPage');
        // When: the workspace default is staged and saved.
        select(getScreen().data.findIndex((row) => row.value === '1'));
        save();
        // Then: an empty override is written with the previous ID, not the route feed key.
        expect(actions.updateZohoBooksCardProgramAccount).toHaveBeenCalledWith('1', CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, '', '2');
    });
    it('preserves empty-string vendor clearing', () => {
        // Given: a saved default vendor.
        open('export/ZohoBooksDefaultCompanyCardVendorPage');
        // When: None is staged then saved.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();
        // Then: the clear value and original ID are preserved.
        expect(actions.updateZohoBooksDefaultVendor).toHaveBeenCalledWith('1', '', '1');
    });
});
