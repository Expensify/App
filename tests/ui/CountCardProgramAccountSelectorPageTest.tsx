import {render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateCountCardProgramAccount} from '@libs/actions/connections/Count';

import CountCardProgramAccountSelectorPage from '@pages/workspace/accounting/count/export/CountCardProgramAccountSelectorPage';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = '1';
const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_ID = 9001;
const FEED_WITH_DOMAIN_ID = `${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}` as const;
const CARD_ID = 2002;
const CARD_ACCOUNT: CountAccount = {id: 'card-1', name: 'Company Visa', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPhysicalAccount: true};
const BANK_ACCOUNT: CountAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPhysicalAccount: true};
const CLOSED_ACCOUNT: CountAccount = {id: 'closed-1', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Cards', isActive: false, isPhysicalAccount: true};
const PAYABLE_ACCOUNT: CountAccount = {id: 'payable-1', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPhysicalAccount: false};

let mockPolicy = createMock<Policy>({});
const mockCardFeeds = {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_ID})};
const mockCardLists = {
    [FEED_WITH_DOMAIN_ID]: {[String(CARD_ID)]: createMock<Card>({cardID: CARD_ID, bank: FEED, fundID: String(DOMAIN_ID), state: CONST.EXPENSIFY_CARD.STATE.OPEN})},
};

type CountCardProgramAccountSelectorPageProps = React.ComponentProps<typeof CountCardProgramAccountSelectorPage>;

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
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountCardProgramAccount: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

function renderPage(cardProgramAccounts?: Record<string, string>, hasCompanyCardAccount = true) {
    const creditCardAccountID = hasCompanyCardAccount ? CARD_ACCOUNT.id : undefined;
    mockPolicy = createMock<Policy>({
        id: POLICY_ID,
        connections: {count: {config: {export: {creditCardAccountID, cardProgramAccounts}}, data: {accounts: [CARD_ACCOUNT, CLOSED_ACCOUNT, PAYABLE_ACCOUNT, BANK_ACCOUNT]}}},
    });
    render(<CountCardProgramAccountSelectorPage {...createMock<CountCardProgramAccountSelectorPageProps>({route: {params: {policyID: POLICY_ID, feed: FEED_WITH_DOMAIN_ID}}})} />);
}

describe('CountCardProgramAccountSelectorPage', () => {
    const mockedSelectionScreen = jest.mocked(SelectionScreen);

    beforeEach(() => {
        mockedSelectionScreen.mockClear();
        jest.mocked(updateCountCardProgramAccount).mockClear();
    });

    it('selects the company card account as the default for a feed without its own account', () => {
        // Given a feed without its own account, in a workspace with a company card account saved, an inactive card account
        // and a ledger-only account
        // When the picker renders
        renderPage();

        // Then the company card account is marked as the default and selected, because the feed's expenses go there, and
        // only the accounts the company card account picker lists are offered
        const props = mockedSelectionScreen.mock.lastCall?.[0];
        expect(props?.data?.map((item) => item.text)).toEqual([`common.default - ${CARD_ACCOUNT.name}`, BANK_ACCOUNT.name]);
        expect(props?.data?.filter((item) => item.isSelected).map((item) => item.keyForList)).toEqual([CARD_ACCOUNT.id]);
    });

    it('marks no default while the workspace has no company card account', () => {
        // Given a feed without its own account, in a workspace where no company card account is saved yet
        // When the picker renders
        renderPage(undefined, false);

        // Then no account is marked as the default or selected, because COUNT has no account the feed falls back to
        const props = mockedSelectionScreen.mock.lastCall?.[0];
        expect(props?.data?.map((item) => item.text)).toEqual([CARD_ACCOUNT.name, BANK_ACCOUNT.name]);
        expect(props?.data?.some((item) => item.isSelected)).toBe(false);
    });

    it("saves the picked account as the feed's own account", () => {
        // Given a feed without its own account
        renderPage();

        // When the admin picks the bank account
        const bankRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === BANK_ACCOUNT.id);
        if (bankRow) {
            mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(bankRow);
        }

        // Then that account is saved for the feed
        expect(updateCountCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, BANK_ACCOUNT.id, undefined);
    });

    it("clears the feed's own account when the admin picks the default", () => {
        // Given a feed that exports to its own account
        renderPage({[FEED]: BANK_ACCOUNT.id});

        // When the admin picks the default account
        const defaultRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === CARD_ACCOUNT.id);
        if (defaultRow) {
            mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(defaultRow);
        }

        // Then the feed's own account is cleared rather than saved, so the feed follows the company card account if it changes later
        expect(updateCountCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, '', BANK_ACCOUNT.id);
    });

    it("clears the feed's own account when it's the same account as the default", () => {
        // Given a feed whose own account was later made the company card account too, so the shown and default accounts match
        renderPage({[FEED]: CARD_ACCOUNT.id});

        // When the admin picks the default account
        const defaultRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === CARD_ACCOUNT.id);
        if (defaultRow) {
            mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(defaultRow);
        }

        // Then the feed's own account is still cleared, so the feed doesn't stay on that account when the company card account changes again
        expect(updateCountCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, '', CARD_ACCOUNT.id);
    });

    it('saves nothing when the admin picks the account the feed already uses', () => {
        // Given a feed that exports to its own account
        renderPage({[FEED]: BANK_ACCOUNT.id});

        // When the admin picks that same account again
        const bankRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.keyForList === BANK_ACCOUNT.id);
        if (bankRow) {
            mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(bankRow);
        }

        // Then no update is sent, because nothing changed
        expect(updateCountCardProgramAccount).not.toHaveBeenCalled();
    });
});
