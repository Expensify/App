import {clearAllRelatedReportActionErrors} from '@libs/actions/ClearReportActionErrors';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';

import {reportParentChainSelector} from '@selectors/Report';
import {relatedReportActionsSelector} from '@selectors/ReportAction';
import Onyx from 'react-native-onyx';

import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const REPORT_ID = '1';
const PARENT_REPORT_ID = '2';
const CHILD_REPORT_ID = '3';
const GRANDPARENT_REPORT_ID = '4';
const REPORT_ACTION_ID = '100';
const SIBLING_REPORT_ACTION_ID = '101';
const PARENT_REPORT_ACTION_ID = '200';
const CHILD_REPORT_ACTION_ID = '300';
const GRANDPARENT_REPORT_ACTION_ID = '400';

function getReportActionsFromOnyx(reportID: string): Promise<ReportActions | undefined> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value ?? undefined);
            },
        });
    });
}

/** Reads every report's actions once, the same data ReportActionItem passes when an error is dismissed */
function getAllReportActionsFromOnyx() {
    // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- mirrors ReportActionItem's read, which replaced a module-level Onyx.connect that never read a Search snapshot
    return Onyx.get(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
}

describe('ClearReportActionErrors', () => {
    beforeAll(() =>
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        }),
    );

    beforeEach(() => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        return waitForBatchedUpdates();
    });

    afterEach(() => {
        Onyx.clear();
    });

    describe('clearAllRelatedReportActionErrors', () => {
        it('should return early when reportAction is null', async () => {
            // Given a report exists in Onyx
            const report = createMockReport();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with null reportAction
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction: null, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then no report actions should be created or modified
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions).toBeUndefined();
        });

        it('should return early when reportAction is undefined', async () => {
            // Given no initial state

            // When clearAllRelatedReportActionErrors is called with undefined reportAction
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction: undefined, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then no report actions should be created or modified
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions).toBeUndefined();
        });

        it('should return early when reportAction has no errors', async () => {
            // Given a report action with no errors
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {errors: undefined});

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then no report actions should be created or modified
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions).toBeUndefined();
        });

        it('should return early when reportID is undefined', async () => {
            // Given a report action with errors
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {errors: {error1: 'Error message'}});

            // When clearAllRelatedReportActionErrors is called with undefined reportID
            clearAllRelatedReportActionErrors({reportID: undefined, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then no report actions should be created or modified
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions).toBeUndefined();
        });

        it('should clear only specified error keys when keys parameter is provided', async () => {
            // Given a report action with multiple errors in Onyx
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {error1: 'Error 1', error2: 'Error 2', error3: 'Error 3'},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with specific keys to clear
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                keys: ['error1', 'error2'],
                reports: undefined,
                reportActions: undefined,
            });
            await waitForBatchedUpdates();

            // Then only the specified errors should be cleared, leaving error3
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]?.errors).toEqual({
                error3: 'Error 3',
            });
        });

        it('should delete isOptimisticAction report action instead of clearing errors', async () => {
            // Given an optimistic report action with errors in Onyx
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {error1: 'Error message'},
                isOptimisticAction: true,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: undefined,
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the entire report action should be deleted (not just errors cleared)
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]).toBeUndefined();
        });

        it('should clear errors across the ancestor chain when the reports data comes from reportParentChainSelector', async () => {
            // Given a three-level chain (a report, its parent and its grandparent) with matching error keys at every level,
            // and the reports parameter built by the selector useReportsParentHierarchy uses to scope the REPORT collection
            // to the ancestor chain. This fails if the selector ever drops an ancestor the walk looks up.
            const report = createMockReport({reportID: REPORT_ID, parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID});
            const parentReport = createMockReport({reportID: PARENT_REPORT_ID, parentReportID: GRANDPARENT_REPORT_ID, parentReportActionID: GRANDPARENT_REPORT_ACTION_ID});
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });
            const grandparentReportAction = getFakeReportAction(Number(GRANDPARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Grandparent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${GRANDPARENT_REPORT_ID}`, {
                [GRANDPARENT_REPORT_ACTION_ID]: grandparentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with selector-scoped reports data
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: reportParentChainSelector(REPORT_ID)({
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: report,
                    [`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`]: parentReport,
                }),
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the matching errors should be cleared on both the parent and the grandparent actions
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({});
            const grandparentReportActions = await getReportActionsFromOnyx(GRANDPARENT_REPORT_ID);
            expect(grandparentReportActions?.[GRANDPARENT_REPORT_ACTION_ID]?.errors).toEqual({});
        });

        it('should not clear parent errors when ignore is set to parent', async () => {
            // Given a child report whose parent link is supplied via the reports parameter, and both actions have errors with matching keys
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with ignore='parent'
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                ignore: 'parent',
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the parent action's error should remain unchanged
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Parent error message'});
        });

        it('should not clear child errors when ignore is set to child', async () => {
            // Given a parent action with childReportID and both have errors with matching keys
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {sharedError: 'Error message'},
            });
            const childReportAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {sharedError: 'Child error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMockReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with ignore='child'
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                ignore: 'child',
                reports: undefined,
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the child action's error should remain unchanged
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Child error message'});
        });

        it('should not clear parent errors when error keys do not match', async () => {
            // Given a child report whose parent link is supplied via the reports parameter, where error keys are different
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {error1: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {differentError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the parent action's error should remain because the keys don't match
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({differentError: 'Parent error message'});
        });

        it('should use originalReportID for clearing errors when it differs from reportID', async () => {
            // Given a report action stored under a different originalReportID
            const originalReportID = '999';
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {errors: {error1: 'Error message'}});

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with different reportID and originalReportID
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then the errors should be cleared from the originalReportID location
            const reportActions = await getReportActionsFromOnyx(originalReportID);
            expect(reportActions?.[REPORT_ACTION_ID]?.errors).toBeUndefined();
        });

        it('should handle empty errors object', async () => {
            // Given a report action with an empty errors object
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {errors: {}});

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then no report actions should be created or modified (early return)
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions).toBeUndefined();
        });

        it('should handle report action without reportActionID', async () => {
            // Given a report action with empty reportActionID in Onyx
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {reportActionID: '', errors: {error1: 'Error message'}});

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then the report action should remain unchanged (early return due to missing reportActionID)
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]).toBeDefined();
            expect(reportActions?.[REPORT_ACTION_ID]?.errors).toEqual({error1: 'Error message'});
        });

        it('should clear multiple child report action errors', async () => {
            // Given a parent action with childReportID pointing to a report with multiple actions
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {sharedError: 'Error message'},
            });
            const childReportAction1 = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {sharedError: 'Child error message 1'},
            });
            const childReportAction2 = getFakeReportAction(301, {
                errors: {sharedError: 'Child error message 2'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMockReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction1,

                // It's OK to disable the rule here because the key needs to be numeric for reportActionIDs
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '301': childReportAction2,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: undefined,
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then all child actions with matching error keys should have their errors cleared
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({});
            expect(childReportActions?.['301']?.errors).toEqual({});
        });

        it('should only clear child errors that match the error keys', async () => {
            // Given a parent action and child action where child has additional non-matching errors
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {error1: 'Error message'},
            });
            const childReportAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {error1: 'Child error 1', error2: 'Child error 2'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMockReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: undefined,
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then only matching errors should be cleared, leaving non-matching errors intact
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({error2: 'Child error 2'});
        });

        it('should clear parent errors using the reports parameter when the report is not in Onyx', async () => {
            // Given report actions with matching error keys on both levels, and the parent hierarchy supplied
            // only via the reports parameter (the REPORT collection is deliberately not seeded, proving the
            // parent walk reads the caller-supplied data rather than a hidden Onyx cache)
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with the hierarchy passed as the reports parameter
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the parent action's matching error should be cleared
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({});
        });

        it('should clear child errors when the reports parameter contains only the ancestor chain', async () => {
            // Given an action with both a parent and a child thread, where the reports parameter holds only the
            // ancestor link of the starting report (no entry for the child report, and the REPORT collection is not
            // seeded), so a caller may narrow `reports` to ancestors without losing the downward walk
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });
            const childReportAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {sharedError: 'Child error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with an ancestor-only reports collection
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the matching errors are cleared on both the parent and the child actions
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({});
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({});
        });

        it('should clear errors across a multi-level ancestor chain supplied via the reports parameter', async () => {
            // Given a three-level chain (report -> parent -> grandparent) whose hierarchy exists ONLY in the
            // reports parameter (the REPORT collection is not seeded), so the walk can only reach the
            // grandparent if the recursive call threads the parameter into every frame
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });
            const grandparentReportAction = getFakeReportAction(Number(GRANDPARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Grandparent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${GRANDPARENT_REPORT_ID}`, {
                [GRANDPARENT_REPORT_ACTION_ID]: grandparentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with the full hierarchy in the reports parameter
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                    [`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`]: {parentReportID: GRANDPARENT_REPORT_ID, parentReportActionID: GRANDPARENT_REPORT_ACTION_ID},
                },
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the matching errors should be cleared at every level of the chain
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({});
            const grandparentReportActions = await getReportActionsFromOnyx(GRANDPARENT_REPORT_ID);
            expect(grandparentReportActions?.[GRANDPARENT_REPORT_ACTION_ID]?.errors).toEqual({});
        });

        it('should not clear parent errors when the supplied reports collection does not contain the report', async () => {
            // Given a report in Onyx with a parent reference, but a caller-supplied reports collection that is
            // missing that report (the function must trust the caller's data and not fall back to Onyx per key)
            const report = createMockReport({
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
            });
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with an empty reports collection
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {},
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the parent action's error should remain because the supplied collection has no parent link
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Parent error message'});
        });

        it('should not walk to the parent when reports is undefined even though the report is in Onyx', async () => {
            // Given a report with a parent reference stored in Onyx (both in the REPORT and the REPORT_DRAFT collection),
            // while the caller has no hierarchy data yet (e.g. the subscription has not loaded). The parent walk must
            // only read the caller-supplied data, so there must be no hidden REPORT cache or draft-reading fallback.
            const report = createMockReport({
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
            });
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with undefined reports
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: undefined,
                reportActions: await getAllReportActionsFromOnyx(),
            });
            await waitForBatchedUpdates();

            // Then the action's own error is cleared, but the parent action's error remains because no parent link was supplied
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]?.errors).toBeUndefined();
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Parent error message'});
        });

        it('should not read report actions from Onyx when reportActions is undefined', async () => {
            // Given an optimistic action with a child thread, an orphaned reject sibling and a child action with a matching error,
            // all stored in Onyx, while the caller has no report actions to pass. The walk must only read the caller-supplied
            // data, so there must be no hidden REPORT_ACTIONS cache behind the parameter.
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {sharedError: 'Error message'},
                isOptimisticAction: true,
            });
            const rejectSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });
            const childReportAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {sharedError: 'Child error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
                [SIBLING_REPORT_ACTION_ID]: rejectSiblingAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with undefined reportActions
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: undefined});
            await waitForBatchedUpdates();

            // Then the optimistic action itself is deleted, but the sibling and the child error stay because no report actions were supplied
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]).toBeUndefined();
            expect(reportActions?.[SIBLING_REPORT_ACTION_ID]).toBeDefined();
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Child error message'});
        });

        it('should clean up orphaned reject actions based on the reportActions parameter', async () => {
            // Given an optimistic action in Onyx next to a sibling that Onyx knows as a plain submitted action,
            // while the reportActions parameter presents that same sibling as an orphaned optimistic reject
            // action (proving the sibling cleanup reads the caller-supplied data, not a hidden cache)
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {error1: 'Error message'},
                isOptimisticAction: true,
            });
            const seededSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });
            const rejectSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
                [SIBLING_REPORT_ACTION_ID]: seededSiblingAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with the sibling presented as a reject action in the parameter
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: undefined,
                reportActions: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                        [REPORT_ACTION_ID]: reportAction,
                        [SIBLING_REPORT_ACTION_ID]: rejectSiblingAction,
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then the sibling should be deleted because the parameter identified it as an orphaned reject action
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[SIBLING_REPORT_ACTION_ID]).toBeUndefined();
        });

        it('should thread the reportActions parameter into the parent walk recursion', async () => {
            // Given a parent action that Onyx knows as a plain action next to a non-reject sibling, while the
            // reportActions parameter presents the parent action as optimistic and its sibling as an orphaned
            // reject action. The sibling can only be deleted if the recursive parent call forwards the parameter.
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const seededParentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });
            const optimisticParentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
                isOptimisticAction: true,
            });
            const seededSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });
            const rejectSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: seededParentReportAction,
                [SIBLING_REPORT_ACTION_ID]: seededSiblingAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with the full hierarchy and actions supplied via parameters
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                        [REPORT_ACTION_ID]: reportAction,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`]: {
                        [PARENT_REPORT_ACTION_ID]: optimisticParentReportAction,
                        [SIBLING_REPORT_ACTION_ID]: rejectSiblingAction,
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then the parent frame should have deleted the reject sibling, proving it read the forwarded parameter
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[SIBLING_REPORT_ACTION_ID]).toBeUndefined();
        });

        it('should clear errors when the reportActions data comes from relatedReportActionsSelector', async () => {
            // Given the same hierarchy as the recursion test, but with the reportActions parameter passed
            // through the selector components use to scope the data to the dismissal hierarchy. This fails if
            // the selector ever drops a report the walk looks up.
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const seededParentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });
            const optimisticParentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
                isOptimisticAction: true,
            });
            const seededSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });
            const rejectSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: seededParentReportAction,
                [SIBLING_REPORT_ACTION_ID]: seededSiblingAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with selector-scoped reportActions data
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: relatedReportActionsSelector(
                    [REPORT_ID, PARENT_REPORT_ID],
                    reportAction.childReportID,
                )({
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                        [REPORT_ACTION_ID]: reportAction,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`]: {
                        [PARENT_REPORT_ACTION_ID]: optimisticParentReportAction,
                        [SIBLING_REPORT_ACTION_ID]: rejectSiblingAction,
                    },
                }),
            });
            await waitForBatchedUpdates();

            // Then the scoped data should still drive the full walk and delete the reject sibling
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[SIBLING_REPORT_ACTION_ID]).toBeUndefined();
        });

        it('should not clean up reject actions when the supplied reportActions collection is missing the data', async () => {
            // Given an optimistic action and an orphaned optimistic reject sibling both seeded in Onyx, but a
            // caller-supplied reportActions collection that is empty (the function must trust the caller's data
            // and not fall back to the module-level cache per key)
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {error1: 'Error message'},
                isOptimisticAction: true,
            });
            const rejectSiblingAction = getFakeReportAction(Number(SIBLING_REPORT_ACTION_ID), {
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: undefined,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
                [SIBLING_REPORT_ACTION_ID]: rejectSiblingAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with an empty reportActions collection
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: {}});
            await waitForBatchedUpdates();

            // Then the reject sibling should remain because the supplied collection has no data for the report
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[SIBLING_REPORT_ACTION_ID]).toBeDefined();
        });

        it('should not clear child errors when the supplied reportActions collection is missing the data', async () => {
            // Given a parent action with matching child errors seeded in Onyx, but a caller-supplied
            // reportActions collection that is empty, so the child walk has nothing to iterate
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                childReportID: CHILD_REPORT_ID,
                errors: {sharedError: 'Error message'},
            });
            const childReportAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                errors: {sharedError: 'Child error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMockReport());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                [CHILD_REPORT_ACTION_ID]: childReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with an empty reportActions collection
            clearAllRelatedReportActionErrors({reportID: REPORT_ID, reportAction, originalReportID: REPORT_ID, isOffline: false, reports: undefined, reportActions: {}});
            await waitForBatchedUpdates();

            // Then the child action's error should remain because the supplied collection has no child actions
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Child error message'});
        });

        it('should not clear parent errors when the supplied reportActions collection is missing the data', async () => {
            // Given a report whose parent link is supplied via the reports parameter and whose parent action with matching
            // errors exists in Onyx, but a caller-supplied reportActions collection that is empty, so the parent action
            // cannot be resolved from the input
            const reportAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                errors: {sharedError: 'Error message'},
            });
            const parentReportAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {
                errors: {sharedError: 'Parent error message'},
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [REPORT_ACTION_ID]: reportAction,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_REPORT_ACTION_ID]: parentReportAction,
            });
            await waitForBatchedUpdates();

            // When clearAllRelatedReportActionErrors is called with an empty reportActions collection
            clearAllRelatedReportActionErrors({
                reportID: REPORT_ID,
                reportAction,
                originalReportID: REPORT_ID,
                isOffline: false,
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]: {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID},
                },
                reportActions: {},
            });
            await waitForBatchedUpdates();

            // Then the parent action's error should remain because the parent action was not in the supplied collection
            const parentReportActions = await getReportActionsFromOnyx(PARENT_REPORT_ID);
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({sharedError: 'Parent error message'});
        });
    });
});
