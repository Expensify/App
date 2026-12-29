import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateDigitsCardProgramAccount} from '@libs/actions/connections/Digits';

import DigitsCardProgramAccountSelectorPage from '@pages/workspace/accounting/digits/export/DigitsCardProgramAccountSelectorPage';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {DigitsAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = '1';
const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_ID = 9001;
const FEED_WITH_DOMAIN_ID = `${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}` as const;
const CARD_ID = 2002;
const CARD_ACCOUNT: DigitsAccount = {id: 'card-1', name: 'Company Visa', type: 'Liabilities', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: true};
const BANK_ACCOUNT: DigitsAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Assets', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS, isActive: false};

let mockPolicy = createMock<Policy>({});
const mockCardFeeds = {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_ID})};
const mockCardLists = {
    [FEED_WITH_DOMAIN_ID]: {[String(CARD_ID)]: createMock<Card>({cardID: CARD_ID, bank: FEED, fundID: String(DOMAIN_ID), state: CONST.EXPENSIFY_CARD.STATE.OPEN})},
};

type DigitsCardProgramAccountSelectorPageProps = React.ComponentProps<typeof DigitsCardProgramAccountSelectorPage>;

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => (props: Record<string, unknown>) => (
    <WrappedComponent
        // eslint-disable-next-line react/jsx-props-no-spreading -- The mock forwards the route the test renders the page with
        {...props}
        policy={mockPolicy}
    />
));
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useCardsLists', () => jest.fn(() => [mockCardLists]));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: jest.fn(() => ({Telescope: 'Telescope'})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@libs/actions/connections/Digits', () => ({
    clearDigitsErrorField: jest.fn(),
    updateDigitsCardProgramAccount: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

function renderPage(cardProgramAccounts?: Record<string, string>) {
    mockPolicy = createMock<Policy>({id: POLICY_ID, connections: {digits: {config: {export: {cardProgramAccounts}}, data: {accounts: [CARD_ACCOUNT, BANK_ACCOUNT]}}}});
    render(<DigitsCardProgramAccountSelectorPage {...createMock<DigitsCardProgramAccountSelectorPageProps>({route: {params: {policyID: POLICY_ID, feed: FEED_WITH_DOMAIN_ID}}})} />);
}

function saveSelection() {
    expect(updateDigitsCardProgramAccount).not.toHaveBeenCalled();
    act(() => jest.mocked(SelectionScreen).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
}

describe('DigitsCardProgramAccountSelectorPage', () => {
    const mockedSelectionScreen = jest.mocked(SelectionScreen);

    beforeEach(() => {
        mockedSelectionScreen.mockClear();
        jest.mocked(updateDigitsCardProgramAccount).mockClear();
    });

    it('selects the account the exporter falls back to for a feed without its own account', () => {
        // Given a feed without its own account, in a workspace with no company card account saved
        // When the picker renders
        renderPage();

        // Then the first active credit card account is marked as the default and selected, because the exporter uses it
        // for this feed, and the inactive bank account can still be picked
        const props = mockedSelectionScreen.mock.lastCall?.[0];
        expect(props?.data?.map((item) => item.text)).toEqual([`common.default - ${CARD_ACCOUNT.name}`, BANK_ACCOUNT.name]);
        expect(props?.data?.filter((item) => item.isSelected).map((item) => item.keyForList)).toEqual([CARD_ACCOUNT.id]);
    });

    it("saves the picked account as the feed's own account", () => {
        // Given a feed without its own account
        renderPage();

        // When the admin picks the bank account
        const bankRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === BANK_ACCOUNT.id);
        if (bankRow) {
            act(() => mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(bankRow));
        }

        // Then that account is saved for the feed
        saveSelection();
        expect(updateDigitsCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, BANK_ACCOUNT.id, undefined);
    });

    it("clears the feed's own account when the admin picks the default", () => {
        // Given a feed that exports to its own account
        renderPage({[FEED]: BANK_ACCOUNT.id});

        // When the admin picks the default account
        const defaultRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === CARD_ACCOUNT.id);
        if (defaultRow) {
            act(() => mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(defaultRow));
        }

        // Then the feed's own account is cleared rather than saved, so the feed follows the company card account if it changes later
        saveSelection();
        expect(updateDigitsCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, '', BANK_ACCOUNT.id);
    });

    it("clears the feed's own account when it's the same account as the default", () => {
        // Given a feed whose own account was later made the company card account too, so the shown and default accounts match
        renderPage({[FEED]: CARD_ACCOUNT.id});

        // When the admin picks the default account
        const defaultRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === CARD_ACCOUNT.id);
        if (defaultRow) {
            act(() => mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(defaultRow));
        }

        // Then the feed's own account is still cleared, so the feed doesn't stay on that account when the company card account changes again
        saveSelection();
        expect(updateDigitsCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, '', CARD_ACCOUNT.id);
    });

    it('saves nothing when the admin picks the account the feed already uses', () => {
        // Given a feed that exports to its own account
        renderPage({[FEED]: BANK_ACCOUNT.id});

        // When the admin picks that same account again
        const bankRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === BANK_ACCOUNT.id);
        if (bankRow) {
            act(() => mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(bankRow));
        }

        // Then no update is sent, because nothing changed
        expect(updateDigitsCardProgramAccount).not.toHaveBeenCalled();
    });
});
