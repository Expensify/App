import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import useAllReportsTransactionsAndViolations from '@hooks/useAllReportsTransactionsAndViolations';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePolicy from '@hooks/usePolicy';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportTransactionsAndViolationsByReportID} from '@src/types/onyx';
import type {OnyxValueWithOfflineFeedback} from '@src/types/onyx/OnyxCommon';

import type PolicyData from './types';

/**
 * Retrieves policy tags, categories, reports and their associated transactions and violations.
 * @param policyID The ID of the policy to retrieve data for.
 * @returns An object containing policy data
 */
function usePolicyData(policyID?: string): PolicyData {
    const policy = usePolicy(policyID);
    const allReportsTransactionsAndViolations = useAllReportsTransactionsAndViolations();

    const isOnSearch = useIsOnSearch();

    // The reports of the policy that have transactions
    const reports = useOnyxState((state) => {
        if (!policyID || !allReportsTransactionsAndViolations) {
            return {};
        }

        // On Search the reports come from the Search snapshot, which the index can't answer for
        if (isOnSearch) {
            const allReports = state[ONYXKEYS.COLLECTION.REPORT];
            if (!allReports) {
                return {};
            }
            return Object.keys(allReportsTransactionsAndViolations).reduce<Record<string, Report>>((acc, reportID) => {
                const policyReport = allReports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                if (policyReport?.policyID === policyID) {
                    acc[reportID] = policyReport;
                }
                return acc;
            }, {});
        }

        const policyReports: Record<string, Report> = {};
        for (const reportID of state[`${ONYXKEYS.INDEXES.REPORT_IDS_BY_POLICY_ID}${policyID}`] ?? []) {
            const policyReport = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            if (policyReport && allReportsTransactionsAndViolations[reportID]) {
                policyReports[reportID] = policyReport;
            }
        }
        return policyReports;
    });

    const [tags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [categories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [vendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`);
    const transactionsAndViolations =
        !reports || !allReportsTransactionsAndViolations
            ? {}
            : Object.keys(reports).reduce<ReportTransactionsAndViolationsByReportID>((acc, reportID) => {
                  if (allReportsTransactionsAndViolations[reportID]) {
                      acc[reportID] = allReportsTransactionsAndViolations[reportID];
                  }
                  return acc;
              }, {});
    return {
        transactionsAndViolations,
        tags: tags ?? {},
        categories: categories ?? {},
        vendors: vendors ?? undefined,
        policy: policy as OnyxValueWithOfflineFeedback<Policy>,
        reports: Object.values(reports ?? {}) as Array<OnyxValueWithOfflineFeedback<Report>>,
    };
}

export default usePolicyData;
