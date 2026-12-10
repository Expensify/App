import type spendDataSignatureConfig from '@libs/actions/OnyxDerived/configs/spendDataSignature';
import {MIN_DELTA_SIZE_FOR_VALUE_CHECK} from '@libs/actions/OnyxDerived/dropUnchangedCollectionMembers';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomCard from '../utils/collections/card';
import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Record every diff the engine runs, so the test can count how many scanned the transactions collection.
const mockDiffedSnapshots: unknown[] = [];
jest.mock('@libs/getCollectionDelta', () => {
    const actual = jest.requireActual<{default: (current: unknown, previous: unknown) => unknown}>('@libs/getCollectionDelta');
    return {
        __esModule: true,
        default: (current: unknown, previous: unknown) => {
            mockDiffedSnapshots.push(current);
            return actual.default(current, previous);
        },
    };
});

// Lets one test push spendDataSignature off the shared baseline by failing a single compute.
let mockShouldThrowCompute = false;
// Counts spendDataSignature computes, so a test can check that a write with no real change skips them.
let mockComputeCount = 0;
// The dependencies the last spendDataSignature compute was told had changed.
let mockLastTriggeredKeys: string[] = [];
// The expenses the last spendDataSignature compute was told had changed.
let mockLastChangedTransactionKeys: string[] = [];
// jest.mock factories can't read ONYXKEYS
const mockTransactionCollectionKey = 'transactions_';
jest.mock('@libs/actions/OnyxDerived/configs/spendDataSignature', () => {
    const actual = jest.requireActual<{default: typeof spendDataSignatureConfig}>('@libs/actions/OnyxDerived/configs/spendDataSignature');
    const actualCompute = actual.default.compute;
    return {
        __esModule: true,
        default: {
            ...actual.default,
            compute: (dependencyValues: Parameters<typeof actualCompute>[0], context: Parameters<typeof actualCompute>[1]) => {
                mockComputeCount++;
                mockLastTriggeredKeys = [...(context.triggeredKeys ?? [])];
                mockLastChangedTransactionKeys = Object.keys(context.sourceValues?.[mockTransactionCollectionKey] ?? {});
                if (mockShouldThrowCompute) {
                    mockShouldThrowCompute = false;
                    throw new Error('compute boom');
                }
                return actualCompute(dependencyValues, context);
            },
        },
    };
});

const REPORT_ID = 'r1';
const CARD_ID = 1;

