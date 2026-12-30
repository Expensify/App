import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useExpenseActions from '@hooks/useExpenseActions';

import {duplicateExpenseTransaction, duplicateReport} from '@libs/actions/IOU/Duplicate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyTagLists, Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 123;
const REPORT_ID = '920100';
const WORKSPACE_CHAT_ID = '920200';
const TRANSACTION_ID = '920300';
const POLICY_ID = 'duplicate-policy';
const mockDefaultExpensePolicy = createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM, name: 'Default WS'});

jest.mock('@libs/actions/IOU/Duplicate', () => ({
    duplicateExpenseTransaction: jest.fn(),
    duplicateReport: jest.fn(),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: CURRENT_USER_ACCOUNT_ID, email: 'duplicate@test.com', login: 'duplicate@test.com'}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn(), closeModal: jest.fn()}));
jest.mock('@components/MoneyReportTransactionThreadContext', () => ({useMoneyReportTransactionThread: () => ({iouTransactionID: TRANSACTION_ID, reportActions: []})}));
jest.mock('@hooks/useDefaultExpensePolicy', () => ({
    __esModule: true,
    default: () => mockDefaultExpensePolicy,
}));

const STORED_ONBOARDING = {hasCompletedGuidedSetupFlow: true, selfTourViewed: true};
const STORED_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const STORED_QUICK_ACTION = {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: 'quickActionChat'};
const STORED_RECENTLY_USED_CURRENCIES = ['EUR', 'GBP'];
const STORED_RECENT_WAYPOINTS = [{name: 'Office', address: '1 Main St', lat: 1, lng: 2}];
const STORED_CONCIERGE_REPORT_ID = 'concierge1';
const STORED_CONCIERGE_CHAT = {reportID: STORED_CONCIERGE_REPORT_ID, reportName: 'Concierge'};
const STORED_POLICY_CATEGORIES: PolicyCategories = {
    Food: {name: 'Food', enabled: true, areCommentsRequired: false, externalID: '', origin: ''},
};
const STORED_POLICY_TAGS: PolicyTagLists = {
    Tag: {name: 'Tag', required: false, tags: {ProjectA: {name: 'ProjectA', enabled: true}}, orderWeight: 1},
};

