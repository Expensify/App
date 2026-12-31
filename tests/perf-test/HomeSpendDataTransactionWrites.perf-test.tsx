import {render, screen} from '@testing-library/react-native';

import {search} from '@libs/actions/Search';

import {useRecentlyAddedData} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';
import {useYourSpendData} from '@pages/home/YourSpendSection/useYourSpendData';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Transaction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import {measureAsyncFunction, measureRenders} from 'reassure';

import createRandomCard from '../utils/collections/card';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const CARD_ID = 11111;
const TRANSACTION_COUNT = 20000;
const WRITES_PER_SCENARIO = 10;

// The real hooks read the root navigation state, which is never ready under Jest, so the Home tab would never count as focused
jest.mock('@hooks/useIsTabFocused', () => ({
    __esModule: true,
    default: jest.fn(() => true),
}));
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: 1, login: '1@test.com'})),
}));
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: jest.fn(() => ({isOffline: false})),
}));
// The searches are what the spend signature decides on, so they are counted instead of sent
jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Search'),
    search: jest.fn(),
}));
// Shows the card row, so its card totals search follows the card expenses
jest.mock('@libs/CardUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/CardUtils'),
    getDisplayableExpensifyCards: jest.fn(() => [{cardID: 11111, lastFourPAN: '1234'}]),
}));

const mockedSearch = jest.mocked(search);

const cardList: CardList = {[CARD_ID]: {...createRandomCard(CARD_ID), cardID: CARD_ID}};

function getTransactionKey(index: number) {
    return `${ONYXKEYS.COLLECTION.TRANSACTION}${index}` as const;
}

/** One expense in three is on the user's card, the rest are not on a card */
function createTransaction(index: number): Transaction {
    return {...createRandomTransaction(index), cardID: index % 3 === 0 ? CARD_ID : undefined, pendingAction: undefined, pendingFields: undefined, inserted: undefined};
}

const CARD_TRANSACTION_INDEX = 0;
const NON_CARD_TRANSACTION_INDEX = 1;

function HomeSpendConsumers() {
    useRecentlyAddedData();
    useYourSpendData();
    return <View testID="home-spend" />;
}

async function seed() {
    const transactions: Record<string, Transaction> = {};
    for (let index = 0; index < TRANSACTION_COUNT; index++) {
        transactions[getTransactionKey(index)] = createTransaction(index);
    }
    await Onyx.multiSet({[ONYXKEYS.SESSION]: {accountID: 1, email: '1@test.com'}, [ONYXKEYS.CARD_LIST]: cardList, ...transactions});
    await waitForBatchedUpdates();
}

/** A field none of the Home cards read, like the comment that opening an expense can rewrite */
async function writeIrrelevantFields(label: string) {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        await Onyx.merge(getTransactionKey(CARD_TRANSACTION_INDEX), {comment: {comment: `${label}-${index}`}});
        await waitForBatchedUpdates();
    }
}

/** Alternates an amount edit on a card expense with a category edit on an expense that is not on a card */
async function writeRelevantFields(label: string) {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        if (index % 2 === 0) {
            await Onyx.merge(getTransactionKey(CARD_TRANSACTION_INDEX), {modifiedAmount: index + 1});
        } else {
            await Onyx.merge(getTransactionKey(NON_CARD_TRANSACTION_INDEX), {category: `${label}-${index}`});
        }
        await waitForBatchedUpdates();
    }
}

/** Rewrites the card list with the same cards, as a card sync does */
async function writeSameCards(label: string) {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {nameValuePairs: {cardTitle: `${label}-${index}`}}});
        await waitForBatchedUpdates();
    }
}

describe('Home spend data on transaction writes', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        // Required lazily so the mocks above are registered before the engine's imports load the modules they replace
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        require('@userActions/OnyxDerived').default();
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await seed();
        mockedSearch.mockClear();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    test('[HomeSpendData] should not refetch on expense writes the cards do not read', async () => {
        // Given the Home spend hooks mounted over 20,000 expenses
        let run = 0;
        const scenario = async () => {
            await screen.findByTestId('home-spend');
            const searchesBefore = mockedSearch.mock.calls.length;

            // When a field none of the cards read is written repeatedly
            await writeIrrelevantFields(`irrelevant-${run}`);
            run++;

            // Then no card searches again, so the refetch behaviour matches on both versions
            expect(mockedSearch.mock.calls.length).toBe(searchesBefore);
        };

        // And reassure measures what the writes cost the consumers
        await measureRenders(<HomeSpendConsumers />, {scenario});
    });

    test('[HomeSpendData] should refetch on expense writes the cards read', async () => {
        // Given the Home spend hooks mounted over 20,000 expenses
        let run = 0;
        const scenario = async () => {
            await screen.findByTestId('home-spend');
            const searchesBefore = mockedSearch.mock.calls.length;

            // When a card expense amount and a non-card expense category are edited in turn
            await writeRelevantFields(`relevant-${run}`);
            run++;

            // Then every edit fetches Recently added again and every card edit also fetches the card totals again
            expect(mockedSearch.mock.calls.length - searchesBefore).toBe(WRITES_PER_SCENARIO + WRITES_PER_SCENARIO / 2);
        };

        // And reassure measures what the writes cost the consumers
        await measureRenders(<HomeSpendConsumers />, {scenario});
    });

    test('[HomeSpendData] should not refetch when the card list is written with the same cards', async () => {
        // Given the Home spend hooks mounted over 20,000 expenses
        let run = 0;
        const scenario = async () => {
            await screen.findByTestId('home-spend');
            const searchesBefore = mockedSearch.mock.calls.length;

            // When the card list is rewritten without adding or removing a card
            await writeSameCards(`cards-${run}`);
            run++;

            // Then nothing searches again
            expect(mockedSearch.mock.calls.length).toBe(searchesBefore);
        };

        // And reassure measures what the writes cost the consumers
        await measureRenders(<HomeSpendConsumers />, {scenario});
    });

    test('[HomeSpendData] should process expense writes while Home is mounted', async () => {
        // Given the Home spend hooks mounted over 20,000 expenses
        render(<HomeSpendConsumers />);
        await screen.findByTestId('home-spend');

        // When a field none of the cards read is written repeatedly
        let run = 0;
        const writeFields = async () => {
            await writeIrrelevantFields(`mounted-${run}`);
            run++;
        };

        // Then reassure times the whole write loop, including work outside React renders such as derived computes and their writes
        await measureAsyncFunction(writeFields);
    });

    test('[HomeSpendData] should process expense writes while Home is not mounted', async () => {
        // Given 20,000 expenses and no Home spend hooks mounted

        // When a field none of the cards read is written repeatedly
        let run = 0;
        const writeFields = async () => {
            await writeIrrelevantFields(`unmounted-${run}`);
            run++;
        };

        // Then reassure times the write loop, which only pays for work that runs whether Home is on screen or not
        await measureAsyncFunction(writeFields);
    });
});
