/**
 * Finds a linked comment of a one-expense report that lives in the report's transaction thread. Such a report shows the
 * thread's comments inline, so a comment linked on the report can be one of the thread's actions rather than its own.
 */
import useOneTransactionThreadReportID from './useOneTransactionThreadReportID';
import useReportAction from './useReportAction';

/**
 * @returns the linked comment and the ID of the thread it lives in when it belongs to the report's one-transaction thread.
 * Both are undefined when nothing is linked, the report holds more than one expense, or the comment is one of the report's
 * own actions.
 */
function useOneTransactionThreadLinkedAction(reportID: string | undefined, reportActionID: string | undefined) {
    // Nothing needs to be read while no comment is linked
    const oneTransactionThreadReportID = useOneTransactionThreadReportID(reportActionID ? reportID : undefined);
    const linkedAction = useReportAction(oneTransactionThreadReportID, reportActionID);
    return {linkedAction, transactionThreadReportID: linkedAction ? oneTransactionThreadReportID : undefined};
}

export default useOneTransactionThreadLinkedAction;
