import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import DateUtils from '@libs/DateUtils';
import {rand64} from '@libs/NumberUtils';
import {buildOptimisticCreatedReportAction, buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

type GetReportActionsToDisplayParams = {
    /** The report's own actions in the loaded window, newest first. */
    reportViewActions: OnyxTypes.ReportAction[];

    /** A placeholder CREATED action to add when the loaded window doesn't reach the report's own one. */
    placeholderCreatedAction: OnyxTypes.ReportAction | undefined;

    /** A placeholder expense, for a report with a total, to add while fewer expense actions are loaded than the report preview counts. */
    placeholderExpenseAction: OnyxTypes.ReportAction | undefined;

    /** A pending copy of the CREATED action that replaces it while one of the expenses is pending. */
    pendingCreatedAction: OnyxTypes.ReportAction | undefined;
};

/**
 * When we are offline before opening an IOU/Expense report, the report total and sometimes the expense aren't displayed,
 * because these actions only arrive with the `OpenReport` response. This adds a placeholder CREATED action, and a
 * placeholder expense when fewer expense actions are loaded than the report preview counts, so the total can show.
 */
function getReportActionsToDisplay({reportViewActions, placeholderCreatedAction, placeholderExpenseAction, pendingCreatedAction}: GetReportActionsToDisplayParams): OnyxTypes.ReportAction[] {
    if (!placeholderCreatedAction && !placeholderExpenseAction && !pendingCreatedAction) {
        return reportViewActions;
    }

    const actions = [...reportViewActions];
    if (placeholderCreatedAction) {
        actions.push(placeholderCreatedAction);
    }
    if (placeholderExpenseAction) {
        actions.splice(-1, 0, placeholderExpenseAction);
    }
    if (pendingCreatedAction) {
        actions[actions.length - 1] = pendingCreatedAction;
    }
    return actions;
}

/** A CREATED action placed just before the oldest loaded action. */
function buildPlaceholderCreatedAction(reportID: string | undefined, ownerAccountID: number | undefined, oldestActionCreated: string | undefined): OnyxTypes.ReportAction {
    const placeholderCreatedAction: OnyxTypes.ReportAction = buildOptimisticCreatedReportAction({
        emailCreatingAction: String(ownerAccountID),
        created: oldestActionCreated && DateUtils.subtractMillisecondsFromDateTime(oldestActionCreated, 1),
    });
    placeholderCreatedAction.reportID = reportID;
    placeholderCreatedAction.pendingAction = null;
    return placeholderCreatedAction;
}

/** An empty expense action placed just before the report's CREATED action. */
function buildPlaceholderExpenseAction(
    reportID: string | undefined,
    createdActionCreated: string | undefined,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    // The builder sets reportID from iouReportID, although its return type omits it.
    return buildOptimisticIOUReportAction({
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: 0,
        currency: CONST.CURRENCY.USD,
        comment: '',
        participants: [],
        transactionID: rand64(),
        iouReportID: reportID,
        created: DateUtils.subtractMillisecondsFromDateTime(createdActionCreated ?? '', 1),
        getCurrencyDecimals,
    });
}

export default getReportActionsToDisplay;
export {buildPlaceholderCreatedAction, buildPlaceholderExpenseAction};
