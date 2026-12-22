import {extractCollectionItemID, isViolationEntry} from '@libs/CollectionUtils';
import {isChatRoom, isPolicyExpenseChat, isPolicyRelatedReport, isTaskReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

function useTransactionViolationOfWorkspace(policyID?: string) {
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [transactionIDsByReportID] = useOnyx(ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID);
    const reportsToArchive = Object.values(allReports ?? {}).filter(
        (report): report is Report => report != null && isPolicyRelatedReport(report, policyID) && (isChatRoom(report) || isPolicyExpenseChat(report) || isTaskReport(report)),
    );
    const transactionIDSet = new Set<string>();
    for (const report of reportsToArchive) {
        if (!report?.iouReportID) {
            continue;
        }
        for (const transactionID of transactionIDsByReportID?.[`${ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID}${report.iouReportID}`] ?? []) {
            transactionIDSet.add(transactionID);
        }
    }

    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {
        selector: (violations: OnyxCollection<TransactionViolations>) => {
            if (!violations) {
                return {};
            }

            const filteredViolationKeys = Object.keys(violations).filter((violationKey) => {
                if (!isViolationEntry(violationKey)) {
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
