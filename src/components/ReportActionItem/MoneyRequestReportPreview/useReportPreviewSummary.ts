import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import {useReportName} from '@hooks/useReportAttributes';

import Parser from '@libs/Parser';
import {getMoneyRequestSpendBreakdown, getReportStatusTranslation} from '@libs/ReportUtils';

import {useReportPreviewData, useReportPreviewUIState} from './MoneyRequestReportPreviewContext';

type ReportPreviewSummary = ReturnType<typeof useReportPreviewSummary>;

/** Derives what the report preview card shows, so its header, total and screen reader name use the same values */
function useReportPreviewSummary() {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {iouReportID, iouReport, action, transactions} = useReportPreviewData();
    const {shouldShowSkeleton, showStatusAndSkeleton, shouldShowEmptyPlaceholder, shouldShowAccessPlaceHolder, shouldShowPreviewLoading, isScanning} = useReportPreviewUIState();

    const derivedReportName = useReportName(iouReportID);
    const reportName = derivedReportName ?? iouReport?.reportName ?? '';
    const formattedReportName = Parser.htmlToText(reportName || (action.childReportName ?? ''));

    const expenseCount = translate('iou.expenseCount', {
        count: transactions.length,
    });

    const reportStateNum = iouReport?.stateNum ?? action?.childStateNum;
    const reportStatusNum = iouReport?.statusNum ?? action?.childStatusNum;

    const reportStatus = getReportStatusTranslation({
        stateNum: reportStateNum,
        statusNum: reportStatusNum,
        translate,
    });

    const shouldShowReportStatus = !!reportStatus && !!expenseCount;
    const shouldShowExpenseCount = !shouldShowAccessPlaceHolder;
    const shouldShowStatusSkeleton = showStatusAndSkeleton && shouldShowSkeleton;
    const shouldShowStatusRow = !shouldShowStatusSkeleton && (!shouldShowEmptyPlaceholder || shouldShowAccessPlaceHolder) && (shouldShowReportStatus || shouldShowExpenseCount);

    const shouldShowEmptyState = shouldShowEmptyPlaceholder && !shouldShowPreviewLoading && !shouldShowAccessPlaceHolder;

    const shouldShowTotal = transactions.length > 1 && !shouldShowAccessPlaceHolder;
    // A single expense shows its amount in its own preview instead of a total, but VoiceOver reads the card as one element and never
    // reaches that preview, so the card reads the total itself. A scanning receipt has no amount yet, so there is nothing to read.
    const shouldReadTotal = shouldShowTotal || (transactions.length === 1 && !shouldShowAccessPlaceHolder && !isScanning);
    const totalAmount = shouldReadTotal ? convertToDisplayString(getMoneyRequestSpendBreakdown(iouReport).totalDisplaySpend, iouReport?.currency) : '';

    return {
        formattedReportName,
        reportStatus,
        reportStateNum,
        reportStatusNum,
        expenseCount,
        shouldShowStatusSkeleton,
        shouldShowStatusRow,
        shouldShowReportStatus,
        shouldShowExpenseCount,
        shouldShowEmptyState,
        shouldShowTotal,
        shouldReadTotal,
        totalAmount,
    };
}

export default useReportPreviewSummary;
export type {ReportPreviewSummary};
