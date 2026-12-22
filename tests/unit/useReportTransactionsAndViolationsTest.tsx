import {act, renderHook} from '@testing-library/react-native';

import useAllReportsTransactionsAndViolations from '@hooks/useAllReportsTransactionsAndViolations';
import useReportTransactionsAndViolations from '@hooks/useReportTransactionsAndViolations';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction, TransactionViolations} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = 'report1';
const OTHER_REPORT_ID = 'report2';

const makeTx = (id: string, reportID: string, amount = 100): Transaction => ({
    ...createRandomTransaction(Number(id)),
    transactionID: id,
    reportID,
    rejectFailedFromReportID: undefined,
    amount,
});
const missingCategory: TransactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY}];

async function mergeTransaction(transaction: Partial<Transaction> & {transactionID: string}) {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
    });
    await waitForBatchedUpdatesWithAct();
}

async function setViolations(transactionID: string, violations: TransactionViolations) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, violations);
    });
    await waitForBatchedUpdatesWithAct();
}

function renderCountingHook<T>(hook: () => T) {
    let renderCount = 0;
    const rendered = renderHook(() => {
        renderCount++;
        return hook();
    });
    return {...rendered, getRenderCount: () => renderCount};
}

describe('useReportTransactionsAndViolations', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should return the report transactions and violations from the live collections', async () => {
        // Given a report with one transaction that has a violation
        await mergeTransaction(makeTx('1', REPORT_ID));
        await setViolations('1', missingCategory);

        // When the hook reads that report
        const {result} = renderHook(() => useReportTransactionsAndViolations(REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then it gets the transaction and its violation, keyed the way the derived value keyed them
        expect(Object.keys(result.current?.transactions ?? {})).toEqual([`${ONYXKEYS.COLLECTION.TRANSACTION}1`]);
        expect(result.current?.violations).toEqual({[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: missingCategory});
    });

    it('should not re-render when a transaction of another report changes', async () => {
        // Given two reports with one transaction each and the hook mounted for the first
        await mergeTransaction(makeTx('1', REPORT_ID));
        await mergeTransaction(makeTx('2', OTHER_REPORT_ID));
        const {result, getRenderCount} = renderCountingHook(() => useReportTransactionsAndViolations(REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        const bucketBefore = result.current;
        const rendersBefore = getRenderCount();

        // When the other report's transaction is edited and gets a violation
        await mergeTransaction({transactionID: '2', amount: 999});
        await setViolations('2', missingCategory);

        // Then the hook keeps its bucket and does not re-render, which is the point of dropping the root context
        expect(result.current).toBe(bucketBefore);
        expect(getRenderCount()).toBe(rendersBefore);
    });

    it('should update when a transaction moves between reports', async () => {
        // Given a transaction on the first report and both reports mounted
        await mergeTransaction(makeTx('1', REPORT_ID));
        const {result: first} = renderHook(() => useReportTransactionsAndViolations(REPORT_ID));
        const {result: second} = renderHook(() => useReportTransactionsAndViolations(OTHER_REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        expect(Object.keys(first.current?.transactions ?? {})).toHaveLength(1);

        // When it moves to the other report
        await mergeTransaction({transactionID: '1', reportID: OTHER_REPORT_ID});

        // Then it leaves the first report and joins the second
        expect(first.current?.transactions).toEqual({});
        expect(Object.keys(second.current?.transactions ?? {})).toEqual([`${ONYXKEYS.COLLECTION.TRANSACTION}1`]);
    });

    it('should keep a transaction on its original report after the server refused its reject', async () => {
        // Given a transaction whose refused reject left it with the reportID of the report it was moved to
        await mergeTransaction({...makeTx('1', OTHER_REPORT_ID), rejectFailedFromReportID: REPORT_ID});

        // When both reports are read
        const {result: original} = renderHook(() => useReportTransactionsAndViolations(REPORT_ID));
        const {result: target} = renderHook(() => useReportTransactionsAndViolations(OTHER_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then only the original report has it, because that is where the user dismisses the error
        expect(Object.keys(original.current?.transactions ?? {})).toEqual([`${ONYXKEYS.COLLECTION.TRANSACTION}1`]);
        expect(target.current?.transactions).toEqual({});
    });

    it('should update when a transaction of the report is edited or gets a violation', async () => {
        // Given a report with one transaction and the hook mounted
        await mergeTransaction(makeTx('1', REPORT_ID));
        const {result} = renderHook(() => useReportTransactionsAndViolations(REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // When the transaction is edited and gets a violation, which leaves the list of transaction IDs as it was
        await mergeTransaction({transactionID: '1', amount: 999});
        await setViolations('1', missingCategory);

        // Then the hook still picks up both, because it also reads the members themselves
        expect(result.current?.transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]?.amount).toBe(999);
        expect(result.current?.violations).toEqual({[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: missingCategory});
    });

    it('should treat Onyx as loaded once the transactions collection is there', async () => {
        // Given Onyx has loaded but there are no transactions

        // When a report is read
        const {result} = renderHook(() => useReportTransactionsAndViolations(REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then it gets an empty bucket rather than undefined, so isLoaded consumers stop waiting
        expect(result.current).toEqual({transactions: {}, violations: {}});
    });
});

describe('useReportTransactionsCollection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should return the transactions of the requested report', async () => {
        // Given a report with one transaction
        await mergeTransaction(makeTx('1', REPORT_ID));

        // When the hook reads that report
        const {result} = renderHook(() => useReportTransactionsCollection(REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then it returns that transaction keyed by its Onyx key
        expect(Object.keys(result.current)).toEqual([`${ONYXKEYS.COLLECTION.TRANSACTION}1`]);
    });

    it('should return an empty object when the reportID is missing or the report has no transactions', async () => {
        // Given a report with one transaction
        await mergeTransaction(makeTx('1', REPORT_ID));

        // When the hook reads without a reportID and for a report without transactions
        const {result: withoutReportID} = renderHook(() => useReportTransactionsCollection());
        const {result: withoutTransactions} = renderHook(() => useReportTransactionsCollection('999'));
        await waitForBatchedUpdatesWithAct();

        // Then both get an empty object
        expect(withoutReportID.current).toEqual({});
        expect(withoutTransactions.current).toEqual({});
    });

    it('should not re-render when only a violation of its report changes', async () => {
        // Given a report with one transaction and the hook mounted
        await mergeTransaction(makeTx('1', REPORT_ID));
        const {result, getRenderCount} = renderCountingHook(() => useReportTransactionsCollection(REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        const transactionsBefore = result.current;
        const rendersBefore = getRenderCount();

        // When that transaction gets a violation
        await setViolations('1', missingCategory);

        // Then the transactions it returns did not change, so it does not re-render
        expect(result.current).toBe(transactionsBefore);
        expect(getRenderCount()).toBe(rendersBefore);
    });

    it.each([
        ['useReportTransactionsCollection', (reportID: string) => Object.values(useReportTransactionsCollection(reportID))],
        ['useReportTransactionsAndViolations', (reportID: string) => Object.values(useReportTransactionsAndViolations(reportID)?.transactions ?? {})],
    ])('should return the transactions of the new report in the same render that %s gets a new reportID', async (_hookName, readTransactions) => {
        // Given two reports, each holding its own transaction
        await mergeTransaction(makeTx('1', REPORT_ID));
        await mergeTransaction(makeTx('2', OTHER_REPORT_ID));
        const onRender = jest.fn<void, [string, Array<string | undefined>]>();
        const {rerender} = renderHook(
            ({reportID}: {reportID: string}) => {
                const transactions = readTransactions(reportID);
                onRender(
                    reportID,
                    transactions.map((transaction) => transaction.reportID),
                );
            },
            {initialProps: {reportID: REPORT_ID}},
        );
        await waitForBatchedUpdatesWithAct();

        // When the component switches to the other report, as a recycled list cell does
        rerender({reportID: OTHER_REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then every render shows only the transactions of the report it renders
        const renders = onRender.mock.calls;
        expect(renders.some(([reportID]) => reportID === OTHER_REPORT_ID)).toBe(true);
        for (const [reportID, transactionReportIDs] of renders) {
            expect(transactionReportIDs).toEqual([reportID]);
        }
    });
});

describe('useAllReportsTransactionsAndViolations', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should return every report and a new map only when a bucket changes', async () => {
        // Given two reports with one transaction each
        await mergeTransaction(makeTx('1', REPORT_ID));
        await mergeTransaction(makeTx('2', OTHER_REPORT_ID));
        const {result} = renderHook(() => useAllReportsTransactionsAndViolations());
        await waitForBatchedUpdatesWithAct();
        const mapBefore = result.current;
        expect(Object.keys(mapBefore ?? {}).sort()).toEqual([REPORT_ID, OTHER_REPORT_ID].sort());

        // When a transaction of the first report is edited
        await mergeTransaction({transactionID: '1', amount: 999});

        // Then the map is new, its first bucket carries the edit and the untouched bucket keeps its reference
        expect(result.current).not.toBe(mapBefore);
        expect(result.current?.[REPORT_ID]?.transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]?.amount).toBe(999);
        expect(result.current?.[OTHER_REPORT_ID]).toBe(mapBefore?.[OTHER_REPORT_ID]);
    });
});
