/**
 * Finds a comment linked on a one-expense report that lives in its transaction thread, whose comments the report shows inline.
 */
import useOneTransactionThreadReportID from './useOneTransactionThreadReportID';
import useReportAction from './useReportAction';

function useOneTransactionThreadLinkedAction(reportID: string | undefined, reportActionID: string | undefined) {
    const oneTransactionThreadReportID = useOneTransactionThreadReportID(reportActionID ? reportID : undefined);
    const linkedAction = useReportAction(oneTransactionThreadReportID, reportActionID);
    return {linkedAction, transactionThreadReportID: linkedAction ? oneTransactionThreadReportID : undefined};
}

export default useOneTransactionThreadLinkedAction;