function transactionKey(transactionID: string) {
    return `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
}

function transactionDiffCount(): number {
    return mockDiffedSnapshots.filter((snapshot) => !!snapshot && typeof snapshot === 'object' && Object.keys(snapshot).some((key) => key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)))
        .length;
}

function createValueCheckedTransactions(): Transaction[] {
    return Array.from({length: MIN_DELTA_SIZE_FOR_VALUE_CHECK}, (_, index) => {
        const transactionID = String(1000 + index);
        return {...createRandomTransaction(1000 + index), transactionID, reportID: REPORT_ID, amount: 1000 + index};
    });
}

function toMultiSetInput(transactions: Transaction[]): OnyxMultiSetInput {
    const input: OnyxMultiSetInput = {};
    for (const transaction of transactions) {
        input[transactionKey(transaction.transactionID)] = {...transaction};
    }
    return input;
}

describe('OnyxDerived shared collection delta', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        // reportAttributes also depends on the locale, which only reports once translations have loaded.
        await IntlStore.load(CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        mockShouldThrowCompute = false;
        await Onyx.clear();
        await waitForBatchedUpdates();

        // Seed some expenses and write once more, so every derived value has flushed and holds the same baseline
        const seed: OnyxMultiSetInput = {};
        for (let i = 1; i <= 5; i++) {
            seed[transactionKey(String(i))] = {...createRandomTransaction(i), transactionID: String(i), reportID: REPORT_ID, amount: i};
        }
        await Onyx.multiSet(seed);
        await waitForBatchedUpdates();
        await Onyx.merge(transactionKey('1'), {amount: 10});
        await waitForBatchedUpdates();
        mockDiffedSnapshots.length = 0;
    });

    it('scans the transactions collection once per write, however many derived values depend on it', async () => {
        // Given reportAttributes and spendDataSignature both depend on transactions
        const signatureBefore = await getOnyxValue(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);

        // When one expense is edited
        await Onyx.merge(transactionKey('2'), {amount: 222});
        await waitForBatchedUpdates();

        // Then the collection is diffed once, since a scan costs a loop over every expense on large accounts
        expect(transactionDiffCount()).toBe(1);

        // And the derived value still sees the change through the shared delta
        expect(mockLastChangedTransactionKeys).toEqual([transactionKey('2')]);
        const signatureAfter = await getOnyxValue(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE);
        expect(signatureAfter?.expenses).toBe((signatureBefore?.expenses ?? 0) + 1);
    });

    it('diffs separately for a derived value whose baseline fell behind, so it still gets every missed change', async () => {
        // Given spendDataSignature failed one compute, so it kept its older baseline while the others moved on
        mockShouldThrowCompute = true;
        await Onyx.merge(transactionKey('3'), {amount: 333});
        await waitForBatchedUpdates();
        mockDiffedSnapshots.length = 0;

        // When another expense is edited
        await Onyx.merge(transactionKey('4'), {amount: 444});
        await waitForBatchedUpdates();

        // Then it diffs from its own older baseline instead of reusing the others' delta, which would skip the missed edit
        expect(mockLastChangedTransactionKeys).toEqual(expect.arrayContaining([transactionKey('3'), transactionKey('4')]));
    });

    it.each([
        ['skips the compute when every expense is rewritten unchanged', undefined, 0],
        ['recomputes once when only one of the rewritten expenses changed', 777, 1],
    ])('%s', async (_description, changedAmount, expectedComputeCount) => {
        // Given enough expenses that a write of all of them is compared by value
        const transactions = createValueCheckedTransactions();
        await Onyx.multiSet(toMultiSetInput(transactions));
        await waitForBatchedUpdates();
        mockComputeCount = 0;
        mockLastChangedTransactionKeys = [];

        // When a full-dataset write sets every one of them again as a new object, optionally with one amount changed
        await Onyx.multiSet(
            toMultiSetInput(transactions.map((transaction) => (changedAmount !== undefined && transaction.transactionID === '1000' ? {...transaction, amount: changedAmount} : transaction))),
        );
        await waitForBatchedUpdates();

        // Then derived values recompute only when a value really changed, since a trigger without a delta would make them rebuild everything
        expect(mockComputeCount).toBe(expectedComputeCount);
        expect(mockLastChangedTransactionKeys).toEqual(changedAmount === undefined ? [] : [transactionKey('1000')]);
    });

    it('leaves an unchanged collection out of the triggered keys when another dependency changed', async () => {
        // Given enough expenses that a write of all of them is compared by value
        const transactions = createValueCheckedTransactions();
        await Onyx.multiSet(toMultiSetInput(transactions));
        await waitForBatchedUpdates();
        mockComputeCount = 0;

        // When a full-dataset write sets every expense again unchanged, together with a new card
        await Onyx.multiSet({
            ...toMultiSetInput(transactions),
            [ONYXKEYS.CARD_LIST]: {[String(CARD_ID)]: createRandomCard(CARD_ID)},
        });
        await waitForBatchedUpdates();

        // Then the compute sees only the card list as triggered, so configs don't rebuild every expense
        expect(mockComputeCount).toBe(1);
        expect(mockLastTriggeredKeys).toEqual([ONYXKEYS.CARD_LIST]);
    });

    it('writes a derived key back when a clear that kept its dependencies is followed by an unchanged rewrite', async () => {
        // Given a clear that keeps the dependencies but drops the derived key, so the derived value isn't notified
        const transactions = createValueCheckedTransactions();
        await Onyx.multiSet(toMultiSetInput(transactions));
        await waitForBatchedUpdates();
        await Onyx.clear([ONYXKEYS.COLLECTION.TRANSACTION, ONYXKEYS.CARD_LIST]);
        await waitForBatchedUpdates();

        // When a full-dataset write sets every expense again unchanged
        await Onyx.multiSet(toMultiSetInput(transactions));
        await waitForBatchedUpdates();

        // Then the derived key is written back
        expect(await getOnyxValue(ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE)).toBeDefined();
    });
});
