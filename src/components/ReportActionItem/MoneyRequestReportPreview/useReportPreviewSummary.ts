import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import Parser from '@libs/Parser';
import {getMoneyRequestSpendBreakdown, getReportStatusTranslation} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {reportNameSelector} from '@selectors/ReportAttributes';

import {useReportPreviewData, useReportPreviewUIState} from './MoneyRequestReportPreviewContext';

type ReportPreviewSummary = ReturnType<typeof useReportPreviewSummary>;

/** Derives what the report preview card shows, so its header, total and screen reader name use the same values */
function useReportPreviewSummary() {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {iouReportID, iouReport, action, transactions} = useReportPreviewData();
    const {shouldShowSkeleton, showStatusAndSkeleton, shouldShowEmptyPlaceholder, shouldShowAccessPlaceHolder} = useReportPreviewUIState();

    const selectReportName = (attributes: OnyxEntry<ReportAttributesDerivedValue>) => reportNameSelector(attributes, iouReportID);
    const [derivedReportName] = useOnyx(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES, {selector: selectReportName});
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

    const shouldShowTotal = transactions.length > 1 && !shouldShowAccessPlaceHolder;
    const totalAmount = shouldShowTotal ? convertToDisplayString(getMoneyRequestSpendBreakdown(iouReport).totalDisplaySpend, iouReport?.currency) : '';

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
        shouldShowTotal,
        totalAmount,
    };
}

export default useReportPreviewSummary;
export type {ReportPreviewSummary};
