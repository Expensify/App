/**
 * Personal details of the managers of the outstanding reports an expense can move to. Whether a processing report still takes
 * expenses depends on who it is waiting on, so moving an expense needs each destination manager's login.
 */

import {loginListSelector} from '@src/selectors/PersonalDetails';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';

import {usePersonalDetailsByIDs} from './usePersonalDetails';

function getOutstandingReportManagerIDs(outstandingReportsByPolicyID: OutstandingReportsByPolicyID) {
    return [...new Set(Object.values(outstandingReportsByPolicyID ?? {}).flatMap((reports) => Object.values(reports ?? {}).map((report) => report?.managerID)))];
}

function useOutstandingReportManagersPersonalDetails(outstandingReportsByPolicyID: OutstandingReportsByPolicyID) {
    return usePersonalDetailsByIDs(getOutstandingReportManagerIDs(outstandingReportsByPolicyID), loginListSelector);
}

export default useOutstandingReportManagersPersonalDetails;
