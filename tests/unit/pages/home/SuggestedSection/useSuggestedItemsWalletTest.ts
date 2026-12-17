import {renderHook, waitFor} from '@testing-library/react-native';

import useIsCardInWallet from '@components/AddToWalletButton/useIsCardInWallet';

import {buildRecentlyAddedQueryJSON} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';
import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomCard from '../../../../utils/collections/card';
import waitForBatchedUpdates from '../../../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 12345;
const PHYSICAL_CARD_ID = 1;
const VIRTUAL_CARD_ID = 2;

jest.mock('@hooks/useTabFocusedRefresh', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'ios'),
}));
jest.mock('@components/AddToWalletButton/useIsCardInWallet', () => ({
    __esModule: true,
    default: jest.fn(() => ({isInWallet: null, isCardAvailable: false, isWalletAvailable: false, refreshWalletStatus: jest.fn()})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: ACCOUNT_ID})),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

const mockUseIsCardInWallet = jest.mocked(useIsCardInWallet);

/** Cards of one domain, which the Expensify Card page shows together */
function buildExpensifyCard(cardID: number, isVirtual: boolean, state: Card['state'] = CONST.EXPENSIFY_CARD.STATE.OPEN): Card {
    const card = createRandomCard(cardID, {bank: CONST.EXPENSIFY_CARD.BANK, state, domainName: 'expensify.com'});
    return {...card, nameValuePairs: {...card.nameValuePairs, isVirtual, issuedBy: undefined}};
}

function mockWalletState(isInWallet: boolean | null) {
    mockUseIsCardInWallet.mockImplementation((card) => ({
        isInWallet: card ? isInWallet : null,
        isCardAvailable: !!card,
        isWalletAvailable: true,
        refreshWalletStatus: jest.fn(),
    }));
}

describe('useSuggestedItems on the iOS app', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: 'Ada'}});
        await waitForBatchedUpdates();
    });

    it('suggests adding an open Expensify Card that is not in Wallet', async () => {
        // Given an open Expensify Card that Wallet does not have
        mockWalletState(false);
        await Onyx.set(ONYXKEYS.CARD_LIST, {[PHYSICAL_CARD_ID]: buildExpensifyCard(PHYSICAL_CARD_ID, false)});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());

        // Then the wallet suggestion shows
        await waitFor(() => expect(result.current.map((item) => item.key)).toEqual(['addToWallet']));
    });

    it('drops the suggestion once the card is in Wallet', async () => {
        // Given a card that Wallet already has
        mockWalletState(true);
        await Onyx.set(ONYXKEYS.CARD_LIST, {[PHYSICAL_CARD_ID]: buildExpensifyCard(PHYSICAL_CARD_ID, false)});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then there is nothing to suggest
        expect(result.current).toEqual([]);
    });

    it('waits for the wallet check before suggesting anything', async () => {
        // Given a wallet check that has not answered yet
        mockWalletState(null);
        await Onyx.set(ONYXKEYS.CARD_LIST, {[PHYSICAL_CARD_ID]: buildExpensifyCard(PHYSICAL_CARD_ID, false)});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then the suggestion does not flash in
        expect(result.current).toEqual([]);
    });

    it('checks the virtual card first, like the card page does', async () => {
        // Given a physical and a virtual Expensify Card
        mockWalletState(false);
        await Onyx.set(ONYXKEYS.CARD_LIST, {[PHYSICAL_CARD_ID]: buildExpensifyCard(PHYSICAL_CARD_ID, false), [VIRTUAL_CARD_ID]: buildExpensifyCard(VIRTUAL_CARD_ID, true)});
        await waitForBatchedUpdates();

        // When the suggestions are built
        renderHook(() => useSuggestedItems());

        // Then the wallet check runs for the virtual card
        await waitFor(() => expect(mockUseIsCardInWallet).toHaveBeenLastCalledWith(expect.objectContaining({cardID: VIRTUAL_CARD_ID})));
    });

    it('does not suggest getting the app to someone already using it', async () => {
        // Given six receipts in the Recently added snapshot and no card
        mockWalletState(null);
        const transactions: Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, Transaction> = {};
        for (let index = 1; index <= 6; index++) {
            const transaction: Transaction = {
                transactionID: String(index),
                reportID: '1',
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                created: '2026-12-01',
                merchant: 'Merchant',
                comment: {},
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
            };
            transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${index}`] = transaction;
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${buildRecentlyAddedQueryJSON(ACCOUNT_ID)?.hash}`, {data: transactions});
        await waitForBatchedUpdates();

        // When the suggestions are built in the iOS app
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then the app is not suggested
        expect(result.current).toEqual([]);
    });

    it('does not suggest it when the card page would offer a frozen virtual card', async () => {
        // Given a frozen virtual card and an open physical card of the same domain
        mockWalletState(false);
        await Onyx.set(ONYXKEYS.CARD_LIST, {
            [PHYSICAL_CARD_ID]: buildExpensifyCard(PHYSICAL_CARD_ID, false),
            [VIRTUAL_CARD_ID]: buildExpensifyCard(VIRTUAL_CARD_ID, true, CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED),
        });
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then nothing is suggested, because the card page offers the frozen card and shows no Add to wallet button
        expect(result.current).toEqual([]);
    });

    it('ignores cards that are not open', async () => {
        // Given only a closed Expensify Card
        mockWalletState(false);
        await Onyx.set(ONYXKEYS.CARD_LIST, {[PHYSICAL_CARD_ID]: createRandomCard(PHYSICAL_CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.CLOSED})});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());
        await waitForBatchedUpdates();

        // Then there is no card to check, so nothing is suggested
        expect(mockUseIsCardInWallet).toHaveBeenLastCalledWith(undefined);
        expect(result.current).toEqual([]);
    });
});
