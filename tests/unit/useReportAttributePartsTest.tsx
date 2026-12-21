import {renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContext';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import type {SearchQueryContextValue} from '@components/Search/types';

import {useReportAttentionByID} from '@hooks/useReportAttention';
import {useIsReportEmpty} from '@hooks/useReportEmptiness';
import {useAllReportNames, useReportName, useReportNames} from '@hooks/useReportNames';
import useReportStatus from '@hooks/useReportStatus';

import {resetReportAttentionCache} from '@libs/ReportAttributes/ReportAttentionCache';
import {resetReportEmptinessCache} from '@libs/ReportAttributes/ReportEmptinessCache';
import {resetReportNamesCache} from '@libs/ReportAttributes/ReportNamesCache';
import {resetReportStatusCache} from '@libs/ReportAttributes/ReportStatusCache';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;
const POLICY_ID = 'P1';
const WORKSPACE_CHAT_ID = '10';
const EXPENSE_REPORT_ID = '11';
const DM_ID = '12';
const TRANSACTION_ID = '50';
const PREVIEW_ACTION_ID = '60';
const SEARCH_HASH = 12345;
const OTHER_ACCOUNT_ID = 2;

const policy = {
    id: POLICY_ID,
    name: 'Workspace',
    type: CONST.POLICY.TYPE.TEAM,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: 'owner@test.com',
    outputCurrency: CONST.CURRENCY.USD,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
} as Policy;

const workspaceChat: Report = {
    reportID: WORKSPACE_CHAT_ID,
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    policyID: POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    isOwnPolicyExpenseChat: true,
    participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
};

const expenseReport: Report = {
    reportID: EXPENSE_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    chatReportID: WORKSPACE_CHAT_ID,
    parentReportID: WORKSPACE_CHAT_ID,
    policyID: POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    managerID: CURRENT_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    total: -1000,
    currency: CONST.CURRENCY.USD,
};

const dm: Report = {
    reportID: DM_ID,
    type: CONST.REPORT.TYPE.CHAT,
    participants: {
        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        [OTHER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
    },
};

const transaction = {transactionID: TRANSACTION_ID, reportID: EXPENSE_REPORT_ID, amount: -100, currency: CONST.CURRENCY.USD, merchant: 'Coffee', created: '2024-01-01'} as Transaction;

async function seedAccount() {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user1@test.com'},
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'user1@test.com', displayName: 'User One'},
            [OTHER_ACCOUNT_ID]: {accountID: OTHER_ACCOUNT_ID, login: 'user2@test.com', displayName: 'User Two'},
        },
        [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
        [`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_ID}` as const]: workspaceChat,
        [`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}` as const]: expenseReport,
        [`${ONYXKEYS.COLLECTION.REPORT}${DM_ID}` as const]: dm,
        [`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const]: transaction,
    });
    await waitForBatchedUpdatesWithAct();
}

describe('report attribute part hooks', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
    });

    beforeEach(async () => {
        // Each test starts from no attributes, so none of them diffs against what an earlier test left behind
        resetReportNamesCache();
        resetReportEmptinessCache();
        resetReportAttentionCache();
        resetReportStatusCache();
        await seedAccount();
    });

    afterEach(async () => {
        await Onyx.clear();
        await IntlStore.load(CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep the names map reference when a dependency changes without touching any name', async () => {
        // Given the names of the seeded account, with the DM's name read
        const {result} = renderHook(() => useAllReportNames());
        await waitForBatchedUpdatesWithAct();
        const initialNames = result.current;
        expect(initialNames?.[DM_ID]?.reportName).toBe('User Two');

        // When a personal detail changes in a field no report name reads
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OTHER_ACCOUNT_ID]: {avatar: 'https://example.com/avatar.png'}});
        await waitForBatchedUpdatesWithAct();

        // Then readers get the same map back, so they don't re-render
        expect(result.current).toBe(initialNames);
    });

    it('should keep the names map reference when a name nobody read changes', async () => {
        // Given the names map with only the DM's name read
        const {result} = renderHook(() => useAllReportNames());
        await waitForBatchedUpdatesWithAct();
        const initialNames = result.current;
        expect(initialNames?.[DM_ID]?.reportName).toBe('User Two');

        // When the current user's display name changes, which renames the workspace chat that nobody read
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {displayName: 'Renamed One'}});
        await waitForBatchedUpdatesWithAct();

        // Then readers keep the same map, and the workspace chat gets its new name when it is first read
        expect(result.current).toBe(initialNames);
        expect(result.current?.[WORKSPACE_CHAT_ID]?.reportName).toContain('Renamed One');
    });

    it('should mark the workspace chat with an error when an expense on it gets a violation', async () => {
        // Given a workspace chat with an open expense report and no violations
        const {result} = renderHook(() => useReportStatus(WORKSPACE_CHAT_ID));
        await waitForBatchedUpdatesWithAct();
        expect(result.current?.brickRoadStatus).toBeUndefined();

        // When the expense on that report gets a violation the submitter has to fix
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`, [
            {name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
        ]);
        await waitForBatchedUpdatesWithAct();

        // Then the workspace chat shows the RBR with a Fix badge
        expect(result.current?.brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        expect(result.current?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);
    });

    it('should update the status of a workspace chat when a child expense report gets an error', async () => {
        // Given an expense report waiting on another approver, so it shows no Submit badge, whose preview sits in the
        // workspace chat, and a reader of the chat's status, which shows no dot
        const previewAction = {
            reportActionID: PREVIEW_ACTION_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            created: '2024-01-01 12:00:00',
            childReportID: EXPENSE_REPORT_ID,
            originalMessage: {linkedReportID: EXPENSE_REPORT_ID},
            message: [{type: 'COMMENT', html: 'preview', text: 'preview'}],
        } as ReportAction;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_ID}`, {[PREVIEW_ACTION_ID]: previewAction});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
            parentReportActionID: PREVIEW_ACTION_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: OTHER_ACCOUNT_ID,
        });
        await waitForBatchedUpdatesWithAct();
        const {result} = renderHook(() => ({chatStatus: useReportStatus(WORKSPACE_CHAT_ID), expenseAttention: useReportAttentionByID(EXPENSE_REPORT_ID)}));
        await waitForBatchedUpdatesWithAct();
        expect(result.current.chatStatus?.brickRoadStatus).toBeUndefined();

        // When the expense report in the chat gets an error
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {errorFields: {generic: {genericError: 'Generic error'}}});
        await waitForBatchedUpdatesWithAct();

        // Then the chat shows the child's red dot with a Fix badge pointing at its preview, and the child's errors are marked as shown on the chat the user owns
        expect(result.current.chatStatus?.brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        expect(result.current.chatStatus?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);
        expect(result.current.chatStatus?.actionTargetReportActionID).toBe(PREVIEW_ACTION_ID);
        expect(result.current.expenseAttention?.areErrorsShownOnParentChat).toBe(true);
    });

    it('should rename a report when the locale changes', async () => {
        // Given an expense report whose name is built from translated copy
        const {result} = renderHook(() => useReportName(EXPENSE_REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        const englishName = result.current;

        // When the user switches to Spanish and its translations finish loading
        await IntlStore.load(CONST.LOCALES.ES);
        await waitForBatchedUpdatesWithAct();

        // Then the name is rebuilt in Spanish
        expect(result.current).not.toBe(englishName);
        expect(result.current).toContain('US$');
    });

    it('should drop the reports of the previous session when Onyx is cleared while nothing reads the names', async () => {
        // Given the names were read once and their only reader unmounted
        const firstRender = renderHook(() => useAllReportNames());
        await waitForBatchedUpdatesWithAct();
        expect(firstRender.result.current?.[DM_ID]).toBeDefined();
        firstRender.unmount();

        // When the user signs out and another account with different reports signs in
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: 'user1@test.com'},
            [`${ONYXKEYS.COLLECTION.REPORT}99` as const]: {...dm, reportID: '99'},
        });
        await waitForBatchedUpdatesWithAct();
        const {result} = renderHook(() => useAllReportNames());
        await waitForBatchedUpdatesWithAct();

        // Then only the new account's reports have names
        expect(result.current?.['99']).toBeDefined();
        expect(result.current?.[DM_ID]).toBeUndefined();
    });

    it('should read the live report name inside the Search scope', async () => {
        // Given a reader rendered inside the Search page, where useOnyx reads Search snapshot data
        const wrapper = ({children}: PropsWithChildren) => (
            <SearchScopeProvider>
                <SearchQueryContext.Provider value={createMock<SearchQueryContextValue>({currentSearchHash: SEARCH_HASH})}>{children}</SearchQueryContext.Provider>
            </SearchScopeProvider>
        );
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[`${ONYXKEYS.COLLECTION.REPORT}${DM_ID}` as const]: {...dm, reportName: 'Snapshot name'}}});
        const {result} = renderHook(() => useReportName(DM_ID), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the live report changes
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OTHER_ACCOUNT_ID]: {displayName: 'Renamed Person'}});
        await waitForBatchedUpdatesWithAct();

        // Then the name follows the live data
        expect(result.current).toBe('Renamed Person');
    });

    it('should re-render a single-name reader only when that name changes', async () => {
        // Given a component reading one report's name
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useReportName(DM_ID);
        });
        await waitForBatchedUpdatesWithAct();
        const rendersAfterMount = renderCount;

        // When a different report changes
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {total: -5000});
        await waitForBatchedUpdatesWithAct();

        // Then the reader keeps its name and does not render again
        expect(result.current).toBe('User Two');
        expect(renderCount).toBe(rendersAfterMount);

        // When the name it reads changes
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OTHER_ACCOUNT_ID]: {displayName: 'Renamed Person'}});
        await waitForBatchedUpdatesWithAct();

        // Then it renders once more with the new name
        expect(result.current).toBe('Renamed Person');
        expect(renderCount).toBe(rendersAfterMount + 1);
    });

    it('should return the names of the requested reports only', async () => {
        // Given a component that shows the names of a DM and a report that does not exist
        const {result} = renderHook(() => useReportNames([DM_ID, 'missing', undefined]));
        await waitForBatchedUpdatesWithAct();

        // Then it gets one entry per given reportID, with no name for the missing report
        expect(result.current).toEqual({[DM_ID]: 'User Two', missing: undefined});
    });

    it('should flip isEmpty when the first message lands in a report', async () => {
        // Given a DM without any message
        const {result} = renderHook(() => useIsReportEmpty(DM_ID));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(true);

        // When a message arrives
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${DM_ID}`, {lastMessageText: 'Hello'});
        await waitForBatchedUpdatesWithAct();

        // Then the DM is no longer empty
        expect(result.current).toBe(false);
    });

    it('should return only the badge and RBR fields of one report', async () => {
        // Given a report screen reading the status of the workspace chat
        const {result} = renderHook(() => useReportStatus(WORKSPACE_CHAT_ID));
        await waitForBatchedUpdatesWithAct();

        // When an expense on that chat gets a violation
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}`, [
            {name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
        ]);
        await waitForBatchedUpdatesWithAct();

        // Then the screen gets the Fix badge and the RBR, and nothing else
        expect(result.current).toEqual({
            actionBadge: CONST.REPORT.ACTION_BADGE.FIX,
            actionTargetReportActionID: undefined,
            brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            needsParentChatErrorPropagation: true,
        });
    });
});
