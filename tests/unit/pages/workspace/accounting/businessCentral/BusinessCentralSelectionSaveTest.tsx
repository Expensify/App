import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/BusinessCentral';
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
jest.mock('@libs/CardFeedUtils', () => ({findMatchingCards: () => [{}]}));
jest.mock('@libs/CardUtils', () => ({getCardSettings: () => undefined, getCustomOrFormattedFeedName: () => 'Feed', isExpensifyCardFullySetUp: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/BusinessCentral', () => ({
    clearBusinessCentralErrorField: jest.fn(),
    updateBusinessCentralCompany: jest.fn(),
    updateBusinessCentralReimbursableExpensesExportDestination: jest.fn(),
    updateBusinessCentralNonReimbursableExpensesExportDestination: jest.fn(),
    updateBusinessCentralReimbursableAccount: jest.fn(),
    updateBusinessCentralNonReimbursableAccount: jest.fn(),
    updateBusinessCentralExportDate: jest.fn(),
    updateBusinessCentralExporter: jest.fn(),
    updateBusinessCentralDefaultVendor: jest.fn(),
    updateBusinessCentralPaymentMethod: jest.fn(),
    updateBusinessCentralCardProgramAccount: jest.fn(),
    updateBusinessCentralAccountingMethod: jest.fn(),
    updateBusinessCentralPostingMode: jest.fn(),
    updateBusinessCentralSettlementsBankAccount: jest.fn(),
    updateBusinessCentralReimbursementBankAccount: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    sortVendors: (vendors: unknown[]) => vendors,
}));

function buildPolicy() {
    return createMock<Policy>({
        id: '1',
        owner: 'owner@example.com',
        connections: {
            businessCentral: {
                config: {
                    companyID: '1',
                    autoSync: {enabled: true},
                    export: {
                        reimbursableAccount: '1',
                        nonReimbursableAccount: '1',
                        nonReimbursable: CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY,
                        defaultVendorID: '1',
                        paymentMethodCode: 'PAY1',
                        cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2'},
                    },
                    sync: {settlementsBankAccountID: '1', reimbursementBankAccountID: '1', syncExpensifyCardSettlements: true},
                },
                data: {
                    companies: [
                        {id: '1', displayName: 'First'},
                        {id: '2', displayName: 'Second'},
                    ],
                    bankAccounts: [
                        {id: '1', number: '100', name: 'First'},
                        {id: '2', number: '200', name: 'Second'},
                        {id: '3', number: '300', name: 'Third'},
                    ],
                    vendors: [
                        {id: '1', name: 'First'},
                        {id: '2', name: 'Second'},
                    ],
                    paymentMethods: [
                        {code: 'PAY1', displayName: 'First'},
                        {code: 'PAY2', displayName: 'Second'},
                    ],
                },
            },
        },
    });
}
const CASES = [
    ['BusinessCentralCompanySelector', actions.updateBusinessCentralCompany, ''],
    ['export/BusinessCentralReimbursableExpensesExportDestinationSelectPage', actions.updateBusinessCentralReimbursableExpensesExportDestination, ''],
    ['export/BusinessCentralNonReimbursableExpensesExportDestinationSelectPage', actions.updateBusinessCentralNonReimbursableExpensesExportDestination, ''],
    ['export/BusinessCentralReimbursableAccountSelectPage', actions.updateBusinessCentralReimbursableAccount, ''],
    ['export/BusinessCentralCompanyCardAccountSelectPage', actions.updateBusinessCentralNonReimbursableAccount, ''],
    ['export/BusinessCentralExportDateSelectPage', actions.updateBusinessCentralExportDate, ''],
    ['export/BusinessCentralPreferredExporterSelectPage', actions.updateBusinessCentralExporter, ''],
    ['export/BusinessCentralDefaultVendorSelectPage', actions.updateBusinessCentralDefaultVendor, ''],
    ['export/BusinessCentralPaymentMethodSelectPage', actions.updateBusinessCentralPaymentMethod, ''],
    ['export/BusinessCentralCardProgramAccountSelectorPage', actions.updateBusinessCentralCardProgramAccount, ''],
    ['advanced/BusinessCentralAccountingMethodSelectPage', actions.updateBusinessCentralAccountingMethod, ''],
    ['advanced/BusinessCentralPostingModeSelectPage', actions.updateBusinessCentralPostingMode, ''],
    ['advanced/BusinessCentralBankAccountSelectPage', actions.updateBusinessCentralSettlementsBankAccount, CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID],
    ['advanced/BusinessCentralBankAccountSelectPage', actions.updateBusinessCentralReimbursementBankAccount, CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string, policy = buildPolicy(), settingName = '') {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {settingName: string; feed: string}}}>}>(`@pages/workspace/accounting/businessCentral/${path}`).default;
    return render(
        <Page
            policy={policy}
            route={{params: {settingName, feed: 'routeFeed'}}}
        />,
    );
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
describe('Business Central settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each(CASES)('%s stages choices and writes once on Save (%s)', (path, action, settingName) => {
        // Given: the saved selection or effective displayed default.
        open(path, buildPolicy(), settingName);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: choices change, return to the saved selection, and are confirmed.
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
        // Then: only the confirmed change invokes the existing action/navigation.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards unsaved choices on Back (%s)', (path, action, settingName) => {
        // Given: a changed draft.
        const page = open(path, buildPolicy(), settingName);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the picker and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path, buildPolicy(), settingName);
        // Then: no update occurred and the saved choice is restored.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('clears the feed override instead of persisting an explicit workspace-default account', () => {
        // Given: a feed has its own account 2 while the workspace uses account 1.
        open('export/BusinessCentralCardProgramAccountSelectorPage');
        // When: the default account is staged and saved.
        select(getScreen().data.findIndex((row) => row.value === '1'));
        save();
        // Then: the original feed key and old override are preserved and the new override is cleared.
        expect(actions.updateBusinessCentralCardProgramAccount).toHaveBeenCalledWith('1', CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, '', '2');
    });
    it('keeps an optional payment-method draft saveable when search hides it', () => {
        // Given: another payment method is staged.
        jest.useFakeTimers();
        open('export/BusinessCentralPaymentMethodSelectPage');
        select(getScreen().data.findIndex((row) => row.value === 'PAY2'));
        // When: a search hides every payment method.
        act(() => {
            getScreen().textInputOptions?.onChangeText?.('not found');
        });
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME);
        });
        expect(getScreen().data.some((row) => row.value === 'PAY2')).toBe(false);
        save();
        // Then: the full original dataset supplies the staged code to the action, not its display name.
        expect(actions.updateBusinessCentralPaymentMethod).toHaveBeenCalledWith('1', 'PAY2', 'PAY1');
        jest.useRealTimers();
    });
    it('clears an optional payment method with an explicit empty-string selection', () => {
        // Given: a saved payment method.
        open('export/BusinessCentralPaymentMethodSelectPage');
        // When: None is staged and saved.
        select(getScreen().data.findIndex((row) => row.value === ''));
        save();
        // Then: the clear value and raw old code reach the existing updater.
        expect(actions.updateBusinessCentralPaymentMethod).toHaveBeenCalledWith('1', '', 'PAY1');
    });
});
