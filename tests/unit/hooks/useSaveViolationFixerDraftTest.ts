import {act, renderHook} from '@testing-library/react-native';

import useSaveViolationFixerDraft, {hasDraftChanges} from '@pages/ViolationFixer/useSaveViolationFixerDraft';
import type {ViolationFixerDraft} from '@pages/ViolationFixer/useSaveViolationFixerDraft';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockUpdateMultipleMoneyRequests = jest.fn<void, [unknown]>();
jest.mock('@libs/actions/IOU/BulkEdit', () => ({
    updateMultipleMoneyRequests: (params: unknown) => mockUpdateMultipleMoneyRequests(params),
}));

const POLICY_ID = 'policy1';
const transaction = {transactionID: '1', reportID: '10', amount: 100, currency: 'USD', created: '2026-01-01', merchant: 'Cafe', category: 'Office'} as Transaction;
const expenseReport = {reportID: '10', type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID} as Report;
const policy: Policy = {...createRandomPolicy(1), id: POLICY_ID};
// A category edit writes nothing to the thread, so the card's thread and duplicates stay empty
const cardParams = {transactionThreadReport: undefined, iouAction: undefined, duplicateTransactionIDs: [], ensureTransactionThreadReportID: () => undefined};

describe('useSaveViolationFixerDraft', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {name: 'an empty draft', draft: {}, expenseTransaction: transaction, expected: false},
        {name: 'a picked category', draft: {category: 'Meals'}, expenseTransaction: transaction, expected: true},
        // Picking the category the expense already has is still something Next sends
        {name: 'the category the expense already has', draft: {category: 'Office'}, expenseTransaction: transaction, expected: true},
        {name: 'a cleared category', draft: {category: ''}, expenseTransaction: transaction, expected: true},
        {name: 'a picked category on an expense that is gone', draft: {category: 'Meals'}, expenseTransaction: undefined, expected: false},
    ])('counts $name as a change Next would save: $expected', ({draft, expenseTransaction, expected}) => {
        // Given a draft and the expense it was made on

        // When the card asks whether Next has anything to save
        const hasChanges = hasDraftChanges(draft, expenseTransaction);

        // Then only a draft field on an expense that still exists counts
        expect(hasChanges).toBe(expected);
    });

    it('sends the picked category in one batched edit, with the expense in the batch when Onyx does not hold it yet', async () => {
        // Given an expense on a workspace report that the transaction collection doesn't hold yet
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        });
        await waitForBatchedUpdatesWithAct();
        const {result} = renderHook(() => useSaveViolationFixerDraft({transaction, expenseReport, ...cardParams}));

        // When the card saves a draft with a category
        await act(async () => {
            await result.current({category: 'Meals'});
        });

        // Then the batched edit gets the category for this expense, its workspace and the expense itself
        expect(mockUpdateMultipleMoneyRequests).toHaveBeenCalledTimes(1);
        expect(mockUpdateMultipleMoneyRequests).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionIDs: [transaction.transactionID],
                changes: {category: 'Meals'},
                policy: expect.objectContaining({id: POLICY_ID}),
                transactions: expect.objectContaining({[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: expect.objectContaining(transaction)}),
            }),
        );
    });

    it.each([
        {name: 'an empty draft', expenseTransaction: transaction, draft: {}},
        {name: 'an expense that is gone', expenseTransaction: undefined, draft: {category: 'Meals'}},
    ] as Array<{name: string; expenseTransaction: Transaction | undefined; draft: ViolationFixerDraft}>)('sends nothing for $name', async ({expenseTransaction, draft}) => {
        // Given a card with nothing to save
        const {result} = renderHook(() => useSaveViolationFixerDraft({transaction: expenseTransaction, expenseReport, ...cardParams}));

        // When the card saves its draft
        await act(async () => {
            await result.current(draft);
        });

        // Then no edit goes out
        expect(mockUpdateMultipleMoneyRequests).not.toHaveBeenCalled();
    });
});
