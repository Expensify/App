import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useOutstandingReportsByPolicyID, {outstandingReportsByPolicyIDSelector} from '@hooks/useOutstandingReportsByPolicyID';
import useOutstandingReportsForPolicy from '@hooks/useOutstandingReportsForPolicy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy1';
const OTHER_POLICY_ID = 'policy2';
const SEARCH_HASH = 42;
const CHAT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}100` as const;
const EXPENSE_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}200` as const;
const OTHER_POLICY_EXPENSE_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}300` as const;

const CHAT_REPORT: Report = {reportID: '100', type: CONST.REPORT.TYPE.CHAT};
const EXPENSE_REPORT: Report = {
    reportID: '200',
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
};
const OTHER_POLICY_EXPENSE_REPORT: Report = {
    reportID: '300',
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: OTHER_POLICY_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
};

function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);

    return (
        <SearchScopeProvider>
            <SearchQueryContext.Provider value={queryContextWithHash}>
                <SearchShouldUseLiveDataContext value={false}>{children}</SearchShouldUseLiveDataContext>
            </SearchQueryContext.Provider>
        </SearchScopeProvider>
    );
}

function renderWithRenderCount<T>(useHook: () => T, wrapper?: React.ComponentType<ChildrenProps>) {
    let renderCount = 0;
    const hook = renderHook(
        () => {
            renderCount++;
            return useHook();
        },
        {wrapper},
    );
    return {hook, getRenderCount: () => renderCount};
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

describe('useOutstandingReportsByPolicyID', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.multiSet({[CHAT_REPORT_KEY]: CHAT_REPORT});
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep the same reference and not re-render when a report that is not outstanding changes', async () => {
        // Given a consumer on an account with no outstanding expense reports
        const {hook, getRenderCount} = renderWithRenderCount(() => useOutstandingReportsByPolicyID());
        await waitForBatchedUpdatesWithAct();
        const valueBefore = hook.result.current;
        const rendersBefore = getRenderCount();

        // When a chat report is written several times
        await act(async () => {
            for (let i = 0; i < 5; i++) {
                await Onyx.merge(CHAT_REPORT_KEY, {lastMessageText: `message ${i}`});
            }
        });
        await waitForBatchedUpdatesWithAct();

        // Then the consumer keeps the same object and does not re-render, because nothing it shows changed
        expect(hook.result.current).toBe(valueBefore);
        expect(getRenderCount()).toBe(rendersBefore);
    });

    it('should return the new outstanding reports when an outstanding expense report arrives', async () => {
        // Given a consumer of the outstanding reports
        const {hook} = renderWithRenderCount(() => useOutstandingReportsByPolicyID());
        await waitForBatchedUpdatesWithAct();
        const valueBefore = hook.result.current;

        // When an open expense report on a workspace arrives
        await act(async () => {
            await Onyx.set(EXPENSE_REPORT_KEY, EXPENSE_REPORT);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the consumer gets the report, so the check above is not passing on a value that never updates
        expect(hook.result.current).not.toBe(valueBefore);
        expect(hook.result.current[POLICY_ID]?.[EXPENSE_REPORT_KEY]).toEqual(EXPENSE_REPORT);
    });

    it('should read live reports on a Search screen', async () => {
        // Given a live outstanding report and a Search snapshot that does not hold it
        await act(async () => {
            await Onyx.set(EXPENSE_REPORT_KEY, EXPENSE_REPORT);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
                data: {[CHAT_REPORT_KEY]: CHAT_REPORT},
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the outstanding reports are read on a Search screen
        const {hook} = renderWithRenderCount(() => useOutstandingReportsByPolicyID(), SearchScreen);
        await waitForBatchedUpdatesWithAct();

        // Then the live report is returned, so the reports an expense can move to are the same on every screen
        expect(hook.result.current[POLICY_ID]?.[EXPENSE_REPORT_KEY]).toEqual(EXPENSE_REPORT);
    });
});

describe('useOutstandingReportsForPolicy', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.multiSet({
            [EXPENSE_REPORT_KEY]: EXPENSE_REPORT,
            [OTHER_POLICY_EXPENSE_REPORT_KEY]: OTHER_POLICY_EXPENSE_REPORT,
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should return only the outstanding reports of the given policy', async () => {
        // Given outstanding reports on two policies
        // When a consumer reads the outstanding reports of one of them
        const {hook} = renderWithRenderCount(() => useOutstandingReportsForPolicy(POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then only that policy's reports are returned
        expect(hook.result.current).toEqual({
            [EXPENSE_REPORT_KEY]: EXPENSE_REPORT,
        });
    });

    it('should not re-render when only another policy has changed', async () => {
        // Given a consumer of the first policy's outstanding reports
        const {hook, getRenderCount} = renderWithRenderCount(() => useOutstandingReportsForPolicy(POLICY_ID));
        await waitForBatchedUpdatesWithAct();
        const valueBefore = hook.result.current;
        const rendersBefore = getRenderCount();

        // When a report of the second policy changes
        await act(async () => {
            await Onyx.merge(OTHER_POLICY_EXPENSE_REPORT_KEY, {total: 100});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the consumer keeps the same object and does not re-render
        expect(hook.result.current).toBe(valueBefore);
        expect(getRenderCount()).toBe(rendersBefore);
    });

    it('should return the updated report when one of the policy reports changes', async () => {
        // Given a consumer of the first policy's outstanding reports
        const {hook} = renderWithRenderCount(() => useOutstandingReportsForPolicy(POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // When the policy's report changes
        await act(async () => {
            await Onyx.merge(EXPENSE_REPORT_KEY, {total: 100});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the consumer gets the updated report
        expect(hook.result.current?.[EXPENSE_REPORT_KEY]?.total).toBe(100);
    });
});

describe('outstandingReportsByPolicyIDSelector', () => {
    const policyID = 'policy1';
    const otherPolicyID = 'policy2';
    const openReport = {reportID: '1', policyID, type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.OPEN} as Report;
    const submittedReport = {reportID: '2', policyID, type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED} as Report;
    const otherPolicyReport = {reportID: '3', policyID: otherPolicyID, type: CONST.REPORT.TYPE.EXPENSE} as Report;
    const approvedReport = {reportID: '4', policyID, type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.APPROVED} as Report;
    const pendingDeleteReport = {
        reportID: '5',
        policyID,
        type: CONST.REPORT.TYPE.EXPENSE,
        pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
    } as Report;
    const reportWithoutPolicy = {reportID: '6', type: CONST.REPORT.TYPE.EXPENSE} as Report;
    const chatReport = {reportID: '7', policyID, type: CONST.REPORT.TYPE.CHAT} as Report;

    const toKey = (report: Report) => `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`;
    const toCollection = (...reports: Report[]) => Object.fromEntries(reports.map((report) => [toKey(report), report]));

    it('groups open and submitted workspace expense reports by policy and skips every other report', () => {
        // Given reports that cover every condition the grouping checks
        const reports = toCollection(openReport, submittedReport, otherPolicyReport, approvedReport, pendingDeleteReport, reportWithoutPolicy, chatReport);

        // When the reports are grouped
        const result = outstandingReportsByPolicyIDSelector(reports);

        // Then only the reports that can still take expenses are kept, under the policy they belong to
        expect(result).toEqual({
            [policyID]: {[toKey(openReport)]: openReport, [toKey(submittedReport)]: submittedReport},
            [otherPolicyID]: {[toKey(otherPolicyReport)]: otherPolicyReport},
        });
    });

    it('returns an empty result when there are no reports', () => {
        // Given Onyx has no reports yet
        // When the missing collection is grouped
        // Then the result is empty, so consumers read it the same way as an account without outstanding reports
        expect(outstandingReportsByPolicyIDSelector(undefined)).toEqual({});
    });

    it('returns the same result for the same report collection', () => {
        // Given a report collection that was already grouped
        const reports = toCollection(openReport);
        const firstResult = outstandingReportsByPolicyIDSelector(reports);

        // When every mounted consumer groups the same collection after one write
        const secondResult = outstandingReportsByPolicyIDSelector(reports);

        // Then the work is done once and all of them get the same object
        expect(secondResult).toBe(firstResult);
    });

    it('keeps the previous result when a write does not change the outstanding reports', () => {
        // Given the outstanding reports were grouped once
        const firstResult = outstandingReportsByPolicyIDSelector(toCollection(openReport, otherPolicyReport, chatReport));

        // When a chat report changes, which gives Onyx a new report collection
        const secondResult = outstandingReportsByPolicyIDSelector(toCollection(openReport, otherPolicyReport, {...chatReport, lastMessageText: 'new'}));

        // Then consumers keep the previous object and do not re-render
        expect(secondResult).toBe(firstResult);
    });

    it('gives a new object only to the policy whose outstanding reports changed', () => {
        // Given outstanding reports on two policies were grouped once
        const firstResult = outstandingReportsByPolicyIDSelector(toCollection(openReport, otherPolicyReport));

        // When a report on the first policy changes
        const updatedOpenReport = {...openReport, total: 100};
        const secondResult = outstandingReportsByPolicyIDSelector(toCollection(updatedOpenReport, otherPolicyReport));

        // Then the first policy gets the new report, while the second policy keeps its object so its consumers skip the update
        expect(secondResult).not.toBe(firstResult);
        expect(secondResult[policyID]?.[toKey(openReport)]).toBe(updatedOpenReport);
        expect(secondResult[otherPolicyID]).toBe(firstResult[otherPolicyID]);
    });

    it('returns a new result when a policy loses its last outstanding report', () => {
        // Given outstanding reports on two policies were grouped once
        const firstResult = outstandingReportsByPolicyIDSelector(toCollection(openReport, otherPolicyReport));

        // When the only report of the second policy is approved
        const secondResult = outstandingReportsByPolicyIDSelector(toCollection(openReport, {...otherPolicyReport, stateNum: CONST.REPORT.STATE_NUM.APPROVED}));

        // Then the second policy is gone, and the first one keeps its object
        expect(secondResult).not.toBe(firstResult);
        expect(secondResult[otherPolicyID]).toBeUndefined();
        expect(secondResult[policyID]).toBe(firstResult[policyID]);
    });
});
