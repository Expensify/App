import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useOutstandingReportsByPolicyID from '@hooks/useOutstandingReportsByPolicyID';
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
