import {getReportTransactions as deprecatedGetReportTransactions} from '@libs/ReportTransactions';
import {getPolicyExpenseChat} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function getReportTransactions(reportID: string | undefined, allReportsTransactions?: Record<string, Transaction[]>): Transaction[] {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- this suite covers the deprecated lookup itself
    return deprecatedGetReportTransactions(reportID, allReportsTransactions);
}

function buildTransaction(index: number, reportID: string): Transaction {
    return {...createRandomTransaction(index), transactionID: String(index), reportID};
}

describe('lookups backed by Onyx indexes', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('getReportTransactions', () => {
        it('should return the transactions of a report and nothing for an unknown report', async () => {
            // Given two transactions on one report and one on another
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: buildTransaction(1, 'A'),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}2` as const]: buildTransaction(2, 'A'),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}3` as const]: buildTransaction(3, 'B'),
            });
            await waitForBatchedUpdates();

            // When the transactions of each report are read
            const transactionIDsOfA = getReportTransactions('A').map((transaction) => transaction.transactionID);
            const transactionIDsOfB = getReportTransactions('B').map((transaction) => transaction.transactionID);

            // Then each report has its own transactions and a report without any has none
            expect(transactionIDsOfA).toEqual(['1', '2']);
            expect(transactionIDsOfB).toEqual(['3']);
            expect(getReportTransactions('C')).toEqual([]);
            expect(getReportTransactions(undefined)).toEqual([]);
        });

        it('should follow a transaction that is edited, moved to another report and deleted', async () => {
            // Given a transaction on report A
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, buildTransaction(1, 'A'));
            await waitForBatchedUpdates();

            // When a field that does not decide its report changes
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {merchant: 'New merchant'});
            await waitForBatchedUpdates();

            // Then the lookup returns the edited transaction, not the copy from before the edit
            expect(getReportTransactions('A').at(0)?.merchant).toBe('New merchant');

            // When the transaction moves to report B
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {reportID: 'B'});
            await waitForBatchedUpdates();

            // Then it is listed under B only
            expect(getReportTransactions('A')).toEqual([]);
            expect(getReportTransactions('B').map((transaction) => transaction.transactionID)).toEqual(['1']);

            // When the transaction is deleted
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, null);
            await waitForBatchedUpdates();

            // Then no report lists it
            expect(getReportTransactions('B')).toEqual([]);
        });

        it('should use the map from the caller when one is passed', async () => {
            // Given a transaction in Onyx and a different map from the caller
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, buildTransaction(1, 'A'));
            await waitForBatchedUpdates();
            const callerTransaction = buildTransaction(9, 'A');

            // When the lookup gets the caller's map
            const transactions = getReportTransactions('A', {A: [callerTransaction]});

            // Then it answers from that map, because the caller's data takes priority over Onyx
            expect(transactions).toEqual([callerTransaction]);
        });
    });

    describe('getPolicyExpenseChat', () => {
        const policyExpenseChat = {
            reportID: '1',
            policyID: 'policy1',
            ownerAccountID: 1,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            type: CONST.REPORT.TYPE.CHAT,
        } as Report;

        it('should find the workspace chat in Onyx when no collection is passed', async () => {
            // Given a workspace chat, a thread under it and the chat of another member
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: policyExpenseChat,
                [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {...policyExpenseChat, reportID: '2', parentReportID: '1', parentReportActionID: 'action1'},
                [`${ONYXKEYS.COLLECTION.REPORT}3` as const]: {...policyExpenseChat, reportID: '3', ownerAccountID: 999},
            });
            await waitForBatchedUpdates();

            // When each member's chat is looked up without a collection
            const ownChat = getPolicyExpenseChat(1, 'policy1');
            const otherMemberChat = getPolicyExpenseChat(999, 'policy1');

            // Then each lookup returns that member's chat, and a member without one gets nothing
            expect(ownChat?.reportID).toBe('1');
            expect(otherMemberChat?.reportID).toBe('3');
            expect(getPolicyExpenseChat(5, 'policy1')).toBeUndefined();
            expect(getPolicyExpenseChat(1, 'other')).toBeUndefined();
        });

        it('should search only the collection the caller passes', async () => {
            // Given a workspace chat in Onyx
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, policyExpenseChat);
            await waitForBatchedUpdates();

            // When the lookup gets an empty collection, then one that holds another chat
            const fromEmptyCollection = getPolicyExpenseChat(1, 'policy1', {});
            const fromCallerCollection = getPolicyExpenseChat(1, 'policy1', {[`${ONYXKEYS.COLLECTION.REPORT}7` as const]: {...policyExpenseChat, reportID: '7'}});

            // Then it answers from the caller's collection and ignores Onyx
            expect(fromEmptyCollection).toBeUndefined();
            expect(fromCallerCollection?.reportID).toBe('7');
        });
    });
});
