import type {RepricedExpenseReport} from '@libs/actions/Report/PolicyChange';
/**
 * Shows the alert listing the reports a bulk payment moved to a workspace but didn't pay, because the workspace's distance
 * rates changed their totals and the server rejects a payment of the total the user selected.
 */
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import formatReportNamesAsBulletList from '@libs/formatReportNamesAsBulletList';
import {getReportName} from '@libs/ReportNameUtils';
import {getMoneyRequestSpendBreakdown} from '@libs/ReportUtils';

import useConfirmModal from './useConfirmModal';
import {useCurrencyListActions} from './useCurrencyList';
import useLocalize from './useLocalize';

function useRepricedReportsModal() {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {convertToDisplayString} = useCurrencyListActions();

    /** Lists each report with its new total, which is what paying it again sends. A total the server still has to work out is left out */
    const showRepricedReportsModal = (repricedReports: RepricedExpenseReport[]) => {
        const reportLines = repricedReports.map(({report, isTotalKnown}) => {
            const reportName = getReportName(report) || translate('common.report');
            if (!isTotalKnown) {
                return reportName;
            }
            return translate('iou.repricedReportTotal', reportName, convertToDisplayString(getMoneyRequestSpendBreakdown(report).totalDisplaySpend, report.currency));
        });

        // Bulk pay runs while the pay popover is still dismissing, and iOS can't present a modal until it's gone
        deferModalPresentationAfterPopoverDismiss(() => {
            showConfirmModal({
                title: translate('iou.repricedReportsTitle'),
                subtitle: translate('iou.repricedReportsDescription', {count: repricedReports.length}),
                prompt: formatReportNamesAsBulletList(reportLines),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
                shouldEnablePromptScroll: true,
            });
        });
    };

    return {showRepricedReportsModal};
}

export default useRepricedReportsModal;
