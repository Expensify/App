import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getValidConnectedIntegration} from '@libs/PolicyUtils';
import {isGroupPolicyExpenseOrBillReport, isProcessingReport} from '@libs/ReportUtils';
import {getUnsuppressibleBrokenConnectionTransactionID} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ValueOf} from 'type-fest';

import React from 'react';

import BrokenConnectionDescription from './BrokenConnectionDescription';
import Icon from './Icon';
import MoneyReportHeaderHistoryButton from './MoneyReportHeaderHistoryButton';
import MoneyRequestHeaderStatusBar from './MoneyRequestHeaderStatusBar';

type MoneyReportHeaderStatusBarSectionProps = {
    reportID: string | undefined;
    statusBarType: ValueOf<typeof CONST.REPORT.STATUS_BAR_TYPE> | undefined;
    iouTransactionID: string | undefined;
};

function MoneyReportHeaderStatusBarSection({reportID, statusBarType, iouTransactionID}: MoneyReportHeaderStatusBarSectionProps) {
    const {translate} = useLocalize();
    const theme = useTheme();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    const {transactions: reportTransactionsMap, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactionsMap);

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Hourglass', 'Box', 'Stopwatch', 'Flag', 'CreditCardHourglass', 'ReceiptScan', 'Export']);

    if (!statusBarType) {
        return null;
    }

    const getStatusIcon = (src: IconAsset) => (
        <Icon
            src={src}
            height={variables.iconSizeSmall}
            width={variables.iconSizeSmall}
            fill={theme.icon}
        />
    );

    const canOpenReportHistory = isGroupPolicyExpenseOrBillReport(moneyRequestReport, policy?.type);
    const getStatusBar = (icon: React.ReactNode, description: string) => {
        const statusBar = (
            <MoneyRequestHeaderStatusBar
                icon={icon}
                description={description}
                shouldShowCaret={canOpenReportHistory}
            />
        );
        if (!canOpenReportHistory) {
            return statusBar;
        }
        return (
            <MoneyReportHeaderHistoryButton
                message={description}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_STATUS_BAR}
            >
                {statusBar}
            </MoneyReportHeaderHistoryButton>
        );
    };

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.MARK_AS_RESOLVED) {
        return getStatusBar(getStatusIcon(expensifyIcons.Hourglass), translate('iou.reject.rejectedStatus'));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.BOOKING_PENDING) {
        return getStatusBar(getStatusIcon(expensifyIcons.Hourglass), translate('iou.bookingPendingDescription'));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.BOOKING_ARCHIVED) {
        return getStatusBar(getStatusIcon(expensifyIcons.Box), translate('iou.bookingArchivedDescription'));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.ON_HOLD) {
        return getStatusBar(getStatusIcon(expensifyIcons.Stopwatch), translate(transactions.length > 1 ? 'iou.expensesOnHold' : 'iou.expenseOnHold'));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.DUPLICATES) {
        return getStatusBar(getStatusIcon(expensifyIcons.Flag), translate('iou.duplicateTransaction', isProcessingReport(moneyRequestReport)));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.BROKEN_CONNECTION) {
        // A multi-expense report has no single transaction, so use one whose broken connection cannot be suppressed.
        const brokenConnectionTransactionID = iouTransactionID ?? getUnsuppressibleBrokenConnectionTransactionID(transactions, violations, cardList);
        if (!brokenConnectionTransactionID) {
            return null;
        }
        return (
            <MoneyRequestHeaderStatusBar
                icon={getStatusIcon(expensifyIcons.Hourglass)}
                description={
                    <BrokenConnectionDescription
                        transactionID={brokenConnectionTransactionID}
                        report={moneyRequestReport}
                        policy={policy}
                    />
                }
            />
        );
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY) {
        const connectionName = getValidConnectedIntegration(policy);
        if (!connectionName) {
            return null;
        }
        return (
            <MoneyRequestHeaderStatusBar
                icon={getStatusIcon(expensifyIcons.Export)}
                description={translate('iou.failedExportToRetry', {integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]})}
            />
        );
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.PENDING_RTER) {
        return getStatusBar(getStatusIcon(expensifyIcons.Hourglass), translate('iou.pendingMatchWithCreditCardDescription'));
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.PENDING_TRANSACTIONS) {
        const pendingDescription = transactions.length <= 1 ? translate('iou.transactionPendingDescription') : translate('iou.allTransactionsPendingNextStep');
        return getStatusBar(getStatusIcon(expensifyIcons.CreditCardHourglass), pendingDescription);
    }

    if (statusBarType === CONST.REPORT.STATUS_BAR_TYPE.SCANNING_RECEIPT) {
        return getStatusBar(getStatusIcon(expensifyIcons.ReceiptScan), translate('iou.receiptScanInProgressDescription'));
    }

    return null;
}

MoneyReportHeaderStatusBarSection.displayName = 'MoneyReportHeaderStatusBarSection';

export default MoneyReportHeaderStatusBarSection;
