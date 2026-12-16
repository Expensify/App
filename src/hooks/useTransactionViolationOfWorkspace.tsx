import {extractCollectionItemID} from '@libs/CollectionUtils';
import {isChatRoom, isPolicyExpenseChat, isPolicyRelatedReport, isTaskReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {transactionsByReportIDSelector} from '@src/selectors/Transaction';
import type {Report, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

function isTransactionViolationKey(key: string): key is `${typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${string}` {
    return key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
}

function useTransactionViolationOfWorkspace(policyID?: string) {
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [transactionsByReportID] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: transactionsByReportIDSelector});
    const reportsToArchive = Object.values(allReports ?? {}).filter(
        (report): report is Report => report != null && isPolicyRelatedReport(report, policyID) && (isChatRoom(report) || isPolicyExpenseChat(report) || isTaskReport(report)),
    );
    const transactionIDSet = new Set<string>();
    for (const report of reportsToArchive) {
        if (!report?.iouReportID) {
            continue;
        }
        const reportTransactions = transactionsByReportID?.[report.iouReportID] ?? [];
        for (const transaction of reportTransactions) {
            transactionIDSet.add(transaction.transactionID);
        }
    }

    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {
        selector: (violations: OnyxCollection<TransactionViolations>) => {
            if (!violations) {
                return {};
            }

            const filteredViolationKeys = Object.keys(violations).filter((violationKey) => {
                if (!isTransactionViolationKey(violationKey)) {
                    return false;
                }
                const transactionID = extractCollectionItemID(violationKey);
                return transactionIDSet.has(transactionID);
            });

            const filteredViolations = filteredViolationKeys.reduce(
                (acc, key) => {
                    acc[key] = violations[key];
                    return acc;
                },
                {} as typeof violations,
            );

            return filteredViolations;
        },
    });

    return {
        reportsToArchive,
        transactionViolations,
    };
}

export default useTransactionViolationOfWorkspace;
