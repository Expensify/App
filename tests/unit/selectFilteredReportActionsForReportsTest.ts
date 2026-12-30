import {selectFilteredReportActions, selectFilteredReportActionsForReports} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import createMock from '../utils/createMock';

const submittedAction = createMock<ReportAction>({reportActionID: '1', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-01-01 00:00:00.000'});
const commentAction = createMock<ReportAction>({reportActionID: '2', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-01-01 00:00:00.000'});

const shownReportKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`;
const otherReportKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2`;
const unloadedReportKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}3`;

const allReportActions = {
    [shownReportKey]: {[submittedAction.reportActionID]: submittedAction, [commentAction.reportActionID]: commentAction},
    [otherReportKey]: {[submittedAction.reportActionID]: submittedAction},
};

describe('selectFilteredReportActionsForReports', () => {
    it('returns the same actions as the whole-collection selector for the reports Search shows', () => {
        // Given live actions for a shown report and for a report Search doesn't show
        // When Search scopes the read to the shown report
        const scoped = selectFilteredReportActionsForReports(allReportActions, [shownReportKey]);

        // Then the shown report gets exactly what the whole-collection read gave it, and the other report is left out
        expect(scoped[shownReportKey]).toEqual(selectFilteredReportActions(allReportActions)?.[shownReportKey]);
        expect(scoped).not.toHaveProperty(otherReportKey);
    });

    it.each([
        CONST.REPORT.ACTIONS.TYPE.FORWARDED,
        CONST.REPORT.ACTIONS.TYPE.CLOSED,
        CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
        CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
        CONST.REPORT.ACTIONS.TYPE.REJECTED,
        CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER,
    ])('keeps %s actions', (actionName) => {
        // Given a shown report with an action that adds or reverses an approval
        const approvalAction = createMock<ReportAction>({reportActionID: '3', actionName, created: '2026-01-01 00:00:00.000'});

        // When Search reads the live actions of the report
        const scoped = selectFilteredReportActionsForReports({[shownReportKey]: {[approvalAction.reportActionID]: approvalAction}}, [shownReportKey]);

        // Then the action is kept, because the Approval type and First approver columns need it to update without a new search
        expect(scoped[shownReportKey]).toEqual([approvalAction]);
    });

    it.each([CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL, CONST.REPORT.ACTIONS.TYPE.REROUTE])('keeps %s actions', (actionName) => {
        // Given a shown report whose approver was changed after the search ran
        const approverAction = createMock<ReportAction>({reportActionID: '3', actionName, created: '2026-01-01 00:00:00.000'});

        // When Search reads the live actions of the report
        const scoped = selectFilteredReportActionsForReports({[shownReportKey]: {[approverAction.reportActionID]: approverAction}}, [shownReportKey]);

        // Then the approver change is kept, because the Approval change column needs it to update without a new search
        expect(scoped[shownReportKey]).toEqual([approverAction]);
    });

    it('leaves out a shown report with no live actions so Search falls back to the snapshot', () => {
        // Given a shown report whose actions were never loaded into live Onyx, like one only the snapshot holds
        // When Search scopes the read to it
        const scoped = selectFilteredReportActionsForReports(allReportActions, [unloadedReportKey]);

        // Then it gets no entry, as with the whole-collection read, so the snapshot's actions are used instead of an empty list
        expect(scoped).not.toHaveProperty(unloadedReportKey);
        expect(selectFilteredReportActions(allReportActions)).not.toHaveProperty(unloadedReportKey);
    });
});
