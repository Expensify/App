import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as countActions from '@libs/actions/connections/Count';
import * as digitsActions from '@libs/actions/connections/Digits';
import * as odooActions from '@libs/actions/connections/Odoo';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from './createMock';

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
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [
        {email: 'owner@example.com', role: 'admin'},
        {email: 'second@example.com', role: 'admin'},
    ],
    getDigitsVendors: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
    getCountVendors: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
    sortVendors: (vendors: unknown[]) => vendors,
}));
jest.mock('@libs/actions/connections/Digits', () => ({
    clearDigitsErrorField: jest.fn(),
    updateDigitsExporter: jest.fn(),
    updateDigitsExportDate: jest.fn(),
    updateDigitsDefaultVendor: jest.fn(),
    updateDigitsCreditCardAccount: jest.fn(),
    updateDigitsCardProgramAccount: jest.fn(),
    updateDigitsAccountingMethod: jest.fn(),
    updateDigitsBillPaymentAccount: jest.fn(),
    updateDigitsSettlementsAccount: jest.fn(),
    updateDigitsTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountExporter: jest.fn(),
    updateCountExportDate: jest.fn(),
    updateCountDefaultVendor: jest.fn(),
    updateCountCreditCardAccount: jest.fn(),
    updateCountAccountingMethod: jest.fn(),
    updateCountBillPaymentAccount: jest.fn(),
    updateCountSettlementsAccount: jest.fn(),
    updateCountTravelBillingSettlementsAccount: jest.fn(),
}));
jest.mock('@libs/actions/connections/Odoo', () => ({
    clearOdooErrorField: jest.fn(),
    updateOdooSubsidiary: jest.fn(),
    updateOdooExporter: jest.fn(),
    updateOdooExportDate: jest.fn(),
    updateOdooDefaultVendor: jest.fn(),
    updateOdooCreditCardAccount: jest.fn(),
    updateOdooAccountingMethod: jest.fn(),
    updateOdooBillPaymentJournal: jest.fn(),
    updateOdooSettlementsJournal: jest.fn(),
    updateOdooTravelInvoicingSettlementsJournal: jest.fn(),
}));

function buildPolicy() {
    return createMock<Policy>({
        id: '1',
        owner: 'owner@example.com',
        connections: {
            digits: {
                config: {
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '3', defaultVendorID: '1', cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '4'}},
                    sync: {
                        billPaymentAccountID: '1',
                        settlementsBankAccountID: '1',
                        travelInvoicingSettlementsBankAccountID: '1',
                        syncExpensifyCardSettlements: true,
                        syncTravelInvoicingSettlements: true,
                    },
                },
                data: {
                    accounts: [
                        {id: '1', name: 'First bank', type: 'Assets', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS, isActive: true},
                        {id: '2', name: 'Second bank', type: 'Assets', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS, isActive: true},
                        {id: '3', name: 'First card', type: 'Liabilities', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: true},
                        {id: '4', name: 'Second card', type: 'Liabilities', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: true},
                    ],
                },
            },
            count: {
                config: {
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '1', defaultVendorID: '1'},
                    sync: {
                        billPaymentAccountID: '1',
                        settlementsBankAccountID: '1',
                        travelInvoicingSettlementsBankAccountID: '1',
                        syncExpensifyCardSettlements: true,
                        syncTravelInvoicingSettlements: true,
                    },
                },
                data: {
                    workspace: {currency: CONST.CURRENCY.USD},
                    accounts: [
                        {id: '1', name: 'First bank', subType: CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK, isActive: true, isPhysicalAccount: true, isPostable: true},
                        {id: '2', name: 'Second bank', subType: CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK, isActive: true, isPhysicalAccount: true, isPostable: true},
                    ],
                },
            },
            odoo: {
                config: {
                    subsidiaryID: '1',
                    autoSync: {enabled: true},
                    export: {creditCardAccountID: '1', defaultVendorID: '1'},
                    sync: {
                        billPaymentJournalID: '1',
                        settlementsJournalID: '1',
                        travelInvoicingSettlementsJournalID: '1',
                        syncExpensifyCardSettlements: true,
                        syncTravelInvoicingSettlements: true,
                    },
                },
                data: {
                    subsidiaries: [
                        {id: '1', name: 'First', currency: CONST.CURRENCY.USD},
                        {id: '2', name: 'Second', currency: CONST.CURRENCY.USD},
                    ],
                    vendors: [
                        {id: '1', displayName: 'First'},
                        {id: '2', displayName: 'Second'},
                    ],
                    accounts: [
                        {id: '1', displayName: 'First', type: CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH},
                        {id: '2', displayName: 'Second', type: CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH},
                    ],
                    journals: [
                        {id: '1', name: 'First', code: 'A', type: CONST.ODOO_JOURNAL_TYPE.BANK, currency: CONST.CURRENCY.USD},
                        {id: '2', name: 'Second', code: 'B', type: CONST.ODOO_JOURNAL_TYPE.BANK, currency: CONST.CURRENCY.USD},
                    ],
                },
            },
        },
    });
}
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy()) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {feed: string}}}>}>(`@pages/workspace/accounting/${path}`).default;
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
function verifyPages(cases: ReadonlyArray<readonly [string, unknown]>) {
    it.each(cases)('%s stages choices and saves once', (path, action) => {
        // Given: the persisted setting or effective displayed default.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: selection changes, is restored, then confirmed.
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
        // Then: the original update/navigation happens only once after Save.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(cases)('%s discards unsaved changes on Back', (path, action) => {
        // Given: a new option is staged.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: the picker closes and reopens.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: no mutation occurred and the saved state remains clean.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
}
export {digitsActions, countActions, odooActions, buildPolicy, getScreen, open, select, save, verifyPages};
