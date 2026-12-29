import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateCampfireSettlementStreamBankAccount, updateCampfireSettlementStreamCardAccount} from '@libs/actions/connections/Campfire';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {ExpensifyCardSettings, Policy} from '@src/types/onyx';
import type {SettlementStream} from '@src/types/onyx/Policy';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

type PageProps = {policy: Policy; route: {name: string; params: {policyID: string; currency: string; setting: string}}};

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);

const SettlementStreamAccountPage = require<{default: ComponentType<PageProps>}>('@pages/workspace/accounting/common/SettlementStreamAccountPage').default;

const POLICY_ID = '1';
const GBP_BANK_ACCOUNT = {
    id: '1010',
    name: 'GBP Checking',
    accountType: CONST.CAMPFIRE_ACCOUNT_TYPE.ASSET,
    accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK,
    currency: CONST.CURRENCY.GBP,
    isActive: true,
};
const GBP_CARD_ACCOUNT = {
    id: '2010',
    name: 'Expensify Card GBP',
    accountType: CONST.CAMPFIRE_ACCOUNT_TYPE.ASSET,
    accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK,
    currency: CONST.CURRENCY.GBP,
    isActive: true,
};
const USD_BANK_ACCOUNT = {
    id: '3010',
    name: 'USD Checking',
    accountType: CONST.CAMPFIRE_ACCOUNT_TYPE.ASSET,
    accountSubtype: CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK,
    currency: CONST.CURRENCY.USD,
    isActive: true,
};

let mockCardSettings: Record<string, ExpensifyCardSettings> = {};

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));

jest.mock('@hooks/useExpensifyCardFeeds', () => ({
    __esModule: true,
    default: () => mockCardSettings,
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({Telescope: 1}),
}));

jest.mock('@hooks/useSelectionListSearch', () => ({
    __esModule: true,
    default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}, pinnedValues: []}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn()},
}));

jest.mock('@libs/actions/connections/Campfire', () => ({
    updateCampfireSettlementStreamBankAccount: jest.fn(),
    updateCampfireSettlementStreamCardAccount: jest.fn(),
    clearCampfireErrorField: jest.fn(),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: jest.fn(() => false)},
}));

function buildPolicy(stream: SettlementStream = {}): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        areExpensifyCardsEnabled: true,
        connections: {
            campfire: {
                config: {sync: {settlementStreams: {[CONST.ACCOUNTING_SETTLEMENT_STREAM.GBP]: stream}}},
                data: {accounts: [GBP_BANK_ACCOUNT, GBP_CARD_ACCOUNT, USD_BANK_ACCOUNT]},
            },
        },
    });
}

function renderPicker(currency: string, setting: string, stream?: SettlementStream) {
    render(
        <SettlementStreamAccountPage
            policy={buildPolicy(stream)}
            route={{name: SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT, params: {policyID: POLICY_ID, currency, setting}}}
        />,
    );
    const selectionScreenProps = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!selectionScreenProps) {
        throw new Error('Expected SelectionScreen to render');
    }
    return selectionScreenProps;
}

function getOption(selectionScreenProps: ReturnType<typeof renderPicker>, accountID: string) {
    const option = selectionScreenProps.data.find((item) => item.keyForList === accountID);
    if (!option) {
        throw new Error('Expected the account to be listed');
    }
    return option;
}

describe('CampfireSettlementStreamAccountPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCardSettings = {feed: createMock<ExpensifyCardSettings>({[CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}})};
    });

    it('saves the picked account as the bank account of the stream in the URL', () => {
        // Given the GBP bank account picker of a stream that already uses the GBP card account
        const selectionScreenProps = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, {cardAccountID: GBP_CARD_ACCOUNT.id});

        // Then only the other GBP account is listed, because the two sides of a stream need different accounts in its currency
        expect(selectionScreenProps.shouldBeBlocked).toBe(false);
        expect(selectionScreenProps.data.map((item) => item.keyForList)).toEqual([GBP_BANK_ACCOUNT.id]);

        // When the admin picks it
        act(() => selectionScreenProps.onSelectRow(getOption(selectionScreenProps, GBP_BANK_ACCOUNT.id)));
        expect(updateCampfireSettlementStreamBankAccount).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionScreen).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then it is saved as the GBP stream's bank account, not its card account, and the admin returns to the advanced page
        expect(updateCampfireSettlementStreamBankAccount).toHaveBeenCalledWith(POLICY_ID, CONST.ACCOUNTING_SETTLEMENT_STREAM.GBP, GBP_BANK_ACCOUNT.id, undefined);
        expect(updateCampfireSettlementStreamCardAccount).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_CAMPFIRE_ADVANCED.getRoute(POLICY_ID));
    });

    it('saves the picked account as the card account when the URL names the card account', () => {
        // Given the GBP card account picker of a stream that already has a card account
        const selectionScreenProps = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, {cardAccountID: GBP_CARD_ACCOUNT.id});

        // When the admin picks a different account
        act(() => selectionScreenProps.onSelectRow(getOption(selectionScreenProps, GBP_BANK_ACCOUNT.id)));
        expect(updateCampfireSettlementStreamCardAccount).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionScreen).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then it replaces the card account, with the old one passed along for rollback
        expect(updateCampfireSettlementStreamCardAccount).toHaveBeenCalledWith(POLICY_ID, CONST.ACCOUNTING_SETTLEMENT_STREAM.GBP, GBP_BANK_ACCOUNT.id, GBP_CARD_ACCOUNT.id);
        expect(updateCampfireSettlementStreamBankAccount).not.toHaveBeenCalled();
    });

    it('lets admins correct reversed accounts only while syncing is off', () => {
        // Given the only two eligible GBP accounts are assigned to the wrong sides of a disabled stream
        const stream = {bankAccountID: GBP_CARD_ACCOUNT.id, cardAccountID: GBP_BANK_ACCOUNT.id, enabled: false};
        const bankPicker = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, stream);

        // When the admin clears the settlement bank account
        act(() => bankPicker.onSelectRow(getOption(bankPicker, '')));
        expect(updateCampfireSettlementStreamBankAccount).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionScreen).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then the picker saves an empty ID and the released account is available for the card
        expect(updateCampfireSettlementStreamBankAccount).toHaveBeenCalledWith(POLICY_ID, CONST.ACCOUNTING_SETTLEMENT_STREAM.GBP, '', GBP_CARD_ACCOUNT.id);
        const cardPicker = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, {...stream, bankAccountID: ''});
        expect(cardPicker.data.some((item) => item.keyForList === GBP_CARD_ACCOUNT.id)).toBe(true);

        // When the admin opens the picker while syncing is on
        const enabledPicker = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, {...stream, enabled: true});

        // Then clearing is unavailable because a live stream needs both accounts
        expect(enabledPicker.data.some((item) => item.keyForList === '')).toBe(false);
    });

    it('blocks a link to a currency or setting that is not part of a settlement stream', () => {
        // Given the currency and the setting come from the URL

        // When the page opens with a currency that has no stream, and with a setting that is not an account
        const unknownCurrencyProps = renderPicker(CONST.CURRENCY.USD, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID);
        const unknownSettingProps = renderPicker(CONST.CURRENCY.GBP, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.ENABLED);

        // Then both show the not found page with nothing to pick, so an edited link can't write an unexpected setting
        expect(unknownCurrencyProps).toEqual(expect.objectContaining({shouldBeBlocked: true, data: []}));
        expect(unknownSettingProps).toEqual(expect.objectContaining({shouldBeBlocked: true, data: []}));
    });

    it('blocks the picker of a stream the workspace cannot set up', () => {
        // Given a workspace whose UK/EU cards settle in GBP, so the advanced page shows no EUR section

        // When a link opens the EUR bank account picker
        const selectionScreenProps = renderPicker(CONST.CURRENCY.EUR, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID);

        // Then it is blocked, the same way the advanced page hides the EUR section
        expect(selectionScreenProps.shouldBeBlocked).toBe(true);
    });
});
