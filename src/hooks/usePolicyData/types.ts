import type {Policy, PolicyCategories, PolicyTagLists, PolicyVendors, Report, ReportTransactionsAndViolationsByReportID} from '@src/types/onyx';
import type {OnyxValueWithOfflineFeedback} from '@src/types/onyx/OnyxCommon';

type PolicyData = {
    policy: OnyxValueWithOfflineFeedback<Policy>;
    tags: PolicyTagLists;
    categories: PolicyCategories;
    vendors?: PolicyVendors;
    reports: Array<OnyxValueWithOfflineFeedback<Report>>;
    transactionsAndViolations: ReportTransactionsAndViolationsByReportID;
};

export default PolicyData;
