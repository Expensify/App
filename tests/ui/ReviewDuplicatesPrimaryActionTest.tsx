import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import ReviewDuplicatesPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/ReviewDuplicatesPrimaryAction';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getOrCreateTransactionThreadReportID} from '@libs/TransactionThreadNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 1;
const EXPENSE_REPORT_ID = 'expenseReport';
const POLICY_ID = 'policy1';
const TRANSACTION_ID = 'transaction';
const mockNewThreadReportId = 'newThread';
const EXISTING_THREAD_REPORT_ID = 'existingThread';
const FULL_POLICY_SNAPSHOT_LAST_MODIFIED = 12345;

const CONCIERGE_CHAT: Report = {...createRandomReport(5), reportID: 'concierge'};
const INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_BUSINESS};
const ONBOARDING = {selfTourViewed: true, hasCompletedGuidedSetupFlow: false};

const transaction: Transaction = {
    transactionID: TRANSACTION_ID,
    reportID: EXPENSE_REPORT_ID,
    amount: -1000,
    currency: CONST.CURRENCY.USD,
    created: '2026-10-01',
    merchant: 'Ramen',
    comment: {},
};

const mockReportTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`]: transaction};

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

// Which transactions count as duplicates is covered by the TransactionUtils tests; this test is about what the press reads from Onyx
jest.mock('@hooks/useTransactionsAndViolationsForReport', () =>
    jest.fn(() => ({
        transactions: mockReportTransactions,
        violations: {},
        isLoaded: true,
    })),
);

jest.mock('@libs/TransactionUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/TransactionUtils'),
    isDuplicate: jest.fn(() => true),
}));

jest.mock('@libs/TransactionThreadNavigationUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/TransactionThreadNavigationUtils'),
    getOrCreateTransactionThreadReportID: jest.fn(() => mockNewThreadReportId),
}));

jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((navigationAction) => {
    navigationAction();
});

describe('ReviewDuplicatesPrimaryAction', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
                [ONYXKEYS.NVP_ONBOARDING]: ONBOARDING,
                [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_CHAT.reportID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${POLICY_ID}`, {lastModified: FULL_POLICY_SNAPSHOT_LAST_MODIFIED});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_CHAT.reportID}`, CONCIERGE_CHAT);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
                reportID: EXPENSE_REPORT_ID,
                policyID: POLICY_ID,
                ownerAccountID: ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    async function pressReviewDuplicates() {
        render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsContext.Provider value={{accountID: ACCOUNT_ID}}>
                    <ReviewDuplicatesPrimaryAction
                        reportID={EXPENSE_REPORT_ID}
                        chatReportID={undefined}
                    />
                </CurrentUserPersonalDetailsContext.Provider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('iou.reviewDuplicates'));
        await waitForBatchedUpdatesWithAct();
    }

    it('opens the review on the existing transaction thread', async () => {
        // Given a report with one expense, which already has a transaction thread
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, {
                iouAction: {
                    ...createRandomReportAction(1),
                    reportActionID: 'iouAction',
                    reportID: EXPENSE_REPORT_ID,
                    childReportID: EXISTING_THREAD_REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {IOUTransactionID: TRANSACTION_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1000, currency: CONST.CURRENCY.USD},
                    message: [{type: 'COMMENT', html: 'expense', text: 'expense'}],
                },
            });
        });

        // When the user presses Review duplicates
        await pressReviewDuplicates();

        // Then the review opens on that thread, and no second thread is created for the same expense
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(EXISTING_THREAD_REPORT_ID)));
        expect(getOrCreateTransactionThreadReportID).not.toHaveBeenCalled();
    });

    it('opens the review on a new transaction thread, created with the stored onboarding, Concierge and policy data', async () => {
        // Given an expense with a duplicate and no transaction thread yet, and everything the thread is created from stored in Onyx (see beforeEach)

        // When the user presses Review duplicates
        await pressReviewDuplicates();

        // Then the thread is created with the stored values, because creating it also completes a pending guided setup in the Concierge chat
        expect(getOrCreateTransactionThreadReportID).toHaveBeenCalledWith(
            expect.objectContaining({transaction}),
            expect.objectContaining({
                introSelected: INTRO_SELECTED,
                conciergeChat: CONCIERGE_CHAT,
                isSelfTourViewed: true,
                hasCompletedGuidedSetupFlow: false,
                fullPolicySnapshotLastModifiedByPolicyID: {[POLICY_ID]: FULL_POLICY_SNAPSHOT_LAST_MODIFIED},
            }),
        );

        // And the review opens on that thread
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(mockNewThreadReportId)));
    });
});