async function seedStoredDuplicateData() {
    await Onyx.multiSet({
        [ONYXKEYS.NVP_ONBOARDING]: STORED_ONBOARDING,
        [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
        [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: STORED_QUICK_ACTION,
        [ONYXKEYS.RECENTLY_USED_CURRENCIES]: STORED_RECENTLY_USED_CURRENCIES,
        [ONYXKEYS.NVP_RECENT_WAYPOINTS]: STORED_RECENT_WAYPOINTS,
        [ONYXKEYS.CONCIERGE_REPORT_ID]: STORED_CONCIERGE_REPORT_ID,
        [`${ONYXKEYS.COLLECTION.REPORT}${STORED_CONCIERGE_REPORT_ID}` as const]: STORED_CONCIERGE_CHAT,
        [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const]: STORED_POLICY_CATEGORIES,
        [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: STORED_POLICY_TAGS,
        [`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_ID}` as const]: createMock<Report>({
            reportID: WORKSPACE_CHAT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        }),
        [`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const]: createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: REPORT_ID, amount: 100, currency: 'USD'}),
    });
    await waitForBatchedUpdatesWithAct();
}

const wrapper = ({children}: {children: React.ReactNode}) => (
    <OnyxListItemProvider>
        <LocaleContextProvider>{children}</LocaleContextProvider>
    </OnyxListItemProvider>
);

describe('useExpenseActions duplicate actions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('should pass the stored onboarding, intent, quick action, recent data, Concierge chat, categories and tags to duplicateExpenseTransaction', async () => {
        // Given a user who saw the tour, chose a track intent, has a quick action, recent currencies, recent waypoints and a Concierge chat,
        // and whose default workspace (where the copy goes) has categories and tags, all of which the copy's optimistic data is built from
        await seedStoredDuplicateData();
        const {result} = renderHook(() => useExpenseActions({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user duplicates the expense from the report's More menu
        await act(async () => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE]?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then the stored onboarding state, intent, quick action, recent currencies, recent waypoints, Concierge chat, and the workspace's categories
        // and tags (as the target policy's and the participant's tags) still reach duplicateExpenseTransaction
        expect(duplicateExpenseTransaction).toHaveBeenCalledWith(
            expect.objectContaining({
                isSelfTourViewed: true,
                introSelected: STORED_INTRO_SELECTED,
                isTrackIntentUser: true,
                quickAction: STORED_QUICK_ACTION,
                policyRecentlyUsedCurrencies: STORED_RECENTLY_USED_CURRENCIES,
                recentWaypoints: STORED_RECENT_WAYPOINTS,
                conciergeChat: STORED_CONCIERGE_CHAT,
                targetPolicyCategories: STORED_POLICY_CATEGORIES,
                targetPolicyTags: STORED_POLICY_TAGS,
                participantsPolicyTags: {[POLICY_ID]: STORED_POLICY_TAGS},
            }),
        );
    });

    it('passes the draft saved at the optimistic transaction ID to duplicateExpenseTransaction', async () => {
        // Given an expense to duplicate and a draft saved at the optimistic transaction ID
        await seedStoredDuplicateData();
        const optimisticTransactionDraft = createMock<Transaction>({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID: REPORT_ID, amount: 200, currency: 'USD'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, optimisticTransactionDraft);
        const {result} = renderHook(() => useExpenseActions({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user duplicates the expense from the report's More menu
        await act(async () => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE]?.onSelected?.();
            await waitForBatchedUpdates();
        });

        // Then duplicateExpenseTransaction gets that draft
        expect(duplicateExpenseTransaction).toHaveBeenCalledWith(
            expect.objectContaining({optimisticTransactionDraft: expect.objectContaining({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID, amount: 200})}),
        );
    });

    it('passes the draft saved at the optimistic transaction ID to duplicateReport', async () => {
        // Given a report to duplicate and a draft saved at the optimistic transaction ID
        await seedStoredDuplicateData();
        const optimisticTransactionDraft = createMock<Transaction>({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID: REPORT_ID, amount: 200, currency: 'USD'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, optimisticTransactionDraft);
        const {result} = renderHook(() => useExpenseActions({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user duplicates the report from its More menu
        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.onSelected?.();
        });

        // Then duplicateReport gets that draft
        expect(duplicateReport).toHaveBeenCalledWith(
            expect.objectContaining({optimisticTransactionDraft: expect.objectContaining({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID, amount: 200})}),
        );
    });

    it('should pass the stored onboarding, intent, quick action, recent data, Concierge chat, categories and tags to duplicateReport', async () => {
        // Given a user who saw the tour, chose a track intent, has a quick action, recent currencies, recent waypoints and a Concierge chat,
        // and whose default workspace (where the copy goes) has categories and tags, all of which the copy's optimistic data is built from
        await seedStoredDuplicateData();
        const {result} = renderHook(() => useExpenseActions({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user duplicates the report from its More menu
        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.onSelected?.();
        });

        // Then the stored onboarding state, intent, quick action, recent currencies, recent waypoints, Concierge chat, and the workspace's categories
        // and tags (as the target policy's and the participant's tags) still reach duplicateReport
        expect(duplicateReport).toHaveBeenCalledWith(
            expect.objectContaining({
                isSelfTourViewed: true,
                isTrackIntentUser: true,
                quickAction: STORED_QUICK_ACTION,
                policyRecentlyUsedCurrencies: STORED_RECENTLY_USED_CURRENCIES,
                recentWaypoints: STORED_RECENT_WAYPOINTS,
                conciergeChat: STORED_CONCIERGE_CHAT,
                targetPolicyCategories: STORED_POLICY_CATEGORIES,
                targetPolicyTags: STORED_POLICY_TAGS,
                participantsPolicyTags: {[POLICY_ID]: STORED_POLICY_TAGS},
            }),
        );
    });
});
